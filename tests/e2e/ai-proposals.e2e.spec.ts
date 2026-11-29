import { expect, test } from './workspace-fixture';

test('[TC-AI-009/010] approves a proposal in Studio and protects intervening edits', async ({
  page,
  request,
  workspaceUrl,
}) => {
  await page.goto(workspaceUrl);
  await page.getByRole('textbox', { name: '显示名称' }).fill('提案验收');
  await page.getByRole('button', { name: '创建工作区' }).click();
  await expect(page.getByRole('textbox', { name: '姓名' })).toBeVisible();
  const userId = await page.evaluate(() => localStorage.getItem('activeUserId'));
  const headers = { 'x-user-id': userId! };
  const api = (path: string) => workspaceUrl + '/api/v1' + path;
  const draftResponse = await request.post(api('/resumes'), {
    headers,
    data: { title: '提案工作副本', templateId: 'tech-modern-clean' },
  });
  expect(draftResponse.ok()).toBe(true);
  const { data: draft } = await draftResponse.json();
  const propose = async (name: string) => {
    const response = await request.post(api('/proposals'), {
      headers,
      data: {
        targetType: 'resume',
        targetId: draft.id,
        rationale: '调整姓名字段',
        patch: { section: 'basics', op: 'patch', value: { name } },
      },
    });
    expect(response.status()).toBe(201);
    return (await response.json()).data;
  };
  const pending = await propose('采纳后的姓名');
  const path = '/resumes/' + draft.id;
  await page.goto(workspaceUrl + path + '/studio');
  const preview = page.frameLocator('iframe');
  await expect(
    preview.getByRole('heading', { name: draft.data.basics.name, exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: '待审提案 (1)' }).click();
  const dialog = page.getByRole('dialog', { name: '待审提案' });
  await expect(dialog.getByText('调整姓名字段')).toBeVisible();
  await expect(dialog.locator('.diff-after')).toHaveText('采纳后的姓名');
  await dialog.getByRole('button', { name: '采纳' }).click();
  await expect(dialog.getByText('暂无待审提案。')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview.getByRole('heading', { name: '采纳后的姓名' })).toBeVisible();
  const resolved = await request.get(api('/proposals?status=applied'), { headers });
  expect((await resolved.json()).data).toMatchObject([{ id: pending.id, status: 'applied' }]);
  const duplicate = await request.post(api('/proposals/' + pending.id + '/apply'), { headers });
  expect(duplicate.status()).toBe(409);
  await propose('过期提案姓名');
  await page.reload();
  await page.getByRole('textbox', { name: '姓名' }).fill('手工更新姓名');
  await page.getByRole('button', { name: '保存草稿' }).click();
  await expect(preview.getByRole('heading', { name: '手工更新姓名' })).toBeVisible();
  await page.getByRole('button', { name: '待审提案 (1)' }).click();
  await dialog.getByRole('button', { name: '采纳' }).click();
  await expect(dialog.getByText('草稿已更新，此提案已过期。')).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await (await request.get(api(path), { headers })).json()).data.data.basics.name).toBe(
    '手工更新姓名',
  );
});
