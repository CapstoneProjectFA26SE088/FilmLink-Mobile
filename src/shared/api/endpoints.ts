import { z } from 'zod';
import { ErrorCode } from '@/shared/domain';
import { ApiError } from '@/shared/lib';
import {
  AddressSuggestionListSchema,
  type AddressSuggestionResponse,
  type AskChatbotQuestionRequest,
  AskChatbotQuestionRequestSchema,
  type AutocompleteAddressParams,
  AutocompleteAddressParamsSchema,
  BuyerSalePageSchema,
  type BuyerSaleResponse,
  BuyerSaleResponseSchema,
  type CancellationQuoteResponse,
  CancellationQuoteResponseSchema,
  type CancelServiceOrderRequest,
  CancelServiceOrderRequestSchema,
  type ChangePasswordRequest,
  ChangePasswordRequestSchema,
  type ChatbotAnswerResponse,
  ChatbotAnswerResponseSchema,
  ChatbotMessagePageSchema,
  type ChatbotMessageResponse,
  type ChatbotMessagesParams,
  ChatbotMessagesParamsSchema,
  type CompareFilmLabsParams,
  CompareFilmLabsParamsSchema,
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
  type CreateFeedCommentRequest,
  CreateFeedCommentRequestSchema,
  type CreateFilmSimulationRequest,
  CreateFilmSimulationRequestSchema,
  type CreateLabReviewRequest,
  CreateLabReviewRequestSchema,
  type CreateNegativePreviewSessionData,
  CreateNegativePreviewSessionDataSchema,
  type CreateOrderPaymentUrlRequest,
  CreateOrderPaymentUrlRequestSchema,
  type CreatePreviewPrintOrderRequest,
  CreatePreviewPrintOrderRequestSchema,
  type CreateServiceOrderRequest,
  CreateServiceOrderRequestSchema,
  type ExpertApplicationResponse,
  ExpertApplicationResponseSchema,
  ExpertArticlePageSchema,
  type ExpertArticleResponse,
  ExpertArticleResponseSchema,
  FeedCommentPageSchema,
  type FeedCommentResponse,
  FeedCommentResponseSchema,
  type FeedLikeResponse,
  FeedLikeResponseSchema,
  FeedPostPageSchema,
  type FeedPostResponse,
  FeedPostResponseSchema,
  type FilmArchiveRollResponse,
  FilmArchiveRollResponseSchema,
  FilmArchiveRollSummaryPageSchema,
  type FilmArchiveRollSummaryResponse,
  type FilmFormatResponse,
  FilmFormatResponseSchema,
  type FilmLabComparisonResponse,
  FilmLabComparisonResponseSchema,
  type FilmProcessResponse,
  FilmProcessResponseSchema,
  type FilmSimulationResponse,
  FilmSimulationResponseSchema,
  type FilmStockResponse,
  FilmStockResponseSchema,
  type ForgotPasswordRequest,
  ForgotPasswordRequestSchema,
  type GenerateNegativePreviewRequest,
  GenerateNegativePreviewRequestSchema,
  type GeocodeRequest,
  GeocodeRequestSchema,
  type GeocodeResponse,
  GeocodeResponseSchema,
  type LabPrintPriceTierResponse,
  LabPrintPriceTierResponseSchema,
  type LabRecommendationCriteriaResponse,
  LabRecommendationCriteriaResponseSchema,
  type LabRecommendationParams,
  LabRecommendationParamsSchema,
  type LabRecommendationResponse,
  LabRecommendationResponseSchema,
  LabReviewPageSchema,
  type LabReviewResponse,
  LabReviewResponseSchema,
  type LabReviewSummaryResponse,
  LabReviewSummaryResponseSchema,
  type LoginRequest,
  LoginRequestSchema,
  type LogoutRequest,
  LogoutRequestSchema,
  type MarkAllNotificationsReadResponse,
  MarkAllNotificationsReadResponseSchema,
  MyContentReportPageSchema,
  type MyContentReportResponse,
  MyContentReportResponseSchema,
  type NegativePreviewDownloadResponse,
  NegativePreviewDownloadResponseSchema,
  type NegativePreviewSessionListParams,
  NegativePreviewSessionListParamsSchema,
  type NegativePreviewSessionResponse,
  NegativePreviewSessionResponseSchema,
  NegativePreviewSessionSummaryPageSchema,
  type NegativePreviewSessionSummaryResponse,
  NoContentSchema,
  type NotificationItemResponse,
  NotificationItemResponseSchema,
  type NotificationListParams,
  NotificationListParamsSchema,
  NotificationPageSchema,
  type OrderReviewLookupResult,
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
  type PlaceDetailParams,
  PlaceDetailParamsSchema,
  PositiveIdSchema,
  type PreviewPrintOrderQuoteResponse,
  PreviewPrintOrderQuoteResponseSchema,
  type PriceOfferResponse,
  PriceOfferResponseSchema,
  type PrintSizeResponse,
  PrintSizeResponseSchema,
  type PublicExpertArticleSearchParams,
  PublicExpertArticleSearchParamsSchema,
  type PublicFeedPostSearchParams,
  PublicFeedPostSearchParamsSchema,
  type PublicFilmLabResponse,
  PublicFilmLabResponseSchema,
  type PublicFilmLabSearchParams,
  PublicFilmLabSearchParamsSchema,
  PublicFilmLabSummaryPageSchema,
  type PublicFilmLabSummaryResponse,
  type PublicLabReviewSearchParams,
  PublicLabReviewSearchParamsSchema,
  type QuotePreviewPrintOrderRequest,
  QuotePreviewPrintOrderRequestSchema,
  type RefreshTokenRequest,
  RefreshTokenRequestSchema,
  type RegisterRequest,
  RegisterRequestSchema,
  type RejectPriceOfferRequest,
  RejectPriceOfferRequestSchema,
  type ResendOtpRequest,
  ResendOtpRequestSchema,
  type ResetPasswordRequest,
  ResetPasswordRequestSchema,
  type ResetTokenResponse,
  ResetTokenResponseSchema,
  type ReverseGeocodeParams,
  ReverseGeocodeParamsSchema,
  type SaveExpertArticleRequest,
  SaveExpertArticleRequestSchema,
  type SaveFeedPostRequest,
  SaveFeedPostRequestSchema,
  type ScanPrintProfileRangesResponse,
  ScanPrintProfileRangesResponseSchema,
  type ScanPrintProfileResponse,
  ScanPrintProfileResponseSchema,
  type ScheduleChangeAnswerRequest,
  ScheduleChangeAnswerRequestSchema,
  type SearchFilmArchiveParams,
  SearchFilmArchiveParamsSchema,
  type SellerBookingListParams,
  SellerBookingListParamsSchema,
  SellerBookingSummaryPageSchema,
  type SellerBookingSummaryResponse,
  type SellerItemListParams,
  SellerItemListParamsSchema,
  SellerSaleSummaryPageSchema,
  type SellerSaleSummaryResponse,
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
  type ServiceTypeResponse,
  ServiceTypeResponseSchema,
  SimulationFilmStockListSchema,
  type SimulationFilmStockResponse,
  type SubmitContentReportRequest,
  SubmitContentReportRequestSchema,
  type SubmitExpertApplicationRequest,
  SubmitExpertApplicationRequestSchema,
  type SubmitServiceOrderRequest,
  SubmitServiceOrderRequestSchema,
  type SuggestScanPrintProfileRequest,
  SuggestScanPrintProfileRequestSchema,
  type UnlockNegativePreviewDownloadRequest,
  UnlockNegativePreviewDownloadRequestSchema,
  type UnlockNegativePreviewDownloadResponse,
  UnlockNegativePreviewDownloadResponseSchema,
  type UnreadNotificationCountResponse,
  UnreadNotificationCountResponseSchema,
  type UpdateAccountRequest,
  UpdateAccountRequestSchema,
  type UpdateLabReviewRequest,
  UpdateLabReviewRequestSchema,
  type UpdatePayoutAccountRequest,
  UpdatePayoutAccountRequestSchema,
  type UserAccountResponse,
  UserAccountResponseSchema,
  type VerifyEmailRequest,
  VerifyEmailRequestSchema,
  type VerifyPasswordResetOtpRequest,
  VerifyPasswordResetOtpRequestSchema,
  type VnpayReturnQueryParams,
  VnpayReturnQueryParamsSchema,
  type VnpaySandboxUrlRequest,
  VnpaySandboxUrlRequestSchema,
  type VnpaySandboxUrlResponse,
  VnpaySandboxUrlResponseSchema,
} from './contracts';
import type { HttpClient, MultipartFile } from './http';
import { type TokenResponse, TokenResponseSchema } from './session';

const FilmFormatListSchema = z.array(FilmFormatResponseSchema);
const FilmProcessListSchema = z.array(FilmProcessResponseSchema);
const ServiceTypeListSchema = z.array(ServiceTypeResponseSchema);
const FilmStockListSchema = z.array(FilmStockResponseSchema);
const PrintSizeListSchema = z.array(PrintSizeResponseSchema);
const LabPrintPriceTierListSchema = z.array(LabPrintPriceTierResponseSchema);
const PaymentResponseListSchema = z.array(PaymentResponseSchema);

export type FilmLinkApi = {
  readonly register: (payload: RegisterRequest) => Promise<UserAccountResponse>;
  readonly verifyEmail: (payload: VerifyEmailRequest) => Promise<TokenResponse>;
  readonly resendOtp: (payload: ResendOtpRequest) => Promise<undefined>;
  readonly login: (payload: LoginRequest) => Promise<TokenResponse>;
  readonly refresh: (payload: RefreshTokenRequest) => Promise<TokenResponse>;
  readonly logout: (payload: LogoutRequest) => Promise<undefined>;
  readonly forgotPassword: (payload: ForgotPasswordRequest) => Promise<undefined>;
  readonly verifyPasswordResetOtp: (
    payload: VerifyPasswordResetOtpRequest,
  ) => Promise<ResetTokenResponse>;
  readonly resetPassword: (payload: ResetPasswordRequest) => Promise<undefined>;
  readonly getMyAccount: () => Promise<UserAccountResponse>;
  readonly updateMyAccount: (payload: UpdateAccountRequest) => Promise<UserAccountResponse>;
  readonly uploadMyAvatar: (file: Omit<MultipartFile, 'field'>) => Promise<UserAccountResponse>;
  readonly deleteMyAvatar: () => Promise<undefined>;
  readonly changeMyPassword: (payload: ChangePasswordRequest) => Promise<undefined>;
  readonly fetchFilmFormats: () => Promise<readonly FilmFormatResponse[]>;
  readonly fetchFilmProcesses: () => Promise<readonly FilmProcessResponse[]>;
  readonly fetchServiceTypes: () => Promise<readonly ServiceTypeResponse[]>;
  readonly searchFilmStocks: (query?: string) => Promise<readonly FilmStockResponse[]>;
  readonly searchPublicFilmLabs: (
    params?: PublicFilmLabSearchParams,
  ) => Promise<PageResponse<PublicFilmLabSummaryResponse>>;
  readonly fetchPublicFilmLabDetail: (labId: number) => Promise<PublicFilmLabResponse>;
  readonly comparePublicFilmLabs: (
    params: CompareFilmLabsParams,
  ) => Promise<FilmLabComparisonResponse>;
  readonly autocompleteAddress: (
    params: AutocompleteAddressParams,
  ) => Promise<readonly AddressSuggestionResponse[]>;
  readonly fetchPlaceDetail: (params: PlaceDetailParams) => Promise<GeocodeResponse>;
  readonly forwardGeocodeGet: (address: string) => Promise<GeocodeResponse>;
  readonly forwardGeocodePost: (payload: GeocodeRequest) => Promise<GeocodeResponse>;
  readonly reverseGeocode: (params: ReverseGeocodeParams) => Promise<GeocodeResponse>;
  readonly fetchLabRecommendations: (
    params?: LabRecommendationParams,
  ) => Promise<LabRecommendationResponse>;
  readonly fetchLabRecommendationCriteria: () => Promise<LabRecommendationCriteriaResponse>;
  readonly fetchServiceOrders: (
    params?: ServiceOrderListParams,
  ) => Promise<PageResponse<ServiceOrderSummaryResponse>>;
  readonly fetchServiceOrderDetail: (orderId: number) => Promise<ServiceOrderDetailResponse>;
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
  readonly askChatbotQuestion: (
    payload: AskChatbotQuestionRequest,
  ) => Promise<ChatbotAnswerResponse>;
  readonly fetchChatbotSessionMessages: (
    sessionId: number,
    params?: ChatbotMessagesParams,
  ) => Promise<PageResponse<ChatbotMessageResponse>>;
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
  readonly fetchNotifications: (
    params?: NotificationListParams,
  ) => Promise<PageResponse<NotificationItemResponse>>;
  readonly fetchUnreadNotificationCount: () => Promise<UnreadNotificationCountResponse>;
  readonly markNotificationRead: (notificationId: number) => Promise<NotificationItemResponse>;
  readonly markAllNotificationsRead: () => Promise<MarkAllNotificationsReadResponse>;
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
  readonly fetchPrintSizes: () => Promise<readonly PrintSizeResponse[]>;
  readonly fetchLabPrintPrices: (labId: number) => Promise<readonly LabPrintPriceTierResponse[]>;
  readonly quoteNegativePreviewPrintOrder: (
    sessionId: number,
    payload: QuotePreviewPrintOrderRequest,
  ) => Promise<PreviewPrintOrderQuoteResponse>;
  readonly createNegativePreviewPrintOrder: (
    sessionId: number,
    payload: CreatePreviewPrintOrderRequest,
  ) => Promise<ServiceOrderResponse>;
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
  readonly fetchMyPayoutAccount: () => Promise<PayoutAccountResponse>;
  readonly updateMyPayoutAccount: (
    payload: UpdatePayoutAccountRequest,
  ) => Promise<PayoutAccountResponse>;
  readonly fetchActivePrintSizes: () => Promise<readonly PrintSizeResponse[]>;
  readonly suggestScanPrintProfile: (
    payload: SuggestScanPrintProfileRequest,
  ) => Promise<ScanPrintProfileResponse>;
  readonly fetchScanPrintProfileRanges: () => Promise<ScanPrintProfileRangesResponse>;
  readonly fetchSimulationFilmStocks: () => Promise<readonly SimulationFilmStockResponse[]>;
  readonly createFilmSimulation: (
    payload: CreateFilmSimulationRequest,
    file: Omit<MultipartFile, 'field'>,
  ) => Promise<FilmSimulationResponse>;
  readonly fetchFilmSimulation: (simulationId: number) => Promise<FilmSimulationResponse>;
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
  readonly fetchMyPayouts: (params?: PaginationParams) => Promise<PageResponse<PayoutResponse>>;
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

export function createFilmLinkApi(client: HttpClient): FilmLinkApi {
  return {
    register: (payload) =>
      client.post(
        '/auth/register',
        RegisterRequestSchema.parse(payload),
        UserAccountResponseSchema,
        {
          auth: false,
        },
      ),
    verifyEmail: (payload) =>
      client.post(
        '/auth/verify-email',
        VerifyEmailRequestSchema.parse(payload),
        TokenResponseSchema,
        {
          auth: false,
        },
      ),
    resendOtp: (payload) =>
      client.post('/auth/resend-otp', ResendOtpRequestSchema.parse(payload), NoContentSchema, {
        auth: false,
      }),
    login: (payload) =>
      client.post('/auth/login', LoginRequestSchema.parse(payload), TokenResponseSchema, {
        auth: false,
      }),
    refresh: (payload) =>
      client.post('/auth/refresh', RefreshTokenRequestSchema.parse(payload), TokenResponseSchema, {
        auth: false,
      }),
    logout: (payload) =>
      client.post('/auth/logout', LogoutRequestSchema.parse(payload), NoContentSchema),
    forgotPassword: (payload) =>
      client.post(
        '/auth/forgot-password',
        ForgotPasswordRequestSchema.parse(payload),
        NoContentSchema,
        { auth: false },
      ),
    verifyPasswordResetOtp: (payload) =>
      client.post(
        '/auth/verify-password-reset-otp',
        VerifyPasswordResetOtpRequestSchema.parse(payload),
        ResetTokenResponseSchema,
        { auth: false },
      ),
    resetPassword: (payload) =>
      client.post(
        '/auth/reset-password',
        ResetPasswordRequestSchema.parse(payload),
        NoContentSchema,
        {
          auth: false,
        },
      ),
    getMyAccount: () => client.get('/accounts/me', UserAccountResponseSchema),
    updateMyAccount: (payload) =>
      client.put(
        '/accounts/me',
        UpdateAccountRequestSchema.parse(payload),
        UserAccountResponseSchema,
      ),
    uploadMyAvatar: (file) =>
      client.multipartPut(
        '/accounts/me/avatar',
        { files: [{ ...file, field: 'file' }] },
        UserAccountResponseSchema,
      ),
    deleteMyAvatar: () => client.del('/accounts/me/avatar', NoContentSchema),
    changeMyPassword: (payload) =>
      client.put(
        '/accounts/me/password',
        ChangePasswordRequestSchema.parse(payload),
        NoContentSchema,
      ),
    fetchFilmFormats: () => client.get('/film-formats', FilmFormatListSchema, { auth: false }),
    fetchFilmProcesses: () => client.get('/film-processes', FilmProcessListSchema, { auth: false }),
    fetchServiceTypes: () => client.get('/service-types', ServiceTypeListSchema, { auth: false }),
    searchFilmStocks: (query) => {
      const trimmed = query?.trim();
      return client.get('/film-stocks', FilmStockListSchema, {
        auth: false,
        query: trimmed ? { q: trimmed } : undefined,
      });
    },
    searchPublicFilmLabs: (params) => {
      const query = PublicFilmLabSearchParamsSchema.parse(params ?? {});
      return client.get('/public/film-labs', PublicFilmLabSummaryPageSchema, {
        auth: false,
        query,
      });
    },
    fetchPublicFilmLabDetail: (labId) => {
      const id = PositiveIdSchema.parse(labId);
      return client.get(`/public/film-labs/${id}`, PublicFilmLabResponseSchema, { auth: false });
    },
    comparePublicFilmLabs: (params) => {
      const parsed = CompareFilmLabsParamsSchema.parse(params);
      return client.get('/public/film-labs/compare', FilmLabComparisonResponseSchema, {
        auth: false,
        query: {
          ids: parsed.ids.join(','),
          ...(parsed.lat !== undefined ? { lat: parsed.lat } : {}),
          ...(parsed.lng !== undefined ? { lng: parsed.lng } : {}),
        },
      });
    },
    autocompleteAddress: (params) => {
      const query = AutocompleteAddressParamsSchema.parse(params);
      return client.get('/delivery/geocoding/autocomplete', AddressSuggestionListSchema, { query });
    },
    fetchPlaceDetail: (params) => {
      const parsed = PlaceDetailParamsSchema.parse(params);
      return client.get(
        `/delivery/geocoding/places/${encodeURIComponent(parsed.placeId)}`,
        GeocodeResponseSchema,
        {
          query: parsed.sessionToken ? { sessionToken: parsed.sessionToken } : undefined,
        },
      );
    },
    forwardGeocodeGet: (address) => {
      const query = GeocodeRequestSchema.parse({ address });
      return client.get('/delivery/geocoding/forward', GeocodeResponseSchema, { query });
    },
    forwardGeocodePost: (payload) =>
      client.post(
        '/delivery/geocoding/forward',
        GeocodeRequestSchema.parse(payload),
        GeocodeResponseSchema,
      ),
    reverseGeocode: (params) => {
      const query = ReverseGeocodeParamsSchema.parse(params);
      return client.get('/delivery/geocoding/reverse', GeocodeResponseSchema, { query });
    },
    fetchLabRecommendations: (params) => {
      const query = LabRecommendationParamsSchema.parse(params ?? {});
      return client.get('/ai/lab-recommendations', LabRecommendationResponseSchema, { query });
    },
    fetchLabRecommendationCriteria: () =>
      client.get('/ai/lab-recommendations/criteria', LabRecommendationCriteriaResponseSchema),
    fetchServiceOrders: (params) => {
      const query = ServiceOrderListParamsSchema.parse(params ?? {});
      return client.get('/orders', ServiceOrderSummaryPageSchema, { query });
    },
    fetchServiceOrderDetail: (orderId) => {
      const id = PositiveIdSchema.parse(orderId);
      return client.get(`/orders/${id}`, ServiceOrderDetailResponseSchema);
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
    askChatbotQuestion: (payload) =>
      client.post(
        '/chatbot/questions',
        AskChatbotQuestionRequestSchema.parse(payload),
        ChatbotAnswerResponseSchema,
      ),
    fetchChatbotSessionMessages: (sessionId, params) => {
      const id = PositiveIdSchema.parse(sessionId);
      const query = ChatbotMessagesParamsSchema.parse(params ?? {});
      return client.get(`/chatbot/sessions/${id}/messages`, ChatbotMessagePageSchema, { query });
    },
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
    fetchNotifications: (params) => {
      const query = NotificationListParamsSchema.parse(params ?? {});
      return client.get('/notifications', NotificationPageSchema, { query });
    },
    fetchUnreadNotificationCount: () =>
      client.get('/notifications/unread-count', UnreadNotificationCountResponseSchema),
    markNotificationRead: (notificationId) => {
      const id = PositiveIdSchema.parse(notificationId);
      return client.patch(`/notifications/${id}/read`, {}, NotificationItemResponseSchema);
    },
    markAllNotificationsRead: () =>
      client.patch('/notifications/read-all', {}, MarkAllNotificationsReadResponseSchema),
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
    fetchPrintSizes: () => client.get('/public/print-sizes', PrintSizeListSchema, { auth: false }),
    fetchLabPrintPrices: (labId) => {
      const id = PositiveIdSchema.parse(labId);
      return client.get(`/public/film-labs/${id}/print-prices`, LabPrintPriceTierListSchema, {
        auth: false,
      });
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
    fetchMyPayoutAccount: () => client.get('/me/payout-account', PayoutAccountResponseSchema),
    updateMyPayoutAccount: (payload) =>
      client.put(
        '/me/payout-account',
        UpdatePayoutAccountRequestSchema.parse(payload),
        PayoutAccountResponseSchema,
      ),
    fetchActivePrintSizes: () => client.get('/print-sizes', PrintSizeListSchema, { auth: false }),
    suggestScanPrintProfile: (payload) =>
      client.post(
        '/ai/scan-print-profiles',
        SuggestScanPrintProfileRequestSchema.parse(payload),
        ScanPrintProfileResponseSchema,
      ),
    fetchScanPrintProfileRanges: () =>
      client.get('/ai/scan-print-profiles/ranges', ScanPrintProfileRangesResponseSchema),
    fetchSimulationFilmStocks: () =>
      client.get('/ai/simulations/film-stocks', SimulationFilmStockListSchema),
    createFilmSimulation: (payload, file) => {
      const parsed = CreateFilmSimulationRequestSchema.parse(payload);
      return client.multipartPost(
        '/ai/simulations',
        {
          fields: {
            filmStockId: String(parsed.filmStockId),
            formatPreset: parsed.formatPreset,
            pushPullStops: String(parsed.pushPullStops),
          },
          files: [{ ...file, field: 'file' }],
        },
        FilmSimulationResponseSchema,
      );
    },
    fetchFilmSimulation: (simulationId) => {
      const id = PositiveIdSchema.parse(simulationId);
      return client.get(`/ai/simulations/${id}`, FilmSimulationResponseSchema);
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
    fetchMyPayouts: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/payouts', PayoutPageSchema, { query });
    },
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
