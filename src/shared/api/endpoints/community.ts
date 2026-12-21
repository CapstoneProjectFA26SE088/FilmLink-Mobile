import { z } from 'zod';
import {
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
  NoContentSchema,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type PublicFeedPostSearchParams,
  PublicFeedPostSearchParamsSchema,
  type SaveFeedPostRequest,
  SaveFeedPostRequestSchema,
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
  };
}
