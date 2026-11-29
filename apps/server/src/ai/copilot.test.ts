import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { CopilotEvent } from './copilot.js';
import type { AiMessage, AiProvider, AiTool } from './provider.js';

const cloud = {
  AI_PROVIDER: 'openai-compatible',
  AI_MODEL: 'mock',
  AI_API_KEY: 'private-test-key',
};
const actor = 'test-copilot';
const headers = { 'x-user-id': actor };
const base = '/api/v1';
const decoded = (text: string) =>
  text
    .trim()
    .split('\n\n')
    .map((entry) => {
      const [event, data] = entry.split('\n');
      return { event: event!.slice(7), data: JSON.parse(data!.slice(6)) } as CopilotEvent;
    });

async function fixture(
  provider: AiProvider,
  run: (app: Awaited<ReturnType<typeof createApp>>, draftId: string) => Promise<void>,
  env: NodeJS.ProcessEnv = cloud,
) {
  const dir = await mkdtemp(join(tmpdir(), 'copilot-test-'));
  const app = await createApp({ dataDir: dir, ai: { provider, env } });
  try {
    const created = await app.inject({
      method: 'POST',
      url: base + '/users',
      payload: { id: actor, displayName: 'Fixture' },
    });
    expect(created.statusCode).toBe(201);
    const profile = (await app.inject({ url: base + '/profile', headers })).json().data;
    const updated = await app.inject({
      method: 'PUT',
      url: base + '/profile',
      headers,
      payload: {
        data: {
          ...profile.data,
          basics: {
            name: 'Private Candidate',
            phone: '861234567890',
            email: 'private@example.test',
          },
        },
      },
    });
    expect(updated.statusCode, updated.body).toBe(200);
    const draft = await app.inject({
      method: 'POST',
      url: base + '/resumes',
      headers,
      payload: { title: 'Fixture', templateId: 'tech-modern-clean' },
    });
    expect(draft.statusCode, draft.body).toBe(200);
    await run(app, draft.json().data.id);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
}

it('TC-AI-012 redacts provider messages and tool results, restores text, and proposes changes', async () => {
  const upstream: string[] = [];
  const provider: AiProvider = {
    async *stream(messages) {
      upstream.push(JSON.stringify(messages));
      if (upstream.length === 1) {
        yield { type: 'tool_call', id: 'read', name: 'get_resume', arguments: {} };
      } else if (upstream.length === 2) {
        yield {
          type: 'tool_call',
          id: 'propose',
          name: 'propose_resume_patch',
          arguments: {
            patch: {
              section: 'summary',
              op: 'patch',
              value: { content: 'About [CANDIDATE_NAME]' },
            },
            rationale: 'Description for [CANDIDATE_NAME]',
          },
        };
      } else {
        for (const delta of ['Hello [CAN', 'DIDATE_', 'NAME] ([EMAIL_', '1])'])
          yield { type: 'text_delta', delta };
      }
      yield { type: 'finish', reason: 'stop' };
    },
  };
  await fixture(provider, async (app, resumeId) => {
    const status = await app.inject({ url: base + '/ai/status', headers });
    expect(status.json().data).toEqual({
      configured: true,
      provider: 'openai-compatible',
      model: 'mock',
      localOffline: false,
      piiRedaction: true,
    });
    expect(status.body).not.toContain(cloud.AI_API_KEY);
    const request = await app.inject({
      method: 'POST',
      url: base + '/ai/chat',
      headers,
      payload: {
        contextType: 'resume',
        resumeId,
        messages: [
          { role: 'user', content: 'Private Candidate 861234567890 private@example.test' },
        ],
      },
    });
    expect(request.statusCode, request.body).toBe(200);
    expect(request.headers['content-type']).toContain('text/event-stream');
    const events = decoded(request.body);
    expect(upstream).toHaveLength(3);
    for (const value of ['Private Candidate', '861234567890', 'private@example.test'])
      expect(upstream.join('')).not.toContain(value);
    expect(upstream.join('')).toContain('[CANDIDATE_NAME]');
    expect(
      events.flatMap((event) => (event.event === 'text_delta' ? event.data.delta : [])).join(''),
    ).toBe('Hello Private Candidate (private@example.test)');
    expect(events.find((event) => event.event === 'proposal_created')?.data).toMatchObject({
      targetType: 'resume',
      targetId: resumeId,
      rationale: 'Description for Private Candidate',
      diffCount: 1,
    });
    const draft = await app.inject({ url: base + '/resumes/' + resumeId, headers });
    expect(draft.json().data.data.summary.content).toBe('');
    const proposals = await app.inject({ url: base + '/proposals?status=pending', headers });
    expect(proposals.json().data[0].diff[0].after).toBe('About Private Candidate');
  });
});

it('TC-AI-013 isolates the read-only agent and caps tool calls', async () => {
  const calls: { history: AiMessage[]; tools: AiTool[] }[] = [];
  const provider: AiProvider = {
    async *stream(messages, tools) {
      calls.push({ history: structuredClone(messages), tools });
      if (calls.length === 1)
        yield {
          type: 'tool_call',
          id: 'review',
          name: 'invoke_readonly_subagent',
          arguments: { agent: 'red-team-reviewer' },
        };
      else
        yield {
          type: 'tool_call',
          id: 'unauthorized',
          name: 'propose_resume_patch',
          arguments: { patch: { section: 'basics', op: 'patch', value: { name: 'Unauthorized' } } },
        };
      yield { type: 'finish', reason: 'tool_calls' };
    },
  };
  await fixture(
    provider,
    async (app, resumeId) => {
      const response = await app.inject({
        method: 'POST',
        url: base + '/ai/chat',
        headers,
        payload: {
          contextType: 'resume',
          resumeId,
          messages: [{ role: 'user', content: 'MAIN-HISTORY-SECRET: please review' }],
        },
      });
      expect(response.statusCode).toBe(200);
      expect(calls).toHaveLength(3);
      expect(JSON.stringify(calls[1]?.history)).not.toContain('MAIN-HISTORY-SECRET');
      expect(calls[1]?.tools.map(({ name }) => name)).toEqual([
        'get_resume',
        'inspect_layout_metrics',
      ]);
      expect(calls[2]?.history.at(-1)?.content).toContain('AI_TOOL_NOT_AVAILABLE');
      const events = decoded(response.body);
      expect(
        events.filter(({ event }) => event.startsWith('subagent')).map(({ event }) => event),
      ).toEqual(['subagent_start', 'subagent_done']);
      expect(events.at(-1)).toEqual({ event: 'done', data: { stepsUsed: 3 } });
      const list = await app.inject({ url: base + '/proposals', headers });
      expect(list.json().data).toEqual([]);
    },
    { ...cloud, AI_MAX_STEPS: '3' },
  );
});

it('aborts the active model request when the SSE browser connection closes', async () => {
  let started!: () => void;
  let canceled!: () => void;
  const providerStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  const providerCanceled = new Promise<void>((resolve) => {
    canceled = resolve;
  });
  const provider: AiProvider = {
    async *stream(_messages, _tools, signal) {
      started();
      if (!signal.aborted)
        await new Promise<void>((resolve) =>
          signal.addEventListener('abort', () => resolve(), { once: true }),
        );
      canceled();
    },
  };
  await fixture(provider, async (app, resumeId) => {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const controller = new AbortController();
    try {
      const response = await fetch(address + base + '/ai/chat', {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contextType: 'resume',
          resumeId,
          messages: [{ role: 'user', content: 'Wait' }],
        }),
      });
      expect(response.status).toBe(200);
      await providerStarted;
      controller.abort();
      await providerCanceled;
    } finally {
      controller.abort();
    }
  });
});

const ollamaUrl = process.env.PERSONAL_RESUME_TEST_OLLAMA_URL;
it.skipIf(!ollamaUrl)(
  'TC-AI-014 produces a pending proposal with a real local Ollama model',
  async () => {
    const { aiConfig, createAiProvider } = await import('./provider.js');
    const env = {
      AI_PROVIDER: 'ollama',
      AI_BASE_URL: ollamaUrl,
      AI_MODEL: process.env.PERSONAL_RESUME_TEST_OLLAMA_MODEL,
      AI_API_KEY: 'unused-local-test-key',
      AI_REQUEST_TIMEOUT_MS: '90000',
    };
    const provider = createAiProvider(aiConfig(env));
    await fixture(
      provider,
      async (app, resumeId) => {
        const response = await app.inject({
          method: 'POST',
          url: base + '/ai/chat',
          headers,
          payload: {
            contextType: 'resume',
            resumeId,
            messages: [
              {
                role: 'user',
                content:
                  'Call the propose_resume_patch tool now. Pass patch={"section":"basics","op":"patch","value":{"name":"Local Candidate"}} and rationale="Local dry-run". Do not call other tools. After the tool result, answer briefly.',
              },
            ],
          },
        });
        expect(response.statusCode, response.body).toBe(200);
        const events = decoded(response.body);
        expect(events[0]).toMatchObject({
          event: 'session_meta',
          data: { localOffline: true, provider: 'ollama' },
        });
        expect(
          events.some(({ event }) => event === 'proposal_created'),
          response.body,
        ).toBe(true);
        expect(
          events.some(({ event }) => event === 'text_delta'),
          response.body,
        ).toBe(true);
        expect(events.at(-1)?.event).toBe('done');
        const proposals = await app.inject({ url: base + '/proposals?status=pending', headers });
        expect(proposals.json().data).toMatchObject([{ targetId: resumeId, status: 'pending' }]);
        const status = await app.inject({ url: base + '/ai/status', headers });
        expect(status.body).not.toContain('unused-local-test-key');
      },
      env,
    );
  },
  120_000,
);
