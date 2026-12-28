import { z } from 'zod';
import {
  FilmRollStatus,
  HandoverMethod,
  HandoverPoint,
  MAX_EXPOSURE_COUNT,
  MAX_PUSH_PULL_STOPS,
  MAX_ROLL_COUNT,
  MAX_SHOOTING_ISO,
  MIN_EXPOSURE_COUNT,
  MIN_PUSH_PULL_STOPS,
  MIN_ROLL_COUNT,
  MIN_SHOOTING_ISO,
  OrderProgressState,
  OrderProgressStepCode,
  PaymentMethod,
  ProcessingStage,
  ProfileSource,
  ScheduleChangeChoice,
  ServiceOrderStatus,
  ServiceOrderType,
  ServiceTier,
} from '@/shared/domain';
import { PrintProfileSchema, ScanPrintProfileSchema, ScanProfileSchema } from './ai';
import {
  createPageResponseSchema,
  IsoTimestampSchema,
  PositiveIdSchema,
  UuidSchema,
  VnPhoneSchema,
} from './common';
import {
  OrderPaymentSummaryResponseSchema,
  PayAtLabCollectionResponseSchema,
  PaymentLinkSchema,
} from './payments';

export const FILM_TYPES = [
  'COLOR_NEGATIVE',
  'COLOR_REVERSAL',
  'BW_NEGATIVE',
  'BW_REVERSAL',
  'MOTION_PICTURE_NEGATIVE',
  'OTHER',
] as const;
export type FilmType = (typeof FILM_TYPES)[number];

export const FILM_TYPE_SOURCES = ['STOCK', 'PROCESS'] as const;
export type FilmTypeSource = (typeof FILM_TYPE_SOURCES)[number];

export const FILM_ROLL_WARNING_CODES = [
  'CROSS_PROCESS',
  'INCOMPATIBLE_PROCESS',
  'UNDEREXPOSED_NOT_PUSHED',
  'FREE_TEXT_STOCK',
] as const;
export type FilmRollWarningCode = (typeof FILM_ROLL_WARNING_CODES)[number];

export const FilmRollWarningResponseSchema = z.object({
  code: z.enum(FILM_ROLL_WARNING_CODES),
  message: z.string().min(1),
});
export type FilmRollWarningResponse = z.infer<typeof FilmRollWarningResponseSchema>;

export const FilmRollCatalogItemResponseSchema = z.object({
  id: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
});
export type FilmRollCatalogItemResponse = z.infer<typeof FilmRollCatalogItemResponseSchema>;

export const FilmRollStockResponseSchema = z.object({
  id: PositiveIdSchema,
  manufacturer: z.string().min(1),
  name: z.string().min(1),
  nominalIso: z.number().int().positive().nullable(),
});
export type FilmRollStockResponse = z.infer<typeof FilmRollStockResponseSchema>;

export const FilmRollContextResponseSchema = z.object({
  displayName: z.string().min(1),
  filmStock: FilmRollStockResponseSchema.nullable().optional().default(null),
  filmStockNameText: z.string().nullable().optional().default(null),
  format: FilmRollCatalogItemResponseSchema,
  process: FilmRollCatalogItemResponseSchema,
  filmType: z.enum(FILM_TYPES),
  filmTypeLabel: z.string().min(1),
  filmTypeSource: z.enum(FILM_TYPE_SOURCES),
  shootingIso: z.number().int().positive().nullable().optional().default(null),
  pushPullStops: z.number().int().nullable().optional().default(null),
  pushPullLabel: z.string().nullable().optional().default(null),
  isoOffsetStops: z.number().nullable().optional().default(null),
  crossProcess: z.boolean().optional().default(false),
  warnings: z.array(FilmRollWarningResponseSchema).optional().default([]),
});
export type FilmRollContextResponse = z.infer<typeof FilmRollContextResponseSchema>;

export const FilmRollRequestSchema = z
  .object({
    filmStockId: PositiveIdSchema.nullable().optional(),
    filmStockNameText: z.string().trim().max(100).nullable().optional(),
    filmFormatId: PositiveIdSchema,
    exposureCount: z.number().int().min(MIN_EXPOSURE_COUNT).max(MAX_EXPOSURE_COUNT),
    shootingIso: z.number().int().min(MIN_SHOOTING_ISO).max(MAX_SHOOTING_ISO).nullable().optional(),
    servicePackageId: PositiveIdSchema,
    servicePackageScanOptionId: PositiveIdSchema.nullable().optional(),
    pushPullStops: z
      .number()
      .int()
      .min(MIN_PUSH_PULL_STOPS)
      .max(MAX_PUSH_PULL_STOPS)
      .nullable()
      .optional(),
    crossProcessConfirmed: z.boolean().nullable().optional(),
  })
  .superRefine((roll, ctx) => {
    const hasId = typeof roll.filmStockId === 'number';
    const hasText = (roll.filmStockNameText?.trim().length ?? 0) > 0;
    if (hasId === hasText) {
      ctx.addIssue({
        code: 'custom',
        path: ['filmStockId'],
        message: 'Provide exactly one of filmStockId or filmStockNameText.',
      });
    }
  });
export type FilmRollRequest = z.infer<typeof FilmRollRequestSchema>;

function validatePickupOrderFields(
  order: {
    readonly filmHandoverMethod: HandoverMethod;
    readonly customerAddressLine?: string;
    readonly customerDistrict?: string;
    readonly customerProvince?: string;
    readonly customerPhone?: string;
    readonly pickupWindowStartAt?: string;
    readonly pickupWindowEndAt?: string;
  },
  ctx: z.RefinementCtx,
): void {
  if (order.filmHandoverMethod !== HandoverMethod.PICKUP) {
    return;
  }
  const requiredFields = [
    ['customerAddressLine', order.customerAddressLine?.trim()],
    ['customerDistrict', order.customerDistrict?.trim()],
    ['customerProvince', order.customerProvince?.trim()],
    ['customerPhone', order.customerPhone?.trim()],
  ] as const;
  for (const [field, value] of requiredFields) {
    if (!value) {
      ctx.addIssue({ code: 'custom', path: [field], message: `${field} is required for PICKUP.` });
    }
  }
  const startMs = Date.parse(order.pickupWindowStartAt ?? '');
  const endMs = Date.parse(order.pickupWindowEndAt ?? '');
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    ctx.addIssue({
      code: 'custom',
      path: ['pickupWindowEndAt'],
      message: 'pickupWindowEndAt must be later than pickupWindowStartAt.',
    });
  }
}

export const OrderPrintLineRequestSchema = z.object({
  printSizeId: PositiveIdSchema,
  quantity: z.number().int().min(1).max(500),
  rollSequence: z.number().int().min(1).max(20).nullable().optional(),
});
export type OrderPrintLineRequest = z.infer<typeof OrderPrintLineRequestSchema>;

export const ConfirmedProfileRequestSchema = z.object({
  profile: ScanPrintProfileSchema,
  source: z.enum(ProfileSource),
});
export type ConfirmedProfileRequest = z.infer<typeof ConfirmedProfileRequestSchema>;

export const CreateServiceOrderRequestSchema = z
  .object({
    idempotencyKey: UuidSchema.optional(),
    filmLabId: PositiveIdSchema,
    serviceTier: z.enum(ServiceTier),
    filmHandoverMethod: z.enum(HandoverMethod),
    paymentMethod: z.enum(PaymentMethod),
    specialRequest: z.string().max(500).optional(),
    customerAddressLine: z.string().max(255).optional(),
    customerDistrict: z.string().max(100).optional(),
    customerProvince: z.string().max(100).optional(),
    customerPhone: VnPhoneSchema.optional(),
    pickupWindowStartAt: IsoTimestampSchema.optional(),
    pickupWindowEndAt: IsoTimestampSchema.optional(),
    rolls: z.array(FilmRollRequestSchema).min(MIN_ROLL_COUNT).max(MAX_ROLL_COUNT),
    printLines: z.array(OrderPrintLineRequestSchema).max(20).nullable().optional(),
    profile: ConfirmedProfileRequestSchema.nullable().optional(),
  })
  .superRefine(validatePickupOrderFields);
export type CreateServiceOrderRequest = z.infer<typeof CreateServiceOrderRequestSchema>;

export const SubmitServiceOrderRequestSchema = CreateServiceOrderRequestSchema.safeExtend({
  idempotencyKey: UuidSchema,
});
export type SubmitServiceOrderRequest = z.infer<typeof SubmitServiceOrderRequestSchema>;

export const OrderQuoteRollResponseSchema = z.object({
  rollSequence: z.number().int().positive(),
  servicePackageId: PositiveIdSchema,
  packageName: z.string().min(1),
  servicePackageScanOptionId: PositiveIdSchema.nullable(),
  scanResolutionLabel: z.string().nullable(),
  pushPullStops: z.number().int().min(MIN_PUSH_PULL_STOPS).max(MAX_PUSH_PULL_STOPS),
  unitPriceVnd: z.number().int().nonnegative(),
  scanOptionPriceVnd: z.number().int().nonnegative(),
  pushPullSurchargeVnd: z.number().int().nonnegative(),
  rollPriceVnd: z.number().int().nonnegative(),
  expressSurchargeVnd: z.number().int().nonnegative().optional().default(0),
  film: FilmRollContextResponseSchema.nullable().optional().default(null),
});
export type OrderQuoteRollResponse = z.infer<typeof OrderQuoteRollResponseSchema>;

export const PrintLineQuoteResponseSchema = z.object({
  printSizeId: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
  quantity: z.number().int().positive(),
  rollSequence: z.number().int().positive().nullable().optional().default(null),
  unitPriceVnd: z.number().int().nonnegative(),
  amountVnd: z.number().int().nonnegative(),
});
export type PrintLineQuoteResponse = z.infer<typeof PrintLineQuoteResponseSchema>;

export const ServiceOrderQuoteResponseSchema = z.object({
  serviceTier: z.enum(ServiceTier).optional().default(ServiceTier.STANDARD),
  rolls: z.array(OrderQuoteRollResponseSchema),
  subtotalVnd: z.number().int().nonnegative(),
  expressSurchargeVnd: z.number().int().nonnegative(),
  deliveryFeeVnd: z.number().int().nonnegative(),
  estimatedTotalVnd: z.number().int().nonnegative(),
  expectedReturnAt: IsoTimestampSchema,
  printLines: z.array(PrintLineQuoteResponseSchema).optional().default([]),
  printSubtotalVnd: z.number().int().nonnegative().optional().default(0),
});
export type ServiceOrderQuoteResponse = z.infer<typeof ServiceOrderQuoteResponseSchema>;

export const FilmRollDamagePhotoResponseSchema = z.object({
  id: PositiveIdSchema,
  url: z.string().min(1),
  createdAt: IsoTimestampSchema,
});
export type FilmRollDamagePhotoResponse = z.infer<typeof FilmRollDamagePhotoResponseSchema>;

export const FilmRollResponseSchema = z.object({
  id: PositiveIdSchema,
  rollSequence: z.number().int().positive(),
  filmStockId: PositiveIdSchema.nullable(),
  filmStockNameText: z.string().nullable(),
  filmFormatId: PositiveIdSchema,
  filmProcessId: PositiveIdSchema,
  servicePackageId: PositiveIdSchema,
  servicePackageScanOptionId: PositiveIdSchema.nullable(),
  exposureCount: z.number().int().positive(),
  shootingIso: z.number().int().positive().nullable(),
  pushPullStops: z.number().int(),
  unitPriceVnd: z.number().int().nonnegative(),
  scanOptionPriceVnd: z.number().int().nonnegative(),
  pushPullSurchargeVnd: z.number().int().nonnegative(),
  expressSurchargeVnd: z.number().int().nonnegative(),
  status: z.enum(FilmRollStatus),
  damageNote: z.string().nullable().optional().default(null),
  damagePhotos: z.array(FilmRollDamagePhotoResponseSchema).optional().default([]),
  archiveRollId: PositiveIdSchema.nullable().optional().default(null),
  previewScanCount: z.number().int().nonnegative().nullable().optional().default(null),
  fullResolutionLink: z.string().nullable().optional().default(null),
  scanProfile: ScanProfileSchema.nullable().optional().default(null),
  scanProfileSource: z.enum(ProfileSource).nullable().optional().default(null),
  film: FilmRollContextResponseSchema.nullable().optional().default(null),
});
export type FilmRollResponse = z.infer<typeof FilmRollResponseSchema>;

export const OrderPrintLineResponseSchema = z.object({
  id: PositiveIdSchema,
  printSizeId: PositiveIdSchema,
  printSizeCode: z.string().min(1),
  printSizeName: z.string().min(1),
  quantity: z.number().int().min(1).max(500),
  unitPriceVnd: z.number().int().nonnegative(),
  amountVnd: z.number().int().nonnegative(),
  aiNegativePreviewSessionId: PositiveIdSchema.nullable().optional().default(null),
  note: z.string().nullable().optional().default(null),
});
export type OrderPrintLineResponse = z.infer<typeof OrderPrintLineResponseSchema>;

export const ServiceOrderPrintLineDetailSchema = z.object({
  id: PositiveIdSchema,
  filmRollId: PositiveIdSchema.nullable().optional().default(null),
  rollSequence: z.number().int().positive().nullable().optional().default(null),
  printSizeId: PositiveIdSchema,
  code: z.string().min(1).nullable(),
  displayName: z.string().min(1).nullable(),
  widthMm: z.number().int().positive().nullable(),
  heightMm: z.number().int().positive().nullable(),
  quantity: z.number().int().positive(),
  unitPriceVnd: z.number().int().nonnegative(),
  amountVnd: z.number().int().nonnegative(),
  billable: z.boolean().optional().default(true),
  printProfile: PrintProfileSchema.nullable().optional().default(null),
  printProfileSource: z.enum(ProfileSource).nullable().optional().default(null),
});
export type ServiceOrderPrintLineDetail = z.infer<typeof ServiceOrderPrintLineDetailSchema>;

export const AnyOrderPrintLineSchema = z.union([
  ServiceOrderPrintLineDetailSchema,
  OrderPrintLineResponseSchema,
]);
export type AnyOrderPrintLine = z.infer<typeof AnyOrderPrintLineSchema>;

export const ServiceOrderSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  orderCode: z.string().min(1),
  status: z.enum(ServiceOrderStatus),
  orderType: z.enum(ServiceOrderType).optional().default(ServiceOrderType.DEVELOP_AND_SCAN),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1).nullable(),
  rollCount: z.number().int().nonnegative(),
  printLineCount: z.number().int().nonnegative().optional().default(0),
  estimatedTotalVnd: z.number().int().nonnegative(),
  finalTotalVnd: z.number().int().nonnegative().nullable(),
  expectedReturnAt: IsoTimestampSchema.nullable(),
  promisedReturnAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type ServiceOrderSummaryResponse = z.infer<typeof ServiceOrderSummaryResponseSchema>;

export const ServiceOrderSummaryPageSchema = createPageResponseSchema(
  ServiceOrderSummaryResponseSchema,
);

export const ServiceOrderPaymentSchema = z.union([
  OrderPaymentSummaryResponseSchema,
  PaymentLinkSchema,
]);
export type ServiceOrderPayment = z.infer<typeof ServiceOrderPaymentSchema>;

export const ServiceOrderResponseSchema = z.object({
  id: PositiveIdSchema,
  orderCode: z.string().min(1),
  status: z.enum(ServiceOrderStatus),
  orderType: z.enum(ServiceOrderType).optional().default(ServiceOrderType.DEVELOP_AND_SCAN),
  filmLabId: PositiveIdSchema,
  serviceTier: z.enum(ServiceTier),
  filmHandoverMethod: z.enum(HandoverMethod),
  paymentMethod: z.enum(PaymentMethod),
  specialRequest: z.string().nullable(),
  customerAddressLine: z.string().nullable(),
  customerDistrict: z.string().nullable(),
  customerProvince: z.string().nullable(),
  customerPhone: z.string().nullable(),
  pickupWindowStartAt: IsoTimestampSchema.nullable(),
  pickupWindowEndAt: IsoTimestampSchema.nullable(),
  estimatedTotalVnd: z.number().int().nonnegative(),
  expectedReturnAt: IsoTimestampSchema.nullable(),
  labResponseDueAt: IsoTimestampSchema.nullable(),
  rolls: z.array(FilmRollResponseSchema),
  printLines: z.array(OrderPrintLineResponseSchema).optional().default([]),
  payment: ServiceOrderPaymentSchema.nullable().optional().default(null),
  createdAt: IsoTimestampSchema,
});
export type ServiceOrderResponse = z.infer<typeof ServiceOrderResponseSchema>;

export const OrderLabBriefSchema = z.object({
  id: PositiveIdSchema,
  labName: z.string().min(1),
  addressLine: z.string(),
  district: z.string(),
  province: z.string(),
});
export type OrderLabBrief = z.infer<typeof OrderLabBriefSchema>;

export const OrderStageRecordSchema = z.object({
  stage: z.enum(ProcessingStage),
  recordedAt: IsoTimestampSchema,
  note: z.string().nullable(),
  adminReversion: z.boolean().optional().default(false),
});
export type OrderStageRecord = z.infer<typeof OrderStageRecordSchema>;

export const OrderHandoverPhotoSchema = z.object({
  id: PositiveIdSchema,
  displayOrder: z.number().int().nonnegative(),
  url: z.string().min(1),
});
export type OrderHandoverPhoto = z.infer<typeof OrderHandoverPhotoSchema>;

export const OrderHandoverResponseSchema = z.object({
  id: PositiveIdSchema,
  handoverPoint: z.enum(HandoverPoint),
  rollCount: z.number().int().nonnegative(),
  note: z.string().nullable(),
  occurredAt: IsoTimestampSchema,
  photos: z.array(OrderHandoverPhotoSchema),
});
export type OrderHandoverResponse = z.infer<typeof OrderHandoverResponseSchema>;

export const ServiceOrderDetailResponseSchema = z.object({
  id: PositiveIdSchema,
  orderCode: z.string().min(1),
  status: z.enum(ServiceOrderStatus),
  orderType: z.enum(ServiceOrderType).optional().default(ServiceOrderType.DEVELOP_AND_SCAN),
  lab: OrderLabBriefSchema.nullable(),
  serviceTier: z.enum(ServiceTier),
  filmHandoverMethod: z.enum(HandoverMethod),
  paymentMethod: z.enum(PaymentMethod),
  specialRequest: z.string().nullable(),
  customerAddressLine: z.string().nullable(),
  customerDistrict: z.string().nullable(),
  customerProvince: z.string().nullable(),
  customerPhone: z.string().nullable(),
  pickupWindowStartAt: IsoTimestampSchema.nullable(),
  pickupWindowEndAt: IsoTimestampSchema.nullable(),
  estimatedTotalVnd: z.number().int().nonnegative(),
  finalTotalVnd: z.number().int().nonnegative().nullable(),
  priceLockedAt: IsoTimestampSchema.nullable(),
  expectedReturnAt: IsoTimestampSchema.nullable(),
  promisedReturnAt: IsoTimestampSchema.nullable(),
  acceptedAt: IsoTimestampSchema.nullable(),
  deliveredAt: IsoTimestampSchema.nullable(),
  closedAt: IsoTimestampSchema.nullable(),
  cancelledAt: IsoTimestampSchema.nullable().optional().default(null),
  cancellationReason: z.string().nullable().optional().default(null),
  cancellationFeeVnd: z.number().int().nonnegative().nullable().optional().default(null),
  keepNegativesAtLab: z.boolean().optional().default(false),
  filmReturnPending: z.boolean().optional().default(false),
  rolls: z.array(FilmRollResponseSchema),
  printLines: z.array(AnyOrderPrintLineSchema).optional().default([]),
  printSubtotalVnd: z.number().int().nonnegative().optional().default(0),
  outstandingVnd: z.number().int().nonnegative().nullable().optional().default(null),
  stages: z.array(OrderStageRecordSchema),
  handovers: z.array(OrderHandoverResponseSchema),
  payment: OrderPaymentSummaryResponseSchema.nullable().optional().default(null),
  payAtLabCollection: PayAtLabCollectionResponseSchema.nullable().optional(),
  createdAt: IsoTimestampSchema,
});
export type ServiceOrderDetailResponse = z.infer<typeof ServiceOrderDetailResponseSchema>;

export const CancellationQuoteResponseSchema = z.object({
  cancellable: z.boolean(),
  reasonIfNot: z.string().nullable().optional().default(null),
  netPaidVnd: z.number().int().nonnegative(),
  feeRatePercent: z.number().nonnegative(),
  feeVnd: z.number().int().nonnegative(),
  refundVnd: z.number().int().nonnegative(),
  filmReturnRequired: z.boolean(),
});
export type CancellationQuoteResponse = z.infer<typeof CancellationQuoteResponseSchema>;

export const CancelServiceOrderRequestSchema = z.object({
  reason: z.string().trim().min(10).max(500),
});
export type CancelServiceOrderRequest = z.infer<typeof CancelServiceOrderRequestSchema>;

export const ScheduleChangeAnswerRequestSchema = z.object({
  choice: z.enum(ScheduleChangeChoice),
  note: z.string().max(300).optional(),
});
export type ScheduleChangeAnswerRequest = z.infer<typeof ScheduleChangeAnswerRequestSchema>;

export const ServiceOrderListParamsSchema = z.object({
  status: z.enum(ServiceOrderStatus).optional(),
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
});
export type ServiceOrderListParams = z.infer<typeof ServiceOrderListParamsSchema>;

export const OrderProgressStageResponseSchema = z.object({
  code: z.enum(ProcessingStage),
  label: z.string().min(1),
  state: z.enum(OrderProgressState),
  at: IsoTimestampSchema.nullable(),
});
export type OrderProgressStageResponse = z.infer<typeof OrderProgressStageResponseSchema>;

export const OrderProgressStepResponseSchema = z.object({
  code: z.enum(OrderProgressStepCode),
  label: z.string().min(1),
  state: z.enum(OrderProgressState),
  at: IsoTimestampSchema.nullable(),
  dueAt: IsoTimestampSchema.nullable(),
  overdue: z.boolean(),
  note: z.string().nullable(),
  children: z.array(OrderProgressStageResponseSchema),
});
export type OrderProgressStepResponse = z.infer<typeof OrderProgressStepResponseSchema>;

export const OrderProgressBlockedResponseSchema = z.object({
  reason: z.string(),
  statusBeforeSuspension: z.enum(ServiceOrderStatus).nullable(),
});
export type OrderProgressBlockedResponse = z.infer<typeof OrderProgressBlockedResponseSchema>;

export const PhotographerOrderProgressRollResponseSchema = z.object({
  displayName: z.string().min(1),
  status: z.enum(FilmRollStatus),
  previewCount: z.number().int().nonnegative(),
});
export type PhotographerOrderProgressRollResponse = z.infer<
  typeof PhotographerOrderProgressRollResponseSchema
>;

export const PhotographerOrderProgressResponseSchema = z.object({
  orderId: PositiveIdSchema,
  orderCode: z.string().min(1),
  status: z.enum(ServiceOrderStatus),
  currentStep: z.enum(OrderProgressStepCode).nullable(),
  blocked: OrderProgressBlockedResponseSchema.nullable(),
  steps: z.array(OrderProgressStepResponseSchema),
  rolls: z.array(PhotographerOrderProgressRollResponseSchema),
  actions: z.array(z.unknown()).optional().default([]),
  generatedAt: IsoTimestampSchema,
});
export type PhotographerOrderProgressResponse = z.infer<
  typeof PhotographerOrderProgressResponseSchema
>;
