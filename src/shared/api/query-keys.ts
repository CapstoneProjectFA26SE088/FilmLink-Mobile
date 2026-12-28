import type {
  AutocompleteAddressParams,
  ChatbotMessagesParams,
  ConsignmentListingListParams,
  LabRecommendationParams,
  NegativePreviewSessionListParams,
  NotificationListParams,
  PaginationParams,
  PhotographerTransactionListParams,
  PhotographerTransactionSummaryParams,
  PublicExpertArticleSearchParams,
  PublicFeedPostSearchParams,
  PublicFilmLabSearchParams,
  PublicForumThreadSearchParams,
  PublicLabReviewSearchParams,
  SearchFilmArchiveParams,
  SellerBookingListParams,
  SellerItemListParams,
  ServiceOrderListParams,
} from './contracts';

export const CATALOG_STALE_TIME_MS = 5 * 60 * 1000;
export const SIGNED_URL_STALE_TIME_MS = 10 * 60 * 1000;
export const ORDER_STALE_TIME_MS = 30_000;
export const ORDERS_LIST_PAGE_SIZE = 20;

export const filmLinkQueryKeys = {
  accounts: {
    all: ['accounts'] as const,
    me: () => ['accounts', 'me'] as const,
  },
  archive: {
    all: ['archive'] as const,
    list: (params?: SearchFilmArchiveParams) => ['archive', 'list', params ?? {}] as const,
    infinite: (params?: Omit<SearchFilmArchiveParams, 'page'>) =>
      ['archive', 'infinite', params ?? {}] as const,
    roll: (archiveRollId: number) => ['archive', 'roll', archiveRollId] as const,
    sampleConsents: (archiveRollId: number) =>
      ['archive', 'roll', archiveRollId, 'sample-consents'] as const,
  },
  catalogs: {
    all: ['catalogs'] as const,
    formats: () => ['catalogs', 'formats'] as const,
    processes: () => ['catalogs', 'processes'] as const,
    serviceTypes: () => ['catalogs', 'service-types'] as const,
    stocks: (q?: string) => ['catalogs', 'stocks', (q ?? '').trim().toLowerCase()] as const,
    printSizes: () => ['catalogs', 'print-sizes'] as const,
  },
  ai: {
    all: ['ai'] as const,
    scanPrintProfileRanges: () => ['ai', 'scan-print-profiles', 'ranges'] as const,
    simulationFilmStocks: () => ['ai', 'simulations', 'film-stocks'] as const,
    labRecommendations: (params?: LabRecommendationParams) =>
      ['ai', 'lab-recommendations', params ?? {}] as const,
    labRecommendationCriteria: () => ['ai', 'lab-recommendations', 'criteria'] as const,
  },
  delivery: {
    all: ['delivery'] as const,
    autocomplete: (params: AutocompleteAddressParams) =>
      ['delivery', 'geocoding', 'autocomplete', params] as const,
    placeDetail: (placeId: string, sessionToken?: string) =>
      ['delivery', 'geocoding', 'place', placeId, sessionToken ?? ''] as const,
    forward: (address: string) => ['delivery', 'geocoding', 'forward', address.trim()] as const,
    reverse: (lat: number, lng: number) => ['delivery', 'geocoding', 'reverse', lat, lng] as const,
  },
  chatbot: {
    all: ['chatbot'] as const,
    messages: (sessionId: number, params?: ChatbotMessagesParams) =>
      ['chatbot', 'messages', sessionId, params ?? {}] as const,
  },
  labs: {
    all: ['labs'] as const,
    list: (params?: PublicFilmLabSearchParams) => ['labs', 'list', params ?? {}] as const,
    compare: (ids: readonly number[], coords?: { readonly lat: number; readonly lng: number }) =>
      ['labs', 'compare', [...ids], coords ?? null] as const,
    detail: (labId: number) => ['labs', 'detail', labId] as const,
    printPrices: (labId: number) => ['labs', 'print-prices', labId] as const,
    samples: (labId: number, params?: PaginationParams) =>
      ['labs', 'samples', labId, params ?? {}] as const,
  },
  marketplace: {
    all: ['marketplace'] as const,
    listings: (params?: ConsignmentListingListParams) =>
      ['marketplace', 'listings', params ?? {}] as const,
    infiniteListings: (params?: Omit<ConsignmentListingListParams, 'page'>) =>
      ['marketplace', 'listings', 'infinite', params ?? {}] as const,
    detail: (listingId: number) => ['marketplace', 'detail', listingId] as const,
    slots: (labId: number, date: string) => ['marketplace', 'slots', labId, date] as const,
  },
  consignmentPrivate: {
    all: ['consignment-private'] as const,
    bookings: (params?: SellerBookingListParams) =>
      ['consignment-private', 'bookings', params ?? {}] as const,
    items: (params?: SellerItemListParams) =>
      ['consignment-private', 'items', params ?? {}] as const,
    itemDetail: (itemId: number) => ['consignment-private', 'item', itemId] as const,
    sales: (params?: PaginationParams) => ['consignment-private', 'sales', params ?? {}] as const,
    buyerSales: (params?: PaginationParams) =>
      ['consignment-private', 'buyer-sales', params ?? {}] as const,
    buyerSaleDetail: (saleId: number) => ['consignment-private', 'buyer-sale', saleId] as const,
    pendingOffers: () => ['consignment-private', 'pending-offers'] as const,
    group: (lifecycleGroup: string) => ['consignment-private', 'group', lifecycleGroup] as const,
  },
  negativePreview: {
    all: ['negative-preview'] as const,
    sessions: (params?: NegativePreviewSessionListParams) =>
      ['negative-preview', 'sessions', params ?? {}] as const,
    session: (sessionId: number) => ['negative-preview', 'session', sessionId] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (params?: NotificationListParams) => ['notifications', 'list', params ?? {}] as const,
    unreadCount: () => ['notifications', 'unread-count'] as const,
  },
  orders: {
    all: ['orders'] as const,
    list: (params?: ServiceOrderListParams) => ['orders', 'list', params ?? {}] as const,
    infinite: (params?: Omit<ServiceOrderListParams, 'page'>) =>
      ['orders', 'infinite', params ?? {}] as const,
    detail: (orderId: number) => ['orders', 'detail', orderId] as const,
    progress: (orderId: number) => ['orders', 'progress', orderId] as const,
    shipments: (orderId: number) => ['orders', 'shipments', orderId] as const,
    cancellationQuote: (orderId: number) => ['orders', 'cancellation-quote', orderId] as const,
  },
  payments: {
    all: ['payments'] as const,
    byId: (paymentId: number) => ['payments', 'by-id', paymentId] as const,
    byOrder: (serviceOrderId: number) => ['payments', 'by-order', serviceOrderId] as const,
    byCode: (transactionCode: string) => ['payments', 'by-code', transactionCode] as const,
  },
  payoutAccount: {
    all: ['payout-account'] as const,
    me: () => ['payout-account', 'me'] as const,
  },
  payouts: {
    all: ['payouts'] as const,
    mine: (params?: PaginationParams) => ['payouts', 'mine', params ?? {}] as const,
  },
  transactions: {
    all: ['transactions'] as const,
    list: (params?: PhotographerTransactionListParams) =>
      ['transactions', 'list', params ?? {}] as const,
    summary: (params?: PhotographerTransactionSummaryParams) =>
      ['transactions', 'summary', params ?? {}] as const,
  },
  expert: {
    all: ['expert'] as const,
    myApplication: () => ['expert', 'my-application'] as const,
    myArticles: (params?: PaginationParams) => ['expert', 'my-articles', params ?? {}] as const,
  },
  community: {
    all: ['community'] as const,
    myFeedRoot: ['community', 'my-feed'] as const,
    myForumThreadsRoot: ['community', 'my-forum-threads'] as const,
    feedList: (params?: PublicFeedPostSearchParams) =>
      ['community', 'feed', 'list', params ?? {}] as const,
    myFeed: (params?: PaginationParams) => ['community', 'my-feed', params ?? {}] as const,
    labFeed: (labId: number, params?: PaginationParams) =>
      ['community', 'feed', 'lab', labId, params ?? {}] as const,
    feedDetail: (postId: number) => ['community', 'feed', 'detail', postId] as const,
    comments: (postId: number, params?: PaginationParams) =>
      ['community', 'feed', 'comments', postId, params ?? {}] as const,
    publicProfile: (accountId: number) => ['community', 'public-profile', accountId] as const,
    publicProfilePosts: (accountId: number, params?: PaginationParams) =>
      ['community', 'public-profile', accountId, 'posts', params ?? {}] as const,
    forumThreads: (params?: PublicForumThreadSearchParams) =>
      ['community', 'forum', 'list', params ?? {}] as const,
    forumThreadDetail: (threadId: number) => ['community', 'forum', 'detail', threadId] as const,
    forumAnswers: (threadId: number, params?: PaginationParams) =>
      ['community', 'forum', 'answers', threadId, params ?? {}] as const,
    myForumThreads: (params?: PaginationParams) =>
      ['community', 'my-forum-threads', params ?? {}] as const,
    articles: (params?: Record<string, unknown>) =>
      ['community', 'articles', params ?? {}] as const,
    articlesList: (params?: PublicExpertArticleSearchParams) =>
      ['community', 'articles', 'list', params ?? {}] as const,
    articleDetail: (articleId: number) => ['community', 'articles', 'detail', articleId] as const,
  },
  reviews: {
    all: ['reviews'] as const,
    byOrderRoot: ['reviews', 'order'] as const,
    mineRoot: ['reviews', 'mine'] as const,
    byOrder: (orderId: number) => ['reviews', 'order', orderId] as const,
    mine: (params?: PaginationParams) => ['reviews', 'mine', params ?? {}] as const,
    publicLabSummary: (labId: number) => ['reviews', 'public-lab', labId, 'summary'] as const,
    publicLabList: (labId: number, params?: PublicLabReviewSearchParams) =>
      ['reviews', 'public-lab', labId, 'list', params ?? {}] as const,
  },
  moderation: {
    all: ['moderation'] as const,
    myReports: (params?: PaginationParams) => ['moderation', 'my-reports', params ?? {}] as const,
  },
  complaints: {
    all: ['complaints'] as const,
    mine: (params?: PaginationParams) => ['complaints', 'mine', params ?? {}] as const,
    detail: (complaintId: number) => ['complaints', 'detail', complaintId] as const,
  },
} as const;
