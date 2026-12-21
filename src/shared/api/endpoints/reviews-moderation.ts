import { z } from 'zod';
import { ErrorCode } from '@/shared/domain';
import { ApiError } from '@/shared/lib';
import {
  type CreateLabReviewRequest,
  CreateLabReviewRequestSchema,
  LabReviewPageSchema,
  type LabReviewResponse,
  LabReviewResponseSchema,
  type LabReviewSummaryResponse,
  LabReviewSummaryResponseSchema,
  MyContentReportPageSchema,
  type MyContentReportResponse,
  MyContentReportResponseSchema,
  type OrderReviewLookupResult,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type PublicLabReviewSearchParams,
  PublicLabReviewSearchParamsSchema,
  type SubmitContentReportRequest,
  SubmitContentReportRequestSchema,
  type UpdateLabReviewRequest,
  UpdateLabReviewRequestSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';

export type ReviewsModerationApi = {
  readonly createOrderReview: (
    orderId: number,
    payload: CreateLabReviewRequest,
    photos?: readonly Omit<MultipartFile, 'field'>[],
  ) => Promise<LabReviewResponse>;
  readonly fetchOrderReview: (orderId: number) => Promise<OrderReviewLookupResult>;
  readonly updateLabReview: (
    reviewId: number,
    payload: UpdateLabReviewRequest,
    photos?: readonly Omit<MultipartFile, 'field'>[],
  ) => Promise<LabReviewResponse>;
  readonly fetchMyReviews: (params?: PaginationParams) => Promise<PageResponse<LabReviewResponse>>;
  readonly fetchPublicLabReviews: (
    labId: number,
    params?: PublicLabReviewSearchParams,
  ) => Promise<PageResponse<LabReviewResponse>>;
  readonly fetchPublicLabReviewSummary: (labId: number) => Promise<LabReviewSummaryResponse>;
  readonly createContentReport: (
    payload: SubmitContentReportRequest,
  ) => Promise<MyContentReportResponse>;
  readonly fetchMyContentReports: (
    params?: PaginationParams,
  ) => Promise<PageResponse<MyContentReportResponse>>;
};

export function createReviewsModerationApi(client: HttpClient): ReviewsModerationApi {
  return {
    createOrderReview: (orderId, payload, photos = []) => {
      const id = PositiveIdSchema.parse(orderId);
      const parsedPayload = CreateLabReviewRequestSchema.parse(payload);
      const validatedPhotos = z.array(z.unknown()).max(5).parse(photos);
      return client.multipartPost(
        `/orders/${id}/review`,
        {
          data: parsedPayload,
          files: photos
            .slice(0, validatedPhotos.length)
            .map((photo) => ({ ...photo, field: 'photos' })),
        },
        LabReviewResponseSchema,
      );
    },
    fetchOrderReview: async (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      try {
        const review = await client.get(`/orders/${id}/review`, LabReviewResponseSchema);
        return { kind: 'found', review };
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 404 &&
          error.errorCode === ErrorCode.REVIEW_NOT_FOUND
        ) {
          return {
            kind: 'not_found',
            canReview: Boolean(error.problem.canReview),
            reasonIfNot: error.problem.reasonIfNot ?? null,
          };
        }
        throw error;
      }
    },
    updateLabReview: (reviewId, payload, photos = []) => {
      const id = PositiveIdSchema.parse(reviewId);
      const parsedPayload = UpdateLabReviewRequestSchema.parse(payload);
      const validatedPhotos = z.array(z.unknown()).max(5).parse(photos);
      if (
        Array.isArray(parsedPayload.keepPhotoIds) &&
        parsedPayload.keepPhotoIds.length + validatedPhotos.length > 5
      ) {
        throw new Error('Total kept and new review photos cannot exceed 5');
      }
      return client.multipartPut(
        `/reviews/${id}`,
        {
          data: parsedPayload,
          files: photos
            .slice(0, validatedPhotos.length)
            .map((photo) => ({ ...photo, field: 'photos' })),
        },
        LabReviewResponseSchema,
      );
    },
    fetchMyReviews: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/reviews', LabReviewPageSchema, { query });
    },
    fetchPublicLabReviews: (labId, params) => {
      const id = PositiveIdSchema.parse(labId);
      const query = PublicLabReviewSearchParamsSchema.parse(params ?? {});
      return client.get(`/public/film-labs/${id}/reviews`, LabReviewPageSchema, {
        auth: false,
        query,
      });
    },
    fetchPublicLabReviewSummary: (labId) => {
      const id = PositiveIdSchema.parse(labId);
      return client.get(`/public/film-labs/${id}/reviews/summary`, LabReviewSummaryResponseSchema, {
        auth: false,
      });
    },
    createContentReport: (payload) =>
      client.post(
        '/content-reports',
        SubmitContentReportRequestSchema.parse(payload),
        MyContentReportResponseSchema,
      ),
    fetchMyContentReports: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/content-reports', MyContentReportPageSchema, { query });
    },
  };
}
