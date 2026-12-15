import { env } from '@/shared/config';
import { createPlatformSecureStore } from '@/shared/lib';
import { createFilmLinkApi } from './endpoints';
import { createHttpClient } from './http';
import { createSessionStorage } from './session';
import { createSessionManager } from './session-manager';

export * from './contracts';
export { createFilmLinkApi, type FilmLinkApi } from './endpoints';
export {
  buildMultipartFormData,
  buildQueryString,
  configureDefaultApiFetch,
  createHttpClient,
  type FetchFn,
  getDefaultApiFetch,
  type HttpClient,
  type MultipartFile,
  type MultipartParts,
  type QueryParams,
  type RequestConfig,
  ResponseShapeError,
  type TokenProvider,
} from './http';
export {
  createQueryClient,
  DEFAULT_GC_TIME_MS,
  PRIVATE_QUERY_ROOTS,
  purgePrivateQueryCache,
  shouldRetryQuery,
} from './query-client';
export {
  CATALOG_STALE_TIME_MS,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  SIGNED_URL_STALE_TIME_MS,
} from './query-keys';
export {
  ACCOUNT_FOREGROUND_SYNC_MIN_GAP_MS,
  ACTIVE_ORDER_DETAIL_POLL_MS,
  ACTIVE_ORDER_LIST_POLL_MS,
  getNegativePreviewRefetchInterval,
  getOrderDetailRefetchInterval,
  getOrderListRefetchInterval,
  getPaymentSettlementRefetchInterval,
  getRealtimeInvalidationKeys,
  isLiveSyncOrderStatus,
  isPaymentPendingOrderStatus,
  isTerminalServiceOrderStatus,
  NEGATIVE_PREVIEW_POLL_MS,
  PAYMENT_PENDING_ORDER_POLL_MS,
  PAYMENT_SETTLEMENT_MAX_MS,
  PAYMENT_SETTLEMENT_POLL_MS,
  type RealtimeEvent,
  resolveOrderDetailPollInterval,
} from './realtime';
export {
  type AuthSession,
  AuthSessionSchema,
  createMemorySecureStore,
  createSessionStorage,
  decodeAccessTokenClaims,
  isAccessTokenExpired,
  isSupportedMobileRole,
  type SecureKeyValueStore,
  type SessionStorage,
  SUPPORTED_MOBILE_ROLES,
  type SupportedMobileRole,
  sessionFromTokenResponse,
  type TokenResponse,
  TokenResponseSchema,
} from './session';
export {
  createSessionManager,
  REFRESH_PATH,
  type SessionEndReason,
  type SessionListener,
  type SessionManager,
} from './session-manager';
export { createSingleFlight, type SingleFlight } from './single-flight';

export const sessionManager = createSessionManager({
  baseUrl: env.EXPO_PUBLIC_API_URL,
  storage: createSessionStorage(createPlatformSecureStore()),
});

export const apiClient = createHttpClient({
  baseUrl: env.EXPO_PUBLIC_API_URL,
  tokenProvider: sessionManager,
});

export const filmLinkApi = createFilmLinkApi(apiClient);

export const {
  register,
  verifyEmail,
  resendOtp,
  login,
  refresh,
  logout,
  forgotPassword,
  verifyPasswordResetOtp,
  resetPassword,
  getMyAccount,
  updateMyAccount,
  changeMyPassword,
  fetchFilmFormats,
  fetchFilmProcesses,
  fetchServiceTypes,
  searchFilmStocks,
  searchPublicFilmLabs,
  fetchPublicFilmLabDetail,
  fetchServiceOrders,
  fetchServiceOrderDetail,
  quoteServiceOrder,
  createServiceOrderRequest,
  answerScheduleChange,
  confirmServiceOrderReceipt,
  fetchOrderCancellationQuote,
  cancelServiceOrder,
  fetchFilmArchive,
  fetchArchiveRollDetail,
  askChatbotQuestion,
  fetchChatbotSessionMessages,
  createVnpaySandboxUrl,
  createOrderPaymentUrl,
  verifyVnpayReturn,
  fetchPaymentsByOrder,
  fetchPaymentByCode,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  registerPushToken,
  deletePushToken,
  createNegativePreviewSession,
  generateNegativePreview,
  fetchNegativePreviewSessions,
  fetchNegativePreviewSession,
  unlockNegativePreviewDownload,
  fetchNegativePreviewDownload,
  fetchPrintSizes,
  fetchLabPrintPrices,
  quoteNegativePreviewPrintOrder,
  createNegativePreviewPrintOrder,
  fetchConsignmentListings,
  fetchConsignmentListingDetail,
  fetchLabConsignmentSlots,
  createConsignmentBooking,
  acceptConsignmentOffer,
  counterConsignmentOffer,
  rejectConsignmentOffer,
  createConsignmentPurchase,
  fetchMyPayoutAccount,
  updateMyPayoutAccount,
  fetchActivePrintSizes,
  suggestScanPrintProfile,
  fetchScanPrintProfileRanges,
  fetchSimulationFilmStocks,
  createFilmSimulation,
  fetchFilmSimulation,
  fetchSellerConsignmentBookings,
  fetchSellerConsignmentItems,
  fetchSellerConsignmentItemDetail,
  fetchSellerConsignmentSales,
  fetchBuyerConsignmentSales,
  fetchBuyerConsignmentSaleDetail,
  fetchMyPayouts,
} = filmLinkApi;
