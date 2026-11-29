import { readFile } from 'node:fs/promises';
import { expect, test } from './workspace-fixture';

test('[TC-E2E-001] create, edit, publish, compare and export a resume', async ({
  page,
  workspaceUrl,
}) => {
  // Arrange
  await page.goto(workspaceUrl);
  await page.getByRole('textbox', { name: '显示名称' }).fill('验收用户');
  await page.getByRole('button', { name: '创建工作区' }).click();
  await page.getByRole('textbox', { name: '姓名' }).fill('测试简历姓名');
  await page.keyboard.press('Control+s');
  await expect(page.getByText('资料版本 2')).toBeVisible();

  // Act
  await page.getByRole('link', { name: '模板广场' }).click();
  await expect(page.locator('.template-card')).toHaveCount(6);
  await page.locator('.tag-filter summary').filter({ hasText: '岗位方向' }).click();
  await page.getByRole('checkbox', { name: '后端 / 架构研发' }).check();
  await expect(page.locator('.template-card')).toHaveCount(3);
  await page.getByRole('link', { name: '我的简历' }).click();
  await page.getByRole('button', { name: '新建简历' }).click();
  const create = page.getByRole('dialog', { name: '新建简历' });
  await create.getByRole('textbox', { name: '简历名称' }).fill('研发岗位');
  await create.getByRole('button', { name: '创建简历' }).click();
  const preview = page.frameLocator('iframe');
  await expect(preview.getByRole('heading', { name: '测试简历姓名' })).toBeVisible();
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-same-origin allow-modals');

  await page.getByRole('button', { name: '语言与页面' }).click();
  await page.getByRole('checkbox', { name: '页码', exact: true }).check();
  await page.getByRole('button', { name: '保存草稿' }).click();
  await expect(page.getByRole('status').filter({ hasText: '草稿已保存' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: '语言与页面' }).click();
  await expect(page.getByRole('checkbox', { name: '页码', exact: true })).toBeChecked();

  await page.getByRole('button', { name: '发布版本', exact: true }).click();
  const release = page.getByRole('dialog', { name: '发布版本' });
  await release.getByRole('textbox', { name: '版本标签' }).fill('初稿');
  await release.getByRole('button', { name: '确认发布' }).click();
  await expect(release).toBeHidden();
  await page.getByRole('button', { name: '内容微调' }).click();
  await page.getByRole('textbox', { name: '姓名' }).fill('测试简历姓名第二版');
  await page.getByRole('button', { name: '发布版本', exact: true }).click();
  await release.getByRole('textbox', { name: '版本标签' }).fill('第二版');
  await release.getByRole('button', { name: '确认发布' }).click();
  await expect(release).toBeHidden();
  await page.getByRole('link', { name: '版本历史' }).click();
  await page.getByLabel('对比版本').selectOption({ label: 'v1 · 初稿' });

  // Assert
  await expect(page.getByRole('heading', { name: '基本信息 · 姓名' })).toBeVisible();
  await expect(page.locator('.diff-before')).toHaveText('测试简历姓名');
  await expect(page.locator('.diff-after')).toHaveText('测试简历姓名第二版');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出 PDF', exact: true }).click();
  const pdf = await (await downloaded).path();
  expect(pdf).toBeTruthy();
  expect((await readFile(pdf!)).subarray(0, 5).toString()).toBe('%PDF-');
});

test('[TC-TPL-E2E-001] invalid template source is marked in CodeMirror', async ({
  page,
  workspaceUrl,
}) => {
  await page.goto(workspaceUrl);
  await page.getByRole('textbox', { name: '显示名称' }).fill('模板验收');
  await page.getByRole('button', { name: '创建工作区' }).click();
  await page.getByRole('link', { name: '模板广场' }).click();
  await page.getByRole('button', { name: '新建模板' }).click();
  await page.getByRole('button', { name: '创建 HTML 模板' }).click();
  await page.getByRole('button', { name: '代码', exact: true }).click();

  await page.locator('.cm-content').first().fill('{"protocolVersion":"1.0"}');

  await expect(page.getByRole('button', { name: '保存模板' })).toBeDisabled();
  await expect(page.locator('.cm-lintRange-error').first()).toBeVisible();
  await expect(page.frameLocator('iframe').getByRole('heading', { name: '林知远' })).toBeVisible();
  await page
    .getByRole('navigation', { name: '主导航' })
    .getByRole('link', { name: '模板广场' })
    .click();
  const discard = page.getByRole('dialog', { name: '有未保存的修改' });
  await discard.getByRole('button', { name: '放弃修改并离开' }).click();
  await expect(page.getByRole('heading', { name: '模板广场' })).toBeVisible();
});

test('[TC-RSM-E2E-001] mobile editor keeps changes across layout and preview switches', async ({
  page,
  workspaceUrl,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 });
  const setup = await page.request.post(`${workspaceUrl}/api/v1/users`, {
    data: { id: 'mobile-workspace', displayName: '移动端工作区', seedDemoProfile: true },
  });
  expect(setup.status()).toBe(201);
  await page.goto(workspaceUrl);
  await page.getByRole('button', { name: /移动端工作区/ }).click();
  await page.getByRole('link', { name: '模板广场' }).click();
  await expect(page.locator('.template-card')).toHaveCount(6);

  // Act
  const preset = page.locator('.template-card').filter({ hasText: '极客清朗单栏' });
  await preset.getByRole('button', { name: '使用模板', exact: true }).click();
  const create = page.getByRole('dialog', { name: '新建简历' });
  await expect(create.getByText('极客清朗单栏')).toBeVisible();
  await create.getByRole('textbox', { name: '简历名称' }).fill('移动端验证简历');
  await create.getByRole('button', { name: '创建简历' }).click();
  await page.getByRole('textbox', { name: '姓名' }).fill('移动端修改');
  await page.getByRole('button', { name: '更换模板' }).click();
  await page.getByRole('button', { name: '专业深色侧栏双栏', exact: true }).click();
  await page.getByRole('button', { name: '预览', exact: true }).click();

  // Assert
  await expect(
    page.frameLocator('iframe').getByRole('heading', { name: '移动端修改' }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  await expect(page.getByRole('button', { name: '专业深色侧栏双栏', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '保存草稿' }).click();
  await expect(page.getByRole('status').filter({ hasText: '草稿已保存' })).toBeVisible();
  await page.getByRole('button', { name: '切换到英文界面' }).click();
  await expect(page.getByRole('button', { name: 'Export PDF' })).toBeVisible();
});
