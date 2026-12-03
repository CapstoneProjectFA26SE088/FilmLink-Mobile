import { z } from 'zod';
import {
  ConditionCheckCode,
  ConditionCheckResult,
  ConditionConclusion,
  ConditionGrade,
  ConsignmentBookingStatus,
  ConsignmentClosingReason,
  ConsignmentHandoverMethod,
  ConsignmentItemStatus,
  ConsignmentItemType,
  ConsignmentListingStatus,
  ConsignmentPaymentMethod,
  ConsignmentPhotoSource,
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
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
  sort: z.string().min(1).optional(),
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
});
export type CreateConsignmentPurchaseRequest = z.infer<
  typeof CreateConsignmentPurchaseRequestSchema
>;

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
