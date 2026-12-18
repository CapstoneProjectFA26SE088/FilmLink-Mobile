import { z } from 'zod';
import { ContentStatus } from '@/shared/domain';
import {
  createPageResponseSchema,
  IsoTimestampSchema,
  PaginationParamsSchema,
  PositiveIdSchema,
} from './common';

export const CONTENT_STATUS_VALUES = [
  ContentStatus.VISIBLE,
  ContentStatus.HIDDEN,
  ContentStatus.REMOVED,
] as const;
export const ContentStatusSchema = z.enum(CONTENT_STATUS_VALUES);

export const CommunityPhotoResponseSchema = z.object({
  id: PositiveIdSchema,
  displayOrder: z.number().int().nonnegative(),
  url: z.string().min(1),
});
export type CommunityPhotoResponse = z.infer<typeof CommunityPhotoResponseSchema>;

export const CreateLabReviewRequestSchema = z.object({
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(20).max(2000),
});
export type CreateLabReviewRequest = z.infer<typeof CreateLabReviewRequestSchema>;

export const UpdateLabReviewRequestSchema = CreateLabReviewRequestSchema.extend({
  keepPhotoIds: z.array(PositiveIdSchema).max(5).nullable().optional(),
});
export type UpdateLabReviewRequest = z.infer<typeof UpdateLabReviewRequestSchema>;

export const LabReviewAuthorResponseSchema = z.object({
  id: PositiveIdSchema.nullable().optional(),
  displayName: z.string().min(1),
  avatarUrl: z.string().nullable(),
});
export type LabReviewAuthorResponse = z.infer<typeof LabReviewAuthorResponseSchema>;

export const LabReviewResponseSchema = z.object({
  id: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema.nullable().optional(),
  orderCode: z.string().nullable().optional(),
  filmLabId: PositiveIdSchema,
  labName: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  content: z.string().min(1),
  photos: z.array(CommunityPhotoResponseSchema),
  status: ContentStatusSchema,
  author: LabReviewAuthorResponseSchema,
  labReply: z.string().nullable(),
  labRepliedAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  editableUntil: IsoTimestampSchema,
});
export type LabReviewResponse = z.infer<typeof LabReviewResponseSchema>;

export const LabReviewPageSchema = createPageResponseSchema(LabReviewResponseSchema);
export type LabReviewPageResponse = z.infer<typeof LabReviewPageSchema>;

export const PublicLabReviewSearchParamsSchema = PaginationParamsSchema.extend({
  rating: z.number().int().min(1).max(5).optional(),
});
export type PublicLabReviewSearchParams = z.infer<typeof PublicLabReviewSearchParamsSchema>;

export const LabReviewSummaryResponseSchema = z.object({
  averageRating: z.number().min(0).max(5).nullable(),
  reviewCount: z.number().int().nonnegative(),
  distribution: z.object({
    '1': z.number().int().nonnegative(),
    '2': z.number().int().nonnegative(),
    '3': z.number().int().nonnegative(),
    '4': z.number().int().nonnegative(),
    '5': z.number().int().nonnegative(),
  }),
});
export type LabReviewSummaryResponse = z.infer<typeof LabReviewSummaryResponseSchema>;

export type OrderReviewLookupResult =
  | { readonly kind: 'found'; readonly review: LabReviewResponse }
  | {
      readonly kind: 'not_found';
      readonly canReview: boolean;
      readonly reasonIfNot: string | null;
    };
