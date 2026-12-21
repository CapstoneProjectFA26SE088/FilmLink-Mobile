import {
  type CreateNegativePreviewSessionData,
  CreateNegativePreviewSessionDataSchema,
  type CreatePreviewPrintOrderRequest,
  CreatePreviewPrintOrderRequestSchema,
  type GenerateNegativePreviewRequest,
  GenerateNegativePreviewRequestSchema,
  type NegativePreviewDownloadResponse,
  NegativePreviewDownloadResponseSchema,
  type NegativePreviewSessionListParams,
  NegativePreviewSessionListParamsSchema,
  type NegativePreviewSessionResponse,
  NegativePreviewSessionResponseSchema,
  NegativePreviewSessionSummaryPageSchema,
  type NegativePreviewSessionSummaryResponse,
  type PageResponse,
  PositiveIdSchema,
  type PreviewPrintOrderQuoteResponse,
  PreviewPrintOrderQuoteResponseSchema,
  type QuotePreviewPrintOrderRequest,
  QuotePreviewPrintOrderRequestSchema,
  type ServiceOrderResponse,
  ServiceOrderResponseSchema,
  type UnlockNegativePreviewDownloadRequest,
  UnlockNegativePreviewDownloadRequestSchema,
  type UnlockNegativePreviewDownloadResponse,
  UnlockNegativePreviewDownloadResponseSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';

export type LegacyNegativePreviewApi = {
  readonly createNegativePreviewSession: (
    data: CreateNegativePreviewSessionData,
    file?: MultipartFile,
  ) => Promise<NegativePreviewSessionResponse>;
  readonly generateNegativePreview: (
    sessionId: number,
    payload: GenerateNegativePreviewRequest,
  ) => Promise<NegativePreviewSessionResponse>;
  readonly fetchNegativePreviewSessions: (
    params?: NegativePreviewSessionListParams,
  ) => Promise<PageResponse<NegativePreviewSessionSummaryResponse>>;
  readonly fetchNegativePreviewSession: (
    sessionId: number,
  ) => Promise<NegativePreviewSessionResponse>;
  readonly unlockNegativePreviewDownload: (
    sessionId: number,
    payload?: UnlockNegativePreviewDownloadRequest,
  ) => Promise<UnlockNegativePreviewDownloadResponse>;
  readonly fetchNegativePreviewDownload: (
    sessionId: number,
  ) => Promise<NegativePreviewDownloadResponse>;
  readonly quoteNegativePreviewPrintOrder: (
    sessionId: number,
    payload: QuotePreviewPrintOrderRequest,
  ) => Promise<PreviewPrintOrderQuoteResponse>;
  readonly createNegativePreviewPrintOrder: (
    sessionId: number,
    payload: CreatePreviewPrintOrderRequest,
  ) => Promise<ServiceOrderResponse>;
};

export function createLegacyNegativePreviewApi(client: HttpClient): LegacyNegativePreviewApi {
  return {
    createNegativePreviewSession: (data, file) =>
      client.multipartPost(
        '/ai/negative-previews/sessions',
        {
          data: CreateNegativePreviewSessionDataSchema.parse(data),
          files: file ? [{ ...file, field: 'file' }] : [],
        },
        NegativePreviewSessionResponseSchema,
      ),
    generateNegativePreview: (sessionId, payload) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.post(
        `/ai/negative-previews/sessions/${id}/generate`,
        GenerateNegativePreviewRequestSchema.parse(payload),
        NegativePreviewSessionResponseSchema,
      );
    },
    fetchNegativePreviewSessions: (params) => {
      const query = NegativePreviewSessionListParamsSchema.parse(params ?? {});
      return client.get('/ai/negative-previews/sessions', NegativePreviewSessionSummaryPageSchema, {
        query,
      });
    },
    fetchNegativePreviewSession: (sessionId) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.get(
        `/ai/negative-previews/sessions/${id}`,
        NegativePreviewSessionResponseSchema,
      );
    },
    unlockNegativePreviewDownload: (sessionId, payload = {}) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.post(
        `/ai/negative-previews/sessions/${id}/unlock-download`,
        UnlockNegativePreviewDownloadRequestSchema.parse(payload),
        UnlockNegativePreviewDownloadResponseSchema,
      );
    },
    fetchNegativePreviewDownload: (sessionId) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.get(
        `/ai/negative-previews/sessions/${id}/download`,
        NegativePreviewDownloadResponseSchema,
      );
    },
    quoteNegativePreviewPrintOrder: (sessionId, payload) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.post(
        `/ai/negative-previews/sessions/${id}/print-orders/quote`,
        QuotePreviewPrintOrderRequestSchema.parse(payload),
        PreviewPrintOrderQuoteResponseSchema,
      );
    },
    createNegativePreviewPrintOrder: (sessionId, payload) => {
      const id = PositiveIdSchema.parse(sessionId);
      return client.post(
        `/ai/negative-previews/sessions/${id}/print-orders`,
        CreatePreviewPrintOrderRequestSchema.parse(payload),
        ServiceOrderResponseSchema,
      );
    },
  };
}
