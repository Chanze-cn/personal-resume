import { afterEach, expect, it, vi } from 'vitest';
import { aiConfig, aiStatus, createAiProvider, type AiStreamEvent } from './provider.js';

afterEach(() => vi.unstubAllGlobals());

const payload = (frames: unknown[]) =>
  new Response(frames.map((frame) => 'data: ' + JSON.stringify(frame) + '\n\n').join(''), {
    headers: { 'content-type': 'text/event-stream' },
  });

it.each([
  {
    name: 'anthropic',
    endpoint: '/messages',
    keyHeader: 'x-api-key',
    events: [
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Review' } },
      {
        type: 'content_block_start',
        index: 1,
        content_block: { type: 'tool_use', id: 'tool', name: 'probe', input: {} },
      },
      {
        type: 'content_block_delta',
        index: 1,
        delta: { type: 'input_json_delta', partial_json: '{"value":' },
      },
      {
        type: 'content_block_delta',
        index: 1,
        delta: { type: 'input_json_delta', partial_json: '3}' },
      },
      { type: 'message_delta', delta: { stop_reason: 'tool_use' } },
    ],
  },
  {
    name: 'gemini',
    endpoint: '/models/test-model:streamGenerateContent',
    keyHeader: 'x-goog-api-key',
    events: [
      {
        candidates: [
          {
            content: {
              parts: [
                { text: 'Review' },
                { functionCall: { id: 'tool', name: 'probe', args: { value: 3 } } },
              ],
            },
            finishReason: 'STOP',
          },
        ],
      },
    ],
  },
])(
  'normalizes $name SSE text and tool arguments',
  async ({ name, endpoint, keyHeader, events }) => {
    const config = aiConfig({
      AI_PROVIDER: name,
      AI_API_KEY: 'secret',
      AI_MODEL: 'test-model',
      AI_PII_REDACTION: 'false',
    });
    expect(config.piiRedaction).toBe(true);
    const fetch = vi.fn(async (url: string, request: RequestInit) => {
      expect(new URL(url).pathname.endsWith(endpoint)).toBe(true);
      expect(new Headers(request.headers).get(keyHeader)).toBe('secret');
      expect(request.redirect).toBe('error');
      expect(JSON.stringify(aiStatus(config))).not.toContain('secret');
      return payload(events);
    });
    vi.stubGlobal('fetch', fetch);
    const output: AiStreamEvent[] = [];
    for await (const event of createAiProvider(config).stream(
      [
        { role: 'system', content: 'Fixture' },
        { role: 'user', content: 'Review' },
      ],
      [{ name: 'probe', description: 'Read demo', schema: { type: 'object' } }],
      new AbortController().signal,
    ))
      output.push(event);
    expect(output).toEqual([
      { type: 'text_delta', delta: 'Review' },
      {
        type: 'tool_call',
        id: 'tool',
        name: 'probe',
        arguments: { value: 3 },
        ...(name === 'gemini' ? { gemini: { id: 'tool', thoughtSignature: undefined } } : {}),
      },
      { type: 'finish', reason: 'tool_calls' },
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
  },
);

it('TC-AI-014 restricts Ollama to loopback and sends no API key', async () => {
  const config = aiConfig({
    AI_PROVIDER: 'ollama',
    AI_MODEL: 'fixture',
    AI_API_KEY: 'unused-secret',
  });
  expect(aiStatus(config)).toEqual({
    configured: true,
    provider: 'ollama',
    model: 'fixture',
    localOffline: true,
    piiRedaction: false,
  });
  expect(
    aiStatus(aiConfig({ AI_PROVIDER: 'ollama', AI_BASE_URL: 'https://example.com/v1' })).configured,
  ).toBe(false);
  expect(aiStatus(aiConfig({ AI_PROVIDER: 'ollama', AI_MODEL: 'model:cloud' })).configured).toBe(
    false,
  );
  vi.stubGlobal('fetch', async (url: string, request: RequestInit) => {
    expect(url).toBe('http://127.0.0.1:11434/v1/chat/completions');
    expect(new Headers(request.headers).has('authorization')).toBe(false);
    expect(JSON.stringify(request)).not.toContain('unused-secret');
    return payload([{ choices: [{ delta: { content: 'Local' }, finish_reason: 'stop' }] }]);
  });
  const output: AiStreamEvent[] = [];
  for await (const event of createAiProvider(config).stream(
    [{ role: 'user', content: 'Fixture' }],
    [],
    new AbortController().signal,
  ))
    output.push(event);
  expect(output).toEqual([
    { type: 'text_delta', delta: 'Local' },
    { type: 'finish', reason: 'stop' },
  ]);
});
