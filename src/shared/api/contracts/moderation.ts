import { z } from 'zod';
import {
  MAX_CONTENT_REPORT_DESCRIPTION_CHARS,
  MODERATABLE_CONTENT_TYPES,
  MODERATION_VIOLATION_TYPES,
  REPORTABLE_CONTENT_TYPES,
} from '@/shared/domain';
import { createPageResponseSchema, IsoTimestampSchema, PositiveIdSchema } from './common';

export const ReportableContentTypeSchema = z.enum(REPORTABLE_CONTENT_TYPES);
export const ModeratableContentTypeSchema = z.enum(MODERATABLE_CONTENT_TYPES);
export const ViolationTypeSchema = z.enum(MODERATION_VIOLATION_TYPES);
export const MyContentReportStatusSchema = z.enum(['OPEN', 'HANDLED']);
export const MyContentReportOutcomeSchema = z.enum(['CONTENT_ACTIONED', 'NO_VIOLATION']);

export const SubmitContentReportRequestSchema = z
  .object({
    targetType: ReportableContentTypeSchema,
    targetId: PositiveIdSchema,
    violationType: ViolationTypeSchema,
    description: z.string().trim().max(MAX_CONTENT_REPORT_DESCRIPTION_CHARS).nullable().optional(),
  })
  .refine(
    (value) => value.violationType !== 'OTHER' || (value.description?.trim().length ?? 0) > 0,
    {
      message: 'Description is required when violationType is OTHER',
      path: ['description'],
    },
  );
export type SubmitContentReportRequest = z.infer<typeof SubmitContentReportRequestSchema>;

export const MyContentReportResponseSchema = z.object({
  id: PositiveIdSchema,
  targetType: ModeratableContentTypeSchema,
  targetId: PositiveIdSchema,
  violationType: ViolationTypeSchema,
  description: z.string().nullable(),
  status: MyContentReportStatusSchema,
  outcome: MyContentReportOutcomeSchema.nullable(),
  createdAt: IsoTimestampSchema,
  handledAt: IsoTimestampSchema.nullable(),
});
export type MyContentReportResponse = z.infer<typeof MyContentReportResponseSchema>;

export const MyContentReportPageSchema = createPageResponseSchema(MyContentReportResponseSchema);
export type MyContentReportPageResponse = z.infer<typeof MyContentReportPageSchema>;
