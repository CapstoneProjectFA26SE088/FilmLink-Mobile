import { captureShot, expect, fulfillJson, fulfillProblem, test } from '../support/fixtures';
import {
  buildPageResponse,
  MOCK_CATALOG_FORMATS,
  MOCK_CATALOG_PROCESSES,
  MOCK_CATALOG_SERVICE_TYPES,
  MOCK_LAB_DETAIL_101,
  MOCK_LAB_DETAIL_102,
  MOCK_LAB_SUMMARIES,
} from '../support/mock-payloads';

test.describe('Services Directory, Comparison & Booking (SCR-07)', () => {
  test('SCR-07-LIVE: Directory live staging, filters, expand packages, 2-3 lab compare limit & modal, empty state', async ({
    page,
  }, testInfo) => {
    await page.goto('/services');
    await expect(page.getByTestId('services.screen')).toBeVisible();
    await expect(page.getByTestId('services.loading')).toBeHidden({ timeout: 15_000 });
    const labCards = page.locator('[data-testid^="services.lab."]');
    await expect(labCards.first()).toBeVisible({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-07-DIR-BASE');

    await page.getByTestId('services.filter.toggle').click();
    await expect(page.getByTestId('services.filter.panel')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-FILTER-PANEL', page.getByTestId('services.filter.panel'));
    await page.getByTestId('services.filter.toggle').click();

    await labCards.first().click();
    await expect(page.getByTestId('services.lab-detail.modal')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-testid^="services.pkg."]').first()).toBeVisible({
      timeout: 15_000,
    });
    await captureShot(page, testInfo, 'SCR-07-LAB-EXPANDED', page.getByTestId('services.lab-detail.modal'));
    await page.getByTestId('services.lab-detail.close').click();
    await expect(page.getByTestId('services.lab-detail.modal')).toBeHidden();

    const compareToggles = page.locator('[data-testid^="services.compare.toggle."]');
    const toggleCount = await compareToggles.count();
    expect(toggleCount).toBeGreaterThanOrEqual(4);

    await compareToggles.nth(0).click();
    await compareToggles.nth(1).click();
    await compareToggles.nth(2).click();
    await expect(page.getByTestId('services.compare.tray')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-COMPARE-TRAY', page.getByTestId('services.compare.tray'));

    await compareToggles.nth(3).click();
    await expect(page.getByTestId('services.compare.limit-alert')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-07-COMPARE-LIMIT',
      page.getByTestId('services.compare.limit-alert'),
    );

    await page.getByTestId('services.compare.open').click();
    await expect(page.getByTestId('services.compare.modal')).toBeVisible({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-07-COMPARE-MODAL');
    await page.getByTestId('services.compare.close').click();

    await page.getByTestId('services.search').fill('__NO_MATCHING_LAB_XYZ_2026__');
    await expect(page.getByTestId('services.empty')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-DIR-EMPTY', page.getByTestId('services.empty'));
  });

  test('SCR-07-BOOKING: Booking empty guard, form, PICKUP fields, AI profile modal/error, quote, and validation', async ({
    page,
  }, testInfo) => {
    await page.goto('/services');
    await expect(page.getByTestId('services.screen')).toBeVisible();
    await expect(page.getByTestId('services.loading')).toBeHidden({ timeout: 15_000 });

    await page.getByTestId('services.tab.booking').click();
    await expect(page.getByTestId('services.booking.choose-lab')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-BOOKING-EMPTY-LAB');

    await page.getByTestId('services.booking.choose-lab').click();
    const firstLab = page.locator('[data-testid^="services.lab."]').first();
    await expect(firstLab).toBeVisible();
    await firstLab.click();
    const firstPkg = page.locator('[data-testid^="services.pkg."]').first();
    await expect(firstPkg).toBeVisible({ timeout: 15_000 });
    await firstPkg.click();

    await expect(page.getByTestId('services.booking.film-stock')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-BOOKING-FORM');

    await page.getByTestId('services.booking.handover.PICKUP').click();
    await expect(page.getByTestId('services.booking.pickup-address')).toBeVisible();
    await page.getByTestId('services.booking.pickup-preset.MORNING').click();
    await captureShot(
      page,
      testInfo,
      'SCR-07-BOOKING-PICKUP',
      page.getByTestId('services.booking.pickup-address'),
    );

    await page.getByTestId('services.booking.handover.SELF_DROP_OFF').click();
    await page.getByTestId('services.booking.film-stock').fill('Kodak Portra 400');

    await page.route('**/api/v1/ai/scan-print-profiles', async (route) => {
      await fulfillProblem(
        route,
        400,
        'AI_PROFILE_NOT_RELEVANT',
        'Mô tả chưa liên quan đến thông số màu tráng hoặc rọi ảnh.',
      );
    });
    await page.getByTestId('services.booking.profile-open').click();
    await expect(page.getByTestId('services.booking.profile-modal')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-BOOKING-AI-PROFILE-MODAL');

    await page.getByTestId('services.booking.profile-prompt').fill('nấu phở bò truyền thống');
    await page.getByTestId('services.booking.profile-suggest').click();
    await expect(page.getByTestId('services.booking.profile-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-07-BOOKING-AI-PROFILE-ERR',
      page.getByTestId('services.booking.profile-error'),
    );
    await page.getByTestId('services.booking.profile-close').click();

    await page.route('**/api/v1/orders/quote', async (route) => {
      await fulfillJson(route, {
        rolls: [
          {
            rollSequence: 1,
            servicePackageId: 1001,
            packageName: 'C-41 Tiêu chuẩn 35mm',
            servicePackageScanOptionId: null,
            scanResolutionLabel: null,
            pushPullStops: 0,
            unitPriceVnd: 55000,
            scanOptionPriceVnd: 0,
            pushPullSurchargeVnd: 0,
            rollPriceVnd: 55000,
          },
        ],
        subtotalVnd: 55000,
        expressSurchargeVnd: 0,
        deliveryFeeVnd: 0,
        estimatedTotalVnd: 55000,
        expectedReturnAt: '2026-12-18T10:00:00Z',
        printLines: [],
        printSubtotalVnd: 0,
      });
    });
    await page.getByTestId('services.booking.quote').click();
    await expect(page.getByTestId('services.booking.quote-summary')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-07-BOOKING-QUOTE',
      page.getByTestId('services.booking.quote-summary'),
    );

    await page.getByTestId('services.booking.film-stock').fill('');
    await page.getByTestId('services.booking.submit').click();
    await expect(page.getByTestId('services.booking.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-07-BOOKING-ERR-VALIDATION',
      page.getByTestId('services.booking.error'),
    );
  });

  test('SCR-07-ROUTE-MOCKED: Directory API error & LabCompareModal mismatch notice', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/film-processes', async (route) => {
      await fulfillJson(route, MOCK_CATALOG_PROCESSES);
    });
    await page.route('**/api/v1/film-formats', async (route) => {
      await fulfillJson(route, MOCK_CATALOG_FORMATS);
    });
    await page.route('**/api/v1/service-types', async (route) => {
      await fulfillJson(route, MOCK_CATALOG_SERVICE_TYPES);
    });
    await page.route('**/api/v1/public/film-labs/101', async (route) => {
      await fulfillJson(route, MOCK_LAB_DETAIL_101);
    });
    await page.route('**/api/v1/public/film-labs/102', async (route) => {
      await fulfillJson(route, MOCK_LAB_DETAIL_102);
    });
    await page.route('**/api/v1/public/film-labs?*', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES));
    });
    await page.route('**/api/v1/public/film-labs', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES));
    });

    await page.goto('/services');
    await expect(page.getByTestId('services.lab.101')).toBeVisible();

    await page.getByTestId('services.compare.toggle.101').click();
    await page.getByTestId('services.compare.toggle.102').click();
    await page.getByTestId('services.compare.open').click();
    await expect(page.getByTestId('services.compare.mismatch-alert')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-07-COMPARE-MISMATCH',
      page.getByTestId('services.compare.mismatch-alert'),
    );
    await page.getByTestId('services.compare.close').click();

    await page.unroute('**/api/v1/public/film-labs?*');
    await page.unroute('**/api/v1/public/film-labs');
    await page.route('**/api/v1/public/film-labs*', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Không thể tải danh sách Film Lab.');
    });
    await page.goto('/services');
    await expect(page.getByTestId('services.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-07-DIR-ERR', page.getByTestId('services.error'));
  });
});
