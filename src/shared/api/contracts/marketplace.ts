import { z } from 'zod';
import {
  ConditionCheckCode,
  ConditionCheckResult,
  ConditionConclusion,
  ConditionGrade,
  ConsignmentBookingStatus,
  ConsignmentClosingReason,
  ConsignmentExpiryChoice,
  ConsignmentHandoverMethod,
  ConsignmentItemStatus,
  ConsignmentItemType,
  ConsignmentListingStatus,
  ConsignmentPaymentMethod,
  ConsignmentPhotoSource,
  ConsignmentReturnRequestStatus,
  ConsignmentSaleStatus,
  PriceOfferParty,
  PriceOfferPurpose,
  PriceOfferStatus,
} from '@/shared/domain';
import {
  createPageResponseSchema,
  IsoTimestampSchema,
  type PageResponse,
  PositiveIdSchema,
  UuidSchema,
} from './common';
import { PaymentLinkSchema } from './payments';

export const LocalDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const ConsignmentListingListParamsSchema = z.object({
  itemType: z.enum(ConsignmentItemType).optional(),
  minPriceVnd: z.number().int().nonnegative().optional(),
  maxPriceVnd: z.number().int().nonnegative().optional(),
  grade: z.enum(ConditionGrade).optional(),
  filmLabId: PositiveIdSchema.optional(),
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
  sort: z.enum(['price', 'newest']).optional(),
});
export type ConsignmentListingListParams = z.infer<typeof ConsignmentListingListParamsSchema>;

export const ConsignmentSlotResponseSchema = z.object({
  slotStartAt: IsoTimestampSchema,
  slotEndAt: IsoTimestampSchema,
  capacity: z.number().int().nonnegative(),
  bookedCount: z.number().int().nonnegative(),
  available: z.boolean(),
});
export type ConsignmentSlotResponse = z.infer<typeof ConsignmentSlotResponseSchema>;
export const ConsignmentSlotListSchema = z.array(ConsignmentSlotResponseSchema);

export const ConsignmentPhotoResponseSchema = z.object({
  id: PositiveIdSchema,
  source: z.enum(ConsignmentPhotoSource).nullable(),
  displayOrder: z.number().int().nonnegative(),
  blobKey: z.string().min(1),
  downloadUrl: z.string().nullable(),
});
export type ConsignmentPhotoResponse = z.infer<typeof ConsignmentPhotoResponseSchema>;

export const ConditionCheckResponseSchema = z.object({
  checkCode: z.enum(ConditionCheckCode),
  result: z.enum(ConditionCheckResult),
  note: z.string().nullable(),
});
export type ConditionCheckResponse = z.infer<typeof ConditionCheckResponseSchema>;

export const ConditionReportResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.enum(ConsignmentItemStatus).nullable(),
  overallGrade: z.enum(ConditionGrade).nullable(),
  conclusion: z.enum(ConditionConclusion),
  declineReason: z.string().nullable(),
  correctedItemName: z.string().nullable(),
  discrepancyNote: z.string().nullable(),
  filmExpiryDate: LocalDateSchema.nullable(),
  inspectorAccountId: PositiveIdSchema,
  inspectedAt: IsoTimestampSchema,
  checks: z.array(ConditionCheckResponseSchema),
  photos: z.array(ConsignmentPhotoResponseSchema),
});
export type ConditionReportResponse = z.infer<typeof ConditionReportResponseSchema>;

export const ConsignmentListingSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentItemId: PositiveIdSchema,
  filmLabId: PositiveIdSchema,
  labName: z.string().nullable(),
  itemType: z.enum(ConsignmentItemType).nullable(),
  overallGrade: z.enum(ConditionGrade).nullable(),
  title: z.string().min(1),
  priceVnd: z.number().int().nonnegative(),
  isPickupAtLab: z.boolean(),
  isDeliveryAvailable: z.boolean(),
  status: z.enum(ConsignmentListingStatus),
  thumbnailUrl: z.string().nullable(),
  publishedAt: IsoTimestampSchema,
  expiresAt: IsoTimestampSchema,
  hiddenReason: z.string().nullable().optional(),
  version: z.number().int().nonnegative().nullable().optional(),
});
export type ConsignmentListingSummaryResponse = z.infer<
  typeof ConsignmentListingSummaryResponseSchema
>;
export const ConsignmentListingPageResponseSchema = createPageResponseSchema(
  ConsignmentListingSummaryResponseSchema,
);
export type ConsignmentListingPageResponse = PageResponse<ConsignmentListingSummaryResponse>;

export const ConsignmentListingDetailResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.enum(ConsignmentItemStatus),
  filmLabId: PositiveIdSchema,
  labName: z.string().nullable(),
  labAddress: z.string().nullable(),
  itemType: z.enum(ConsignmentItemType),
  itemName: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  priceVnd: z.number().int().nonnegative(),
  isPickupAtLab: z.boolean(),
  isDeliveryAvailable: z.boolean(),
  status: z.enum(ConsignmentListingStatus),
  consignmentStartedAt: IsoTimestampSchema.nullable(),
  publishedAt: IsoTimestampSchema,
  expiresAt: IsoTimestampSchema,
  hiddenReason: z.string().nullable().optional(),
  version: z.number().int().nonnegative().nullable().optional(),
  conditionReport: ConditionReportResponseSchema,
});
export type ConsignmentListingDetailResponse = z.infer<
  typeof ConsignmentListingDetailResponseSchema
>;

export const CreateConsignmentItemRequestSchema = z.object({
  itemType: z.enum(ConsignmentItemType),
  itemName: z.string().trim().min(2).max(150),
  sellerDescription: z.string().trim().min(20).max(2000),
  desiredPriceVnd: z.number().int().min(1).max(500_000_000).nullable().optional(),
});
export type CreateConsignmentItemRequest = z.infer<typeof CreateConsignmentItemRequestSchema>;

export const CreateConsignmentBookingRequestSchema = z.object({
  filmLabId: PositiveIdSchema,
  slotStartAt: IsoTimestampSchema,
  item: CreateConsignmentItemRequestSchema,
});
export type CreateConsignmentBookingRequest = z.infer<typeof CreateConsignmentBookingRequestSchema>;

export const ConsignmentItemResponseSchema = z.object({
  id: PositiveIdSchema,
  bookingId: PositiveIdSchema,
  itemType: z.enum(ConsignmentItemType),
  itemName: z.string().min(1),
  sellerDescription: z.string(),
  desiredPriceVnd: z.number().int().nonnegative().nullable(),
  status: z.enum(ConsignmentItemStatus),
  closingReason: z.enum(ConsignmentClosingReason).nullable(),
  agreedPriceVnd: z.number().int().nonnegative().nullable(),
  priceAgreedAt: IsoTimestampSchema.nullable(),
  collectionDueAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type ConsignmentItemResponse = z.infer<typeof ConsignmentItemResponseSchema>;

export const ConsignmentBookingResponseSchema = z.object({
  id: PositiveIdSchema,
  bookingCode: z.string().min(1),
  sellerAccountId: PositiveIdSchema,
  filmLabId: PositiveIdSchema,
  slotStartAt: IsoTimestampSchema,
  slotEndAt: IsoTimestampSchema,
  status: z.enum(ConsignmentBookingStatus),
  checkedInAt: IsoTimestampSchema.nullable(),
  item: ConsignmentItemResponseSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type ConsignmentBookingResponse = z.infer<typeof ConsignmentBookingResponseSchema>;

export const PriceOfferResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.enum(ConsignmentItemStatus).nullable(),
  agreedPriceVnd: z.number().int().nonnegative().nullable(),
  purpose: z.enum(PriceOfferPurpose),
  roundNumber: z.number().int().positive(),
  offeredByParty: z.enum(PriceOfferParty),
  offeredByAccountId: PositiveIdSchema,
  priceVnd: z.number().int().nonnegative(),
  justification: z.string(),
  status: z.enum(PriceOfferStatus),
  responseDueAt: IsoTimestampSchema,
  respondedAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type PriceOfferResponse = z.infer<typeof PriceOfferResponseSchema>;

export const CreateConsignmentPurchaseRequestSchema = z.object({
  idempotencyKey: UuidSchema,
  paymentMethod: z.enum(ConsignmentPaymentMethod),
  handoverMethod: z.enum(ConsignmentHandoverMethod),
  returnUrl: z.string().max(500).nullable().optional(),
});
export type CreateConsignmentPurchaseRequest = z.infer<
  typeof CreateConsignmentPurchaseRequestSchema
>;

export const CancelConsignmentRequestSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
export type CancelConsignmentRequest = z.infer<typeof CancelConsignmentRequestSchema>;

export const ConsignmentHandoverResponseSchema = z.object({
  id: PositiveIdSchema,
  handoverMethod: z.enum(ConsignmentHandoverMethod),
  recipientCodeVerified: z.boolean(),
  note: z.string().nullable(),
  performedByAccountId: PositiveIdSchema.nullable(),
  occurredAt: IsoTimestampSchema,
  photos: z.array(ConsignmentPhotoResponseSchema),
});
export type ConsignmentHandoverResponse = z.infer<typeof ConsignmentHandoverResponseSchema>;

export const ConsignmentSaleResponseSchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  consignmentListingId: PositiveIdSchema,
  listingStatus: z.enum(ConsignmentListingStatus),
  consignmentItemId: PositiveIdSchema,
  itemStatus: z.enum(ConsignmentItemStatus),
  filmLabId: PositiveIdSchema,
  buyerAccountId: PositiveIdSchema,
  paymentMethod: z.enum(ConsignmentPaymentMethod),
  handoverMethod: z.enum(ConsignmentHandoverMethod),
  status: z.enum(ConsignmentSaleStatus),
  itemPriceVnd: z.number().int().nonnegative(),
  shippingFeeVnd: z.number().int().nonnegative(),
  totalVnd: z.number().int().nonnegative(),
  consignmentFeeRate: z.number().nonnegative(),
  consignmentFeeVnd: z.number().int().nonnegative(),
  commissionRate: z.number().nonnegative(),
  commissionVnd: z.number().int().nonnegative(),
  sellerPayoutVnd: z.number().int().nonnegative(),
  paymentDueAt: IsoTimestampSchema,
  handedOverAt: IsoTimestampSchema.nullable(),
  returnWindowEndsAt: IsoTimestampSchema.nullable(),
  paymentLink: PaymentLinkSchema.nullable(),
  handover: ConsignmentHandoverResponseSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type ConsignmentSaleResponse = z.infer<typeof ConsignmentSaleResponseSchema>;

export const BuyerSaleListingBriefSchema = z.object({
  id: PositiveIdSchema,
  title: z.string().min(1).nullable(),
  thumbnailUrl: z.string().nullable(),
});
export type BuyerSaleListingBrief = z.infer<typeof BuyerSaleListingBriefSchema>;

export const BuyerSaleResponseSchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  status: z.enum(ConsignmentSaleStatus),
  listing: BuyerSaleListingBriefSchema.nullable(),
  listingId: PositiveIdSchema.nullable(),
  listingTitle: z.string().nullable(),
  thumbnailUrl: z.string().nullable(),
  filmLabId: PositiveIdSchema.nullable(),
  labName: z.string().nullable(),
  paymentMethod: z.enum(ConsignmentPaymentMethod),
  handoverMethod: z.enum(ConsignmentHandoverMethod),
  totalVnd: z.number().int().nonnegative(),
  paymentDueAt: IsoTimestampSchema,
  handedOverAt: IsoTimestampSchema.nullable(),
  cancellationReason: z.string().nullable(),
});
export type BuyerSaleResponse = z.infer<typeof BuyerSaleResponseSchema>;
export const BuyerSalePageSchema = createPageResponseSchema(BuyerSaleResponseSchema);

export const PendingOfferResponseSchema = z.object({
  id: PositiveIdSchema,
  roundNumber: z.number().int().positive(),
  offeredByParty: z.enum(PriceOfferParty),
  priceVnd: z.number().int().nonnegative(),
  justification: z.string(),
  responseDueAt: IsoTimestampSchema,
});
export type PendingOfferResponse = z.infer<typeof PendingOfferResponseSchema>;

export const ListingBriefResponseSchema = z.object({
  id: PositiveIdSchema,
  status: z.enum(ConsignmentListingStatus),
  priceVnd: z.number().int().nonnegative(),
});
export type ListingBriefResponse = z.infer<typeof ListingBriefResponseSchema>;

export const ConsignmentItemOverviewResponseSchema = z.object({
  id: PositiveIdSchema,
  itemName: z.string().min(1),
  itemType: z.enum(ConsignmentItemType),
  status: z.enum(ConsignmentItemStatus),
  closingReason: z.enum(ConsignmentClosingReason).nullable(),
  filmLabId: PositiveIdSchema.nullable(),
  labName: z.string().nullable(),
  sellerAccountId: PositiveIdSchema.nullable(),
  sellerName: z.string().nullable(),
  grade: z.enum(ConditionGrade).nullable(),
  desiredPriceVnd: z.number().int().nonnegative().nullable(),
  agreedPriceVnd: z.number().int().nonnegative().nullable(),
  pendingOffer: PendingOfferResponseSchema.nullable(),
  listing: ListingBriefResponseSchema.nullable(),
  listingId: PositiveIdSchema.nullable(),
  listingStatus: z.enum(ConsignmentListingStatus).nullable(),
  saleStatus: z.enum(ConsignmentSaleStatus).nullable(),
  sellerPayoutVnd: z.number().int().nonnegative().nullable(),
});
export type ConsignmentItemOverviewResponse = z.infer<typeof ConsignmentItemOverviewResponseSchema>;
export const ConsignmentItemOverviewPageSchema = createPageResponseSchema(
  ConsignmentItemOverviewResponseSchema,
);

export const ConsignmentItemDetailResponseSchema = z.object({
  item: ConsignmentItemOverviewResponseSchema,
  sellerName: z.string().min(1).nullable(),
  sellerPhone: z.string().nullable(),
  sellerDescription: z.string().nullable(),
  offers: z.array(PriceOfferResponseSchema),
  conditionReport: ConditionReportResponseSchema.nullable(),
});
export type ConsignmentItemDetailResponse = z.infer<typeof ConsignmentItemDetailResponseSchema>;

export const SellerBookingSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  bookingCode: z.string().min(1),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1).nullable(),
  slotStartAt: IsoTimestampSchema,
  slotEndAt: IsoTimestampSchema,
  status: z.enum(ConsignmentBookingStatus),
  checkedInAt: IsoTimestampSchema.nullable(),
  itemCount: z.number().int().nonnegative(),
});
export type SellerBookingSummaryResponse = z.infer<typeof SellerBookingSummaryResponseSchema>;
export const SellerBookingSummaryPageSchema = createPageResponseSchema(
  SellerBookingSummaryResponseSchema,
);

export const SellerSaleSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  saleCode: z.string().min(1),
  itemName: z.string().min(1).nullable(),
  status: z.enum(ConsignmentSaleStatus),
  itemPriceVnd: z.number().int().nonnegative(),
  consignmentFeeVnd: z.number().int().nonnegative(),
  commissionVnd: z.number().int().nonnegative(),
  sellerPayoutVnd: z.number().int().nonnegative(),
  handedOverAt: IsoTimestampSchema.nullable(),
  returnWindowEndsAt: IsoTimestampSchema.nullable(),
  payoutStatus: z.string().nullable(),
});
export type SellerSaleSummaryResponse = z.infer<typeof SellerSaleSummaryResponseSchema>;
export const SellerSaleSummaryPageSchema = createPageResponseSchema(
  SellerSaleSummaryResponseSchema,
);

export const SellerBookingListParamsSchema = z.object({
  status: z.enum(ConsignmentBookingStatus).optional(),
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
});
export type SellerBookingListParams = z.infer<typeof SellerBookingListParamsSchema>;

export const SellerItemListParamsSchema = z.object({
  status: z.enum(ConsignmentItemStatus).optional(),
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
});
export type SellerItemListParams = z.infer<typeof SellerItemListParamsSchema>;

export { type PaginationParams, PaginationParamsSchema } from './common';

export const CounterPriceOfferRequestSchema = z.object({
  priceVnd: z.number().int().min(1).max(500_000_000),
  justification: z.string().trim().min(1).max(500),
});
export type CounterPriceOfferRequest = z.infer<typeof CounterPriceOfferRequestSchema>;

export const RejectPriceOfferRequestSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
export type RejectPriceOfferRequest = z.infer<typeof RejectPriceOfferRequestSchema>;

export const MIN_CONSIGNMENT_RETURN_PHOTOS = 2;
export const MAX_CONSIGNMENT_RETURN_PHOTOS = 10;

export const ConsignmentExpiryChoiceRequestSchema = z
  .object({
    choice: z.enum(ConsignmentExpiryChoice),
    newPriceVnd: z.number().int().min(1).max(500_000_000).nullable().optional(),
    justification: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((payload, ctx) => {
    if (
      payload.choice === ConsignmentExpiryChoice.REDUCE_PRICE &&
      (payload.newPriceVnd === null || payload.newPriceVnd === undefined)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['newPriceVnd'],
        message: 'newPriceVnd is required when choice is REDUCE_PRICE.',
      });
    }
  });
export type ConsignmentExpiryChoiceRequest = z.infer<typeof ConsignmentExpiryChoiceRequestSchema>;

export const CreateConsignmentReturnRequestSchema = z.object({
  reason: z.string().trim().min(20).max(2000),
});
export type CreateConsignmentReturnRequest = z.infer<typeof CreateConsignmentReturnRequestSchema>;

export const ConsignmentReturnPhotoResponseSchema = z.object({
  id: PositiveIdSchema,
  url: z.string().min(1),
  displayOrder: z.number().int().nonnegative(),
});
export type ConsignmentReturnPhotoResponse = z.infer<typeof ConsignmentReturnPhotoResponseSchema>;

export const ConsignmentReturnRequestResponseSchema = z.object({
  id: PositiveIdSchema,
  consignmentSaleId: PositiveIdSchema,
  saleCode: z.string().min(1),
  buyerAccountId: PositiveIdSchema,
  filmLabId: PositiveIdSchema,
  reason: z.string().min(1),
  status: z.enum(ConsignmentReturnRequestStatus),
  labResponseNote: z.string().nullable().optional().default(null),
  respondedAt: IsoTimestampSchema.nullable().optional().default(null),
  createdAt: IsoTimestampSchema,
  photos: z.array(ConsignmentReturnPhotoResponseSchema).optional().default([]),
});
export type ConsignmentReturnRequestResponse = z.infer<
  typeof ConsignmentReturnRequestResponseSchema
>;
