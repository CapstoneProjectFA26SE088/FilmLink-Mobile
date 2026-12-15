import fs from 'node:fs';
import path from 'node:path';
import { expect, test as setup } from '@playwright/test';

const AUTH_FILE = path.join('e2e', '.auth', 'photographer.auth-state.json');

setup('authenticate photographer once for mobile E2E', async ({ page }) => {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'Missing E2E_USER_EMAIL or E2E_USER_PASSWORD env vars for Playwright setup.',
    );
  }

  await page.goto('/login');
  await expect(page.getByTestId('auth.login.screen')).toBeVisible();

  await page.getByTestId('auth.login.email').fill(email);
  await page.getByTestId('auth.login.password').fill(password);
  await page.getByTestId('auth.login.submit').click();

  await expect(page.getByTestId('home.screen')).toBeVisible({ timeout: 20_000 });

  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  await page.context().storageState({ path: AUTH_FILE });
});
