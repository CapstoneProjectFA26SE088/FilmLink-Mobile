import { z } from 'zod';
import { ContentStatus, Role } from '@/shared/domain';
import {
  createPageResponseSchema,
  IsoTimestampSchema,
  PaginationParamsSchema,
  PositiveIdSchema,
} from './common';
import { ExpertArticleCategorySchema } from './expert';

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

export const FEED_POST_TYPES = ['LAB', 'USER'] as const;
export const FeedPostTypeSchema = z.enum(FEED_POST_TYPES);
export type FeedPostType = z.infer<typeof FeedPostTypeSchema>;

const ROLE_VALUES = [
  Role.PHOTOGRAPHER,
  Role.PHOTOGRAPHY_EXPERT,
  Role.FILM_LAB_OWNER,
  Role.MODERATOR,
  Role.ADMIN,
] as const;

export const FeedAuthorResponseSchema = z.object({
  displayName: z.string().min(1),
  avatarUrl: z.string().nullable(),
  role: z.enum(ROLE_VALUES),
});
export type FeedAuthorResponse = z.infer<typeof FeedAuthorResponseSchema>;

export const FeedLabRefSchema = z.object({
  id: PositiveIdSchema,
  name: z.string().min(1),
});
export type FeedLabRef = z.infer<typeof FeedLabRefSchema>;

export const FeedFilmStockRefSchema = z.object({
  id: PositiveIdSchema,
  name: z.string().min(1),
});
export type FeedFilmStockRef = z.infer<typeof FeedFilmStockRefSchema>;

export const FeedPostResponseSchema = z.object({
  id: PositiveIdSchema,
  labPost: z.boolean(),
  author: FeedAuthorResponseSchema,
  lab: FeedLabRefSchema.nullable(),
  caption: z.string().nullable(),
  filmStock: FeedFilmStockRefSchema.nullable(),
  filmStockNameText: z.string().nullable(),
  camera: z.string().nullable(),
  images: z.array(CommunityPhotoResponseSchema),
  likeCount: z.number().int().nonnegative(),
  commentCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
  status: ContentStatusSchema,
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  editable: z.boolean(),
});
export type FeedPostResponse = z.infer<typeof FeedPostResponseSchema>;

export const FeedPostPageSchema = createPageResponseSchema(FeedPostResponseSchema);
export type FeedPostPageResponse = z.infer<typeof FeedPostPageSchema>;

export const FeedLikeResponseSchema = z.object({
  likeCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
});
export type FeedLikeResponse = z.infer<typeof FeedLikeResponseSchema>;

export const FeedCommentResponseSchema = z.object({
  id: PositiveIdSchema,
  author: FeedAuthorResponseSchema,
  content: z.string().min(1),
  createdAt: IsoTimestampSchema,
  deletable: z.boolean(),
});
export type FeedCommentResponse = z.infer<typeof FeedCommentResponseSchema>;

export const FeedCommentPageSchema = createPageResponseSchema(FeedCommentResponseSchema);
export type FeedCommentPageResponse = z.infer<typeof FeedCommentPageSchema>;

export const SaveFeedPostRequestSchema = z
  .object({
    caption: z.string().trim().max(2000).nullable().optional(),
    filmStockId: PositiveIdSchema.nullable().optional(),
    filmStockNameText: z.string().trim().max(120).nullable().optional(),
    camera: z.string().trim().max(120).nullable().optional(),
    filmLabId: PositiveIdSchema.nullable().optional(),
  })
  .refine(
    (payload) => {
      const hasStockId = payload.filmStockId !== null && payload.filmStockId !== undefined;
      const hasStockText =
        typeof payload.filmStockNameText === 'string' &&
        payload.filmStockNameText.trim().length > 0;
      return !(hasStockId && hasStockText);
    },
    {
      message: 'Cannot specify both filmStockId and filmStockNameText',
      path: ['filmStockNameText'],
    },
  );
export type SaveFeedPostRequest = z.infer<typeof SaveFeedPostRequestSchema>;

export const CreateFeedCommentRequestSchema = z.object({
  content: z.string().trim().min(1).max(1000),
});
export type CreateFeedCommentRequest = z.infer<typeof CreateFeedCommentRequestSchema>;

export const PublicFeedPostSearchParamsSchema = PaginationParamsSchema.extend({
  type: FeedPostTypeSchema.optional(),
  filmStockId: PositiveIdSchema.optional(),
  filmLabId: PositiveIdSchema.optional(),
});
export type PublicFeedPostSearchParams = z.infer<typeof PublicFeedPostSearchParamsSchema>;

export const PublicExpertArticleSearchParamsSchema = PaginationParamsSchema.extend({
  category: ExpertArticleCategorySchema.optional(),
  q: z.string().trim().max(120).optional(),
});
export type PublicExpertArticleSearchParams = z.infer<typeof PublicExpertArticleSearchParamsSchema>;
