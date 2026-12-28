import {
  type CancellationQuoteResponse,
  CancellationQuoteResponseSchema,
  type CancelServiceOrderRequest,
  CancelServiceOrderRequestSchema,
  type CreateServiceOrderRequest,
  CreateServiceOrderRequestSchema,
  type DisputePayAtLabRequest,
  DisputePayAtLabRequestSchema,
  type FilmArchiveRollResponse,
  FilmArchiveRollResponseSchema,
  FilmArchiveRollSummaryPageSchema,
  type FilmArchiveRollSummaryResponse,
  NoContentSchema,
  type PageResponse,
  type PayAtLabCollectionResponse,
  PayAtLabCollectionResponseSchema,
  type PhotographerOrderProgressResponse,
  PhotographerOrderProgressResponseSchema,
  PositiveIdSchema,
  type RollSampleConsentsResponse,
  RollSampleConsentsResponseSchema,
  type ScheduleChangeAnswerRequest,
  ScheduleChangeAnswerRequestSchema,
  type SearchFilmArchiveParams,
  SearchFilmArchiveParamsSchema,
  type ServiceOrderDetailResponse,
  ServiceOrderDetailResponseSchema,
  type ServiceOrderListParams,
  ServiceOrderListParamsSchema,
  type ServiceOrderQuoteResponse,
  ServiceOrderQuoteResponseSchema,
  type ServiceOrderResponse,
  ServiceOrderResponseSchema,
  ServiceOrderSummaryPageSchema,
  type ServiceOrderSummaryResponse,
  ShipmentListSchema,
  type ShipmentResponse,
  type SubmitServiceOrderRequest,
  SubmitServiceOrderRequestSchema,
  type UpdateSampleConsentsRequest,
  UpdateSampleConsentsRequestSchema,
  type UpdateSampleConsentsResponse,
  UpdateSampleConsentsResponseSchema,
} from '../contracts';
import type { HttpClient } from '../http';

export type OrdersArchiveApi = {
  readonly fetchServiceOrders: (
    params?: ServiceOrderListParams,
  ) => Promise<PageResponse<ServiceOrderSummaryResponse>>;
  readonly fetchServiceOrderDetail: (orderId: number) => Promise<ServiceOrderDetailResponse>;
  readonly fetchServiceOrderProgress: (
    orderId: number,
  ) => Promise<PhotographerOrderProgressResponse>;
  readonly fetchServiceOrderShipments: (orderId: number) => Promise<readonly ShipmentResponse[]>;
  readonly confirmPayAtLabCollection: (orderId: number) => Promise<PayAtLabCollectionResponse>;
  readonly disputePayAtLabCollection: (
    orderId: number,
    payload: DisputePayAtLabRequest,
  ) => Promise<PayAtLabCollectionResponse>;
  readonly quoteServiceOrder: (
    payload: CreateServiceOrderRequest,
  ) => Promise<ServiceOrderQuoteResponse>;
  readonly createServiceOrderRequest: (
    payload: SubmitServiceOrderRequest,
  ) => Promise<ServiceOrderResponse>;
  readonly answerScheduleChange: (
    orderId: number,
    changeId: number,
    payload: ScheduleChangeAnswerRequest,
  ) => Promise<undefined>;
  readonly confirmServiceOrderReceipt: (orderId: number) => Promise<ServiceOrderDetailResponse>;
  readonly fetchOrderCancellationQuote: (orderId: number) => Promise<CancellationQuoteResponse>;
  readonly cancelServiceOrder: (
    orderId: number,
    payload: CancelServiceOrderRequest,
  ) => Promise<ServiceOrderDetailResponse>;
  readonly fetchFilmArchive: (
    params?: SearchFilmArchiveParams,
  ) => Promise<PageResponse<FilmArchiveRollSummaryResponse>>;
  readonly fetchArchiveRollDetail: (archiveRollId: number) => Promise<FilmArchiveRollResponse>;
  readonly fetchRollSampleConsents: (archiveRollId: number) => Promise<RollSampleConsentsResponse>;
  readonly updateSampleConsents: (
    payload: UpdateSampleConsentsRequest,
  ) => Promise<UpdateSampleConsentsResponse>;
};

export function createOrdersArchiveApi(client: HttpClient): OrdersArchiveApi {
  return {
    fetchServiceOrders: (params) => {
      const query = ServiceOrderListParamsSchema.parse(params ?? {});
      return client.get('/orders', ServiceOrderSummaryPageSchema, { query });
    },
    fetchServiceOrderDetail: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.get(`/orders/${id}`, ServiceOrderDetailResponseSchema);
    },
    fetchServiceOrderProgress: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.get(`/orders/${id}/progress`, PhotographerOrderProgressResponseSchema);
    },
    fetchServiceOrderShipments: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.get(`/orders/${id}/shipments`, ShipmentListSchema);
    },
    confirmPayAtLabCollection: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.post(
        `/orders/${id}/pay-at-lab-collection/confirm`,
        {},
        PayAtLabCollectionResponseSchema,
      );
    },
    disputePayAtLabCollection: (orderId, payload) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.post(
        `/orders/${id}/pay-at-lab-collection/dispute`,
        DisputePayAtLabRequestSchema.parse(payload),
        PayAtLabCollectionResponseSchema,
      );
    },
    quoteServiceOrder: (payload) =>
      client.post(
        '/orders/quote',
        CreateServiceOrderRequestSchema.parse(payload),
        ServiceOrderQuoteResponseSchema,
      ),
    createServiceOrderRequest: (payload) =>
      client.post(
        '/orders',
        SubmitServiceOrderRequestSchema.parse(payload),
        ServiceOrderResponseSchema,
      ),
    answerScheduleChange: (orderId, changeId, payload) => {
      const safeOrderId = PositiveIdSchema.parse(orderId);
      const safeChangeId = PositiveIdSchema.parse(changeId);
      return client.post(
        `/orders/${safeOrderId}/schedule-changes/${safeChangeId}/answer`,
        ScheduleChangeAnswerRequestSchema.parse(payload),
        NoContentSchema,
      );
    },
    confirmServiceOrderReceipt: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.post(`/orders/${id}/confirm-receipt`, {}, ServiceOrderDetailResponseSchema);
    },
    fetchOrderCancellationQuote: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.get(`/orders/${id}/cancellation-quote`, CancellationQuoteResponseSchema);
    },
    cancelServiceOrder: (orderId, payload) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.post(
        `/orders/${id}/cancel`,
        CancelServiceOrderRequestSchema.parse(payload),
        ServiceOrderDetailResponseSchema,
      );
    },
    fetchFilmArchive: (params) => {
      const query = SearchFilmArchiveParamsSchema.parse(params ?? {});
      return client.get('/me/archive', FilmArchiveRollSummaryPageSchema, { query });
    },
    fetchArchiveRollDetail: (archiveRollId) => {
      const id = PositiveIdSchema.parse(archiveRollId);
      return client.get(`/me/archive/rolls/${id}`, FilmArchiveRollResponseSchema);
    },
    fetchRollSampleConsents: (archiveRollId) => {
      const id = PositiveIdSchema.parse(archiveRollId);
      return client.get(
        `/me/archive/rolls/${id}/sample-consents`,
        RollSampleConsentsResponseSchema,
      );
    },
    updateSampleConsents: (payload) =>
      client.put(
        '/me/archive/sample-consents',
        UpdateSampleConsentsRequestSchema.parse(payload),
        UpdateSampleConsentsResponseSchema,
      ),
  };
}
