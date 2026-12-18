import {
  captureShot,
  expect,
  fulfillJson,
  fulfillProblem,
  injectRoleSession,
  test,
} from '../support/fixtures';
import {
  buildPageResponse,
  MOCK_LAB_SUMMARIES,
  MOCK_NOTIFICATIONS,
  TINY_PNG_DATA_URI,
} from '../support/mock-payloads';

test.describe('Home, Profile & Notifications (SCR-06, SCR-18, SCR-19)', () => {
  test('SCR-06: HomeScreen live staging render, empty labs, and API error states', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await expect(page.getByTestId('home.screen')).toBeVisible();
    await expect(page.getByTestId('home.loading')).toBeHidden({ timeout: 15_000 });
    await expect(page.getByTestId('home.open-upgrade')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-06-BASE');

    await page.route('**/api/v1/public/film-labs*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });
    await page.goto('/');
    await expect(page.getByTestId('home.screen')).toBeVisible();
    await expect(page.getByTestId('home.loading')).toBeHidden();
    await captureShot(page, testInfo, 'SCR-06-EMPTY-LABS');
    await page.unroute('**/api/v1/public/film-labs*');

    await page.route('**/api/v1/public/film-labs*', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Máy chủ Film Lab tạm thời gián đoạn.');
    });
    await page.goto('/');
    await expect(page.getByTestId('home.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-06-ERR-API', page.getByTestId('home.error'));
  });

  test('SCR-06-EXPERT-ROLE & SCR-18-EXPERT-ROLE: PHOTOGRAPHY_EXPERT role hides upgrade CTAs', async ({
    page,
  }, testInfo) => {
    await injectRoleSession(page, 'PHOTOGRAPHY_EXPERT');
    await page.route('**/api/v1/public/film-labs*', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES));
    });
    await page.route('**/api/v1/orders*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });

    await page.goto('/');
    await expect(page.getByTestId('home.open-expert')).toBeVisible();
    await expect(page.getByTestId('home.open-upgrade')).toBeHidden();
    await captureShot(page, testInfo, 'SCR-06-EXPERT-ROLE', page.getByTestId('home.open-expert'));

    await page.goto('/profile');
    await expect(page.getByTestId('profile.screen')).toBeVisible();
    await expect(page.getByTestId('profile.open-upgrade')).toBeHidden();
    await captureShot(page, testInfo, 'SCR-18-EXPERT-ROLE');
  });

  test('SCR-18: ProfileScreen live data, personal info validation, password mismatch, and theme UI', async ({
    page,
  }, testInfo) => {
    await page.goto('/profile');
    await expect(page.getByTestId('profile.screen')).toBeVisible();
    const baseShotId =
      testInfo.project.name === 'mobile-dark' ? 'SCR-18-BASE-DARK' : 'SCR-18-BASE-LIGHT';
    await captureShot(page, testInfo, baseShotId);

    await page.getByTestId('profile.personal-info.toggle').click();
    await expect(page.getByTestId('profile.name')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-18-PERSONAL-OPEN', page.getByTestId('profile.save'));

    await page.getByTestId('profile.phone').fill('123');
    await page.getByTestId('profile.save').click();
    const phoneErr = page.getByText(/Số điện thoại Việt Nam cần bắt đầu/);
    await expect(phoneErr).toBeVisible();
    await captureShot(page, testInfo, 'SCR-18-PERSONAL-ERR-PHONE', page.getByTestId('profile.phone'));

    await page.getByTestId('profile.password.toggle').click();
    await expect(page.getByTestId('profile.password.old')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-PASSWORD-OPEN',
      page.getByTestId('profile.password.submit'),
    );

    await page.getByTestId('profile.password.old').fill('OldPass123@');
    await page.getByTestId('profile.password.new').fill('NewPass123@');
    await page.getByTestId('profile.password.confirm').fill('Mismatch123@');
    await page.getByTestId('profile.password.submit').click();
    await expect(page.getByTestId('profile.password.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-PASSWORD-ERR-MISMATCH',
      page.getByTestId('profile.password.error'),
    );
  });

  test('SCR-18-AVATAR-NOTIF: ProfileScreen avatar preview/remove and notification toggles + rollback', async ({
    page,
  }, testInfo) => {
    const accountPayload = {
      id: 101,
      email: 'photographer@filmlink.vn',
      fullName: 'Minh Khôi Analog',
      phoneNumber: '0908123456',
      avatarBlobKey: 'avatar/101.png',
      role: 'PHOTOGRAPHER',
      status: 'ACTIVE',
      emailVerifiedAt: '2026-11-01T00:00:00Z',
      createdAt: '2026-10-01T00:00:00Z',
      mustChangePassword: false,
      avatarUrl: TINY_PNG_DATA_URI,
      inAppNotificationEnabled: true,
      emailNotificationEnabled: false,
      pushNotificationEnabled: true,
    };

    await page.route('**/api/v1/accounts/me', async (route) => {
      const method = route.request().method();
      if (method === 'GET') {
        await fulfillJson(route, accountPayload);
        return;
      }
      if (method === 'PUT') {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        if (body?.pushNotificationEnabled === false) {
          await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Lưu tùy chọn thất bại tạm thời.');
          return;
        }
        await fulfillJson(route, {
          ...accountPayload,
          inAppNotificationEnabled: body?.inAppNotificationEnabled ?? true,
          emailNotificationEnabled: body?.emailNotificationEnabled ?? true,
          pushNotificationEnabled: body?.pushNotificationEnabled ?? true,
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/api/v1/accounts/me/avatar', async (route) => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({ status: 204, body: '' });
        return;
      }
      await fulfillJson(route, accountPayload);
    });

    await page.goto('/profile');
    await expect(page.getByTestId('profile.avatar.image')).toBeVisible();
    await expect(page.getByTestId('profile.avatar.remove')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-AVATAR-AND-NOTIFS',
      page.getByTestId('profile.avatar.image'),
    );

    await page.getByTestId('profile.notif.push').click();
    await page.getByTestId('profile.notif.save').click();
    await expect(page.getByTestId('profile.notif.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-NOTIF-ERR',
      page.getByTestId('profile.notif.error'),
    );

    await page.getByTestId('profile.notif.email').click();
    await page.getByTestId('profile.notif.save').click();
    await expect(page.getByTestId('profile.notif.notice')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-NOTIF-SAVED',
      page.getByTestId('profile.notif.notice'),
    );

    await page.getByTestId('profile.avatar.remove').click();
    await expect(page.getByTestId('profile.avatar.fallback')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-18-AVATAR-REMOVED',
      page.getByTestId('profile.avatar.fallback'),
    );
  });

  test('SCR-19: NotificationsScreen list, unread filter, empty state, load error, and mark-all error', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/notifications?*', async (route) => {
      const url = new URL(route.request().url());
      const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
      const items = unreadOnly
        ? MOCK_NOTIFICATIONS.filter((item) => !item.read)
        : MOCK_NOTIFICATIONS;
      await fulfillJson(route, buildPageResponse(items));
    });
    await page.route('**/api/v1/notifications', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_NOTIFICATIONS));
    });
    await page.route('**/api/v1/notifications/read-all', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Không thể đánh dấu đã đọc toàn bộ lúc này.');
    });

    await page.goto('/notifications');
    await expect(page.getByTestId('notifications.screen')).toBeVisible();
    await expect(page.getByTestId('notifications.item.301')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-19-BASE');

    await page.getByTestId('notifications.mark-all').click();
    await expect(page.getByTestId('notifications.action-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-19-ERR-ACTION',
      page.getByTestId('notifications.action-error'),
    );

    await page.getByTestId('notifications.filter.unread').click();
    await expect(page.getByTestId('notifications.item.301')).toBeVisible();
    await expect(page.getByTestId('notifications.item.302')).toBeHidden();
    await captureShot(page, testInfo, 'SCR-19-FILTER-UNREAD');

    await page.unroute('**/api/v1/notifications?*');
    await page.unroute('**/api/v1/notifications');
    await page.route('**/api/v1/notifications*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });
    await page.goto('/notifications');
    await expect(page.getByTestId('notifications.empty')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-19-EMPTY');
    await page.unroute('**/api/v1/notifications*');

    await page.route('**/api/v1/notifications*', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Lỗi tải hộp thư thông báo.');
    });
    await page.goto('/notifications');
    await expect(page.getByTestId('notifications.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-19-ERR-API', page.getByTestId('notifications.error'));
  });
});

test.describe('Profile Theme Persistence', () => {
  test.use({ skipThemeInit: true });

  test('SCR-18-THEME-PERSIST: Profile theme toggle persists across reload in localStorage', async ({
    page,
  }) => {
    await page.goto('/profile');
    await expect(page.getByTestId('profile.screen')).toBeVisible();

    await page.getByTestId('profile.theme.dark').click();
    await expect
      .poll(() =>
        page.evaluate(() => globalThis.localStorage?.getItem('filmlink.theme.preference.v1')),
      )
      .toBe('dark');

    await page.reload();
    await expect(page.getByTestId('profile.screen')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => globalThis.localStorage?.getItem('filmlink.theme.preference.v1')),
      )
      .toBe('dark');
  });
});
