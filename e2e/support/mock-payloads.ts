export const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAADklEQVR4nGNg+M9AQAEAD8EB/0kF368AAAAASUVORK5CYII=';

export const TINY_ALT_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP4z8AARwzEcQCf1wP5h3g8kQAAAABJRU5ErkJggg==';

export function buildPageResponse<T>(
  content: readonly T[],
  page = 0,
  size = 10,
  hasNext = false,
) {
  return {
    content,
    page,
    size,
    totalElements: hasNext ? content.length + 5 : content.length,
    totalPages: hasNext ? page + 2 : 1,
    hasNext,
  };
}

export const MOCK_CATALOG_PROCESSES = [
  { id: 1, code: 'C41', displayName: 'C-41 (Màu)', description: null, status: 'ACTIVE' },
  { id: 2, code: 'BW', displayName: 'BW (Đen trắng)', description: null, status: 'ACTIVE' },
];

export const MOCK_CATALOG_FORMATS = [
  { id: 1, code: '135', displayName: '35mm (135)', description: null, status: 'ACTIVE' },
  { id: 2, code: '120', displayName: '120 Medium Format', description: null, status: 'ACTIVE' },
];

export const MOCK_CATALOG_SERVICE_TYPES = [
  { id: 1, code: 'DEV_AND_SCAN', displayName: 'Tráng & Scan', description: null, status: 'ACTIVE' },
  { id: 2, code: 'DEV_ONLY', displayName: 'Chỉ tráng', description: null, status: 'ACTIVE' },
];

export const MOCK_LAB_SUMMARIES = [
  {
    id: 101,
    labName: 'Saigon Analog Studio',
    addressLine: '12 Nguyễn Đình Chiểu',
    district: 'Quận 1',
    province: 'TP.HCM',
    coverImageUrl: TINY_PNG_DATA_URI,
    minPriceVnd: 55000,
    distanceKm: 1.4,
  },
  {
    id: 102,
    labName: 'Hanoi Film Collective',
    addressLine: '45 Lý Thường Kiệt',
    district: 'Hoàn Kiếm',
    province: 'Hà Nội',
    coverImageUrl: TINY_ALT_PNG_DATA_URI,
    minPriceVnd: 65000,
    distanceKm: 4.2,
  },
];

export const MOCK_LAB_DETAIL_101 = {
  id: 101,
  labName: 'Saigon Analog Studio',
  description: 'Phòng lab C-41 và ECN-2 tiêu chuẩn triển lãm.',
  addressLine: '12 Nguyễn Đình Chiểu',
  district: 'Quận 1',
  province: 'TP.HCM',
  latitude: 10.787,
  longitude: 106.7,
  openingHours: [
    { dayOfWeek: 1, closed: false, opensAt: '09:00', closesAt: '19:00' },
    { dayOfWeek: 2, closed: false, opensAt: '09:00', closesAt: '19:00' },
  ],
  images: [{ id: 1, displayOrder: 0, url: TINY_PNG_DATA_URI }],
  packages: [
    {
      id: 1001,
      packageName: 'C-41 Tiêu chuẩn 35mm',
      serviceType: { id: 1, code: 'DEV_AND_SCAN', displayName: 'Tráng & Scan' },
      filmProcess: { id: 1, code: 'C41', displayName: 'C-41 (Màu)' },
      filmFormat: { id: 1, code: '135', displayName: '35mm (135)' },
      priceVnd: 55000,
      turnaroundDays: 2,
      pushPullAvailable: true,
      pushPullSurchargePerStopVnd: 15000,
      scanOptions: [
        { id: 501, resolutionLabel: 'Noritsu 2K (Standard)', priceVnd: 15000 },
        { id: 502, resolutionLabel: 'Frontier 4K (High-Res)', priceVnd: 35000 },
      ],
    },
  ],
  printPrices: [
    {
      printSizeId: 1,
      code: '10X15',
      displayName: '10x15 cm (4R)',
      tiers: [{ minQuantity: 1, unitPriceVnd: 6000 }],
    },
  ],
};

export const MOCK_LAB_DETAIL_102 = {
  id: 102,
  labName: 'Hanoi Film Collective',
  description: 'Tráng BW thủ công và medium format 120.',
  addressLine: '45 Lý Thường Kiệt',
  district: 'Hoàn Kiếm',
  province: 'Hà Nội',
  latitude: 21.024,
  longitude: 105.847,
  openingHours: [{ dayOfWeek: 1, closed: false, opensAt: '10:00', closesAt: '20:00' }],
  images: [{ id: 2, displayOrder: 0, url: TINY_ALT_PNG_DATA_URI }],
  packages: [
    {
      id: 2001,
      packageName: 'BW Thủ Công 120',
      serviceType: { id: 2, code: 'DEV_ONLY', displayName: 'Chỉ tráng' },
      filmProcess: { id: 2, code: 'BW', displayName: 'BW (Đen trắng)' },
      filmFormat: { id: 2, code: '120', displayName: '120 Medium Format' },
      priceVnd: 65000,
      turnaroundDays: 3,
      pushPullAvailable: false,
      pushPullSurchargePerStopVnd: null,
      scanOptions: [],
    },
  ],
  printPrices: [],
};

export const MOCK_ORDER_PENDING_PAYMENT = {
  id: 401,
  orderCode: 'ORD-2026-0401',
  status: 'AWAITING_PAYMENT',
  orderType: 'DEVELOP_AND_SCAN',
  filmLabId: 101,
  labName: 'Saigon Analog Studio',
  rollCount: 2,
  printLineCount: 0,
  estimatedTotalVnd: 155000,
  finalTotalVnd: null,
  expectedReturnAt: '2026-12-18T10:00:00Z',
  promisedReturnAt: null,
  createdAt: '2026-12-15T09:00:00Z',
};

export const MOCK_ORDER_SCHEDULE_CHANGE = {
  id: 402,
  orderCode: 'ORD-2026-0402',
  status: 'IN_PROCESSING',
  orderType: 'DEVELOP_AND_SCAN',
  filmLabId: 102,
  labName: 'Hanoi Film Collective',
  rollCount: 1,
  printLineCount: 0,
  estimatedTotalVnd: 80000,
  finalTotalVnd: null,
  expectedReturnAt: '2026-12-20T10:00:00Z',
  promisedReturnAt: '2026-12-22T10:00:00Z',
  createdAt: '2026-12-14T15:00:00Z',
};

export const MOCK_ORDER_NON_CANCELLABLE = {
  id: 403,
  orderCode: 'ORD-2026-0403',
  status: 'IN_PROCESSING',
  orderType: 'DEVELOP_AND_SCAN',
  filmLabId: 101,
  labName: 'Saigon Analog Studio',
  rollCount: 1,
  printLineCount: 0,
  estimatedTotalVnd: 75000,
  finalTotalVnd: null,
  expectedReturnAt: '2026-12-17T10:00:00Z',
  promisedReturnAt: null,
  createdAt: '2026-12-14T08:00:00Z',
};

export function buildMockOrderDetail(orderId: number) {
  return {
    id: orderId,
    orderCode: `ORD-2026-0${orderId}`,
    status: orderId === 401 ? 'AWAITING_PAYMENT' : 'IN_PROCESSING',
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
    paymentMethod: 'ONLINE',
    specialRequest: 'Tráng nhẹ giữ chi tiết vùng tối.',
    customerAddressLine: null,
    customerDistrict: null,
    customerProvince: null,
    customerPhone: null,
    pickupWindowStartAt: null,
    pickupWindowEndAt: null,
    estimatedTotalVnd: 155000,
    finalTotalVnd: null,
    priceLockedAt: null,
    expectedReturnAt: '2026-12-18T10:00:00Z',
    promisedReturnAt: null,
    acceptedAt: null,
    deliveredAt: null,
    closedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    cancellationFeeVnd: null,
    keepNegativesAtLab: true,
    filmReturnPending: false,
    rolls: [
      {
        id: 7001,
        rollSequence: 1,
        filmStockId: 1,
        filmStockNameText: 'Kodak Portra 400',
        filmFormatId: 1,
        filmProcessId: 1,
        servicePackageId: 1001,
        servicePackageScanOptionId: 501,
        exposureCount: 36,
        shootingIso: 400,
        pushPullStops: 0,
        unitPriceVnd: 55000,
        scanOptionPriceVnd: 15000,
        pushPullSurchargeVnd: 0,
        expressSurchargeVnd: 0,
        status: 'DECLARED',
        damageNote: null,
        damagePhotos: [],
        archiveRollId: 88,
        previewScanCount: 2,
        fullResolutionLink: 'https://storage.filmlink.vn/demo-roll-88.zip',
        scanProfile: null,
        scanProfileSource: null,
      },
    ],
    printLines: [],
    printSubtotalVnd: 0,
    outstandingVnd: null,
    stages: [
      {
        stage: 'RECEIVED',
        recordedAt: '2026-12-15T09:15:00Z',
        note: 'Lab đã ghi nhận đơn hàng.',
        adminReversion: false,
      },
    ],
    handovers: [],
    payment:
      orderId === 401
        ? {
            paymentId: 901,
            transactionCode: 'TXN-401-VNPAY',
            purpose: 'ORDER_PAYMENT',
            method: 'VNPAY',
            status: 'PENDING',
            amountVnd: 155000,
            netPaidVnd: 0,
            paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=15500000',
            expiresAt: '2026-12-15T18:00:00Z',
            succeededAt: null,
          }
        : null,
    createdAt: '2026-12-15T09:00:00Z',
  };
}

export const MOCK_ARCHIVE_ROLL_DETAIL = {
  archiveRollId: 88,
  filmRollId: 7001,
  rollSequence: 1,
  serviceOrderId: 401,
  orderCode: 'ORD-2026-0401',
  filmLabId: 101,
  labName: 'Saigon Analog Studio',
  filmStockId: 1,
  filmStockName: 'Kodak Portra 400',
  filmFormatId: 1,
  filmFormatName: '35mm (135)',
  exposureCount: 36,
  fullResolutionLink: 'https://storage.filmlink.vn/archive-88.zip',
  linkVerifiedAt: '2026-12-15T10:00:00Z',
  deliveredAt: '2026-12-15T10:05:00Z',
  camera: 'Nikon FM2n',
  lens: 'Nikkor 50mm f/1.4 AI-S',
  shotOn: '2026-12-10',
  location: 'Đà Lạt, Lâm Đồng',
  note: 'Màu da ấm và độ tương phản dịu.',
  frameCountDiscrepancyNote: null,
  previews: [
    {
      id: 9001,
      frameNumber: 1,
      widthPx: 2048,
      heightPx: 1365,
      sizeBytes: 1245184,
      checksumSha256: 'abc123def456',
      url: TINY_PNG_DATA_URI,
      createdAt: '2026-12-15T10:00:00Z',
    },
    {
      id: 9002,
      frameNumber: 2,
      widthPx: 2048,
      heightPx: 1365,
      sizeBytes: 1180000,
      checksumSha256: 'def456ghi789',
      url: TINY_ALT_PNG_DATA_URI,
      createdAt: '2026-12-15T10:01:00Z',
    },
  ],
};

export const MOCK_NOTIFICATIONS = [
  {
    id: 301,
    type: 'ORDER_STATUS',
    title: 'Cuộn Kodak Portra 400 đã có ảnh scan',
    content: 'Đơn ORD-2026-0401 đã giao bản xem trước 36 khung hình.',
    linkPath: '/orders',
    targetType: 'SERVICE_ORDER',
    targetId: 401,
    read: false,
    readAt: null,
    createdAt: '2026-12-15T11:30:00Z',
  },
  {
    id: 302,
    type: 'MARKETPLACE',
    title: 'Lab đã gửi đề xuất giá ký gửi',
    content: 'Nikon FE2 Chrome nhận được mức đề xuất mới từ Saigon Analog Studio.',
    linkPath: '/marketplace?tab=mine',
    targetType: 'CONSIGNMENT_ITEM',
    targetId: 601,
    read: true,
    readAt: '2026-12-15T09:00:00Z',
    createdAt: '2026-12-14T18:00:00Z',
  },
];

export const MOCK_SELLER_ITEMS = [
  {
    id: 601,
    itemName: 'Nikon FE2 Chrome + 50mm f/1.8',
    itemType: 'CAMERA_BODY',
    status: 'NEGOTIATING',
    closingReason: null,
    filmLabId: 101,
    labName: 'Saigon Analog Studio',
    sellerAccountId: 10,
    sellerName: 'Vinh Le Cong',
    grade: 'A',
    desiredPriceVnd: 7500000,
    agreedPriceVnd: null,
    pendingOffer: {
      id: 71,
      roundNumber: 1,
      offeredByParty: 'LAB',
      priceVnd: 7000000,
      justification: 'Thân máy đẹp, tốc chuẩn, kính trước có 1 hạt bụi nhỏ.',
      responseDueAt: '2026-12-17T12:00:00Z',
    },
    listing: null,
    listingId: null,
    listingStatus: null,
    saleStatus: null,
    sellerPayoutVnd: null,
  },
  {
    id: 602,
    itemName: 'Olympus Mju II Quartz',
    itemType: 'CAMERA_BODY',
    status: 'NEGOTIATING',
    closingReason: null,
    filmLabId: 101,
    labName: 'Saigon Analog Studio',
    sellerAccountId: 10,
    sellerName: 'Vinh Le Cong',
    grade: 'B',
    desiredPriceVnd: 5200000,
    agreedPriceVnd: null,
    pendingOffer: {
      id: 72,
      roundNumber: 2,
      offeredByParty: 'SELLER',
      priceVnd: 4950000,
      justification: 'Đang chờ Lab xác nhận mức giá đối ứng.',
      responseDueAt: '2026-12-17T12:00:00Z',
    },
    listing: null,
    listingId: null,
    listingStatus: null,
    saleStatus: null,
    sellerPayoutVnd: null,
  },
];

export function buildSellerItemDetail(itemId: number, offeredByParty: 'LAB' | 'SELLER') {
  const offerId = itemId === 602 ? 72 : 71;
  return {
    item: offeredByParty === 'SELLER' ? MOCK_SELLER_ITEMS[1] : MOCK_SELLER_ITEMS[0],
    sellerName: 'Vinh Le Cong',
    sellerPhone: '0909123456',
    sellerDescription: 'Máy hoạt động hoàn hảo, đo sáng chính xác, bao test cuộn đầu.',
    offers: [
      {
        id: offerId,
        consignmentItemId: itemId,
        itemStatus: 'NEGOTIATING',
        agreedPriceVnd: null,
        purpose: offeredByParty === 'SELLER' ? 'PRICE_REDUCTION' : 'INITIAL',
        roundNumber: offeredByParty === 'SELLER' ? 2 : 1,
        offeredByParty,
        offeredByAccountId: offeredByParty === 'SELLER' ? 10 : 101,
        priceVnd: offeredByParty === 'SELLER' ? 4950000 : 7000000,
        justification:
          offeredByParty === 'SELLER'
            ? 'Đã giảm nhẹ so với giá kỳ vọng, kính hoàn toàn sạch.'
            : 'Thân máy đẹp, đo sáng ổn, đề xuất niêm yết 7.000.000đ.',
        status: 'PENDING',
        responseDueAt: '2026-12-17T12:00:00Z',
        respondedAt: null,
        createdAt: '2026-12-15T10:00:00Z',
      },
    ],
    conditionReport: {
      id: 501,
      consignmentItemId: itemId,
      itemStatus: 'NEGOTIATING',
      overallGrade: 'A',
      conclusion: 'ACCEPTED',
      declineReason: null,
      correctedItemName: null,
      discrepancyNote: null,
      filmExpiryDate: null,
      inspectorAccountId: 201,
      inspectedAt: '2026-12-15T09:30:00Z',
      checks: [
        { checkCode: 'SHUTTER', result: 'PASS', note: 'Đủ tốc 1s–1/4000s' },
        { checkCode: 'LIGHT_METERING', result: 'PASS', note: 'Khớp máy đo chuẩn' },
      ],
      photos: [
        {
          id: 801,
          source: 'INSPECTION',
          displayOrder: 0,
          blobKey: 'consignments/801.jpg',
          downloadUrl: TINY_PNG_DATA_URI,
        },
        {
          id: 802,
          source: 'INSPECTION',
          displayOrder: 1,
          blobKey: 'consignments/802.jpg',
          downloadUrl: TINY_ALT_PNG_DATA_URI,
        },
      ],
    },
  };
}

export const MOCK_BUYER_SALES = [
  {
    id: 851,
    saleCode: 'SALE-2026-0851',
    status: 'AWAITING_PAYMENT',
    listing: {
      id: 5,
      title: 'Olympus OM-1n + Zuiko 50mm f/1.8',
      thumbnailUrl: TINY_PNG_DATA_URI,
    },
    listingId: 5,
    listingTitle: 'Olympus OM-1n + Zuiko 50mm f/1.8',
    thumbnailUrl: TINY_PNG_DATA_URI,
    filmLabId: 101,
    labName: 'Saigon Analog Studio',
    paymentMethod: 'ONLINE',
    handoverMethod: 'PICKUP_AT_LAB',
    totalVnd: 4500000,
    paymentDueAt: '2026-12-16T12:00:00Z',
    handedOverAt: null,
    cancellationReason: null,
  },
];

export const MOCK_LISTING_DETAIL_PICKUP_ONLY = {
  id: 99,
  consignmentItemId: 699,
  itemStatus: 'LISTED',
  filmLabId: 101,
  labName: 'Saigon Analog Studio',
  labAddress: '12 Nguyễn Đình Chiểu, Quận 1, TP.HCM',
  itemType: 'CAMERA_BODY',
  itemName: 'Pentax K1000',
  title: 'Pentax K1000 + SMC 50mm f/2 — Nhận trực tiếp tại Lab',
  description: 'Máy cơ toàn phần bền bỉ, kiểm định đầy đủ tại Saigon Analog Studio.',
  priceVnd: 3200000,
  isPickupAtLab: false,
  isDeliveryAvailable: false,
  status: 'ON_SALE',
  consignmentStartedAt: '2026-12-01T08:00:00Z',
  publishedAt: '2026-12-02T08:00:00Z',
  expiresAt: '2027-01-02T08:00:00Z',
  conditionReport: {
    id: 599,
    consignmentItemId: 699,
    itemStatus: 'LISTED',
    overallGrade: 'B',
    conclusion: 'ACCEPTED',
    declineReason: null,
    correctedItemName: null,
    discrepancyNote: null,
    filmExpiryDate: null,
    inspectorAccountId: 201,
    inspectedAt: '2026-12-01T10:00:00Z',
    checks: [{ checkCode: 'SHUTTER', result: 'PASS', note: 'Ổn định' }],
    photos: [
      {
        id: 899,
        source: 'INSPECTION',
        displayOrder: 0,
        blobKey: 'consignments/899.jpg',
        downloadUrl: TINY_PNG_DATA_URI,
      },
      {
        id: 900,
        source: 'INSPECTION',
        displayOrder: 1,
        blobKey: 'consignments/900.jpg',
        downloadUrl: TINY_ALT_PNG_DATA_URI,
      },
    ],
  },
};

export const MOCK_NEG_PREVIEW_SESSION_AWAITING = {
  id: 301,
  sessionCode: 'NPS-2026-0301',
  sourceType: 'ARCHIVE_SCAN_FILE',
  detectedBaseType: 'C41_COLOR_NEGATIVE',
  status: 'AWAITING_INTENT',
  regenerationCount: 0,
  maxRegenerations: 3,
  downloadUnlockType: 'LOCKED',
  previewWatermarkedUrl: null,
  expiresAt: '2026-12-16T12:00:00Z',
  createdAt: '2026-12-15T12:00:00Z',
  updatedAt: '2026-12-15T12:00:00Z',
  sourceScanFileId: 9001,
  sourceSignedUrl: TINY_PNG_DATA_URI,
  baseInvertedSignedUrl: TINY_ALT_PNG_DATA_URI,
  exposureDiagnosisVn: 'Cuộn âm bản C-41 đủ sáng, vùng highlights giữ chi tiết tốt.',
  aiInspectionSummaryVn: 'Khuyến nghị giữ cân bằng trắng trung tính hơi ấm cho tông da.',
  assistantQuestionVn: 'Bạn muốn bản dương bản ưu tiên tông màu nào?',
  suggestedIntents: [
    {
      code: 'WARM_PORTRA',
      labelVn: 'Ấm áp Kodak Portra',
      promptText: 'Chỉnh màu ấm áp tự nhiên theo tông Portra 400 và giữ chi tiết vùng sáng.',
    },
    {
      code: 'CLASSIC_NEUTRAL',
      labelVn: 'Trung tính chuẩn lab',
      promptText: 'Cân bằng trắng trung tính, độ tương phản vừa phải đúng màu phim gốc.',
    },
  ],
  userIntentPrompt: null,
  unlockFeeVnd: 15000,
  remainingDailyFreeQuota: 1,
  downloadUnlockedAt: null,
  isFallback: false,
  turns: [],
};

export const MOCK_NEG_PREVIEW_SESSION_READY = {
  ...MOCK_NEG_PREVIEW_SESSION_AWAITING,
  status: 'READY',
  regenerationCount: 1,
  previewWatermarkedUrl: TINY_ALT_PNG_DATA_URI,
  userIntentPrompt: 'Chỉnh màu ấm áp tự nhiên theo tông Portra 400.',
  turns: [
    {
      id: 1,
      turnNumber: 1,
      userIntentPrompt: 'Chỉnh màu ấm áp tự nhiên theo tông Portra 400.',
      assistantReplyVn: 'Đã tạo bản xem trước dương bản ấm áp và cân bằng sắc da tự nhiên.',
      previewWatermarkedUrl: TINY_ALT_PNG_DATA_URI,
      isFallback: false,
      createdAt: '2026-12-15T12:02:00Z',
    },
  ],
};
