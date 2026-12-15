import { buildFakeJwt, captureShot, expect, fulfillJson, fulfillProblem, test } from '../support/fixtures';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Auth & Root Guard Screens (SCR-01..SCR-05)', () => {
  test('APP-01 & SCR-01: unauthenticated root guard + LoginScreen validation, notices, and route-mocked errors', async ({
    page,
  }, testInfo) => {
    await page.goto('/orders');
    await expect(page.getByTestId('auth.login.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-01-AUTH-GUARD-REDIRECT');

    await page.goto('/login');
    await expect(page.getByTestId('auth.login.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-01-BASE');

    await page.getByTestId('auth.login.email').fill('invalid-email');
    await page.getByTestId('auth.login.password').fill('123');
    await page.getByTestId('auth.login.submit').click();
    await expect(page.getByTestId('auth.login.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-01-ERR-VALIDATION', page.getByTestId('auth.login.error'));

    await page.getByTestId('auth.login.google').click();
    await expect(page.getByTestId('auth.login.notice')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-01-SOCIAL-NOTICE', page.getByTestId('auth.login.notice'));

    await page.route('**/api/v1/auth/login', async (route) => {
      await fulfillJson(route, {
        accessToken: buildFakeJwt(55, 'lab@filmlink.vn', 'FILM_LAB_OWNER'),
        refreshToken: 'ref-lab',
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    });
    await page.getByTestId('auth.login.email').fill('lab@filmlink.vn');
    await page.getByTestId('auth.login.password').fill('FilmLink123@');
    await page.getByTestId('auth.login.submit').click();
    await expect(page.getByTestId('auth.login.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-01-ERR-ROLE-BLOCKED', page.getByTestId('auth.login.error'));
    await page.unroute('**/api/v1/auth/login');

    await page.route('**/api/v1/auth/login', async (route) => {
      await fulfillProblem(route, 403, 'ACCOUNT_NOT_VERIFIED', 'Tài khoản chưa xác thực email.');
    });
    await page.getByTestId('auth.login.submit').click();
    await expect(page.getByTestId('auth.login.unverified-prompt')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-01-ERR-UNVERIFIED',
      page.getByTestId('auth.login.unverified-prompt'),
    );
    await page.unroute('**/api/v1/auth/login');

    await page.route('**/api/v1/auth/login', async (route) => {
      await fulfillProblem(
        route,
        423,
        'ACCOUNT_TEMPORARILY_LOCKED',
        'Tài khoản bị khóa tạm thời trong 900 giây.',
        { retryAfterSeconds: 900 },
      );
    });
    await page.getByTestId('auth.login.submit').click();
    await expect(page.getByTestId('auth.login.lock-countdown')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-01-ERR-LOCKED',
      page.getByTestId('auth.login.lock-countdown'),
    );
  });

  test('SCR-02: RegisterScreen base, terms validation, social notice, and route-mocked 400 validation', async ({
    page,
  }, testInfo) => {
    await page.goto('/register');
    await expect(page.getByTestId('auth.register.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-02-BASE');

    await page.getByTestId('auth.register.google').click();
    await expect(page.getByTestId('auth.register.notice')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-02-SOCIAL-NOTICE', page.getByTestId('auth.register.notice'));

    await page.getByTestId('auth.register.name').fill('Nguyen Van A');
    await page.getByTestId('auth.register.email').fill('newuser@filmlink.vn');
    await page.getByTestId('auth.register.password').fill('FilmLink123@');
    await page.getByTestId('auth.register.terms').click();
    await page.getByTestId('auth.register.submit').click();
    await expect(page.getByTestId('auth.register.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-02-ERR-VALIDATION', page.getByTestId('auth.register.error'));

    await page.getByTestId('auth.register.terms').click();
    await page.route('**/api/v1/auth/register', async (route) => {
      await fulfillProblem(route, 400, 'VALIDATION_ERROR', 'Dữ liệu đăng ký không hợp lệ.', {
        errors: [{ field: 'email', message: 'Email đã tồn tại trong hệ thống.' }],
      });
    });
    await page.getByTestId('auth.register.submit').click();
    await expect(page.getByTestId('auth.register.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-02-ERR-API-400', page.getByTestId('auth.register.error'));
  });

  test('SCR-03: VerifyOtpScreen email/reset variants, support notices, invalid OTP, max attempts, and expiry', async ({
    page,
  }, testInfo) => {
    await page.goto('/verify-otp?email=demo%40filmlink.vn&purpose=EMAIL_VERIFICATION');
    await expect(page.getByTestId('auth.otp.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-03-BASE-EMAIL');

    await page.getByTestId('auth.otp.help').click();
    await expect(page.getByTestId('auth.otp.notice')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-03-HELP-NOTICE', page.getByTestId('auth.otp.notice'));

    await page.getByTestId('auth.otp.sms-fallback').click();
    await expect(page.getByTestId('auth.otp.notice')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-03-SMS-NOTICE', page.getByTestId('auth.otp.notice'));

    await page.route('**/api/v1/auth/verify-email', async (route) => {
      await fulfillProblem(route, 400, 'ACCOUNT_OTP_INVALID', 'Mã OTP không chính xác.');
    });
    await page.getByTestId('auth.otp.code').fill('111111');
    await page.getByTestId('auth.otp.verify').click();
    await expect(page.getByTestId('auth.otp.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-03-ERR-INVALID-OTP', page.getByTestId('auth.otp.error'));

    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId('auth.otp.verify').click();
    }
    await expect(page.getByTestId('auth.otp.error')).toContainText('quá số lần');
    await captureShot(page, testInfo, 'SCR-03-ERR-MAX-ATTEMPTS', page.getByTestId('auth.otp.error'));

    await page.goto('/verify-otp?email=demo%40filmlink.vn&purpose=PASSWORD_RESET');
    await expect(page.getByTestId('auth.otp.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-03-BASE-RESET');
  });

  test('SCR-03-EXPIRED: VerifyOtpScreen countdown expiry after 5 minutes', async ({ page }, testInfo) => {
    await page.clock.install();
    await page.goto('/verify-otp?email=demo%40filmlink.vn&purpose=EMAIL_VERIFICATION');
    await expect(page.getByTestId('auth.otp.expiry')).toBeVisible();
    await page.clock.runFor(301_000);
    await expect(page.getByTestId('auth.otp.expiry')).toContainText('00:00');
    await captureShot(page, testInfo, 'SCR-03-EXPIRED', page.getByTestId('auth.otp.expiry'));
  });

  test('SCR-04 & SCR-05: ForgotPasswordScreen and ResetPasswordScreen happy & error states', async ({
    page,
  }, testInfo) => {
    await page.goto('/forgot-password');
    await expect(page.getByTestId('auth.forgot.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-04-BASE');

    await page.getByTestId('auth.forgot.email').fill('bad-email');
    await page.getByTestId('auth.forgot.submit').click();
    await expect(page.getByTestId('auth.forgot.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-04-ERR-VALIDATION', page.getByTestId('auth.forgot.error'));

    await page.route('**/api/v1/auth/forgot-password', async (route) => {
      await fulfillProblem(route, 429, 'RATE_LIMIT_EXCEEDED', 'Gửi quá nhiều yêu cầu, vui lòng thử lại sau.');
    });
    await page.getByTestId('auth.forgot.email').fill('demo@filmlink.vn');
    await page.getByTestId('auth.forgot.submit').click();
    await expect(page.getByTestId('auth.forgot.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-04-ERR-API', page.getByTestId('auth.forgot.error'));

    await page.goto('/reset-password?email=demo%40filmlink.vn&resetToken=e2e-reset-token');
    await expect(page.getByTestId('auth.reset.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-05-BASE');

    await page.getByTestId('auth.reset.password').fill('NewPass123@');
    await page.getByTestId('auth.reset.confirm').fill('DifferentPass123@');
    await page.getByTestId('auth.reset.submit').click();
    await expect(page.getByTestId('auth.reset.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-05-ERR-MISMATCH', page.getByTestId('auth.reset.error'));

    await page.route('**/api/v1/auth/reset-password', async (route) => {
      await fulfillProblem(
        route,
        400,
        'ACCOUNT_NEW_PASSWORD_SAME_AS_OLD',
        'Mật khẩu mới không được trùng mật khẩu cũ.',
      );
    });
    await page.getByTestId('auth.reset.confirm').fill('NewPass123@');
    await page.getByTestId('auth.reset.submit').click();
    await expect(page.getByTestId('auth.reset.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-05-ERR-API', page.getByTestId('auth.reset.error'));

    await page.goto('/reset-password?email=demo%40filmlink.vn');
    await page.getByTestId('auth.reset.password').fill('NewPass123@');
    await page.getByTestId('auth.reset.confirm').fill('NewPass123@');
    await page.getByTestId('auth.reset.submit').click();
    await expect(page.getByTestId('auth.reset.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-05-ERR-MISSING-TOKEN', page.getByTestId('auth.reset.error'));
  });
});
