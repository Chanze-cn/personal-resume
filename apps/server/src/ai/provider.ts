import { randomUUID } from 'node:crypto';
import { ApiError } from '../db/store.js';

const providerNames = ['ollama', 'openai-compatible', 'anthropic', 'gemini', 'disabled'] as const;
type ProviderName = (typeof providerNames)[number];
export type AiTool = { name: string; description: string; schema: Record<string, unknown> };
export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  gemini?: { id?: string; thoughtSignature?: string };
};
export type AiStreamEvent =
  | { type: 'text_delta'; delta: string }
  | ({ type: 'tool_call' } & ToolCall)
  | { type: 'finish'; reason: 'stop' | 'tool_calls' | 'length' };
export type AiMessage =
  | { role: 'system' | 'user' | 'assistant'; content: string; calls?: ToolCall[] }
  | { role: 'tool'; content: string; call: ToolCall };
export interface AiProvider {
  stream(messages: AiMessage[], tools: AiTool[], signal: AbortSignal): AsyncIterable<AiStreamEvent>;
}
const defaults: Record<Exclude<ProviderName, 'disabled'>, string> = {
  ollama: 'http://127.0.0.1:11434/v1',
  'openai-compatible': 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
};
const loopback = new Set(['127.0.0.1', '[::1]', 'localhost']);

export function aiConfig(env: NodeJS.ProcessEnv = process.env) {
  const name = env.AI_PROVIDER ?? 'ollama';
  const provider = providerNames.find((item) => item === name) ?? 'disabled';
  const model = env.AI_MODEL?.trim() || (provider === 'ollama' ? 'qwen2.5:14b' : '');
  const apiKey = env.AI_API_KEY?.trim() ?? '';
  const base = provider === 'disabled' ? '' : env.AI_BASE_URL || defaults[provider];
  let baseUrl: URL | undefined;
  try {
    const url = new URL(base);
    const local = loopback.has(url.hostname);
    if (
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && local)) &&
      (provider !== 'ollama' || (local && !/(?:^|[:-])cloud(?:$|[:-])/i.test(model)))
    )
      baseUrl = url;
  } catch {
    // An invalid base URL leaves the provider unconfigured.
  }
  const localOffline = provider === 'ollama' && !!baseUrl;
  const configured = provider !== 'disabled' && !!model && !!baseUrl && (localOffline || !!apiKey);
  const fit = (value: string | undefined, fallback: number, max: number) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= max ? parsed : fallback;
  };
  return {
    provider,
    model,
    apiKey,
    baseUrl,
    configured,
    localOffline,
    piiRedaction: provider !== 'disabled' && (!localOffline || env.AI_PII_REDACTION === 'true'),
    maxSteps: fit(env.AI_MAX_STEPS, 8, 15),
    timeoutMs: fit(env.AI_REQUEST_TIMEOUT_MS, 60_000, 300_000),
  };
}

export type AiConfig = ReturnType<typeof aiConfig>;
export function aiStatus({ configured, provider, model, localOffline, piiRedaction }: AiConfig) {
  return { configured, provider, model, localOffline, piiRedaction };
}

function openAiBody(messages: AiMessage[], tools: AiTool[], model: string) {
  return {
    model,
    stream: true,
    messages: messages.map((message) => {
      if (message.role === 'tool')
        return { role: 'tool', content: message.content, tool_call_id: message.call.id };
      const calls = message.calls?.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: JSON.stringify(call.arguments) },
      }));
      return { role: message.role, content: message.content, tool_calls: calls };
    }),
    tools: tools.length
      ? tools.map(({ name, description, schema }) => ({
          type: 'function',
          function: { name, description, parameters: schema },
        }))
      : undefined,
  };
}

function groupToolResults(
  messages: AiMessage[],
  convert: (message: AiMessage) => { role: string; blocks: unknown[] },
) {
  const converted: { role: string; blocks: unknown[] }[] = [];
  let previousRole: AiMessage['role'] | undefined;
  for (const message of messages) {
    if (message.role === 'system') continue;
    const entry = convert(message);
    if (message.role === 'tool' && previousRole === 'tool')
      converted.at(-1)!.blocks.push(...entry.blocks);
    else converted.push(entry);
    previousRole = message.role;
  }
  return converted;
}

function anthropicBody(messages: AiMessage[], tools: AiTool[], model: string) {
  return {
    model,
    stream: true,
    max_tokens: 4096,
    system: messages
      .filter(({ role }) => role === 'system')
      .map(({ content }) => content)
      .join('\n'),
    messages: groupToolResults(messages, (message) =>
      message.role === 'tool'
        ? {
            role: 'user',
            blocks: [
              { type: 'tool_result', tool_use_id: message.call.id, content: message.content },
            ],
          }
        : {
            role: message.role,
            blocks: [
              ...(message.content ? [{ type: 'text', text: message.content }] : []),
              ...(message.calls ?? []).map(({ id, name, arguments: args }) => ({
                type: 'tool_use',
                id,
                name,
                input: args,
              })),
            ],
          },
    ).map(({ role, blocks }) => ({ role, content: blocks })),
    tools: tools.length
      ? tools.map(({ name, description, schema }) => ({ name, description, input_schema: schema }))
      : undefined,
  };
}

function geminiBody(messages: AiMessage[], tools: AiTool[]) {
  return {
    systemInstruction: {
      parts: messages
        .filter(({ role }) => role === 'system')
        .map(({ content }) => ({ text: content })),
    },
    contents: groupToolResults(messages, (message) =>
      message.role === 'tool'
        ? {
            role: 'user',
            blocks: [
              {
                functionResponse: {
                  id: message.call.gemini?.id,
                  name: message.call.name,
                  response: { content: message.content },
                },
              },
            ],
          }
        : {
            role: message.role === 'assistant' ? 'model' : 'user',
            blocks: [
              ...(message.content ? [{ text: message.content }] : []),
              ...(message.calls ?? []).map(({ name, arguments: args, gemini }) => ({
                functionCall: { id: gemini?.id, name, args },
                thoughtSignature: gemini?.thoughtSignature,
              })),
            ],
          },
    ).map(({ role, blocks }) => ({ role, parts: blocks })),
    tools: tools.length
      ? [
          {
            functionDeclarations: tools.map(({ name, description, schema }) => ({
              name,
              description,
              parametersJsonSchema: schema,
            })),
          },
        ]
      : undefined,
  };
}

async function* frames(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const parse = (frame: string) =>
    frame
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = parse(buffer.slice(0, boundary.index));
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (frame) yield frame;
      }
      if (buffer.length > 1_000_000) throw new ApiError(502, 'AI_PROVIDER_RESPONSE_INVALID');
      if (done) {
        const tail = parse(buffer);
        if (tail) yield tail;
        return;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

type PendingCall = {
  id?: string;
  name?: string;
  json?: string;
  input?: Record<string, unknown>;
  gemini?: ToolCall['gemini'];
};
const finishReason = (reason: unknown) =>
  reason === 'length' || reason === 'max_tokens' || reason === 'MAX_TOKENS'
    ? 'length'
    : reason === 'tool_use' || reason === 'tool_calls'
      ? 'tool_calls'
      : 'stop';

async function* normalize(
  body: ReadableStream<Uint8Array>,
  provider: ProviderName,
): AsyncGenerator<AiStreamEvent> {
  const calls = new Map<number, PendingCall>();
  let reason: ReturnType<typeof finishReason> | undefined;
  let geminiIndex = 0;
  for await (const raw of frames(body)) {
    if (raw === '[DONE]') {
      reason ??= 'stop';
      break;
    }
    const event = JSON.parse(raw);
    if (event.error || event.type === 'error') throw new ApiError(502, 'AI_PROVIDER_FAILED');
    if (provider === 'anthropic') {
      const index = event.index;
      const block = event.content_block;
      if (event.type === 'content_block_start' && block?.type === 'tool_use')
        calls.set(index, { id: block.id, name: block.name, input: block.input });
      if (event.type === 'content_block_start' && block?.type === 'text' && block.text)
        yield { type: 'text_delta', delta: block.text };
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta')
        yield { type: 'text_delta', delta: event.delta.text };
      if (event.type === 'content_block_delta' && event.delta?.type === 'input_json_delta') {
        const call = calls.get(index);
        if (call) call.json = (call.json ?? '') + event.delta.partial_json;
      }
      if (event.type === 'message_delta') reason = finishReason(event.delta?.stop_reason);
    } else if (provider === 'gemini') {
      const choice = event.candidates?.[0];
      for (const part of choice?.content?.parts ?? []) {
        if (typeof part.text === 'string' && !part.thought)
          yield { type: 'text_delta', delta: part.text };
        const call = part.functionCall;
        if (call)
          calls.set(geminiIndex++, {
            id: call.id,
            name: call.name,
            input: call.args,
            gemini: { id: call.id, thoughtSignature: part.thoughtSignature },
          });
      }
      if (choice?.finishReason) reason = finishReason(choice.finishReason);
    } else {
      const choice = event.choices?.[0];
      const delta = choice?.delta;
      if (typeof delta?.content === 'string') yield { type: 'text_delta', delta: delta.content };
      for (const part of delta?.tool_calls ?? []) {
        const index = part.index ?? 0;
        const call = calls.get(index) ?? {};
        call.id = part.id ?? call.id;
        call.name = (call.name ?? '') + (part.function?.name ?? '');
        call.json = (call.json ?? '') + (part.function?.arguments ?? '');
        calls.set(index, call);
      }
      if (choice?.finish_reason) reason = finishReason(choice.finish_reason);
    }
    if (calls.size > 15 || [...calls.values()].some((call) => (call.json?.length ?? 0) > 100_000))
      throw new ApiError(502, 'AI_PROVIDER_RESPONSE_INVALID');
  }
  if (!reason) throw new ApiError(502, 'AI_PROVIDER_RESPONSE_INVALID');
  if (reason !== 'length') {
    for (const call of calls.values()) {
      const args = call.json ? JSON.parse(call.json) : (call.input ?? {});
      if (
        !args ||
        Array.isArray(args) ||
        typeof args !== 'object' ||
        typeof call.name !== 'string' ||
        !call.name
      )
        throw new ApiError(502, 'AI_PROVIDER_RESPONSE_INVALID');
      yield {
        type: 'tool_call',
        id: call.id ?? randomUUID(),
        name: call.name,
        arguments: args,
        ...(call.gemini ? { gemini: call.gemini } : {}),
      };
    }
  }
  yield { type: 'finish', reason: calls.size && reason !== 'length' ? 'tool_calls' : reason };
}

export function createAiProvider(config: AiConfig): AiProvider {
  if (!config.configured || !config.baseUrl) throw new ApiError(503, 'AI_PROVIDER_NOT_CONFIGURED');
  const { provider, model, apiKey, timeoutMs } = config;
  const base = config.baseUrl.href.replace(/\/$/, '');
  return {
    async *stream(messages, tools, signal) {
      const headers = new Headers({
        'content-type': 'application/json',
        accept: 'text/event-stream',
      });
      let url: string;
      let payload: unknown;
      if (provider === 'anthropic') {
        url = base + '/messages';
        headers.set('x-api-key', apiKey);
        headers.set('anthropic-version', '2023-06-01');
        payload = anthropicBody(messages, tools, model);
      } else if (provider === 'gemini') {
        url = base + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse';
        headers.set('x-goog-api-key', apiKey);
        payload = geminiBody(messages, tools);
      } else {
        url = base + '/chat/completions';
        if (provider !== 'ollama') headers.set('authorization', 'Bearer ' + apiKey);
        payload = openAiBody(messages, tools, model);
      }
      const request = new AbortController();
      const cancel = () => request.abort(signal.reason);
      if (signal.aborted) cancel();
      else signal.addEventListener('abort', cancel, { once: true });
      const timeout = setTimeout(() => request.abort(), timeoutMs);
      timeout.unref();
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          redirect: 'error',
          signal: request.signal,
        });
        if (
          !response.ok ||
          !response.body ||
          !response.headers.get('content-type')?.includes('text/event-stream')
        ) {
          await response.body?.cancel().catch(() => {});
          throw new ApiError(502, 'AI_PROVIDER_FAILED');
        }
        yield* normalize(response.body, provider);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(502, 'AI_PROVIDER_FAILED');
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
      }
    },
  };
}
