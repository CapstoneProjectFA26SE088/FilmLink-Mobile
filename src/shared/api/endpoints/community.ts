import { z } from 'zod';
import {
  type AcceptForumAnswerRequest,
  AcceptForumAnswerRequestSchema,
  type CreateFeedCommentRequest,
  CreateFeedCommentRequestSchema,
  FeedCommentPageSchema,
  type FeedCommentResponse,
  FeedCommentResponseSchema,
  type FeedLikeResponse,
  FeedLikeResponseSchema,
  FeedPostPageSchema,
  type FeedPostResponse,
  FeedPostResponseSchema,
  ForumAnswerPageSchema,
  type ForumAnswerResponse,
  ForumAnswerResponseSchema,
  type ForumThreadResponse,
  ForumThreadResponseSchema,
  ForumThreadSummaryPageSchema,
  type ForumThreadSummaryResponse,
  NoContentSchema,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type PublicFeedPostSearchParams,
  PublicFeedPostSearchParamsSchema,
  type PublicForumThreadSearchParams,
  PublicForumThreadSearchParamsSchema,
  type PublicProfileResponse,
  PublicProfileResponseSchema,
  type SaveFeedPostRequest,
  SaveFeedPostRequestSchema,
  type SaveForumAnswerRequest,
  SaveForumAnswerRequestSchema,
  type SaveForumThreadRequest,
  SaveForumThreadRequestSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';

export type CommunityApi = {
  readonly fetchPublicFeedPosts: (
    params?: PublicFeedPostSearchParams,
  ) => Promise<PageResponse<FeedPostResponse>>;
  readonly fetchPublicFeedPostDetail: (postId: number) => Promise<FeedPostResponse>;
  readonly fetchPublicLabPosts: (
    labId: number,
    params?: PaginationParams,
  ) => Promise<PageResponse<FeedPostResponse>>;
  readonly fetchPublicFeedComments: (
    postId: number,
    params?: PaginationParams,
  ) => Promise<PageResponse<FeedCommentResponse>>;
  readonly fetchMyFeedPosts: (params?: PaginationParams) => Promise<PageResponse<FeedPostResponse>>;
  readonly createFeedPost: (
    payload: SaveFeedPostRequest,
    images: readonly Omit<MultipartFile, 'field'>[],
  ) => Promise<FeedPostResponse>;
  readonly updateFeedPost: (
    postId: number,
    payload: SaveFeedPostRequest,
  ) => Promise<FeedPostResponse>;
  readonly deleteFeedPost: (postId: number) => Promise<undefined>;
  readonly likeFeedPost: (postId: number) => Promise<FeedLikeResponse>;
  readonly unlikeFeedPost: (postId: number) => Promise<FeedLikeResponse>;
  readonly createFeedComment: (
    postId: number,
    payload: CreateFeedCommentRequest,
  ) => Promise<FeedCommentResponse>;
  readonly deleteFeedComment: (commentId: number) => Promise<undefined>;
  readonly fetchPublicProfile: (accountId: number) => Promise<PublicProfileResponse>;
  readonly fetchPublicProfilePosts: (
    accountId: number,
    params?: PaginationParams,
  ) => Promise<PageResponse<FeedPostResponse>>;
  readonly fetchPublicForumThreads: (
    params?: PublicForumThreadSearchParams,
  ) => Promise<PageResponse<ForumThreadSummaryResponse>>;
  readonly fetchPublicForumThreadDetail: (threadId: number) => Promise<ForumThreadResponse>;
  readonly fetchPublicForumAnswers: (
    threadId: number,
    params?: PaginationParams,
  ) => Promise<PageResponse<ForumAnswerResponse>>;
  readonly fetchMyForumThreads: (
    params?: PaginationParams,
  ) => Promise<PageResponse<ForumThreadSummaryResponse>>;
  readonly createForumThread: (payload: SaveForumThreadRequest) => Promise<ForumThreadResponse>;
  readonly updateForumThread: (
    threadId: number,
    payload: SaveForumThreadRequest,
  ) => Promise<ForumThreadResponse>;
  readonly deleteForumThread: (threadId: number) => Promise<undefined>;
  readonly acceptForumAnswer: (
    threadId: number,
    payload: AcceptForumAnswerRequest,
  ) => Promise<ForumThreadResponse>;
  readonly clearAcceptedForumAnswer: (threadId: number) => Promise<ForumThreadResponse>;
  readonly createForumAnswer: (
    threadId: number,
    payload: SaveForumAnswerRequest,
  ) => Promise<ForumAnswerResponse>;
  readonly updateForumAnswer: (
    answerId: number,
    payload: SaveForumAnswerRequest,
  ) => Promise<ForumAnswerResponse>;
  readonly deleteForumAnswer: (answerId: number) => Promise<undefined>;
};

export function createCommunityApi(client: HttpClient): CommunityApi {
  return {
    fetchPublicFeedPosts: (params) => {
      const query = PublicFeedPostSearchParamsSchema.parse(params ?? {});
      return client.get('/public/feed/posts', FeedPostPageSchema, { query });
    },
    fetchPublicFeedPostDetail: (postId) => {
      const id = PositiveIdSchema.parse(postId);
      return client.get(`/public/feed/posts/${id}`, FeedPostResponseSchema);
    },
    fetchPublicLabPosts: (labId, params) => {
      const id = PositiveIdSchema.parse(labId);
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get(`/public/film-labs/${id}/posts`, FeedPostPageSchema, { query });
    },
    fetchPublicFeedComments: (postId, params) => {
      const id = PositiveIdSchema.parse(postId);
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get(`/public/feed/posts/${id}/comments`, FeedCommentPageSchema, { query });
    },
    fetchMyFeedPosts: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/feed/posts', FeedPostPageSchema, { query });
    },
    createFeedPost: (payload, images) => {
      const parsedPayload = SaveFeedPostRequestSchema.parse(payload);
      const validatedImages = z.array(z.unknown()).min(1).max(10).parse(images);
      return client.multipartPost(
        '/feed/posts',
        {
          data: parsedPayload,
          files: images
            .slice(0, validatedImages.length)
            .map((image) => ({ ...image, field: 'images' })),
        },
        FeedPostResponseSchema,
      );
    },
    updateFeedPost: (postId, payload) => {
      const id = PositiveIdSchema.parse(postId);
      return client.put(
        `/feed/posts/${id}`,
        SaveFeedPostRequestSchema.parse(payload),
        FeedPostResponseSchema,
      );
    },
    deleteFeedPost: (postId) => {
      const id = PositiveIdSchema.parse(postId);
      return client.del(`/feed/posts/${id}`, NoContentSchema);
    },
    likeFeedPost: (postId) => {
      const id = PositiveIdSchema.parse(postId);
      return client.put(`/feed/posts/${id}/like`, {}, FeedLikeResponseSchema);
    },
    unlikeFeedPost: (postId) => {
      const id = PositiveIdSchema.parse(postId);
      return client.del(`/feed/posts/${id}/like`, FeedLikeResponseSchema);
    },
    createFeedComment: (postId, payload) => {
      const id = PositiveIdSchema.parse(postId);
      return client.post(
        `/feed/posts/${id}/comments`,
        CreateFeedCommentRequestSchema.parse(payload),
        FeedCommentResponseSchema,
      );
    },
    deleteFeedComment: (commentId) => {
      const id = PositiveIdSchema.parse(commentId);
      return client.del(`/feed/comments/${id}`, NoContentSchema);
    },
    fetchPublicProfile: (accountId) => {
      const id = PositiveIdSchema.parse(accountId);
      return client.get(`/public/users/${id}`, PublicProfileResponseSchema);
    },
    fetchPublicProfilePosts: (accountId, params) => {
      const id = PositiveIdSchema.parse(accountId);
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get(`/public/users/${id}/feed/posts`, FeedPostPageSchema, { query });
    },
    fetchPublicForumThreads: (params) => {
      const query = PublicForumThreadSearchParamsSchema.parse(params ?? {});
      return client.get('/public/forum/threads', ForumThreadSummaryPageSchema, {
        auth: false,
        query,
      });
    },
    fetchPublicForumThreadDetail: (threadId) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.get(`/public/forum/threads/${id}`, ForumThreadResponseSchema);
    },
    fetchPublicForumAnswers: (threadId, params) => {
      const id = PositiveIdSchema.parse(threadId);
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get(`/public/forum/threads/${id}/answers`, ForumAnswerPageSchema, { query });
    },
    fetchMyForumThreads: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/forum/threads', ForumThreadSummaryPageSchema, { query });
    },
    createForumThread: (payload) =>
      client.post(
        '/forum/threads',
        SaveForumThreadRequestSchema.parse(payload),
        ForumThreadResponseSchema,
      ),
    updateForumThread: (threadId, payload) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.put(
        `/forum/threads/${id}`,
        SaveForumThreadRequestSchema.parse(payload),
        ForumThreadResponseSchema,
      );
    },
    deleteForumThread: (threadId) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.del(`/forum/threads/${id}`, NoContentSchema);
    },
    acceptForumAnswer: (threadId, payload) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.put(
        `/forum/threads/${id}/accepted-answer`,
        AcceptForumAnswerRequestSchema.parse(payload),
        ForumThreadResponseSchema,
      );
    },
    clearAcceptedForumAnswer: (threadId) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.del(`/forum/threads/${id}/accepted-answer`, ForumThreadResponseSchema);
    },
    createForumAnswer: (threadId, payload) => {
      const id = PositiveIdSchema.parse(threadId);
      return client.post(
        `/forum/threads/${id}/answers`,
        SaveForumAnswerRequestSchema.parse(payload),
        ForumAnswerResponseSchema,
      );
    },
    updateForumAnswer: (answerId, payload) => {
      const id = PositiveIdSchema.parse(answerId);
      return client.put(
        `/forum/answers/${id}`,
        SaveForumAnswerRequestSchema.parse(payload),
        ForumAnswerResponseSchema,
      );
    },
    deleteForumAnswer: (answerId) => {
      const id = PositiveIdSchema.parse(answerId);
      return client.del(`/forum/answers/${id}`, NoContentSchema);
    },
  };
}
