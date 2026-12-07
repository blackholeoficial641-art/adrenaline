import { test, expect } from '@playwright/test';

test('a página inicial do Adrenaline carrega', async ({ page }) => {
  const response = await page.goto('http://127.0.0.1:5173/');

  expect(response?.status()).toBe(200);
  await expect(page.locator('body')).toContainText(
    /Adrenaline|Encontre o seu esporte/i
  );
});