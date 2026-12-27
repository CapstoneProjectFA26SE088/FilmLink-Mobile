import { z } from 'zod';
import {
  ComplaintConclusion,
  ComplaintParty,
  ComplaintStatus,
  ComplaintType,
  MAX_COMPLAINT_DESCRIPTION_CHARS,
  MAX_COMPLAINT_STATEMENT_CHARS,
  MIN_COMPLAINT_DESCRIPTION_CHARS,
  MIN_COMPLAINT_STATEMENT_CHARS,
  SERVICE_ORDER_COMPLAINT_TYPES,
} from '@/shared/domain';
import { createPageResponseSchema, IsoTimestampSchema, PositiveIdSchema } from './common';

export const ComplaintTypeSchema = z.enum(ComplaintType);
export const ServiceOrderComplaintTypeSchema = z.enum(SERVICE_ORDER_COMPLAINT_TYPES);
export const ComplaintStatusSchema = z.enum(ComplaintStatus);
export const ComplaintConclusionSchema = z.enum(ComplaintConclusion);
export const ComplaintPartySchema = z.enum(ComplaintParty);

export const SubmitComplaintRequestSchema = z.object({
  serviceOrderId: PositiveIdSchema,
  complaintType: ServiceOrderComplaintTypeSchema,
  description: z
    .string()
    .trim()
    .min(MIN_COMPLAINT_DESCRIPTION_CHARS)
    .max(MAX_COMPLAINT_DESCRIPTION_CHARS),
});
export type SubmitComplaintRequest = z.infer<typeof SubmitComplaintRequestSchema>;

export const SubmitComplaintStatementRequestSchema = z.object({
  content: z.string().trim().min(MIN_COMPLAINT_STATEMENT_CHARS).max(MAX_COMPLAINT_STATEMENT_CHARS),
});
export type SubmitComplaintStatementRequest = z.infer<typeof SubmitComplaintStatementRequestSchema>;

export const ComplaintStatementResponseSchema = z.object({
  id: PositiveIdSchema,
  authorAccountId: PositiveIdSchema,
  content: z.string(),
  createdAt: IsoTimestampSchema,
});
export type ComplaintStatementResponse = z.infer<typeof ComplaintStatementResponseSchema>;

export const ComplaintEvidenceFileResponseSchema = z.object({
  id: PositiveIdSchema,
  uploadedByAccountId: PositiveIdSchema,
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  downloadUrl: z.string().min(1),
  createdAt: IsoTimestampSchema,
});
export type ComplaintEvidenceFileResponse = z.infer<typeof ComplaintEvidenceFileResponseSchema>;

export const ComplaintHandoverEvidenceSchema = z.object({
  id: PositiveIdSchema,
  handoverPoint: z.string().min(1),
  rollCount: z.number().int().nonnegative(),
  note: z.string().nullable(),
  occurredAt: IsoTimestampSchema,
  photoUrls: z.array(z.string().min(1)),
});

export const ComplaintStageEvidenceSchema = z.object({
  id: PositiveIdSchema,
  stage: z.string().min(1),
  note: z.string().nullable(),
  adminReversion: z.boolean(),
  recordedAt: IsoTimestampSchema,
});

export const ComplaintPaymentEvidenceSchema = z.object({
  id: PositiveIdSchema,
  transactionCode: z.string().min(1),
  purpose: z.string().min(1),
  direction: z.string().min(1),
  method: z.string().min(1),
  status: z.string().min(1),
  confirmationStatus: z.string().nullable().optional(),
  amountVnd: z.number().int().nonnegative(),
  succeededAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
});

export const ComplaintDamagedRollEvidenceSchema = z.object({
  filmRollId: PositiveIdSchema,
  rollSequence: z.number().int().nonnegative(),
  status: z.string().min(1),
  damagePhotoUrls: z.array(z.string().min(1)),
});

export const ComplaintShipmentEvidenceSchema = z.object({
  id: PositiveIdSchema,
  provider: z.string().min(1),
  providerOrderCode: z.string().nullable(),
  status: z.string().min(1),
  updatedAt: IsoTimestampSchema,
});

export const ComplaintOrderEvidenceResponseSchema = z.object({
  serviceOrderId: PositiveIdSchema,
  orderCode: z.string().min(1),
  orderStatus: z.string().min(1),
  paymentMethod: z.string().nullable(),
  declaredRollCount: z.number().int().nonnegative(),
  receivedRollCount: z.number().int().nonnegative(),
  handovers: z.array(ComplaintHandoverEvidenceSchema),
  processingStages: z.array(ComplaintStageEvidenceSchema),
  payments: z.array(ComplaintPaymentEvidenceSchema),
  damagedRolls: z.array(ComplaintDamagedRollEvidenceSchema),
  shipments: z.array(ComplaintShipmentEvidenceSchema),
});
export type ComplaintOrderEvidenceResponse = z.infer<typeof ComplaintOrderEvidenceResponseSchema>;

export const ComplaintSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  complaintCode: z.string().min(1),
  serviceOrderId: PositiveIdSchema.nullable(),
  orderCode: z.string().nullable(),
  consignmentSaleId: PositiveIdSchema.nullable(),
  filmLabId: PositiveIdSchema.nullable(),
  labName: z.string().nullable(),
  raisedByAccountId: PositiveIdSchema,
  complaintType: ComplaintTypeSchema,
  status: ComplaintStatusSchema,
  conclusion: ComplaintConclusionSchema.nullable(),
  refundAmountVnd: z.number().int().nonnegative().nullable(),
  commissionWaived: z.boolean(),
  informationDueAt: IsoTimestampSchema.nullable(),
  resolvedAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
});
export type ComplaintSummaryResponse = z.infer<typeof ComplaintSummaryResponseSchema>;

export const ComplaintSummaryPageSchema = createPageResponseSchema(ComplaintSummaryResponseSchema);
export type ComplaintSummaryPageResponse = z.infer<typeof ComplaintSummaryPageSchema>;

export const ComplaintDetailResponseSchema = z.object({
  id: PositiveIdSchema,
  complaintCode: z.string().min(1),
  raisedByAccountId: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema.nullable(),
  orderCode: z.string().nullable(),
  consignmentSaleId: PositiveIdSchema.nullable(),
  filmLabId: PositiveIdSchema.nullable(),
  labName: z.string().nullable(),
  complaintType: ComplaintTypeSchema,
  description: z.string(),
  status: ComplaintStatusSchema,
  informationRequestedAt: IsoTimestampSchema.nullable(),
  informationDueAt: IsoTimestampSchema.nullable(),
  informationTargetParty: ComplaintPartySchema.nullable(),
  informationRequestMessage: z.string().nullable(),
  conclusion: ComplaintConclusionSchema.nullable(),
  resolutionReason: z.string().nullable(),
  refundAmountVnd: z.number().int().nonnegative().nullable(),
  commissionWaived: z.boolean(),
  resolvedByAccountId: PositiveIdSchema.nullable(),
  resolvedAt: IsoTimestampSchema.nullable(),
  version: z.number().int().nonnegative(),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  statements: z.array(ComplaintStatementResponseSchema),
  evidenceFiles: z.array(ComplaintEvidenceFileResponseSchema),
  orderEvidence: ComplaintOrderEvidenceResponseSchema.nullable(),
});
export type ComplaintDetailResponse = z.infer<typeof ComplaintDetailResponseSchema>;
