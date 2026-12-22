import { z } from 'zod';
import {
  BuyerSalePageSchema,
  type BuyerSaleResponse,
  BuyerSaleResponseSchema,
  type CancelConsignmentRequest,
  CancelConsignmentRequestSchema,
  type ConsignmentBookingResponse,
  ConsignmentBookingResponseSchema,
  type ConsignmentItemDetailResponse,
  ConsignmentItemDetailResponseSchema,
  ConsignmentItemOverviewPageSchema,
  type ConsignmentItemOverviewResponse,
  type ConsignmentListingDetailResponse,
  ConsignmentListingDetailResponseSchema,
  type ConsignmentListingListParams,
  ConsignmentListingListParamsSchema,
  type ConsignmentListingPageResponse,
  ConsignmentListingPageResponseSchema,
  type ConsignmentSaleResponse,
  ConsignmentSaleResponseSchema,
  ConsignmentSlotListSchema,
  type ConsignmentSlotResponse,
  type CounterPriceOfferRequest,
  CounterPriceOfferRequestSchema,
  type CreateConsignmentBookingRequest,
  CreateConsignmentBookingRequestSchema,
  type CreateConsignmentPurchaseRequest,
  CreateConsignmentPurchaseRequestSchema,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type PriceOfferResponse,
  PriceOfferResponseSchema,
  type RejectPriceOfferRequest,
  RejectPriceOfferRequestSchema,
  type SellerBookingListParams,
  SellerBookingListParamsSchema,
  SellerBookingSummaryPageSchema,
  type SellerBookingSummaryResponse,
  type SellerItemListParams,
  SellerItemListParamsSchema,
  SellerSaleSummaryPageSchema,
  type SellerSaleSummaryResponse,
} from '../contracts';
import type { HttpClient } from '../http';

export type ConsignmentApi = {
  readonly fetchConsignmentListings: (
    params?: ConsignmentListingListParams,
  ) => Promise<ConsignmentListingPageResponse>;
  readonly fetchConsignmentListingDetail: (
    listingId: number,
  ) => Promise<ConsignmentListingDetailResponse>;
  readonly fetchLabConsignmentSlots: (
    labId: number,
    date: string,
  ) => Promise<readonly ConsignmentSlotResponse[]>;
  readonly createConsignmentBooking: (
    payload: CreateConsignmentBookingRequest,
  ) => Promise<ConsignmentBookingResponse>;
  readonly acceptConsignmentOffer: (offerId: number) => Promise<PriceOfferResponse>;
  readonly counterConsignmentOffer: (
    offerId: number,
    payload: CounterPriceOfferRequest,
  ) => Promise<PriceOfferResponse>;
  readonly rejectConsignmentOffer: (
    offerId: number,
    payload?: RejectPriceOfferRequest,
  ) => Promise<PriceOfferResponse>;
  readonly createConsignmentPurchase: (
    listingId: number,
    payload: CreateConsignmentPurchaseRequest,
  ) => Promise<ConsignmentSaleResponse>;
  readonly fetchSellerConsignmentBookings: (
    params?: SellerBookingListParams,
  ) => Promise<PageResponse<SellerBookingSummaryResponse>>;
  readonly fetchSellerConsignmentItems: (
    params?: SellerItemListParams,
  ) => Promise<PageResponse<ConsignmentItemOverviewResponse>>;
  readonly fetchSellerConsignmentItemDetail: (
    itemId: number,
  ) => Promise<ConsignmentItemDetailResponse>;
  readonly fetchSellerConsignmentSales: (
    params?: PaginationParams,
  ) => Promise<PageResponse<SellerSaleSummaryResponse>>;
  readonly fetchBuyerConsignmentSales: (
    params?: PaginationParams,
  ) => Promise<PageResponse<BuyerSaleResponse>>;
  readonly fetchBuyerConsignmentSaleDetail: (saleId: number) => Promise<BuyerSaleResponse>;
  readonly cancelConsignmentBooking: (
    bookingId: number,
    payload?: CancelConsignmentRequest,
  ) => Promise<ConsignmentBookingResponse>;
  readonly cancelBuyerConsignmentSale: (
    saleId: number,
    payload?: CancelConsignmentRequest,
  ) => Promise<ConsignmentSaleResponse>;
};

export function createConsignmentApi(client: HttpClient): ConsignmentApi {
  return {
    fetchConsignmentListings: (params) => {
      const query = ConsignmentListingListParamsSchema.parse(params ?? {});
      return client.get('/public/consignment-listings', ConsignmentListingPageResponseSchema, {
        auth: false,
        query,
      });
    },
    fetchConsignmentListingDetail: (listingId) => {
      const id = PositiveIdSchema.parse(listingId);
      return client.get(
        `/public/consignment-listings/${id}`,
        ConsignmentListingDetailResponseSchema,
        {
          auth: false,
        },
      );
    },
    fetchLabConsignmentSlots: (labId, date) => {
      const id = PositiveIdSchema.parse(labId);
      const safeDate = z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .parse(date.trim());
      return client.get(`/public/film-labs/${id}/consignment-slots`, ConsignmentSlotListSchema, {
        auth: false,
        query: { date: safeDate },
      });
    },
    createConsignmentBooking: (payload) =>
      client.post(
        '/consignments/bookings',
        CreateConsignmentBookingRequestSchema.parse(payload),
        ConsignmentBookingResponseSchema,
      ),
    acceptConsignmentOffer: (offerId) => {
      const id = PositiveIdSchema.parse(offerId);
      return client.post(`/consignments/offers/${id}/accept`, {}, PriceOfferResponseSchema);
    },
    counterConsignmentOffer: (offerId, payload) => {
      const id = PositiveIdSchema.parse(offerId);
      return client.post(
        `/consignments/offers/${id}/counter`,
        CounterPriceOfferRequestSchema.parse(payload),
        PriceOfferResponseSchema,
      );
    },
    rejectConsignmentOffer: (offerId, payload) => {
      const id = PositiveIdSchema.parse(offerId);
      return client.post(
        `/consignments/offers/${id}/reject`,
        payload ? RejectPriceOfferRequestSchema.parse(payload) : {},
        PriceOfferResponseSchema,
      );
    },
    createConsignmentPurchase: (listingId, payload) => {
      const id = PositiveIdSchema.parse(listingId);
      return client.post(
        `/consignment-listings/${id}/purchases`,
        CreateConsignmentPurchaseRequestSchema.parse(payload),
        ConsignmentSaleResponseSchema,
      );
    },
    fetchSellerConsignmentBookings: (params) => {
      const query = SellerBookingListParamsSchema.parse(params ?? {});
      return client.get('/consignments/bookings', SellerBookingSummaryPageSchema, { query });
    },
    fetchSellerConsignmentItems: (params) => {
      const query = SellerItemListParamsSchema.parse(params ?? {});
      return client.get('/consignments/items', ConsignmentItemOverviewPageSchema, { query });
    },
    fetchSellerConsignmentItemDetail: (itemId) => {
      const id = PositiveIdSchema.parse(itemId);
      return client.get(`/consignments/items/${id}`, ConsignmentItemDetailResponseSchema);
    },
    fetchSellerConsignmentSales: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/consignments/sales', SellerSaleSummaryPageSchema, { query });
    },
    fetchBuyerConsignmentSales: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/consignment-sales', BuyerSalePageSchema, { query });
    },
    fetchBuyerConsignmentSaleDetail: (saleId) => {
      const id = PositiveIdSchema.parse(saleId);
      return client.get(`/consignment-sales/${id}`, BuyerSaleResponseSchema);
    },
    cancelConsignmentBooking: (bookingId, payload) => {
      const id = PositiveIdSchema.parse(bookingId);
      return client.post(
        `/consignments/bookings/${id}/cancel`,
        payload ? CancelConsignmentRequestSchema.parse(payload) : {},
        ConsignmentBookingResponseSchema,
      );
    },
    cancelBuyerConsignmentSale: (saleId, payload) => {
      const id = PositiveIdSchema.parse(saleId);
      return client.post(
        `/consignment-sales/${id}/cancel`,
        payload ? CancelConsignmentRequestSchema.parse(payload) : {},
        ConsignmentSaleResponseSchema,
      );
    },
  };
}
