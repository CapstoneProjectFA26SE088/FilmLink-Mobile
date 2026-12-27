import { z } from 'zod';
import { ConsignmentItemType, HandoverMethod, PaymentMethod } from '../enums';

export const LabSelectionDraftSchema = z.object({
  activeTab: z.enum(['directory', 'booking']),
  search: z.string(),
  processId: z.union([z.literal('ALL'), z.number().int().positive()]),
  formatId: z.union([z.literal('ALL'), z.number().int().positive()]),
  serviceTypeId: z.union([z.literal('ALL'), z.number().int().positive()]).default('ALL'),
  sort: z.enum(['default', 'price', 'distance']).default('default'),
  provinceCode: z.string().nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  radiusKm: z.number().min(1).max(50).nullable().optional(),
  selectedLabId: z.number().int().positive().nullable(),
});

export type LabSelectionDraft = z.infer<typeof LabSelectionDraftSchema>;

export const OrderActionDraftSchema = z.object({
  activeOrderId: z.number().int().positive().nullable(),
  cancelReason: z.string(),
});

export type OrderActionDraft = z.infer<typeof OrderActionDraftSchema>;

export const ConsignmentDraftSchema = z.object({
  filmLabId: z.number().int().positive().nullable(),
  bookingDate: z.string(),
  slotStartAt: z.string().nullable(),
  itemType: z.enum(ConsignmentItemType),
  itemName: z.string(),
  sellerDescription: z.string(),
  desiredPriceText: z.string(),
});

export type ConsignmentDraft = z.infer<typeof ConsignmentDraftSchema>;

export const CommunityDraftSchema = z.object({
  cameraModel: z.string(),
  lensModel: z.string(),
  filmStock: z.string(),
  developedAtLab: z.string(),
  caption: z.string(),
});

export type CommunityDraft = z.infer<typeof CommunityDraftSchema>;

export const ExpertUpgradeDraftSchema = z.object({
  specialization: z.string().default(''),
  experience: z.string(),
  portfolioUrls: z.array(z.string()).max(3).optional(),
  portfolioUrl: z.string().optional(),
});

export type ExpertUpgradeDraft = z.infer<typeof ExpertUpgradeDraftSchema>;

export const AiAdvisorDraftSchema = z.object({
  sessionId: z.number().int().positive().nullable(),
  prompt: z.string(),
});

export type AiAdvisorDraft = z.infer<typeof AiAdvisorDraftSchema>;

export const NegativePreviewDraftSchema = z.object({
  sessionId: z.number().int().positive().nullable(),
  sourceType: z.enum(['UPLOADED_NEGATIVE', 'ARCHIVE_SCAN_FILE']),
  scanFileId: z.number().int().positive().nullable(),
  localFileUri: z.string().nullable(),
  localFileName: z.string().nullable(),
  localFileMimeType: z.enum(['image/jpeg', 'image/png']).nullable(),
  localFileSizeBytes: z.number().int().nonnegative().nullable(),
  intentPrompt: z.string(),
  selectedStyleCode: z.string().nullable(),
});

export type NegativePreviewDraft = z.infer<typeof NegativePreviewDraftSchema>;

export const PrintOrderDraftSchema = z.object({
  sessionId: z.number().int().positive().nullable(),
  filmLabId: z.number().int().positive().nullable(),
  printSizeId: z.number().int().positive().nullable(),
  quantity: z.number().int().min(1).max(500),
  filmHandoverMethod: z.enum(HandoverMethod),
  paymentMethod: z.enum([PaymentMethod.PAY_AT_LAB, PaymentMethod.ONLINE]),
  customerAddressLine: z.string(),
  customerDistrict: z.string(),
  customerProvince: z.string(),
  customerPhone: z.string(),
  note: z.string(),
});

export type PrintOrderDraft = z.infer<typeof PrintOrderDraftSchema>;
