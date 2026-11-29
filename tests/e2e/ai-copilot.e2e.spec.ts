import { createServer } from 'node:http';
import { expect, test as base } from './workspace-fixture';

const test = base.extend({
  aiEnv: async ({}, use) => {
    const mock = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += String(chunk);
      const { messages } = JSON.parse(raw);
      if (
        req.url !== '/v1/chat/completions' ||
        req.headers.authorization !== 'Bearer fixture-key' ||
        (raw.includes('姓名') && !raw.includes('[CANDIDATE_NAME]'))
      ) {
        res.writeHead(400).end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const write = (delta: object, finish_reason: string | null = null) =>
        res.write('data: ' + JSON.stringify({ choices: [{ delta, finish_reason }] }) + '\n\n');
      if (messages.at(-1).role === 'tool') {
        write({ content: '提案已准备好。' }, 'stop');
      } else if (messages.at(-1).content.includes('拟订')) {
        write({ content: '正在拟订' });
        await new Promise((resolve) => setTimeout(resolve, 60));
        write({ content: '修改。' });
        const args = JSON.stringify({
          patch: { section: 'basics', op: 'patch', value: { name: 'Copilot 已采纳' } },
          rationale: '根据本次对话调整显示姓名',
        });
        write({
          tool_calls: [
            {
              index: 0,
              id: 'proposal',
              function: { name: 'propose_resume_patch', arguments: args.slice(0, 35) },
            },
          ],
        });
        write(
          { tool_calls: [{ index: 0, function: { arguments: args.slice(35) } }] },
          'tool_calls',
        );
      } else {
        write({ content: '工作区 B 已就绪。' }, 'stop');
      }
      res.end('data: [DONE]\n\n');
    });
    await new Promise<void>((resolve, reject) => {
      mock.once('error', reject);
      mock.listen(0, '127.0.0.1', resolve);
    });
    try {
      const address = mock.address();
      if (!address || typeof address === 'string') throw new Error('Expected mock loopback port');
      await use({
        AI_PROVIDER: 'openai-compatible',
        AI_MODEL: 'mock-model',
        AI_BASE_URL: 'http://127.0.0.1:' + address.port + '/v1',
        AI_API_KEY: 'fixture-key',
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        mock.close((error) => (error ? reject(error) : resolve())),
      );
    }
  },
});

test('[TC-AI-012/015] streams a proposal, applies it in Studio, and resets on user switch', async ({
  page,
  workspaceUrl,
}) => {
  const api = workspaceUrl + '/api/v1';
  for (const [id, displayName] of [
    ['copilot-a', '工作区 A'],
    ['copilot-b', '工作区 B'],
  ]) {
    expect((await page.request.post(api + '/users', { data: { id, displayName } })).status()).toBe(
      201,
    );
  }
  const draft = await page.request.post(api + '/resumes', {
    headers: { 'x-user-id': 'copilot-a' },
    data: { title: 'Copilot 验收', templateId: 'tech-modern-clean' },
  });
  expect(draft.ok()).toBe(true);
  await page.goto(workspaceUrl);
  await page.getByRole('button', { name: /工作区 A/ }).click();
  await page.goto(workspaceUrl + '/resumes/' + (await draft.json()).data.id + '/studio');
  await page.getByRole('button', { name: 'AI Copilot', exact: true }).click();
  const sidebar = page.getByRole('complementary', { name: 'AI Copilot' });
  await expect(sidebar.getByText('云端 · PII 已脱敏')).toBeVisible();
  await sidebar.getByRole('textbox', { name: '消息' }).fill('请为姓名拟订修改');
  await sidebar.getByRole('button', { name: '发送' }).click();
  await expect(sidebar.getByText('正在拟订修改。提案已准备好。')).toBeVisible();
  await expect(sidebar.locator('.diff-after')).toHaveText('Copilot 已采纳');
  const preview = page.frameLocator('iframe');
  await expect(preview.getByRole('heading', { name: '姓名' })).toBeVisible();
  await sidebar.getByRole('button', { name: '采纳' }).click();
  await expect(preview.getByRole('heading', { name: 'Copilot 已采纳' })).toBeVisible();
  await expect(sidebar.getByText('该提案已处理。')).toBeVisible();
  await page.locator('.user-menu summary').click();
  await page.getByRole('button', { name: '工作区 B', exact: true }).click();
  await expect(sidebar).toHaveCount(0);
  await page.getByRole('button', { name: 'AI Copilot', exact: true }).click();
  await expect(sidebar.getByText('云端 · PII 已脱敏')).toBeVisible();
  await expect(sidebar.getByText('请为姓名拟订修改')).toHaveCount(0);
  await expect(sidebar.getByText('该提案已处理。')).toHaveCount(0);
  await sidebar.getByRole('textbox', { name: '消息' }).fill('你好');
  await sidebar.getByRole('button', { name: '发送' }).click();
  await expect(sidebar.getByText('工作区 B 已就绪。')).toBeVisible();
});
