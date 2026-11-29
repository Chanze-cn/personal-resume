import { afterEach, expect, it, vi } from 'vitest';
import { api, binary } from './api';

afterEach(() => vi.unstubAllGlobals());

it('includes the active workspace ID on JSON and file requests', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true, data: { revision: 3 } }))
    .mockResolvedValueOnce(new Response(new Blob(['pdf'])));
  vi.stubGlobal('fetch', fetchMock);
  expect(await api('/profile', 'alice')).toEqual({ revision: 3 });
  expect(await (await binary('/resumes/example/export/pdf', 'bobby', 'POST', {})).text()).toBe(
    'pdf',
  );
  expect(fetchMock.mock.calls[0]?.[1].headers.get('X-User-Id')).toBe('alice');
  expect(fetchMock.mock.calls[1]?.[1].headers.get('X-User-Id')).toBe('bobby');
});

it('exposes the path of invalid protocol fields', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            details: [{ path: ['basics', 'name'], message: 'Required' }],
          },
        },
        { status: 400 },
      ),
    ),
  );
  await expect(api('/profile', 'alice', 'PUT', {})).rejects.toThrow('basics.name · Required');
});
