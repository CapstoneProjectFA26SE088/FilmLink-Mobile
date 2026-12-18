import { captureShot, expect, fulfillJson, fulfillProblem, test } from '../support/fixtures';
import {
  buildMockOrderDetail,
  buildPageResponse,
  MOCK_ARCHIVE_ROLL_DETAIL,
  MOCK_ORDER_NON_CANCELLABLE,
  MOCK_ORDER_PENDING_PAYMENT,
  MOCK_ORDER_SCHEDULE_CHANGE,
} from '../support/mock-payloads';

test.describe('Orders & Digital Film Archive (SCR-08, SCR-09)', () => {
  test('SCR-08-LIVE: OrdersScreen active, archive, and all tabs against live staging API', async ({
    page,
  }, testInfo) => {
    await page.goto('/orders');
    await expect(page.getByTestId('orders.screen')).toBeVisible();
    await expect(page.getByTestId('orders.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-08-ACTIVE-BASE');

    await page.getByTestId('orders.filter.archive').click();
    await expect(page.getByTestId('orders.archive.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-08-ARCHIVE-TAB');

    await page.getByTestId('orders.filter.all').click();
    await expect(page.getByTestId('orders.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-08-ALL-TAB');
  });

  test('SCR-08-INTERACTIVE: OrdersScreen detail expand, VNPay modal, schedule change, cancel quote, empty & error', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/orders?*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          MOCK_ORDER_PENDING_PAYMENT,
          MOCK_ORDER_SCHEDULE_CHANGE,
          MOCK_ORDER_NON_CANCELLABLE,
        ]),
      );
    });
    await page.route('**/api/v1/orders/401', async (route) => {
      await fulfillJson(route, buildMockOrderDetail(401));
    });
    await page.route('**/api/v1/orders/401/cancellation-quote', async (route) => {
      await fulfillJson(route, {
        cancellable: true,
        reasonIfNot: null,
        netPaidVnd: 0,
        feeRatePercent: 0,
        feeVnd: 0,
        refundVnd: 0,
        filmReturnRequired: false,
      });
    });
    await page.route('**/api/v1/orders/403/cancellation-quote', async (route) => {
      await fulfillJson(route, {
        cancellable: false,
        reasonIfNot: 'Đơn hàng đang trong công đoạn tráng phim hóa chất nên không thể hủy.',
        netPaidVnd: 75000,
        feeRatePercent: 100,
        feeVnd: 75000,
        refundVnd: 0,
        filmReturnRequired: true,
      });
    });

    await page.goto('/orders');
    await expect(page.getByTestId('orders.roll-archive.88')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-08-DETAIL-EXPANDED', page.getByTestId('orders.roll-archive.88'));

    await page.getByTestId('orders.pay.401').click();
    await expect(page.getByTestId('vnpay.close')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-08-VNPAY-MODAL');
    await page.getByTestId('vnpay.close').click();

    await page.getByTestId('orders.schedule-toggle.402').click();
    await expect(page.getByTestId('orders.schedule-card.402')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-08-SCHEDULE-OPEN',
      page.getByTestId('orders.schedule-card.402'),
    );

    await page.getByTestId('orders.schedule-submit.402').click();
    await expect(page.getByTestId('orders.schedule-error.402')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-08-SCHEDULE-ERR',
      page.getByTestId('orders.schedule-error.402'),
    );
    await page.getByTestId('orders.schedule-close.402').click();

    await page.getByTestId('orders.cancel-open.401').click();
    await expect(page.getByTestId('orders.cancel-quote.401')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-08-CANCEL-OPEN', page.getByTestId('orders.cancel-quote.401'));

    await page.getByTestId('orders.cancel-reason.401').fill('ngắn');
    await page.getByTestId('orders.cancel-submit.401').click();
    await expect(page.getByTestId('orders.cancel-error.401')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-08-CANCEL-ERR-SHORT',
      page.getByTestId('orders.cancel-error.401'),
    );

    await page.getByTestId('orders.cancel-open.403').click();
    await expect(page.getByTestId('orders.cancel-blocked.403')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-08-CANCEL-BLOCKED',
      page.getByTestId('orders.cancel-blocked.403'),
    );

    await page.unroute('**/api/v1/orders?*');
    await page.route('**/api/v1/orders?*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });
    await page.goto('/orders');
    await expect(page.getByTestId('orders.empty')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-08-EMPTY', page.getByTestId('orders.empty'));

    await page.unroute('**/api/v1/orders?*');
    await page.route('**/api/v1/orders?*', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Không thể kết nối danh sách đơn hàng.');
    });
    await page.goto('/orders');
    await expect(page.getByTestId('orders.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-08-ERR-API', page.getByTestId('orders.error'));
  });

  test('SCR-09: ArchiveRollDetailScreen frames, lightbox, empty previews, invalid ID, and 403 expired', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/me/archive/rolls/88', async (route) => {
      await fulfillJson(route, MOCK_ARCHIVE_ROLL_DETAIL);
    });

    await page.goto('/archive/88');
    await expect(page.getByTestId('orders.archive-detail.screen')).toBeVisible();
    await expect(page.getByTestId('orders.archive-detail.open-full-res')).toBeVisible();
    await expect(page.getByTestId('orders.archive-detail.full-res-url')).toContainText(
      'drive.google.com/drive/folders/',
    );
    await expect(page.getByTestId('orders.archive-detail.preview.9001.pressable')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-09-BASE');

    await page.getByTestId('orders.archive-detail.preview.9001.pressable').click();
    await expect(page.getByTestId('orders.archive-detail.lightbox.close')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-09-LIGHTBOX');
    await page.getByTestId('orders.archive-detail.lightbox.close').click();

    await page.unroute('**/api/v1/me/archive/rolls/88');
    await page.route('**/api/v1/me/archive/rolls/88', async (route) => {
      await fulfillJson(route, {
        ...MOCK_ARCHIVE_ROLL_DETAIL,
        fullResolutionLink: null,
        previews: [],
      });
    });
    await page.goto('/archive/88');
    await expect(page.getByTestId('orders.archive-detail.screen')).toBeVisible();
    await expect(page.getByTestId('orders.archive-detail.open-full-res')).toHaveCount(0);
    await expect(page.getByTestId('orders.archive-detail.full-res-empty')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-09-EMPTY-PREVIEWS');

    await page.unroute('**/api/v1/me/archive/rolls/88');
    await page.route('**/api/v1/me/archive/rolls/88', async (route) => {
      await fulfillProblem(
        route,
        403,
        'STORAGE_LINK_INVALID',
        'Liên kết ảnh đã hết hạn. Vui lòng làm mới liên kết.',
      );
    });
    await page.goto('/archive/88');
    await expect(page.getByTestId('orders.archive-detail.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-09-ERR-403-EXPIRED',
      page.getByTestId('orders.archive-detail.error'),
    );

    await page.goto('/archive/not-a-number');
    await expect(page.getByTestId('orders.archive-detail.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-09-ERR-INVALID-ID',
      page.getByTestId('orders.archive-detail.error'),
    );
  });
});
