import { z } from 'zod';
import { PhotographerTransactionType } from '@/shared/domain';
import {
  createPageResponseSchema,
  IsoTimestampSchema,
  PaginationParamsSchema,
  PositiveIdSchema,
} from './common';

export const VnpaySandboxUrlRequestSchema = z.object({
  amountVnd: z.number().int().min(10_000).max(50_000_000),
  bankCode: z
    .string()
    .regex(/^[A-Za-z0-9]{2,20}$/)
    .optional(),
  locale: z.enum(['vn', 'en']).optional(),
});
export type VnpaySandboxUrlRequest = z.infer<typeof VnpaySandboxUrlRequestSchema>;

export const VnpaySandboxUrlResponseSchema = z.object({
  paymentUrl: z.string().min(1),
});
export type VnpaySandboxUrlResponse = z.infer<typeof VnpaySandboxUrlResponseSchema>;

export const PAYMENT_PURPOSES = [
  'ORDER_PAYMENT',
  'ORDER_TOP_UP',
  'ORDER_REFUND',
  'SALE_PAYMENT',
  'SALE_REFUND',
  'DEBT_PAYMENT',
] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export const PAYMENT_DIRECTIONS = ['IN', 'OUT'] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export const PAYMENT_RECORD_METHODS = ['VNPAY', 'PAY_AT_LAB', 'COD', 'BANK_TRANSFER'] as const;
export type PaymentRecordMethod = (typeof PAYMENT_RECORD_METHODS)[number];

export const PAYMENT_RECORD_STATUSES = [
  'PENDING',
  'SUCCEEDED',
  'FAILED',
  'EXPIRED',
  'CANCELLED',
  'AWAITING_MANUAL',
] as const;
export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export const PAYMENT_CONFIRMATION_STATUSES = [
  'NOT_REQUIRED',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'DISPUTED',
] as const;
export type PaymentConfirmationStatus = (typeof PAYMENT_CONFIRMATION_STATUSES)[number];

export const PaymentLinkSchema = z.object({
  paymentId: PositiveIdSchema,
  transactionCode: z.string().min(1),
  paymentUrl: z.string().min(1),
  expiresAt: IsoTimestampSchema,
});
export type PaymentLink = z.infer<typeof PaymentLinkSchema>;

export const OrderPaymentSummaryResponseSchema = z.object({
  paymentId: PositiveIdSchema,
  transactionCode: z.string().min(1),
  purpose: z.enum(PAYMENT_PURPOSES),
  method: z.enum(PAYMENT_RECORD_METHODS),
  status: z.enum(PAYMENT_RECORD_STATUSES),
  amountVnd: z.number().int().nonnegative(),
  netPaidVnd: z.number().int().nonnegative(),
  paymentUrl: z.string().nullable().optional().default(null),
  expiresAt: IsoTimestampSchema.nullable().optional().default(null),
  succeededAt: IsoTimestampSchema.nullable().optional().default(null),
});
export type OrderPaymentSummaryResponse = z.infer<typeof OrderPaymentSummaryResponseSchema>;

export const PaymentResponseSchema = z.object({
  id: PositiveIdSchema,
  transactionCode: z.string().min(1),
  purpose: z.enum(PAYMENT_PURPOSES),
  direction: z.enum(PAYMENT_DIRECTIONS),
  method: z.enum(PAYMENT_RECORD_METHODS),
  status: z.enum(PAYMENT_RECORD_STATUSES),
  amountVnd: z.number().int().nonnegative(),
  serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
  counterpartyAccountId: PositiveIdSchema.nullable().optional().default(null),
  paymentUrl: z.string().nullable().optional().default(null),
  paymentUrlExpiresAt: IsoTimestampSchema.nullable().optional().default(null),
  gatewayTransactionNo: z.string().nullable().optional().default(null),
  gatewayResponseCode: z.string().nullable().optional().default(null),
  gatewayBankCode: z.string().nullable().optional().default(null),
  confirmationStatus: z.enum(PAYMENT_CONFIRMATION_STATUSES).optional().default('NOT_REQUIRED'),
  confirmedAt: IsoTimestampSchema.nullable().optional().default(null),
  succeededAt: IsoTimestampSchema.nullable().optional().default(null),
  failureReason: z.string().nullable().optional().default(null),
  createdAt: IsoTimestampSchema,
});
export type PaymentResponse = z.infer<typeof PaymentResponseSchema>;

export const PaymentReturnResponseSchema = z.object({
  transactionCode: z.string().nullable().optional().default(null),
  success: z.boolean(),
  responseCode: z.string().nullable().optional().default(null),
  message: z.string().nullable().optional().default(null),
  amountVnd: z.number().int().nonnegative().nullable().optional().default(null),
  serviceOrderId: PositiveIdSchema.nullable().optional().default(null),
  consignmentSaleId: PositiveIdSchema.nullable().optional().default(null),
  paymentStatus: z.enum(PAYMENT_RECORD_STATUSES).nullable().optional().default(null),
});
export type PaymentReturnResponse = z.infer<typeof PaymentReturnResponseSchema>;

export const VnpayReturnQueryParamsSchema = z.record(z.string(), z.string());
export type VnpayReturnQueryParams = z.infer<typeof VnpayReturnQueryParamsSchema>;

export const UpdatePayoutAccountRequestSchema = z.object({
  bankName: z.string().trim().min(1).max(100),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{6,30}$/),
  accountHolderName: z.string().trim().min(2).max(100),
});
export type UpdatePayoutAccountRequest = z.infer<typeof UpdatePayoutAccountRequestSchema>;

export const PayoutAccountResponseSchema = z.object({
  id: PositiveIdSchema,
  filmLabId: PositiveIdSchema.nullable(),
  bankName: z.string().min(1),
  bankAccountNumber: z.string().min(1),
  accountHolderName: z.string().min(1),
  updatedAt: IsoTimestampSchema,
});
export type PayoutAccountResponse = z.infer<typeof PayoutAccountResponseSchema>;

export const PayoutItemResponseSchema = z.object({
  id: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema.nullable(),
  consignmentSaleId: PositiveIdSchema.nullable(),
  amountVnd: z.number().int(),
  itemType: z.string().nullable().optional().default(null),
});
export type PayoutItemResponse = z.infer<typeof PayoutItemResponseSchema>;

export const PayoutResponseSchema = z.object({
  id: PositiveIdSchema,
  payoutCode: z.string().min(1),
  recipientType: z.string().min(1),
  filmLabId: PositiveIdSchema.nullable(),
  recipientAccountId: PositiveIdSchema.nullable(),
  amountVnd: z.number().int().nonnegative(),
  status: z.string().min(1),
  bankName: z.string().nullable(),
  bankAccountNumber: z.string().nullable(),
  accountHolderName: z.string().nullable(),
  receiptBlobKey: z.string().nullable(),
  receiptUrl: z.string().nullable(),
  executedByAccountId: PositiveIdSchema.nullable(),
  paidAt: IsoTimestampSchema.nullable(),
  failureReason: z.string().nullable(),
  version: z.number().int().nonnegative(),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  items: z.array(PayoutItemResponseSchema),
});
export type PayoutResponse = z.infer<typeof PayoutResponseSchema>;
export const PayoutPageSchema = createPageResponseSchema(PayoutResponseSchema);

export const CreateOrderPaymentUrlRequestSchema = z.object({
  returnUrl: z.string().max(500).nullable().optional(),
});
export type CreateOrderPaymentUrlRequest = z.infer<typeof CreateOrderPaymentUrlRequestSchema>;

export const PAY_AT_LAB_CONFIRMATION_STATUSES = [
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'DISPUTED',
] as const;
export type PayAtLabConfirmationStatus = (typeof PAY_AT_LAB_CONFIRMATION_STATUSES)[number];

export const PayAtLabCollectionResponseSchema = z.object({
  paymentId: PositiveIdSchema,
  amountVnd: z.number().int().nonnegative(),
  collectedAt: IsoTimestampSchema.nullable().optional().default(null),
  confirmationStatus: z.enum(PAY_AT_LAB_CONFIRMATION_STATUSES),
  confirmationDueAt: IsoTimestampSchema.nullable().optional().default(null),
  confirmedAt: IsoTimestampSchema.nullable().optional().default(null),
});
export type PayAtLabCollectionResponse = z.infer<typeof PayAtLabCollectionResponseSchema>;

export const DisputePayAtLabRequestSchema = z.object({
  reason: z.string().trim().min(20).max(2000),
});
export type DisputePayAtLabRequest = z.infer<typeof DisputePayAtLabRequestSchema>;

const IsoDateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const PhotographerTransactionReferenceSchema = z.object({
  kind: z.string().min(1),
  id: PositiveIdSchema,
  code: z.string().min(1),
});
export type PhotographerTransactionReference = z.infer<
  typeof PhotographerTransactionReferenceSchema
>;

export const PhotographerTransactionResponseSchema = z.object({
  id: z.string().min(1),
  occurredAt: IsoTimestampSchema,
  type: z.enum(PhotographerTransactionType),
  direction: z.string().min(1),
  amountVnd: z.number().int().nonnegative(),
  method: z.string().min(1),
  status: z.string().min(1),
  reference: PhotographerTransactionReferenceSchema,
  description: z.string().nullable().optional().default(null),
});
export type PhotographerTransactionResponse = z.infer<typeof PhotographerTransactionResponseSchema>;
export const PhotographerTransactionPageSchema = createPageResponseSchema(
  PhotographerTransactionResponseSchema,
);

export const PhotographerTransactionSummaryResponseSchema = z.object({
  from: IsoDateOnlySchema.nullable().optional().default(null),
  to: IsoDateOnlySchema.nullable().optional().default(null),
  totalPaidVnd: z.number().int().nonnegative(),
  totalRefundedVnd: z.number().int().nonnegative(),
  totalCancellationFeesVnd: z.number().int().nonnegative(),
});
export type PhotographerTransactionSummaryResponse = z.infer<
  typeof PhotographerTransactionSummaryResponseSchema
>;

function hasValidDateRange(params: { readonly from?: string; readonly to?: string }): boolean {
  if (params.from && params.to) {
    return params.from <= params.to;
  }
  return true;
}

export const PhotographerTransactionListParamsSchema = PaginationParamsSchema.extend({
  from: IsoDateOnlySchema.optional(),
  to: IsoDateOnlySchema.optional(),
  type: z.enum(PhotographerTransactionType).optional(),
  status: z.enum(PAYMENT_RECORD_STATUSES).optional(),
}).refine(hasValidDateRange, {
  path: ['to'],
  message: 'to must be greater than or equal to from.',
});
export type PhotographerTransactionListParams = z.infer<
  typeof PhotographerTransactionListParamsSchema
>;

export const PhotographerTransactionSummaryParamsSchema = z
  .object({
    from: IsoDateOnlySchema.optional(),
    to: IsoDateOnlySchema.optional(),
  })
  .refine(hasValidDateRange, {
    path: ['to'],
    message: 'to must be greater than or equal to from.',
  });
export type PhotographerTransactionSummaryParams = z.infer<
  typeof PhotographerTransactionSummaryParamsSchema
>;
