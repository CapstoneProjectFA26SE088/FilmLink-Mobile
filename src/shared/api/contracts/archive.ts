import { z } from 'zod';
import { SampleConsentStatus } from '@/shared/domain';
import { createPageResponseSchema, IsoTimestampSchema, PositiveIdSchema } from './common';

export const ScanFileResponseSchema = z.object({
  id: PositiveIdSchema,
  frameNumber: z.number().int().positive(),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  sizeBytes: z.number().int().nonnegative(),
  checksumSha256: z.string().min(1),
  url: z.string().min(1),
  createdAt: IsoTimestampSchema,
});
export type ScanFileResponse = z.infer<typeof ScanFileResponseSchema>;

export const SearchFilmArchiveParamsSchema = z.object({
  page: z.number().int().nonnegative().optional(),
  size: z.number().int().min(1).max(100).optional(),
});
export type SearchFilmArchiveParams = z.infer<typeof SearchFilmArchiveParamsSchema>;

export const FilmArchiveRollSummaryResponseSchema = z.object({
  archiveRollId: PositiveIdSchema,
  filmRollId: PositiveIdSchema,
  rollSequence: z.number().int().positive(),
  serviceOrderId: PositiveIdSchema,
  orderCode: z.string().min(1),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1),
  filmStockId: PositiveIdSchema.nullable(),
  filmStockName: z.string().nullable(),
  filmFormatId: PositiveIdSchema.nullable(),
  filmFormatName: z.string().nullable(),
  deliveredAt: IsoTimestampSchema,
  previewCount: z.number().int().nonnegative(),
  coverPreviewUrl: z.string().nullable(),
});
export type FilmArchiveRollSummaryResponse = z.infer<typeof FilmArchiveRollSummaryResponseSchema>;

export const FilmArchiveRollSummaryPageSchema = createPageResponseSchema(
  FilmArchiveRollSummaryResponseSchema,
);

export const FilmArchiveRollResponseSchema = z.object({
  archiveRollId: PositiveIdSchema,
  filmRollId: PositiveIdSchema,
  rollSequence: z.number().int().positive(),
  serviceOrderId: PositiveIdSchema,
  orderCode: z.string().min(1),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1),
  filmStockId: PositiveIdSchema.nullable(),
  filmStockName: z.string().nullable(),
  filmFormatId: PositiveIdSchema.nullable(),
  filmFormatName: z.string().nullable(),
  exposureCount: z.number().int().positive(),
  fullResolutionLink: z.string().nullable(),
  linkVerifiedAt: IsoTimestampSchema.nullable(),
  deliveredAt: IsoTimestampSchema,
  camera: z.string().nullable(),
  lens: z.string().nullable(),
  shotOn: z.string().nullable(),
  location: z.string().nullable(),
  note: z.string().nullable(),
  frameCountDiscrepancyNote: z.string().nullable(),
  previews: z.array(ScanFileResponseSchema),
});
export type FilmArchiveRollResponse = z.infer<typeof FilmArchiveRollResponseSchema>;

export const SampleConsentLabRefSchema = z.object({
  id: PositiveIdSchema,
  name: z.string().min(1),
});
export type SampleConsentLabRef = z.infer<typeof SampleConsentLabRefSchema>;

export const SampleConsentFrameResponseSchema = z.object({
  scanFileId: PositiveIdSchema,
  frameNumber: z.number().int().positive(),
  previewUrl: z.string().min(1),
  consent: z.enum(SampleConsentStatus),
  grantedAt: IsoTimestampSchema.nullable(),
});
export type SampleConsentFrameResponse = z.infer<typeof SampleConsentFrameResponseSchema>;

export const RollSampleConsentsResponseSchema = z.object({
  archiveRollId: PositiveIdSchema,
  lab: SampleConsentLabRefSchema,
  frames: z.array(SampleConsentFrameResponseSchema),
});
export type RollSampleConsentsResponse = z.infer<typeof RollSampleConsentsResponseSchema>;

export const UpdateSampleConsentsRequestSchema = z
  .object({
    grant: z.array(PositiveIdSchema).max(50).optional().default([]),
    revoke: z.array(PositiveIdSchema).max(50).optional().default([]),
  })
  .superRefine((payload, ctx) => {
    const total = payload.grant.length + payload.revoke.length;
    if (total < 1 || total > 50) {
      ctx.addIssue({
        code: 'custom',
        path: ['grant'],
        message: 'Total grant and revoke ids must be between 1 and 50.',
      });
    }
    const grantSet = new Set(payload.grant);
    for (const id of payload.revoke) {
      if (grantSet.has(id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['revoke'],
          message: 'A scanFileId cannot appear in both grant and revoke.',
        });
        break;
      }
    }
  });
export type UpdateSampleConsentsRequest = z.input<typeof UpdateSampleConsentsRequestSchema>;

export const UpdateSampleConsentsResponseSchema = z.object({
  frames: z.array(SampleConsentFrameResponseSchema),
});
export type UpdateSampleConsentsResponse = z.infer<typeof UpdateSampleConsentsResponseSchema>;
