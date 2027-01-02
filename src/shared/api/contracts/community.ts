import { z } from 'zod';
import { ContentStatus, ForumTopic, Role } from '@/shared/domain';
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
  accountId: PositiveIdSchema.optional(),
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
  accountId: PositiveIdSchema.nullable().optional(),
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
    filmStockNameText: z.string().trim().max(100).nullable().optional(),
    camera: z.string().trim().max(100).nullable().optional(),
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

export const PublicProfileStatsResponseSchema = z.object({
  feedPosts: z.number().int().nonnegative(),
  forumThreads: z.number().int().nonnegative(),
  forumAnswers: z.number().int().nonnegative(),
  acceptedAnswers: z.number().int().nonnegative(),
});
export type PublicProfileStatsResponse = z.infer<typeof PublicProfileStatsResponseSchema>;

export const PublicProfileResponseSchema = z.object({
  accountId: PositiveIdSchema,
  displayName: z.string().min(1),
  avatarUrl: z.string().nullable(),
  coverUrl: z.string().nullable().optional(),
  role: z.enum(ROLE_VALUES),
  expert: z.boolean(),
  memberSince: IsoTimestampSchema,
  labId: PositiveIdSchema.optional(),
  labName: z.string().min(1).optional(),
  stats: PublicProfileStatsResponseSchema,
});
export type PublicProfileResponse = z.infer<typeof PublicProfileResponseSchema>;

export const ForumAuthorResponseSchema = z.object({
  accountId: PositiveIdSchema,
  displayName: z.string().min(1),
  avatarUrl: z.string().nullable(),
  role: z.enum(ROLE_VALUES),
  expert: z.boolean(),
});
export type ForumAuthorResponse = z.infer<typeof ForumAuthorResponseSchema>;

export const ForumThreadSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  title: z.string().min(1),
  topic: z.enum(ForumTopic),
  excerpt: z.string(),
  author: ForumAuthorResponseSchema,
  answerCount: z.number().int().nonnegative(),
  hasAcceptedAnswer: z.boolean(),
  locked: z.boolean(),
  createdAt: IsoTimestampSchema,
  lastAnswerAt: IsoTimestampSchema.nullable(),
  status: ContentStatusSchema.optional(),
});
export type ForumThreadSummaryResponse = z.infer<typeof ForumThreadSummaryResponseSchema>;

export const ForumThreadSummaryPageSchema = createPageResponseSchema(
  ForumThreadSummaryResponseSchema,
);
export type ForumThreadSummaryPageResponse = z.infer<typeof ForumThreadSummaryPageSchema>;

export const ForumThreadResponseSchema = z.object({
  id: PositiveIdSchema,
  title: z.string().min(1),
  topic: z.enum(ForumTopic),
  excerpt: z.string(),
  content: z.string().min(1),
  author: ForumAuthorResponseSchema,
  answerCount: z.number().int().nonnegative(),
  hasAcceptedAnswer: z.boolean(),
  acceptedAnswerId: PositiveIdSchema.nullable(),
  locked: z.boolean(),
  lockedAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  lastAnswerAt: IsoTimestampSchema.nullable(),
  editable: z.boolean(),
  deletable: z.boolean(),
});
export type ForumThreadResponse = z.infer<typeof ForumThreadResponseSchema>;

export const ForumAnswerResponseSchema = z.object({
  id: PositiveIdSchema,
  author: ForumAuthorResponseSchema,
  content: z.string().min(1),
  accepted: z.boolean(),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  editable: z.boolean(),
  deletable: z.boolean(),
});
export type ForumAnswerResponse = z.infer<typeof ForumAnswerResponseSchema>;

export const ForumAnswerPageSchema = createPageResponseSchema(ForumAnswerResponseSchema);
export type ForumAnswerPageResponse = z.infer<typeof ForumAnswerPageSchema>;

export const SaveForumThreadRequestSchema = z.object({
  title: z.string().trim().min(10).max(200),
  content: z.string().trim().min(1).max(5000),
  topic: z.enum(ForumTopic),
});
export type SaveForumThreadRequest = z.infer<typeof SaveForumThreadRequestSchema>;

export const SaveForumAnswerRequestSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});
export type SaveForumAnswerRequest = z.infer<typeof SaveForumAnswerRequestSchema>;

export const AcceptForumAnswerRequestSchema = z.object({
  answerId: PositiveIdSchema,
});
export type AcceptForumAnswerRequest = z.infer<typeof AcceptForumAnswerRequestSchema>;

export const PublicForumThreadSearchParamsSchema = PaginationParamsSchema.extend({
  topic: z.enum(ForumTopic).optional(),
  unansweredOnly: z.boolean().optional(),
  q: z.string().trim().max(100).optional(),
});
export type PublicForumThreadSearchParams = z.infer<typeof PublicForumThreadSearchParamsSchema>;
