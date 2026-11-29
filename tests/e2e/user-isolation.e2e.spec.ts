import { expect, test } from './workspace-fixture';

test('[TC-E2E-002] switching local users resets unsaved form state', async ({
  page,
  workspaceUrl,
}) => {
  // Arrange
  for (const [id, displayName] of [
    ['workspace-a', '工作区 A'],
    ['workspace-b', '工作区 B'],
  ]) {
    const response = await page.request.post(`${workspaceUrl}/api/v1/users`, {
      data: { id, displayName },
    });
    expect(response.status()).toBe(201);
  }

  // Act
  await page.goto(workspaceUrl);
  await page.getByRole('button', { name: /工作区 A/ }).click();
  const name = page.getByRole('textbox', { name: '姓名' });
  await name.fill('A 的未保存姓名');
  await page.getByRole('link', { name: '模板广场' }).click();
  const discard = page.getByRole('dialog', { name: '有未保存的修改' });
  await discard.getByRole('button', { name: '取消' }).click();
  await expect(name).toHaveValue('A 的未保存姓名');

  await page.locator('.user-menu summary').click();
  await page.getByRole('button', { name: '工作区 B', exact: true }).click();
  await discard.getByRole('button', { name: '放弃修改并离开' }).click();
  await expect(name).toHaveValue('姓名');

  // Assert
  await page.locator('.user-menu summary').click();
  await page.getByRole('button', { name: '工作区 A', exact: true }).click();
  await expect(name).toHaveValue('姓名');
  await expect(page.getByText('A 的未保存姓名')).toHaveCount(0);
});
