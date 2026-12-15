import fs from 'node:fs';
import path from 'node:path';
import {
  test as base,
  expect,
  type Locator,
  type Page,
  type Route,
  type TestInfo,
} from '@playwright/test';

const DEFAULT_SCREENSHOT_DIR =
  'C:/Users/congv/.gemini/antigravity/brain/582fb8bb-06a1-4ddd-adcb-c6f9b71dff04/mobile_e2e_screenshots';

export const SCREENSHOT_ROOT_DIR =
  process.env.E2E_SCREENSHOT_DIR ?? DEFAULT_SCREENSHOT_DIR;

export type E2EFixtureOptions = {
  skipThemeInit: boolean;
  allowHttpConsoleErrors: boolean;
};

const EXPECTED_HTTP_CONSOLE_RE =
  /^Failed to load resource: (?:the server responded with a status of (?:4\d\d|5\d\d)|net::ERR_(?:FAILED|ABORTED|INTERNET_DISCONNECTED))/i;

const RECOVERABLE_PROBE_RE = /status of 404/i;

export const test = base.extend<E2EFixtureOptions>({
  skipThemeInit: [false, { option: true }],
  allowHttpConsoleErrors: [true, { option: true }],
  page: async ({ page, skipThemeInit, allowHttpConsoleErrors }, use, testInfo) => {
    const jsConsoleErrors: string[] = [];
    const pageErrors: string[] = [];

    if (!skipThemeInit) {
      const themeMode = testInfo.project.name === 'mobile-dark' ? 'dark' : 'light';
      await page.addInitScript((mode) => {
        try {
          globalThis.localStorage?.setItem('filmlink.theme.preference.v1', mode);
        } catch {
          return;
        }
      }, themeMode);
    }

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    page.on('console', (msg) => {
      if (msg.type() !== 'error') {
        return;
      }
      const text = msg.text();
      if (allowHttpConsoleErrors && EXPECTED_HTTP_CONSOLE_RE.test(text)) {
        return;
      }
      if (RECOVERABLE_PROBE_RE.test(text)) {
        return;
      }
      jsConsoleErrors.push(text);
    });

    await use(page);

    expect(pageErrors, `Uncaught pageerror: ${pageErrors.join('; ')}`).toEqual([]);
    expect(jsConsoleErrors, `Console error: ${jsConsoleErrors.join('; ')}`).toEqual([]);
  },
});

export { expect };

export function getThemeFolder(testInfo: TestInfo): 'light' | 'dark' {
  return testInfo.project.name === 'mobile-dark' ? 'dark' : 'light';
}

function readPngDimensions(filePath: string): { readonly width: number; readonly height: number } {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24) {
    throw new Error(`Screenshot ${filePath} is truncated (${buf.length} bytes).`);
  }
  const signature = buf.subarray(0, 8).toString('hex');
  if (signature !== '89504e470d0a1a0a') {
    throw new Error(`Screenshot ${filePath} is not a valid PNG.`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

export async function captureShot(
  page: Page,
  testInfo: TestInfo,
  shotId: string,
  focusLocator?: Locator,
): Promise<string> {
  if (focusLocator) {
    await expect(focusLocator).toBeVisible();
    await focusLocator.scrollIntoViewIfNeeded();
  }
  const folder = path.join(SCREENSHOT_ROOT_DIR, getThemeFolder(testInfo));
  fs.mkdirSync(folder, { recursive: true });
  const filePath = path.join(folder, `${shotId}.png`);
  await page.screenshot({
    path: filePath,
    fullPage: false,
    animations: 'disabled',
  });
  const dims = readPngDimensions(filePath);
  expect(dims, `Expected 1080x2436 PNG for ${shotId}, got ${dims.width}x${dims.height}`).toEqual({
    width: 1080,
    height: 2436,
  });
  return filePath;
}

export function buildFakeJwt(
  sub: number,
  email: string,
  role: string,
  expiresInSeconds = 3600,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub,
      email,
      role,
      iat: nowSec,
      exp: nowSec + expiresInSeconds,
    }),
  ).toString('base64url');
  return `${header}.${payload}.e2e-sig`;
}

export async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function fulfillProblem(
  route: Route,
  status: number,
  errorCode: string,
  detail: string,
  extra: Readonly<Record<string, unknown>> = {},
): Promise<void> {
  await fulfillJson(
    route,
    {
      title: errorCode,
      status,
      detail,
      errorCode,
      ...extra,
    },
    status,
  );
}

export async function injectRoleSession(
  page: Page,
  role: 'PHOTOGRAPHY_EXPERT' | 'PHOTOGRAPHER',
  accountId = 999001,
  email = 'expert.e2e@filmlink.vn',
  fullName = 'Nguyễn Minh Chuyên Gia',
): Promise<void> {
  const token = buildFakeJwt(accountId, email, role);
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();
  const session = {
    accessToken: token,
    refreshToken: 'e2e-refresh-token',
    accountId,
    email,
    role,
    accessTokenExpiresAt: expiresAt,
  };
  await page.addInitScript((serialized) => {
    globalThis.localStorage?.setItem('filmlink.session.v1', serialized);
  }, JSON.stringify(session));

  await page.route('**/api/v1/notifications/unread-count', async (route) => {
    await fulfillJson(route, { count: 0 });
  });

  await page.route('**/api/v1/notifications*', async (route) => {
    await fulfillJson(route, {
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
    });
  });

  await page.route('**/api/v1/auth/refresh', async (route) => {
    await fulfillJson(route, {
      accessToken: token,
      refreshToken: 'e2e-refresh-token',
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
  });

  await page.route('**/api/v1/accounts/me', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    await fulfillJson(route, {
      id: accountId,
      email,
      fullName,
      phoneNumber: '0909000999',
      role,
      status: 'ACTIVE',
      emailVerifiedAt: '2026-10-01T08:00:00Z',
      createdAt: '2026-10-01T08:00:00Z',
    });
  });
}
