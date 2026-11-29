export class ClientError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export function validUserId(id: string) {
  return (
    /^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/.test(id) &&
    !['system', 'registry', 'default', 'shared'].includes(id)
  );
}

export class ResumeClient {
  private activeUserId?: string;
  private readonly origin: string;

  constructor(url: string, userId?: string) {
    const endpoint = new URL(url);
    if (
      !['http:', 'https:'].includes(endpoint.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
      endpoint.username ||
      endpoint.password
    )
      throw new ClientError('INVALID_API_URL');
    this.origin = endpoint.origin;
    if (userId !== undefined && !validUserId(userId)) throw new ClientError('INVALID_USER_ID');
    this.activeUserId = userId;
  }

  get userId() {
    if (!this.activeUserId) throw new ClientError('MCP_USER_CONTEXT_REQUIRED');
    return this.activeUserId;
  }

  async switchUser(id: string) {
    if (!validUserId(id)) throw new ClientError('INVALID_USER_ID');
    const users = (await this.request('/users', { scoped: false })) as { id: string }[];
    if (!users.some((user) => user.id === id)) throw new ClientError('USER_NOT_FOUND');
    const previousUserId = this.activeUserId ?? null;
    this.activeUserId = id;
    return { previousUserId, activeUserId: id };
  }

  async request(
    path: string,
    options: { scoped?: boolean; body?: unknown; method?: string; binary?: boolean } = {},
  ) {
    const headers = new Headers();
    if (options.scoped !== false) headers.set('X-User-Id', this.userId);
    const multipart = options.body instanceof FormData ? options.body : undefined;
    if (options.body !== undefined && !multipart) headers.set('Content-Type', 'application/json');
    let response: Response;
    try {
      response = await fetch(this.origin + '/api/v1' + path, {
        method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
        headers,
        body: multipart ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
        redirect: 'error',
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      throw new ClientError('SERVER_UNREACHABLE');
    }
    if (options.binary && response.ok) return Buffer.from(await response.arrayBuffer());
    const result = (await response.json().catch(() => null)) as {
      ok?: boolean;
      data?: unknown;
      error?: { code?: string };
    } | null;
    if (!response.ok || result?.ok !== true)
      throw new ClientError(result?.error?.code ?? 'INVALID_SERVER_RESPONSE');
    return result.data as unknown;
  }
}
