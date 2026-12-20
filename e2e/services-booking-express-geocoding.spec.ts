import { captureShot, expect, fulfillJson, fulfillProblem, test } from './support/fixtures';
import {
  buildPageResponse,
  MOCK_CATALOG_FORMATS,
  MOCK_CATALOG_PROCESSES,
  MOCK_CATALOG_SERVICE_TYPES,
  MOCK_LAB_DETAIL_101,
  MOCK_LAB_SUMMARIES,
} from './support/mock-payloads';

const MOCK_FILM_STOCKS = [
  {
    id: 12,
    stockName: 'Kodak Portra 400',
    manufacturer: 'Kodak',
    iso: 400,
    defaultFilmProcessId: 1,
    defaultFilmProcessName: 'C-41',
    status: 'ACTIVE',
  },
];

const MOCK_EXPRESS_LAB_DETAIL = {
  ...MOCK_LAB_DETAIL_101,
  expressAvailable: true,
  expressSurchargePercent: 30,
  expressCommitmentWorkingDays: 1,
};

const MOCK_COMPARISON = {
  labs: [
    {
      id: 101,
      labName: 'Saigon Analog Studio',
      addressLine: '42 Nguyễn Huệ',
      district: 'Quận 1',
      province: 'TP.HCM',
      distanceKm: 1.2,
      filmFormats: [{ id: 1, code: '35MM', displayName: '35mm' }],
      filmProcesses: [{ id: 1, code: 'C41', displayName: 'C-41' }],
      offers: [
        {
          filmFormat: { id: 1, code: '35MM', displayName: '35mm' },
          filmProcess: { id: 1, code: 'C41', displayName: 'C-41' },
          minPriceVnd: 85_000,
          minTurnaroundDays: 2,
        },
      ],
      printAvailable: true,
      standardTurnaroundDaysMin: 2,
      standardTurnaroundDaysMax: 3,
      expressCommitmentWorkingDays: 1,
      expressAvailable: true,
      expressSurchargePercent: 30,
      averageRating: 4.8,
      reviewCount: 24,
      onTimeRate: 0.94,
      acceptingOrders: true,
    },
    {
      id: 102,
      labName: 'Hanoi Film Room',
      addressLine: '18 Tràng Tiền',
      district: 'Hoàn Kiếm',
      province: 'Hà Nội',
      distanceKm: null,
      filmFormats: [{ id: 1, code: '35MM', displayName: '35mm' }],
      filmProcesses: [{ id: 1, code: 'C41', displayName: 'C-41' }],
      offers: [
        {
          filmFormat: { id: 1, code: '35MM', displayName: '35mm' },
          filmProcess: { id: 1, code: 'C41', displayName: 'C-41' },
          minPriceVnd: 75_000,
          minTurnaroundDays: 2,
        },
      ],
      printAvailable: false,
      standardTurnaroundDaysMin: 2,
      standardTurnaroundDaysMax: 2,
      expressCommitmentWorkingDays: null,
      expressAvailable: false,
      expressSurchargePercent: null,
      averageRating: null,
      reviewCount: 0,
      onTimeRate: null,
      acceptingOrders: true,
    },
  ],
};

const MOCK_RECOMMENDATIONS = {
  fallback: true,
  messageCode: 'MSG29',
  coldStart: true,
  radiusKm: 10,
  radiusExpandedTo: 20,
  notice: 'Không có Lab trong bán kính 10 km, đã tự động mở rộng lên 20 km.',
  generatedAt: '2026-12-20T01:00:00Z',
  cached: false,
  items: [
    {
      labId: 101,
      name: 'Saigon Analog Studio',
      address: '42 Nguyễn Huệ, Quận 1, TP.HCM',
      distanceKm: 1.2,
      score: 91.5,
      reason: 'Phù hợp nhất cho phim 35mm C-41 với tỉ lệ trả đúng hạn cao.',
      sponsored: false,
      averageRating: 4.8,
      onTimeRate: 0.94,
      minPriceVnd: 85_000,
      criteria: [
        {
          code: 'PROFILE_MATCH',
          label: 'Khớp nhu cầu',
          weight: 35,
          included: true,
          effectiveWeight: 35,
          value: 0.95,
          points: 33.3,
          neutral: false,
          evidence: 'Hỗ trợ 35mm C-41',
        },
        {
          code: 'DISTANCE',
          label: 'Khoảng cách',
          weight: 25,
          included: true,
          effectiveWeight: 25,
          value: 0.9,
          points: 22.5,
          neutral: false,
          evidence: 'Cách 1.2 km',
        },
        {
          code: 'RATING',
          label: 'Đánh giá của khách',
          weight: 15,
          included: true,
          effectiveWeight: 15,
          value: 0.96,
          points: 14.4,
          neutral: false,
          evidence: '4.8/5 từ 24 đánh giá',
        },
        {
          code: 'ON_TIME',
          label: 'Trả đúng hạn',
          weight: 15,
          included: true,
          effectiveWeight: 15,
          value: 0.94,
          points: 14.1,
          neutral: false,
          evidence: '94% trong 90 ngày',
        },
        {
          code: 'ORDER_HISTORY',
          label: 'Bạn từng đặt',
          weight: 10,
          included: true,
          effectiveWeight: 10,
          value: 0.5,
          points: 5,
          neutral: true,
          evidence: 'Chưa có lịch sử đơn',
        },
      ],
    },
  ],
};

const MOCK_CRITERIA = {
  scoreRange: '0–100',
  deterministic: true,
  criteria: [
    {
      code: 'PROFILE_MATCH',
      label: 'Khớp nhu cầu',
      weight: 35,
      description: 'Mức độ phù hợp với khổ phim và quy trình đang lọc.',
    },
  ],
  neutralValue: 0.5,
  neutralRule: 'Thiếu dữ liệu được gán mức trung tính 0.5.',
  missingLocationRule: 'Khi không có vị trí, trọng số khoảng cách được chia lại.',
  hardFilters: ['Lab đang nhận đơn công khai'],
  exclusions: ['Lab đang bị chế tài hoặc nợ quá hạn'],
  notUsed: ['Mức hoa hồng không ảnh hưởng xếp hạng'],
  tieBreak: 'Khi bằng điểm, Lab gần hơn được xếp trước.',
  aiRole: 'AI chỉ viết câu giải thích ngắn gọn từ dữ liệu thật.',
};

test.describe('Plan 4 — Services Express, Cross-Process, Geocoding, Compare & AI Match', () => {
  test('P4-COMPARE-AND-AI: renders server-side /compare, AI Lab Match & /criteria modals', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/film-processes**', (route) =>
      fulfillJson(route, MOCK_CATALOG_PROCESSES),
    );
    await page.route('**/api/v1/film-formats**', (route) =>
      fulfillJson(route, MOCK_CATALOG_FORMATS),
    );
    await page.route('**/api/v1/service-types**', (route) =>
      fulfillJson(route, MOCK_CATALOG_SERVICE_TYPES),
    );
    await page.route('**/api/v1/public/film-labs/compare**', (route) =>
      fulfillJson(route, MOCK_COMPARISON),
    );
    await page.route('**/api/v1/public/film-labs?*', (route) =>
      fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES)),
    );
    await page.route('**/api/v1/public/film-labs', (route) =>
      fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES)),
    );
    await page.route('**/api/v1/ai/lab-recommendations**', (route) => {
      if (route.request().url().includes('/criteria')) {
        return fulfillJson(route, MOCK_CRITERIA);
      }
      return fulfillJson(route, MOCK_RECOMMENDATIONS);
    });

    await page.goto('/services');
    await expect(page.getByTestId('services.compare.toggle.101')).toBeVisible();
    await page.getByTestId('services.compare.toggle.101').click();
    await page.getByTestId('services.compare.toggle.102').click();
    await page.getByTestId('services.compare.open').click();

    await expect(page.getByTestId('services.compare.modal')).toBeVisible();
    await expect(page.getByText(/4\.8\/5 \(24\)/)).toBeVisible();
    await captureShot(page, testInfo, 'P4-COMPARE-SERVER');
    await page.getByTestId('services.compare.close').click();

    await page.getByTestId('services.recommendations.open').click();
    await expect(page.getByTestId('services.recommendations.item.101')).toBeVisible();
    await captureShot(page, testInfo, 'P4-AI-RECOMMENDATIONS');

    await page.getByTestId('services.recommendations.criteria-open').click();
    const criteriaModal = page.getByTestId('services.recommendations.criteria-modal');
    await expect(criteriaModal).toBeVisible();
    await expect(criteriaModal.getByText(/Mức độ phù hợp với khổ phim/)).toBeVisible();
    await captureShot(page, testInfo, 'P4-AI-CRITERIA');
  });

  test('P4-BOOKING-EXPRESS-GEO: handles Goong 503 fallback, EXPRESS 409 & CROSS_PROCESS confirm', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/film-processes**', (route) =>
      fulfillJson(route, MOCK_CATALOG_PROCESSES),
    );
    await page.route('**/api/v1/film-formats**', (route) =>
      fulfillJson(route, MOCK_CATALOG_FORMATS),
    );
    await page.route('**/api/v1/service-types**', (route) =>
      fulfillJson(route, MOCK_CATALOG_SERVICE_TYPES),
    );
    await page.route('**/api/v1/film-stocks**', (route) => fulfillJson(route, MOCK_FILM_STOCKS));
    await page.route('**/api/v1/public/film-labs/101', (route) =>
      fulfillJson(route, MOCK_EXPRESS_LAB_DETAIL),
    );
    await page.route('**/api/v1/public/film-labs/101/reviews**', (route) =>
      fulfillJson(route, buildPageResponse([])),
    );
    await page.route('**/api/v1/public/film-labs/101/posts**', (route) =>
      fulfillJson(route, buildPageResponse([])),
    );
    await page.route('**/api/v1/public/film-labs?*', (route) =>
      fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES)),
    );
    await page.route('**/api/v1/public/film-labs', (route) =>
      fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES)),
    );
    await page.route('**/api/v1/delivery/geocoding/autocomplete**', (route) =>
      fulfillProblem(route, 503, 'GEOCODING_SERVICE_UNAVAILABLE', 'Goong unavailable'),
    );
    await page.route('**/api/v1/orders/quote', (route) =>
      fulfillJson(route, {
        serviceTier: 'EXPRESS',
        subtotalVnd: 85_000,
        expressSurchargeVnd: 25_500,
        deliveryFeeVnd: 0,
        estimatedTotalVnd: 110_500,
        expectedReturnAt: '2026-12-22T10:00:00Z',
        printLines: [],
        printSubtotalVnd: 0,
        rolls: [
          {
            rollSequence: 1,
            servicePackageId: 1,
            packageName: 'C-41 Standard',
            servicePackageScanOptionId: null,
            scanResolutionLabel: null,
            pushPullStops: 0,
            unitPriceVnd: 85_000,
            scanOptionPriceVnd: 0,
            pushPullSurchargeVnd: 0,
            rollPriceVnd: 85_000,
            expressSurchargeVnd: 25_500,
            film: {
              displayName: 'Kodak Portra 400',
              filmStock: null,
              filmStockNameText: null,
              format: { id: 1, code: '35MM', displayName: '35mm' },
              process: { id: 2, code: 'E6', displayName: 'E-6' },
              filmType: 'COLOR_NEGATIVE',
              filmTypeLabel: 'Phim âm bản màu',
              filmTypeSource: 'STOCK',
              shootingIso: 400,
              pushPullStops: 0,
              pushPullLabel: null,
              isoOffsetStops: 0,
              crossProcess: true,
              warnings: [
                {
                  code: 'CROSS_PROCESS',
                  message: 'Phim màu âm bản đang chọn gói E-6 (tráng chéo quy trình).',
                },
              ],
            },
          },
        ],
      }),
    );
    await page.route('**/api/v1/orders', (route) => {
      if (route.request().method() === 'POST') {
        return fulfillProblem(route, 409, 'ORDER_EXPRESS_FULL', 'Express full', {
          expressAvailableFrom: '2026-12-25',
        });
      }
      return route.continue();
    });

    await page.goto('/services?tab=booking&labId=101');
    await expect(page.getByTestId('services.booking.tier.EXPRESS')).toBeVisible();
    await page.getByTestId('services.booking.tier.EXPRESS').click();
    await page.getByTestId('services.booking.handover.PICKUP').click();
    await page.getByTestId('services.geocoding.pickup.input').fill('42 Nguyễn Huệ');
    const geoFallback = page.getByTestId('services.geocoding.pickup.fallback');
    await expect(geoFallback).toBeVisible();
    await captureShot(page, testInfo, 'P4-GEO-503-FALLBACK', geoFallback);

    await page.getByTestId('services.booking.pickup-address').fill('42 Nguyễn Huệ');
    await page.getByTestId('services.booking.pickup-district').fill('Quận 1');
    await page.getByTestId('services.booking.pickup-province').fill('TP.HCM');
    await page.getByTestId('services.booking.pickup-phone').fill('0901234567');
    await page.getByTestId('services.booking.stock.12').click();
    await page.getByTestId('services.booking.quote').click();

    const crossProcessWarn = page.getByTestId('services.booking.roll.0.warning.CROSS_PROCESS');
    await expect(crossProcessWarn).toBeVisible();
    await captureShot(page, testInfo, 'P4-CROSS-PROCESS-GUARD', crossProcessWarn);

    await page.getByTestId('services.booking.roll.0.cross-process-confirm').click();
    await page.getByTestId('services.booking.submit').click();
    const expressFallback = page.getByTestId('services.booking.express-fallback');
    await expect(expressFallback).toBeVisible();
    await captureShot(page, testInfo, 'P4-EXPRESS-409-FULL', expressFallback);
  });
});
