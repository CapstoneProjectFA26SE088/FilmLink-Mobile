import {
  captureShot,
  expect,
  fulfillJson,
  injectRoleSession,
  test,
} from './support/fixtures';
import {
  buildPageResponse,
  MOCK_CATALOG_FORMATS,
  MOCK_CATALOG_PROCESSES,
  MOCK_CATALOG_SERVICE_TYPES,
  MOCK_LAB_SUMMARIES,
  TINY_ALT_PNG_DATA_URI,
  TINY_PNG_DATA_URI,
} from './support/mock-payloads';

const MOCK_ORDERS = [
  {
    id: 501,
    orderCode: 'SO26121501A',
    status: 'IN_PROCESSING',
    orderType: 'DEVELOP_AND_SCAN',
    filmLabId: 101,
    labName: 'Saigon Analog Studio',
    rollCount: 2,
    printLineCount: 0,
    estimatedTotalVnd: 165000,
    finalTotalVnd: null,
    expectedReturnAt: '2026-12-18T10:00:00Z',
    promisedReturnAt: '2026-12-18T10:00:00Z',
    createdAt: '2026-12-15T08:00:00Z',
  },
  {
    id: 502,
    orderCode: 'SO26121002B',
    status: 'DELIVERED',
    orderType: 'DEVELOP_AND_SCAN',
    filmLabId: 102,
    labName: 'Hanoi Film Collective',
    rollCount: 1,
    printLineCount: 0,
    estimatedTotalVnd: 95000,
    finalTotalVnd: 95000,
    expectedReturnAt: '2026-12-12T10:00:00Z',
    promisedReturnAt: '2026-12-12T10:00:00Z',
    createdAt: '2026-12-10T08:00:00Z',
  },
];

const MOCK_ARCHIVE_ROLL_35MM = {
  archiveRollId: 14,
  filmRollId: 170,
  rollSequence: 1,
  serviceOrderId: 502,
  orderCode: 'SO26121002B',
  filmLabId: 101,
  labName: 'Saigon Analog Studio',
  filmStockId: 15,
  filmStockName: 'Kodak Portra 400',
  filmFormatId: 1,
  filmFormatName: '135 (35mm)',
  exposureCount: 36,
  fullResolutionLink: 'https://drive.google.com/drive/folders/sample-35mm',
  linkVerifiedAt: '2026-12-10T13:59:19Z',
  deliveredAt: '2026-12-10T14:00:47Z',
  camera: 'Nikon FM2n',
  lens: '50mm f/1.4',
  shotOn: '2026-12-08',
  location: 'TP.HCM',
  note: null,
  frameCountDiscrepancyNote: null,
  previews: [
    {
      id: 37,
      frameNumber: 1,
      widthPx: 1800,
      heightPx: 1200,
      sizeBytes: 156633,
      checksumSha256: '68900f64c448b137379a722f67d1c70bc914ee2e5d6ba57d817ded3801d764c3',
      url: TINY_PNG_DATA_URI,
      createdAt: '2026-12-10T13:59:27Z',
    },
    {
      id: 38,
      frameNumber: 2,
      widthPx: 1800,
      heightPx: 1200,
      sizeBytes: 151450,
      checksumSha256: '2470aeb402462607ffb5fc086bf727afdc06b55d9b27fe0f8a5b0e6ffd00e839',
      url: TINY_ALT_PNG_DATA_URI,
      createdAt: '2026-12-10T13:59:27Z',
    },
  ],
};

const MOCK_ARCHIVE_ROLL_120 = {
  ...MOCK_ARCHIVE_ROLL_35MM,
  archiveRollId: 15,
  filmFormatId: 2,
  filmFormatName: '120 (Medium Format)',
  filmStockName: 'Ilford HP5 Plus 400',
  exposureCount: 12,
};

async function setupCommonMocks(page: Parameters<typeof injectRoleSession>[0]) {
  await page.route('**/api/v1/public/catalog/film-formats*', (route) =>
    fulfillJson(route, MOCK_CATALOG_FORMATS),
  );
  await page.route('**/api/v1/public/catalog/film-processes*', (route) =>
    fulfillJson(route, MOCK_CATALOG_PROCESSES),
  );
  await page.route('**/api/v1/public/catalog/service-types*', (route) =>
    fulfillJson(route, MOCK_CATALOG_SERVICE_TYPES),
  );
  await page.route('**/api/v1/public/film-labs*', (route) =>
    fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES)),
  );
  await page.route('**/api/v1/orders?*', (route) =>
    fulfillJson(route, buildPageResponse(MOCK_ORDERS)),
  );
  await page.route('**/api/v1/orders', (route) =>
    fulfillJson(route, buildPageResponse(MOCK_ORDERS)),
  );
  await page.route('**/api/v1/orders/501', (route) =>
    fulfillJson(route, {
      id: 501,
      orderCode: 'SO26121501A',
      status: 'IN_PROCESSING',
      orderType: 'DEVELOP_AND_SCAN',
      lab: {
        id: 101,
        labName: 'Saigon Analog Studio',
        addressLine: '12 Nguyễn Đình Chiểu',
        district: 'Quận 1',
        province: 'TP.HCM',
      },
      serviceTier: 'STANDARD',
      filmHandoverMethod: 'SELF_DROP_OFF',
      paymentMethod: 'PAY_AT_LAB',
      specialRequest: null,
      customerAddressLine: null,
      customerDistrict: null,
      customerProvince: null,
      customerPhone: null,
      pickupWindowStartAt: null,
      pickupWindowEndAt: null,
      estimatedTotalVnd: 165000,
      finalTotalVnd: null,
      priceLockedAt: null,
      expectedReturnAt: '2026-12-18T10:00:00Z',
      promisedReturnAt: '2026-12-18T10:00:00Z',
      acceptedAt: '2026-12-15T09:00:00Z',
      deliveredAt: null,
      closedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      cancellationFeeVnd: null,
      keepNegativesAtLab: false,
      filmReturnPending: false,
      rolls: [],
      printLines: [],
      printSubtotalVnd: 0,
      outstandingVnd: null,
      stages: [
        { stage: 'RECEIVED', recordedAt: '2026-12-15T10:00:00Z', note: 'Đủ 2 cuộn', adminReversion: false },
        { stage: 'DEVELOPING', recordedAt: '2026-12-16T08:00:00Z', note: null, adminReversion: false },
      ],
      handovers: [],
      payment: null,
      createdAt: '2026-12-15T08:00:00Z',
    }),
  );
  await page.route('**/api/v1/me/archive?*', (route) =>
    fulfillJson(route, buildPageResponse([])),
  );
  await page.route('**/api/v1/me/archive/rolls/14', (route) =>
    fulfillJson(route, MOCK_ARCHIVE_ROLL_35MM),
  );
  await page.route('**/api/v1/me/archive/rolls/15', (route) =>
    fulfillJson(route, MOCK_ARCHIVE_ROLL_120),
  );
}

test('captures web design style across core screens in light & dark mode', async ({
  page,
}, testInfo) => {
  await setupCommonMocks(page);

  await page.goto('/(auth)/login');
  await expect(page.getByTestId('auth.login.screen')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_login');

  await page.goto('/(auth)/register');
  await expect(page.getByTestId('auth.register.stepper')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_register');

  await injectRoleSession(page, 'PHOTOGRAPHER', 1001, 'analog@filmlink.vn', 'Minh Khôi');
  await page.goto('/(tabs)');
  await expect(page.getByTestId('home.hero')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_home');

  await page.goto('/(tabs)/services');
  await expect(page.getByTestId('services.screen')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_services');

  await page.goto('/(tabs)/orders');
  await expect(page.getByTestId('orders.mini-strip.501')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_orders');

  await page.goto('/archive/14');
  await expect(page.getByTestId('orders.archive-detail.contact-sheet')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_archive_35mm');

  await page.goto('/archive/15');
  await expect(page.getByTestId('orders.archive-detail.contact-sheet')).toBeVisible();
  await captureShot(page, testInfo, 'webstyle_archive_120');
});
