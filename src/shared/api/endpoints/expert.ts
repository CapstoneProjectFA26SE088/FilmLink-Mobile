import {
  type ExpertApplicationResponse,
  ExpertApplicationResponseSchema,
  ExpertArticlePageSchema,
  type ExpertArticleResponse,
  ExpertArticleResponseSchema,
  NoContentSchema,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type PublicExpertArticleSearchParams,
  PublicExpertArticleSearchParamsSchema,
  type SaveExpertArticleRequest,
  SaveExpertArticleRequestSchema,
  type SubmitExpertApplicationRequest,
  SubmitExpertApplicationRequestSchema,
} from '../contracts';
import type { HttpClient } from '../http';

export type ExpertApi = {
  readonly submitExpertApplication: (
    payload: SubmitExpertApplicationRequest,
  ) => Promise<ExpertApplicationResponse>;
  readonly fetchMyExpertApplication: () => Promise<ExpertApplicationResponse>;
  readonly fetchMyExpertArticles: (
    params?: PaginationParams,
  ) => Promise<PageResponse<ExpertArticleResponse>>;
  readonly createExpertArticle: (
    payload: SaveExpertArticleRequest,
  ) => Promise<ExpertArticleResponse>;
  readonly updateExpertArticle: (
    articleId: number,
    payload: SaveExpertArticleRequest,
  ) => Promise<ExpertArticleResponse>;
  readonly deleteExpertArticle: (articleId: number) => Promise<undefined>;
  readonly submitExpertArticleToKb: (articleId: number) => Promise<ExpertArticleResponse>;
  readonly fetchPublicExpertArticleDetail: (articleId: number) => Promise<ExpertArticleResponse>;
  readonly fetchPublicExpertArticles: (
    params?: PublicExpertArticleSearchParams,
  ) => Promise<PageResponse<ExpertArticleResponse>>;
};

export function createExpertApi(client: HttpClient): ExpertApi {
  return {
    submitExpertApplication: (payload) =>
      client.post(
        '/expert-applications',
        SubmitExpertApplicationRequestSchema.parse(payload),
        ExpertApplicationResponseSchema,
      ),
    fetchMyExpertApplication: () =>
      client.get('/me/expert-application', ExpertApplicationResponseSchema),
    fetchMyExpertArticles: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/expert-articles', ExpertArticlePageSchema, { query });
    },
    createExpertArticle: (payload) =>
      client.post(
        '/expert-articles',
        SaveExpertArticleRequestSchema.parse(payload),
        ExpertArticleResponseSchema,
      ),
    updateExpertArticle: (articleId, payload) => {
      const id = PositiveIdSchema.parse(articleId);
      return client.put(
        `/expert-articles/${id}`,
        SaveExpertArticleRequestSchema.parse(payload),
        ExpertArticleResponseSchema,
      );
    },
    deleteExpertArticle: (articleId) => {
      const id = PositiveIdSchema.parse(articleId);
      return client.del(`/expert-articles/${id}`, NoContentSchema);
    },
    submitExpertArticleToKb: (articleId) => {
      const id = PositiveIdSchema.parse(articleId);
      return client.post(
        `/expert-articles/${id}/knowledge-base-submission`,
        {},
        ExpertArticleResponseSchema,
      );
    },
    fetchPublicExpertArticleDetail: (articleId) => {
      const id = PositiveIdSchema.parse(articleId);
      return client.get(`/public/expert-articles/${id}`, ExpertArticleResponseSchema, {
        auth: false,
      });
    },
    fetchPublicExpertArticles: (params) => {
      const query = PublicExpertArticleSearchParamsSchema.parse(params ?? {});
      const cleaned = {
        ...query,
        q: query.q && query.q.length > 0 ? query.q : undefined,
      };
      return client.get('/public/expert-articles', ExpertArticlePageSchema, { query: cleaned });
    },
  };
}
