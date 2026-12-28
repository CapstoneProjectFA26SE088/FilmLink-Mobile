import { z } from 'zod';
import {
  type CreateOrderPaymentUrlRequest,
  CreateOrderPaymentUrlRequestSchema,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  type PaymentLink,
  PaymentLinkSchema,
  type PaymentResponse,
  PaymentResponseSchema,
  type PaymentReturnResponse,
  PaymentReturnResponseSchema,
  type PayoutAccountResponse,
  PayoutAccountResponseSchema,
  PayoutPageSchema,
  type PayoutResponse,
  type PhotographerTransactionListParams,
  PhotographerTransactionListParamsSchema,
  PhotographerTransactionPageSchema,
  type PhotographerTransactionResponse,
  type PhotographerTransactionSummaryParams,
  PhotographerTransactionSummaryParamsSchema,
  type PhotographerTransactionSummaryResponse,
  PhotographerTransactionSummaryResponseSchema,
  PositiveIdSchema,
  type UpdatePayoutAccountRequest,
  UpdatePayoutAccountRequestSchema,
  type VnpayReturnQueryParams,
  VnpayReturnQueryParamsSchema,
  type VnpaySandboxUrlRequest,
  VnpaySandboxUrlRequestSchema,
  type VnpaySandboxUrlResponse,
  VnpaySandboxUrlResponseSchema,
} from '../contracts';
import type { HttpClient } from '../http';

const PaymentResponseListSchema = z.array(PaymentResponseSchema);

export type PaymentsPayoutsApi = {
  readonly createVnpaySandboxUrl: (
    payload: VnpaySandboxUrlRequest,
  ) => Promise<VnpaySandboxUrlResponse>;
  readonly createOrderPaymentUrl: (
    serviceOrderId: number,
    payload?: CreateOrderPaymentUrlRequest,
  ) => Promise<PaymentLink>;
  readonly verifyVnpayReturn: (params: VnpayReturnQueryParams) => Promise<PaymentReturnResponse>;
  readonly fetchPaymentById: (paymentId: number) => Promise<PaymentResponse>;
  readonly fetchPaymentsByOrder: (serviceOrderId: number) => Promise<readonly PaymentResponse[]>;
  readonly fetchPaymentByCode: (transactionCode: string) => Promise<PaymentResponse>;
  readonly fetchMyPayoutAccount: () => Promise<PayoutAccountResponse>;
  readonly updateMyPayoutAccount: (
    payload: UpdatePayoutAccountRequest,
  ) => Promise<PayoutAccountResponse>;
  readonly fetchMyPayouts: (params?: PaginationParams) => Promise<PageResponse<PayoutResponse>>;
  readonly fetchMyTransactions: (
    params?: PhotographerTransactionListParams,
  ) => Promise<PageResponse<PhotographerTransactionResponse>>;
  readonly fetchMyTransactionSummary: (
    params?: PhotographerTransactionSummaryParams,
  ) => Promise<PhotographerTransactionSummaryResponse>;
};

export function createPaymentsPayoutsApi(client: HttpClient): PaymentsPayoutsApi {
  return {
    createVnpaySandboxUrl: (payload) =>
      client.post(
        '/payments/vnpay/sandbox-url',
        VnpaySandboxUrlRequestSchema.parse(payload),
        VnpaySandboxUrlResponseSchema,
      ),
    createOrderPaymentUrl: (serviceOrderId, payload) => {
      const id = PositiveIdSchema.parse(serviceOrderId);
      const body = payload ? CreateOrderPaymentUrlRequestSchema.parse(payload) : {};
      return client.post(`/payments/by-order/${id}/payment-url`, body, PaymentLinkSchema);
    },
    verifyVnpayReturn: (params) =>
      client.get('/payments/vnpay/return', PaymentReturnResponseSchema, {
        auth: false,
        query: VnpayReturnQueryParamsSchema.parse(params),
      }),
    fetchPaymentById: (paymentId) => {
      const id = PositiveIdSchema.parse(paymentId);
      return client.get(`/payments/${id}`, PaymentResponseSchema);
    },
    fetchPaymentsByOrder: (serviceOrderId) => {
      const id = PositiveIdSchema.parse(serviceOrderId);
      return client.get(`/payments/by-order/${id}`, PaymentResponseListSchema);
    },
    fetchPaymentByCode: (transactionCode) => {
      const code = z.string().trim().min(1).parse(transactionCode);
      return client.get(`/payments/by-code/${encodeURIComponent(code)}`, PaymentResponseSchema);
    },
    fetchMyPayoutAccount: () => client.get('/me/payout-account', PayoutAccountResponseSchema),
    updateMyPayoutAccount: (payload) =>
      client.put(
        '/me/payout-account',
        UpdatePayoutAccountRequestSchema.parse(payload),
        PayoutAccountResponseSchema,
      ),
    fetchMyPayouts: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/payouts', PayoutPageSchema, { query });
    },
    fetchMyTransactions: (params) => {
      const query = PhotographerTransactionListParamsSchema.parse(params ?? {});
      return client.get('/me/transactions', PhotographerTransactionPageSchema, { query });
    },
    fetchMyTransactionSummary: (params) => {
      const query = PhotographerTransactionSummaryParamsSchema.parse(params ?? {});
      return client.get('/me/transactions/summary', PhotographerTransactionSummaryResponseSchema, {
        query,
      });
    },
  };
}
