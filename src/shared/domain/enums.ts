export const Role = {
  PHOTOGRAPHER: 'PHOTOGRAPHER',
  PHOTOGRAPHY_EXPERT: 'PHOTOGRAPHY_EXPERT',
  FILM_LAB_OWNER: 'FILM_LAB_OWNER',
  MODERATOR: 'MODERATOR',
  ADMIN: 'ADMIN',
} as const;
export type Role = (typeof Role)[keyof typeof Role];
export type UserAccountRole = Role;

export const AccountStatus = {
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  LOCKED: 'LOCKED',
  DELETED: 'DELETED',
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];
export type UserAccountStatus = AccountStatus;

export const OtpPurpose = {
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
} as const;
export type OtpPurpose = (typeof OtpPurpose)[keyof typeof OtpPurpose];

export const CatalogStatus = {
  ACTIVE: 'ACTIVE',
  DISCONTINUED: 'DISCONTINUED',
} as const;
export type CatalogStatus = (typeof CatalogStatus)[keyof typeof CatalogStatus];

export const ServicePackageStatus = {
  ON_SALE: 'ON_SALE',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type ServicePackageStatus = (typeof ServicePackageStatus)[keyof typeof ServicePackageStatus];

export const ServiceTier = {
  STANDARD: 'STANDARD',
  EXPRESS: 'EXPRESS',
} as const;
export type ServiceTier = (typeof ServiceTier)[keyof typeof ServiceTier];

export const SERVICE_TIER_LABELS: Record<ServiceTier, string> = {
  [ServiceTier.STANDARD]: 'Tiêu chuẩn (Standard)',
  [ServiceTier.EXPRESS]: 'Ưu tiên (Express)',
};

export const HandoverMethod = {
  SELF_DROP_OFF: 'SELF_DROP_OFF',
  PICKUP: 'PICKUP',
  PARCEL_SHIPPING: 'PARCEL_SHIPPING',
} as const;
export type HandoverMethod = (typeof HandoverMethod)[keyof typeof HandoverMethod];
export type FilmHandoverMethod = HandoverMethod;

export const HANDOVER_METHOD_LABELS: Record<HandoverMethod, string> = {
  [HandoverMethod.SELF_DROP_OFF]: 'Tự mang đến Lab',
  [HandoverMethod.PICKUP]: 'Shipper lấy phim nội thành',
  [HandoverMethod.PARCEL_SHIPPING]: 'Gửi bưu kiện liên tỉnh',
};

export const PaymentMethod = {
  ONLINE: 'ONLINE',
  PAY_AT_LAB: 'PAY_AT_LAB',
  COD: 'COD',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.ONLINE]: 'Thanh toán trực tuyến (VNPay)',
  [PaymentMethod.PAY_AT_LAB]: 'Thanh toán tại Lab',
  [PaymentMethod.COD]: 'Thanh toán khi nhận (COD)',
};

export const FilmRollStatus = {
  DECLARED: 'DECLARED',
  RECEIVED: 'RECEIVED',
  NOT_RECEIVED: 'NOT_RECEIVED',
  DAMAGED: 'DAMAGED',
} as const;
export type FilmRollStatus = (typeof FilmRollStatus)[keyof typeof FilmRollStatus];

export const FILM_ROLL_STATUS_LABELS: Record<FilmRollStatus, string> = {
  [FilmRollStatus.DECLARED]: 'Đã khai báo',
  [FilmRollStatus.RECEIVED]: 'Lab đã nhận cuộn phim',
  [FilmRollStatus.NOT_RECEIVED]: 'Chưa nhận được tại Lab',
  [FilmRollStatus.DAMAGED]: 'Phim bị hư hỏng vật lý',
};

export const ProcessingStage = {
  RECEIVED: 'RECEIVED',
  DEVELOPING: 'DEVELOPING',
  WASHING: 'WASHING',
  DRYING: 'DRYING',
  SCANNING: 'SCANNING',
  QC: 'QC',
} as const;
export type ProcessingStage = (typeof ProcessingStage)[keyof typeof ProcessingStage];

export const PROCESSING_STAGE_ORDER: readonly ProcessingStage[] = [
  ProcessingStage.RECEIVED,
  ProcessingStage.DEVELOPING,
  ProcessingStage.WASHING,
  ProcessingStage.DRYING,
  ProcessingStage.SCANNING,
  ProcessingStage.QC,
];

export const PROCESSING_STAGE_LABELS: Record<ProcessingStage, string> = {
  [ProcessingStage.RECEIVED]: 'Lab đã tiếp nhận phim',
  [ProcessingStage.DEVELOPING]: 'Đang tráng hóa chất',
  [ProcessingStage.WASHING]: 'Đang rửa ổn định phim',
  [ProcessingStage.DRYING]: 'Đang sấy khô âm bản',
  [ProcessingStage.SCANNING]: 'Đang scan kỹ thuật số',
  [ProcessingStage.QC]: 'Kiểm tra chất lượng (QC)',
};

export const ServiceOrderStatus = {
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  AWAITING_LAB_CONFIRMATION: 'AWAITING_LAB_CONFIRMATION',
  AWAITING_FILM: 'AWAITING_FILM',
  AWAITING_MACHINE_ASSIGNMENT: 'AWAITING_MACHINE_ASSIGNMENT',
  IN_PROCESSING: 'IN_PROCESSING',
  AWAITING_TOP_UP: 'AWAITING_TOP_UP',
  READY_FOR_HANDOVER: 'READY_FOR_HANDOVER',
  DELIVERED: 'DELIVERED',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type ServiceOrderStatus = (typeof ServiceOrderStatus)[keyof typeof ServiceOrderStatus];

export const SERVICE_ORDER_STATUS_LABELS: Record<ServiceOrderStatus, string> = {
  [ServiceOrderStatus.AWAITING_PAYMENT]: 'Chờ thanh toán',
  [ServiceOrderStatus.AWAITING_LAB_CONFIRMATION]: 'Chờ Lab xác nhận',
  [ServiceOrderStatus.AWAITING_FILM]: 'Chờ bàn giao phim',
  [ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT]: 'Chờ xếp lịch máy',
  [ServiceOrderStatus.IN_PROCESSING]: 'Đang xử lý tráng/scan',
  [ServiceOrderStatus.AWAITING_TOP_UP]: 'Chờ thanh toán bổ sung',
  [ServiceOrderStatus.READY_FOR_HANDOVER]: 'Sẵn sàng trả phim/file',
  [ServiceOrderStatus.DELIVERED]: 'Đã bàn giao',
  [ServiceOrderStatus.CLOSED]: 'Đã hoàn tất',
  [ServiceOrderStatus.CANCELLED]: 'Đã hủy',
  [ServiceOrderStatus.SUSPENDED]: 'Tạm hoãn xử lý',
};

export const ServiceOrderType = {
  DEVELOP_AND_SCAN: 'DEVELOP_AND_SCAN',
  AI_PREVIEW_PRINT: 'AI_PREVIEW_PRINT',
} as const;
export type ServiceOrderType = (typeof ServiceOrderType)[keyof typeof ServiceOrderType];

export const SERVICE_ORDER_TYPE_LABELS: Record<ServiceOrderType, string> = {
  [ServiceOrderType.DEVELOP_AND_SCAN]: 'Tráng & Scan phim',
  [ServiceOrderType.AI_PREVIEW_PRINT]: 'In ảnh từ Dương bản AI',
};

export const HandoverPoint = {
  COLLECTED_FROM_PHOTOGRAPHER: 'COLLECTED_FROM_PHOTOGRAPHER',
  HANDED_TO_PARTNER: 'HANDED_TO_PARTNER',
  RECEIVED_AT_LAB: 'RECEIVED_AT_LAB',
  HANDED_BACK_TO_PARTNER: 'HANDED_BACK_TO_PARTNER',
  RETURNED_TO_PHOTOGRAPHER: 'RETURNED_TO_PHOTOGRAPHER',
  COLLECTED_AT_LAB: 'COLLECTED_AT_LAB',
} as const;
export type HandoverPoint = (typeof HandoverPoint)[keyof typeof HandoverPoint];

export const HANDOVER_POINT_LABELS: Record<HandoverPoint, string> = {
  [HandoverPoint.COLLECTED_FROM_PHOTOGRAPHER]: 'Đã lấy phim từ nhiếp ảnh gia',
  [HandoverPoint.HANDED_TO_PARTNER]: 'Đã giao cho đối tác vận chuyển',
  [HandoverPoint.RECEIVED_AT_LAB]: 'Phòng Lab đã nhận phim',
  [HandoverPoint.HANDED_BACK_TO_PARTNER]: 'Lab đã bàn giao lại đối tác',
  [HandoverPoint.RETURNED_TO_PHOTOGRAPHER]: 'Đã trả phim cho nhiếp ảnh gia',
  [HandoverPoint.COLLECTED_AT_LAB]: 'Khách đã nhận lại phim tại Lab',
};

export const ScheduleChangeChoice = {
  WAIT: 'WAIT',
  CANCEL: 'CANCEL',
  TRANSFER: 'TRANSFER',
} as const;
export type ScheduleChangeChoice = (typeof ScheduleChangeChoice)[keyof typeof ScheduleChangeChoice];

export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  REQUEST_NOT_SUPPORTED: 'REQUEST_NOT_SUPPORTED',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  CONCURRENT_UPDATE_CONFLICT: 'CONCURRENT_UPDATE_CONFLICT',
  AUTHENTICATION_REQUIRED: 'AUTHENTICATION_REQUIRED',
  ACCESS_DENIED: 'ACCESS_DENIED',
  ACCOUNT_INVALID_CREDENTIALS: 'ACCOUNT_INVALID_CREDENTIALS',
  ACCOUNT_NOT_VERIFIED: 'ACCOUNT_NOT_VERIFIED',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  ACCOUNT_TEMPORARILY_LOCKED: 'ACCOUNT_TEMPORARILY_LOCKED',
  ACCOUNT_INVALID_TOKEN: 'ACCOUNT_INVALID_TOKEN',
  ACCOUNT_OTP_INVALID: 'ACCOUNT_OTP_INVALID',
  ACCOUNT_OTP_RESEND_TOO_FAST: 'ACCOUNT_OTP_RESEND_TOO_FAST',
  ACCOUNT_OTP_RESEND_LIMIT_EXCEEDED: 'ACCOUNT_OTP_RESEND_LIMIT_EXCEEDED',
  ACCOUNT_REGISTRATION_REJECTED: 'ACCOUNT_REGISTRATION_REJECTED',
  ACCOUNT_OLD_PASSWORD_INVALID: 'ACCOUNT_OLD_PASSWORD_INVALID',
  ACCOUNT_NEW_PASSWORD_SAME_AS_OLD: 'ACCOUNT_NEW_PASSWORD_SAME_AS_OLD',
  ACCOUNT_EMAIL_ALREADY_EXISTS: 'ACCOUNT_EMAIL_ALREADY_EXISTS',
  LAB_APPLICATION_DOCUMENT_COUNT_INVALID: 'LAB_APPLICATION_DOCUMENT_COUNT_INVALID',
  LAB_APPLICATION_CATALOG_NOT_ACTIVE: 'LAB_APPLICATION_CATALOG_NOT_ACTIVE',
  LAB_APPLICATION_NOT_FOUND: 'LAB_APPLICATION_NOT_FOUND',
  LAB_APPLICATION_ALREADY_REVIEWED: 'LAB_APPLICATION_ALREADY_REVIEWED',
  LAB_APPLICATION_CONFLICT: 'LAB_APPLICATION_CONFLICT',
  EXPERT_APPLICATION_PENDING_EXISTS: 'EXPERT_APPLICATION_PENDING_EXISTS',
  EXPERT_ALREADY_GRANTED: 'EXPERT_ALREADY_GRANTED',
  EXPERT_APPLICATION_ALREADY_DECIDED: 'EXPERT_APPLICATION_ALREADY_DECIDED',
  LAB_NOT_FOUND: 'LAB_NOT_FOUND',
  LAB_ACCESS_DENIED: 'LAB_ACCESS_DENIED',
  LAB_IMAGE_LIMIT_REACHED: 'LAB_IMAGE_LIMIT_REACHED',
  LAB_IMAGE_NOT_FOUND: 'LAB_IMAGE_NOT_FOUND',
  LAB_MACHINES_NOT_READY: 'LAB_MACHINES_NOT_READY',
  LAB_PACKAGE_NOT_FOUND: 'LAB_PACKAGE_NOT_FOUND',
  LAB_PACKAGE_NAME_DUPLICATE: 'LAB_PACKAGE_NAME_DUPLICATE',
  LAB_PACKAGE_MASTERDATA_INACTIVE: 'LAB_PACKAGE_MASTERDATA_INACTIVE',
  LAB_SCAN_OPTION_IN_USE: 'LAB_SCAN_OPTION_IN_USE',
  LAB_PRINT_SIZE_NOT_ACTIVE: 'LAB_PRINT_SIZE_NOT_ACTIVE',
  LAB_PRINT_PRICE_BASE_TIER_MISSING: 'LAB_PRINT_PRICE_BASE_TIER_MISSING',
  MACHINE_NOT_FOUND: 'MACHINE_NOT_FOUND',
  MACHINE_CODE_DUPLICATE: 'MACHINE_CODE_DUPLICATE',
  MACHINE_MASTERDATA_INACTIVE: 'MACHINE_MASTERDATA_INACTIVE',
  MACHINE_INCIDENT_NOT_FOUND: 'MACHINE_INCIDENT_NOT_FOUND',
  MACHINE_INCIDENT_ALREADY_RESOLVED: 'MACHINE_INCIDENT_ALREADY_RESOLVED',
  ORDER_LAB_NOT_ACCEPTING: 'ORDER_LAB_NOT_ACCEPTING',
  ORDER_PACKAGE_NOT_ORDERABLE: 'ORDER_PACKAGE_NOT_ORDERABLE',
  ORDER_FILM_FORMAT_MISMATCH: 'ORDER_FILM_FORMAT_MISMATCH',
  ORDER_SCAN_OPTION_INVALID: 'ORDER_SCAN_OPTION_INVALID',
  ORDER_PUSH_PULL_NOT_AVAILABLE: 'ORDER_PUSH_PULL_NOT_AVAILABLE',
  ORDER_FILM_STOCK_INVALID: 'ORDER_FILM_STOCK_INVALID',
  ORDER_OPTION_NOT_SUPPORTED: 'ORDER_OPTION_NOT_SUPPORTED',
  ORDER_NOT_FOUND: 'ORDER_NOT_FOUND',
  ORDER_STATUS_CONFLICT: 'ORDER_STATUS_CONFLICT',
  ORDER_SCHEDULE_INFEASIBLE: 'ORDER_SCHEDULE_INFEASIBLE',
  ORDER_PROMISED_DATE_TOO_EARLY: 'ORDER_PROMISED_DATE_TOO_EARLY',
  ORDER_STAGE_OUT_OF_ORDER: 'ORDER_STAGE_OUT_OF_ORDER',
  ORDER_ROLL_NOT_FOUND: 'ORDER_ROLL_NOT_FOUND',
  ORDER_PRINT_SIZE_NOT_OFFERED: 'ORDER_PRINT_SIZE_NOT_OFFERED',
  ORDER_CROSS_PROCESS_UNCONFIRMED: 'ORDER_CROSS_PROCESS_UNCONFIRMED',
  ORDER_FILM_PROCESS_INCOMPATIBLE: 'ORDER_FILM_PROCESS_INCOMPATIBLE',
  ORDER_EXPRESS_NOT_OFFERED: 'ORDER_EXPRESS_NOT_OFFERED',
  ORDER_EXPRESS_FULL: 'ORDER_EXPRESS_FULL',
  ORDER_MACHINE_UNAVAILABLE: 'ORDER_MACHINE_UNAVAILABLE',
  ORDER_PAY_AT_LAB_NOT_CONFIRMED: 'ORDER_PAY_AT_LAB_NOT_CONFIRMED',
  PAY_AT_LAB_AMOUNT_MISMATCH: 'PAY_AT_LAB_AMOUNT_MISMATCH',
  PAY_AT_LAB_ALREADY_RECORDED: 'PAY_AT_LAB_ALREADY_RECORDED',
  PAY_AT_LAB_NOT_ALLOWED: 'PAY_AT_LAB_NOT_ALLOWED',
  ARCHIVE_LINK_UNREACHABLE: 'ARCHIVE_LINK_UNREACHABLE',
  ARCHIVE_DELIVERY_INCOMPLETE: 'ARCHIVE_DELIVERY_INCOMPLETE',
  ARCHIVE_PREVIEW_INVALID: 'ARCHIVE_PREVIEW_INVALID',
  ARCHIVE_PREVIEW_LIMIT_REACHED: 'ARCHIVE_PREVIEW_LIMIT_REACHED',
  ARCHIVE_ROLL_NOT_FOUND: 'ARCHIVE_ROLL_NOT_FOUND',
  SCAN_CONSENT_NOT_ALLOWED: 'SCAN_CONSENT_NOT_ALLOWED',
  SCAN_DELETION_NOT_CONFIRMABLE: 'SCAN_DELETION_NOT_CONFIRMABLE',
  PAYMENT_GATEWAY_NOT_CONFIGURED: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
  PAYMENT_NOT_FOUND: 'PAYMENT_NOT_FOUND',
  PAYMENT_INVALID_STATE: 'PAYMENT_INVALID_STATE',
  PAYMENT_ACCESS_DENIED: 'PAYMENT_ACCESS_DENIED',
  PAYMENT_RECEIPT_REQUIRED: 'PAYMENT_RECEIPT_REQUIRED',
  NOTIFICATION_NOT_FOUND: 'NOTIFICATION_NOT_FOUND',
  EMAIL_SEND_FAILED: 'EMAIL_SEND_FAILED',
  REVIEW_NOT_FOUND: 'REVIEW_NOT_FOUND',
  REVIEW_ORDER_NOT_ELIGIBLE: 'REVIEW_ORDER_NOT_ELIGIBLE',
  REVIEW_ALREADY_EXISTS: 'REVIEW_ALREADY_EXISTS',
  REVIEW_EDIT_WINDOW_EXPIRED: 'REVIEW_EDIT_WINDOW_EXPIRED',
  REVIEW_NOT_VISIBLE: 'REVIEW_NOT_VISIBLE',
  FEED_IMAGE_COUNT_INVALID: 'FEED_IMAGE_COUNT_INVALID',
  FEED_FILM_STOCK_CONFLICT: 'FEED_FILM_STOCK_CONFLICT',
  FEED_POST_NOT_VISIBLE: 'FEED_POST_NOT_VISIBLE',
  FORUM_THREAD_NOT_FOUND: 'FORUM_THREAD_NOT_FOUND',
  FORUM_ANSWER_NOT_FOUND: 'FORUM_ANSWER_NOT_FOUND',
  FORUM_CONTENT_NOT_VISIBLE: 'FORUM_CONTENT_NOT_VISIBLE',
  FORUM_THREAD_LOCKED: 'FORUM_THREAD_LOCKED',
  FORUM_THREAD_LOCK_INVALID: 'FORUM_THREAD_LOCK_INVALID',
  FORUM_ANSWER_NOT_ACCEPTABLE: 'FORUM_ANSWER_NOT_ACCEPTABLE',
  PUBLIC_PROFILE_NOT_FOUND: 'PUBLIC_PROFILE_NOT_FOUND',
  ARTICLE_KB_SUBMISSION_INVALID: 'ARTICLE_KB_SUBMISSION_INVALID',
  ARTICLE_KB_REVIEW_INVALID: 'ARTICLE_KB_REVIEW_INVALID',
  REPORT_TARGET_NOT_SUPPORTED: 'REPORT_TARGET_NOT_SUPPORTED',
  REPORT_OWN_CONTENT: 'REPORT_OWN_CONTENT',
  REPORT_ALREADY_SUBMITTED: 'REPORT_ALREADY_SUBMITTED',
  REPORT_DAILY_LIMIT_EXCEEDED: 'REPORT_DAILY_LIMIT_EXCEEDED',
  MODERATION_NO_OPEN_REPORT: 'MODERATION_NO_OPEN_REPORT',
  MODERATION_CONTENT_CHANGED: 'MODERATION_CONTENT_CHANGED',
  MODERATION_DECISION_INVALID: 'MODERATION_DECISION_INVALID',
  MODERATION_SANCTION_NOT_ALLOWED: 'MODERATION_SANCTION_NOT_ALLOWED',
  MODERATION_RESTORE_INVALID: 'MODERATION_RESTORE_INVALID',
  GEOCODING_SERVICE_UNAVAILABLE: 'GEOCODING_SERVICE_UNAVAILABLE',
  GEOCODING_NO_RESULT: 'GEOCODING_NO_RESULT',
  GEOCODING_API_ERROR: 'GEOCODING_API_ERROR',
  DELIVERY_PROVIDER_UNAVAILABLE: 'DELIVERY_PROVIDER_UNAVAILABLE',
  STORAGE_FILE_TYPE_NOT_ALLOWED: 'STORAGE_FILE_TYPE_NOT_ALLOWED',
  STORAGE_FILE_TOO_LARGE: 'STORAGE_FILE_TOO_LARGE',
  STORAGE_LINK_INVALID: 'STORAGE_LINK_INVALID',
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  MASTERDATA_CODE_DUPLICATE: 'MASTERDATA_CODE_DUPLICATE',
  MASTERDATA_IN_USE: 'MASTERDATA_IN_USE',
  SYSTEM_PARAMETER_NOT_FOUND: 'SYSTEM_PARAMETER_NOT_FOUND',
  SYSTEM_PARAMETER_INVALID_VALUE: 'SYSTEM_PARAMETER_INVALID_VALUE',
  SYSTEM_PARAMETER_CONFLICT: 'SYSTEM_PARAMETER_CONFLICT',
  SYSTEM_PARAMETER_READ_ONLY: 'SYSTEM_PARAMETER_READ_ONLY',
  AI_PROVIDER_UNAVAILABLE: 'AI_PROVIDER_UNAVAILABLE',
  AI_CHAT_SESSION_NOT_FOUND: 'AI_CHAT_SESSION_NOT_FOUND',
  AI_CHATBOT_QUOTA_EXCEEDED: 'AI_CHATBOT_QUOTA_EXCEEDED',
  AI_PROFILE_NOT_RELEVANT: 'AI_PROFILE_NOT_RELEVANT',
  AI_SIMULATION_NOT_AVAILABLE: 'AI_SIMULATION_NOT_AVAILABLE',
  AI_SIMULATION_NOT_FOUND: 'AI_SIMULATION_NOT_FOUND',
  AI_SIMULATION_EXPIRED: 'AI_SIMULATION_EXPIRED',
  AI_NOT_A_NEGATIVE: 'AI_NOT_A_NEGATIVE',
  AI_NEGATIVE_CONVERSION_NOT_FOUND: 'AI_NEGATIVE_CONVERSION_NOT_FOUND',
  AI_NEGATIVE_CONVERSION_EXPIRED: 'AI_NEGATIVE_CONVERSION_EXPIRED',
  AI_IMAGE_ANALYSIS_NOT_FOUND: 'AI_IMAGE_ANALYSIS_NOT_FOUND',
  AI_IMAGE_ANALYSIS_NOT_READY: 'AI_IMAGE_ANALYSIS_NOT_READY',
  AI_IMAGE_ANALYSIS_QUOTA_EXCEEDED: 'AI_IMAGE_ANALYSIS_QUOTA_EXCEEDED',
  AI_NEGATIVE_INVALID_IMAGE: 'AI_NEGATIVE_INVALID_IMAGE',
  AI_PREVIEW_SESSION_NOT_FOUND: 'AI_PREVIEW_SESSION_NOT_FOUND',
  AI_PREVIEW_SESSION_EXPIRED: 'AI_PREVIEW_SESSION_EXPIRED',
  AI_PREVIEW_REGENERATION_LIMIT_REACHED: 'AI_PREVIEW_REGENERATION_LIMIT_REACHED',
  AI_PREVIEW_DOWNLOAD_LOCKED: 'AI_PREVIEW_DOWNLOAD_LOCKED',
  AI_PREVIEW_FREE_QUOTA_EXCEEDED: 'AI_PREVIEW_FREE_QUOTA_EXCEEDED',
  PRINT_SIZE_NOT_SUPPORTED_BY_LAB: 'PRINT_SIZE_NOT_SUPPORTED_BY_LAB',
  SCAN_FILE_NOT_FOUND: 'SCAN_FILE_NOT_FOUND',
  CONSIGNMENT_NOT_ACCEPTING: 'CONSIGNMENT_NOT_ACCEPTING',
  CONSIGNMENT_SLOT_FULL: 'CONSIGNMENT_SLOT_FULL',
  CONSIGNMENT_SLOT_INVALID: 'CONSIGNMENT_SLOT_INVALID',
  CONSIGNMENT_BOOKING_LIMIT_EXCEEDED: 'CONSIGNMENT_BOOKING_LIMIT_EXCEEDED',
  CONSIGNMENT_BOOKING_NOT_FOUND: 'CONSIGNMENT_BOOKING_NOT_FOUND',
  CONSIGNMENT_ITEM_NOT_FOUND: 'CONSIGNMENT_ITEM_NOT_FOUND',
  CONSIGNMENT_OFFER_NOT_FOUND: 'CONSIGNMENT_OFFER_NOT_FOUND',
  CONSIGNMENT_OFFER_EXPIRED: 'CONSIGNMENT_OFFER_EXPIRED',
  CONSIGNMENT_OFFER_MAX_ROUNDS_EXCEEDED: 'CONSIGNMENT_OFFER_MAX_ROUNDS_EXCEEDED',
  CONSIGNMENT_LISTING_NOT_FOUND: 'CONSIGNMENT_LISTING_NOT_FOUND',
  CONSIGNMENT_LISTING_UNAVAILABLE: 'CONSIGNMENT_LISTING_UNAVAILABLE',
  CONSIGNMENT_SALE_NOT_FOUND: 'CONSIGNMENT_SALE_NOT_FOUND',
  CONSIGNMENT_STATUS_CONFLICT: 'CONSIGNMENT_STATUS_CONFLICT',
  CONSIGNMENT_CHECK_CODE_INVALID: 'CONSIGNMENT_CHECK_CODE_INVALID',
  CONSIGNMENT_SELF_PURCHASE_FORBIDDEN: 'CONSIGNMENT_SELF_PURCHASE_FORBIDDEN',
  CONSIGNMENT_RETURN_WINDOW_EXPIRED: 'CONSIGNMENT_RETURN_WINDOW_EXPIRED',
  LISTING_LOCKED: 'LISTING_LOCKED',
  LISTING_VERSION_CONFLICT: 'LISTING_VERSION_CONFLICT',
  SHIPMENT_NOT_FOUND: 'SHIPMENT_NOT_FOUND',
  SHIPMENT_STATUS_INVALID: 'SHIPMENT_STATUS_INVALID',
  COMMISSION_RATE_RULE_NOT_FOUND: 'COMMISSION_RATE_RULE_NOT_FOUND',
  COMMISSION_RATE_RULE_ALREADY_EXISTS: 'COMMISSION_RATE_RULE_ALREADY_EXISTS',
  COMMISSION_RATE_RULE_INVALID_TARGET: 'COMMISSION_RATE_RULE_INVALID_TARGET',
  PAYOUT_ACCOUNT_NOT_FOUND: 'PAYOUT_ACCOUNT_NOT_FOUND',
  PAYOUT_ACCOUNT_REQUIRED: 'PAYOUT_ACCOUNT_REQUIRED',
  PAYOUT_NOT_FOUND: 'PAYOUT_NOT_FOUND',
  PAYOUT_INVALID_STATE: 'PAYOUT_INVALID_STATE',
  PAYOUT_RECEIPT_REQUIRED: 'PAYOUT_RECEIPT_REQUIRED',
  COMPLAINT_NOT_FOUND: 'COMPLAINT_NOT_FOUND',
  COMPLAINT_WINDOW_EXPIRED: 'COMPLAINT_WINDOW_EXPIRED',
  COMPLAINT_STATUS_INVALID: 'COMPLAINT_STATUS_INVALID',
  COMPLAINT_EVIDENCE_INVALID: 'COMPLAINT_EVIDENCE_INVALID',
  COMPLAINT_REFUND_EXCEEDS_PAID: 'COMPLAINT_REFUND_EXCEEDS_PAID',
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const FilmProcess = {
  C41: 'C-41',
  BW: 'B&W',
  E6: 'E-6',
  ECN2: 'ECN-2',
} as const;
export type FilmProcess = (typeof FilmProcess)[keyof typeof FilmProcess];

export const FilmFormat = {
  FORMAT_35MM: '135 (35mm)',
  FORMAT_120: '120 (Medium Format)',
  FORMAT_LARGE: 'Large Format (4x5)',
} as const;
export type FilmFormat = (typeof FilmFormat)[keyof typeof FilmFormat];

export const ExpertApplicationStatus = {
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type ExpertApplicationStatus =
  (typeof ExpertApplicationStatus)[keyof typeof ExpertApplicationStatus];

export const ArticleStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  KB_PENDING: 'KB_PENDING',
  KB_APPROVED: 'KB_APPROVED',
} as const;
export type ArticleStatus = (typeof ArticleStatus)[keyof typeof ArticleStatus];

export const ConsignmentItemType = {
  CAMERA_BODY: 'CAMERA_BODY',
  LENS: 'LENS',
  FILM: 'FILM',
  ACCESSORY: 'ACCESSORY',
} as const;
export type ConsignmentItemType = (typeof ConsignmentItemType)[keyof typeof ConsignmentItemType];

export const ConsignmentBookingStatus = {
  BOOKED: 'BOOKED',
  CHECKED_IN: 'CHECKED_IN',
  CANCELLED: 'CANCELLED',
  MISSED: 'MISSED',
} as const;
export type ConsignmentBookingStatus =
  (typeof ConsignmentBookingStatus)[keyof typeof ConsignmentBookingStatus];

export const ConsignmentItemStatus = {
  AWAITING_DROP_OFF: 'AWAITING_DROP_OFF',
  AWAITING_INSPECTION: 'AWAITING_INSPECTION',
  AWAITING_SELLER_CONFIRMATION: 'AWAITING_SELLER_CONFIRMATION',
  NEGOTIATING: 'NEGOTIATING',
  READY_TO_LIST: 'READY_TO_LIST',
  LISTED: 'LISTED',
  SOLD: 'SOLD',
  AWAITING_COLLECTION: 'AWAITING_COLLECTION',
  COLLECTED: 'COLLECTED',
  CANCELLED: 'CANCELLED',
  LOST_OR_DAMAGED: 'LOST_OR_DAMAGED',
} as const;
export type ConsignmentItemStatus =
  (typeof ConsignmentItemStatus)[keyof typeof ConsignmentItemStatus];

export const ConsignmentClosingReason = {
  DECLINED_AT_INSPECTION: 'DECLINED_AT_INSPECTION',
  GRADE_DISPUTED: 'GRADE_DISPUTED',
  NEGOTIATION_FAILED: 'NEGOTIATION_FAILED',
  WITHDRAWN_BY_SELLER: 'WITHDRAWN_BY_SELLER',
  EXPIRED_NO_RESPONSE: 'EXPIRED_NO_RESPONSE',
  TAKEN_BACK_AT_EXPIRY: 'TAKEN_BACK_AT_EXPIRY',
  REMOVED_BY_MODERATOR: 'REMOVED_BY_MODERATOR',
  BOOKING_MISSED: 'BOOKING_MISSED',
  RETURNED_BY_BUYER: 'RETURNED_BY_BUYER',
  LOST_OR_DAMAGED_AT_LAB: 'LOST_OR_DAMAGED_AT_LAB',
} as const;
export type ConsignmentClosingReason =
  (typeof ConsignmentClosingReason)[keyof typeof ConsignmentClosingReason];

export const ConditionConclusion = {
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
} as const;
export type ConditionConclusion = (typeof ConditionConclusion)[keyof typeof ConditionConclusion];

export const ConditionGrade = {
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
} as const;
export type ConditionGrade = (typeof ConditionGrade)[keyof typeof ConditionGrade];

export const ConditionCheckCode = {
  SHUTTER: 'SHUTTER',
  LIGHT_METERING: 'LIGHT_METERING',
  MIRROR: 'MIRROR',
  BATTERY_COMPARTMENT: 'BATTERY_COMPARTMENT',
  LIGHT_SEALS: 'LIGHT_SEALS',
  FRAME_COUNTER: 'FRAME_COUNTER',
  FUNGUS: 'FUNGUS',
  SCRATCHES: 'SCRATCHES',
  HAZE: 'HAZE',
  APERTURE: 'APERTURE',
  FOCUS_RING: 'FOCUS_RING',
  MOUNT: 'MOUNT',
  EXPIRY_DATE: 'EXPIRY_DATE',
  STORAGE_CONDITIONS: 'STORAGE_CONDITIONS',
  FACTORY_SEAL: 'FACTORY_SEAL',
  COSMETIC_CONDITION: 'COSMETIC_CONDITION',
  FUNCTIONALITY: 'FUNCTIONALITY',
  COMPATIBILITY_MOUNT: 'COMPATIBILITY_MOUNT',
} as const;
export type ConditionCheckCode = (typeof ConditionCheckCode)[keyof typeof ConditionCheckCode];

export const ConditionCheckResult = {
  PASS: 'PASS',
  DEFECTIVE: 'DEFECTIVE',
  NOT_CHECKABLE: 'NOT_CHECKABLE',
} as const;
export type ConditionCheckResult = (typeof ConditionCheckResult)[keyof typeof ConditionCheckResult];

export const ConsignmentPhotoSource = {
  SELLER: 'SELLER',
  INSPECTION: 'INSPECTION',
} as const;
export type ConsignmentPhotoSource =
  (typeof ConsignmentPhotoSource)[keyof typeof ConsignmentPhotoSource];

export const PriceOfferPurpose = {
  INITIAL: 'INITIAL',
  PRICE_REDUCTION: 'PRICE_REDUCTION',
  EXPIRY_REDUCTION: 'EXPIRY_REDUCTION',
} as const;
export type PriceOfferPurpose = (typeof PriceOfferPurpose)[keyof typeof PriceOfferPurpose];

export const PriceOfferParty = {
  LAB: 'LAB',
  SELLER: 'SELLER',
} as const;
export type PriceOfferParty = (typeof PriceOfferParty)[keyof typeof PriceOfferParty];

export const PriceOfferStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  COUNTERED: 'COUNTERED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type PriceOfferStatus = (typeof PriceOfferStatus)[keyof typeof PriceOfferStatus];

export const ConsignmentListingStatus = {
  DRAFT: 'DRAFT',
  ON_SALE: 'ON_SALE',
  LOCKED: 'LOCKED',
  SOLD: 'SOLD',
  HIDDEN: 'HIDDEN',
  AWAITING_COLLECTION: 'AWAITING_COLLECTION',
  REMOVED: 'REMOVED',
} as const;
export type ConsignmentListingStatus =
  (typeof ConsignmentListingStatus)[keyof typeof ConsignmentListingStatus];

export const ConsignmentPaymentMethod = {
  ONLINE: 'ONLINE',
  PAY_AT_LAB: 'PAY_AT_LAB',
} as const;
export type ConsignmentPaymentMethod =
  (typeof ConsignmentPaymentMethod)[keyof typeof ConsignmentPaymentMethod];

export const CONSIGNMENT_PAYMENT_METHOD_LABELS: Readonly<Record<ConsignmentPaymentMethod, string>> =
  {
    [ConsignmentPaymentMethod.ONLINE]: 'Thanh toán trực tuyến (VNPay)',
    [ConsignmentPaymentMethod.PAY_AT_LAB]: 'Thanh toán tại Lab',
  };

export const ConsignmentHandoverMethod = {
  PICKUP_AT_LAB: 'PICKUP_AT_LAB',
  DELIVERY: 'DELIVERY',
} as const;
export type ConsignmentHandoverMethod =
  (typeof ConsignmentHandoverMethod)[keyof typeof ConsignmentHandoverMethod];

export const ConsignmentSaleStatus = {
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  AWAITING_HANDOVER: 'AWAITING_HANDOVER',
  IN_DELIVERY: 'IN_DELIVERY',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  RETURNED: 'RETURNED',
} as const;
export type ConsignmentSaleStatus =
  (typeof ConsignmentSaleStatus)[keyof typeof ConsignmentSaleStatus];

export const PaperSurface = {
  GLOSS: 'GLOSS',
  LUSTRE: 'LUSTRE',
  MATTE: 'MATTE',
} as const;
export type PaperSurface = (typeof PaperSurface)[keyof typeof PaperSurface];

export const PAPER_SURFACE_LABELS: Readonly<Record<PaperSurface, string>> = {
  [PaperSurface.GLOSS]: 'Bóng (Gloss)',
  [PaperSurface.LUSTRE]: 'Bán mờ (Lustre)',
  [PaperSurface.MATTE]: 'Mờ (Matte)',
};

export const ProfileSource = {
  AI: 'AI',
  LAB_DEFAULT: 'LAB_DEFAULT',
  NEUTRAL: 'NEUTRAL',
  MANUAL: 'MANUAL',
} as const;
export type ProfileSource = (typeof ProfileSource)[keyof typeof ProfileSource];

export const PROFILE_SOURCE_LABELS: Readonly<Record<ProfileSource, string>> = {
  [ProfileSource.AI]: 'Gợi ý AI',
  [ProfileSource.LAB_DEFAULT]: 'Mặc định Lab',
  [ProfileSource.NEUTRAL]: 'Trung tính',
  [ProfileSource.MANUAL]: 'Tự chỉnh',
};

export const PAYOUT_STATUS_LABELS: Readonly<Record<string, string>> = {
  PENDING: 'Đang chờ chi trả',
  PROCESSING: 'Đang chuyển khoản',
  PAID: 'Đã chi trả',
  FAILED: 'Chi trả thất bại',
  CANCELLED: 'Đã hủy',
};

export const SimulationFormatPreset = {
  FORMAT_35MM: '35MM',
  FORMAT_120_645: '120_645',
  FORMAT_120_66: '120_66',
  FORMAT_120_67: '120_67',
} as const;
export type SimulationFormatPreset =
  (typeof SimulationFormatPreset)[keyof typeof SimulationFormatPreset];

export const StoragePurpose = {
  AVATAR: 'AVATAR',
  LAB_DOCUMENT: 'LAB_DOCUMENT',
  LAB_IMAGE: 'LAB_IMAGE',
  HANDOVER_PHOTO: 'HANDOVER_PHOTO',
  PREVIEW_SCAN: 'PREVIEW_SCAN',
  PAYOUT_RECEIPT: 'PAYOUT_RECEIPT',
  DAMAGE_PHOTO: 'DAMAGE_PHOTO',
  CONSIGNMENT_PHOTO: 'CONSIGNMENT_PHOTO',
  LAB_REVIEW_PHOTO: 'LAB_REVIEW_PHOTO',
  FEED_PHOTO: 'FEED_PHOTO',
  AI_SIMULATION: 'AI_SIMULATION',
  AI_NEGATIVE_CONVERSION: 'AI_NEGATIVE_CONVERSION',
  COMPLAINT_EVIDENCE: 'COMPLAINT_EVIDENCE',
  CONSIGNMENT_RETURN_PHOTO: 'CONSIGNMENT_RETURN_PHOTO',
  COVER_IMAGE: 'COVER_IMAGE',
} as const;
export type StoragePurpose = (typeof StoragePurpose)[keyof typeof StoragePurpose];

export const CommunityContentType = {
  PHOTO_POST: 'PHOTO_POST',
  EXPERT_ARTICLE: 'EXPERT_ARTICLE',
  PHOTO_COMMENT: 'PHOTO_COMMENT',
  LAB_REVIEW: 'LAB_REVIEW',
} as const;
export type CommunityContentType = (typeof CommunityContentType)[keyof typeof CommunityContentType];

export const ContentStatus = {
  VISIBLE: 'VISIBLE',
  HIDDEN: 'HIDDEN',
  REMOVED: 'REMOVED',
} as const;
export type ContentStatus = (typeof ContentStatus)[keyof typeof ContentStatus];

export const ForumTopic = {
  FILM_STOCK: 'FILM_STOCK',
  CAMERA_GEAR: 'CAMERA_GEAR',
  DEVELOPING: 'DEVELOPING',
  SCANNING_PRINTING: 'SCANNING_PRINTING',
  SHOOTING_TECHNIQUE: 'SHOOTING_TECHNIQUE',
  LAB_SERVICE: 'LAB_SERVICE',
  OTHER: 'OTHER',
} as const;
export type ForumTopic = (typeof ForumTopic)[keyof typeof ForumTopic];

export const FORUM_TOPIC_ORDER: readonly ForumTopic[] = [
  ForumTopic.FILM_STOCK,
  ForumTopic.CAMERA_GEAR,
  ForumTopic.DEVELOPING,
  ForumTopic.SCANNING_PRINTING,
  ForumTopic.SHOOTING_TECHNIQUE,
  ForumTopic.LAB_SERVICE,
  ForumTopic.OTHER,
];

export const FORUM_TOPIC_LABELS: Readonly<Record<ForumTopic, string>> = {
  [ForumTopic.FILM_STOCK]: 'Phim & Film Stock',
  [ForumTopic.CAMERA_GEAR]: 'Máy ảnh & Ống kính',
  [ForumTopic.DEVELOPING]: 'Tráng phim',
  [ForumTopic.SCANNING_PRINTING]: 'Scan & In ảnh',
  [ForumTopic.SHOOTING_TECHNIQUE]: 'Kỹ thuật chụp',
  [ForumTopic.LAB_SERVICE]: 'Dịch vụ Lab',
  [ForumTopic.OTHER]: 'Khác',
};

export const SampleConsentStatus = {
  GRANTED: 'GRANTED',
  NONE: 'NONE',
} as const;
export type SampleConsentStatus = (typeof SampleConsentStatus)[keyof typeof SampleConsentStatus];

export const OrderProgressStepCode = {
  PAYMENT: 'PAYMENT',
  LAB_CONFIRMATION: 'LAB_CONFIRMATION',
  FILM_RECEIPT: 'FILM_RECEIPT',
  MACHINE_ASSIGNMENT: 'MACHINE_ASSIGNMENT',
  PROCESSING: 'PROCESSING',
  SCAN_DELIVERY: 'SCAN_DELIVERY',
  TOP_UP: 'TOP_UP',
  FILM_RETURN: 'FILM_RETURN',
  CLOSED: 'CLOSED',
} as const;
export type OrderProgressStepCode =
  (typeof OrderProgressStepCode)[keyof typeof OrderProgressStepCode];

export const OrderProgressState = {
  DONE: 'DONE',
  CURRENT: 'CURRENT',
  UPCOMING: 'UPCOMING',
  SKIPPED: 'SKIPPED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderProgressState = (typeof OrderProgressState)[keyof typeof OrderProgressState];

export const ComplaintType = {
  REFUND_REQUEST: 'REFUND_REQUEST',
  DAMAGED_FILM: 'DAMAGED_FILM',
  PAYMENT_DISPUTE: 'PAYMENT_DISPUTE',
  ROLL_COUNT_DISPUTE: 'ROLL_COUNT_DISPUTE',
  SCAN_QUALITY: 'SCAN_QUALITY',
  LOST_IN_TRANSIT: 'LOST_IN_TRANSIT',
  ITEM_CONDITION: 'ITEM_CONDITION',
  ITEM_LOST_OR_DAMAGED: 'ITEM_LOST_OR_DAMAGED',
  COMMISSION_STATEMENT: 'COMMISSION_STATEMENT',
  OTHER: 'OTHER',
} as const;
export type ComplaintType = (typeof ComplaintType)[keyof typeof ComplaintType];

export const SERVICE_ORDER_COMPLAINT_TYPES = [
  ComplaintType.REFUND_REQUEST,
  ComplaintType.DAMAGED_FILM,
  ComplaintType.PAYMENT_DISPUTE,
  ComplaintType.ROLL_COUNT_DISPUTE,
  ComplaintType.SCAN_QUALITY,
  ComplaintType.LOST_IN_TRANSIT,
  ComplaintType.OTHER,
] as const;
export type ServiceOrderComplaintType = (typeof SERVICE_ORDER_COMPLAINT_TYPES)[number];

export const COMPLAINT_TYPE_LABELS: Readonly<Record<ComplaintType, string>> = {
  [ComplaintType.REFUND_REQUEST]: 'Yêu cầu hoàn tiền',
  [ComplaintType.DAMAGED_FILM]: 'Phim bị hư hỏng',
  [ComplaintType.PAYMENT_DISPUTE]: 'Tranh chấp thanh toán',
  [ComplaintType.ROLL_COUNT_DISPUTE]: 'Sai lệch số lượng cuộn phim',
  [ComplaintType.SCAN_QUALITY]: 'Chất lượng ảnh scan',
  [ComplaintType.LOST_IN_TRANSIT]: 'Thất lạc khi vận chuyển',
  [ComplaintType.ITEM_CONDITION]: 'Tình trạng thiết bị ký gửi',
  [ComplaintType.ITEM_LOST_OR_DAMAGED]: 'Mất hoặc hỏng thiết bị ký gửi',
  [ComplaintType.COMMISSION_STATEMENT]: 'Đối soát hoa hồng',
  [ComplaintType.OTHER]: 'Lý do khác',
};

export const ComplaintStatus = {
  OPEN: 'OPEN',
  AWAITING_INFORMATION: 'AWAITING_INFORMATION',
  RESOLVED: 'RESOLVED',
} as const;
export type ComplaintStatus = (typeof ComplaintStatus)[keyof typeof ComplaintStatus];

export const COMPLAINT_STATUS_LABELS: Readonly<Record<ComplaintStatus, string>> = {
  [ComplaintStatus.OPEN]: 'Đang xử lý',
  [ComplaintStatus.AWAITING_INFORMATION]: 'Cần bổ sung thông tin',
  [ComplaintStatus.RESOLVED]: 'Đã giải quyết',
};

export const ComplaintConclusion = {
  FULLY_UPHELD: 'FULLY_UPHELD',
  PARTIALLY_UPHELD: 'PARTIALLY_UPHELD',
  DISMISSED: 'DISMISSED',
} as const;
export type ComplaintConclusion = (typeof ComplaintConclusion)[keyof typeof ComplaintConclusion];

export const COMPLAINT_CONCLUSION_LABELS: Readonly<Record<ComplaintConclusion, string>> = {
  [ComplaintConclusion.FULLY_UPHELD]: 'Chấp nhận toàn bộ',
  [ComplaintConclusion.PARTIALLY_UPHELD]: 'Chấp nhận một phần',
  [ComplaintConclusion.DISMISSED]: 'Bác bỏ khiếu nại',
};

export const ComplaintParty = {
  PHOTOGRAPHER: 'PHOTOGRAPHER',
  FILM_LAB: 'FILM_LAB',
} as const;
export type ComplaintParty = (typeof ComplaintParty)[keyof typeof ComplaintParty];

export const COMPLAINT_PARTY_LABELS: Readonly<Record<ComplaintParty, string>> = {
  [ComplaintParty.PHOTOGRAPHER]: 'Nhiếp ảnh gia',
  [ComplaintParty.FILM_LAB]: 'Phòng Lab',
};

export const ShipmentStatus = {
  CREATED: 'CREATED',
  PICKING_UP: 'PICKING_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  FAILED: 'FAILED',
  DELIVERED: 'DELIVERED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
  LOST: 'LOST',
} as const;
export type ShipmentStatus = (typeof ShipmentStatus)[keyof typeof ShipmentStatus];

export const SHIPMENT_STATUS_LABELS: Readonly<Record<ShipmentStatus, string>> = {
  [ShipmentStatus.CREATED]: 'Đã tạo vận đơn',
  [ShipmentStatus.PICKING_UP]: 'Đang lấy hàng',
  [ShipmentStatus.IN_TRANSIT]: 'Đang vận chuyển',
  [ShipmentStatus.FAILED]: 'Giao thất bại',
  [ShipmentStatus.DELIVERED]: 'Đã giao thành công',
  [ShipmentStatus.RETURNED]: 'Đã hoàn hàng',
  [ShipmentStatus.CANCELLED]: 'Đã hủy vận đơn',
  [ShipmentStatus.LOST]: 'Thất lạc',
};

export const ShipmentDirection = {
  TO_LAB: 'TO_LAB',
  RETURN_TO_PHOTOGRAPHER: 'RETURN_TO_PHOTOGRAPHER',
  TO_BUYER: 'TO_BUYER',
} as const;
export type ShipmentDirection = (typeof ShipmentDirection)[keyof typeof ShipmentDirection];

export const SHIPMENT_DIRECTION_LABELS: Readonly<Record<ShipmentDirection, string>> = {
  [ShipmentDirection.TO_LAB]: 'Gửi phim đến Lab',
  [ShipmentDirection.RETURN_TO_PHOTOGRAPHER]: 'Trả phim về khách hàng',
  [ShipmentDirection.TO_BUYER]: 'Giao thiết bị đến người mua',
};

export const ShipmentFeePayer = {
  PHOTOGRAPHER: 'PHOTOGRAPHER',
  FILM_LAB: 'FILM_LAB',
  PLATFORM: 'PLATFORM',
} as const;
export type ShipmentFeePayer = (typeof ShipmentFeePayer)[keyof typeof ShipmentFeePayer];

export const SHIPMENT_FEE_PAYER_LABELS: Readonly<Record<ShipmentFeePayer, string>> = {
  [ShipmentFeePayer.PHOTOGRAPHER]: 'Nhiếp ảnh gia',
  [ShipmentFeePayer.FILM_LAB]: 'Phòng Lab',
  [ShipmentFeePayer.PLATFORM]: 'FilmLink',
};

export const ShipmentIntegrationMode = {
  API: 'API',
  MANUAL: 'MANUAL',
} as const;
export type ShipmentIntegrationMode =
  (typeof ShipmentIntegrationMode)[keyof typeof ShipmentIntegrationMode];

export const ShippingType = {
  PICKUP: 'PICKUP',
  PARCEL_SHIPPING: 'PARCEL_SHIPPING',
} as const;
export type ShippingType = (typeof ShippingType)[keyof typeof ShippingType];

export const PhotographerTransactionType = {
  ORDER_PAYMENT: 'ORDER_PAYMENT',
  ORDER_TOP_UP: 'ORDER_TOP_UP',
  ORDER_REFUND: 'ORDER_REFUND',
  CANCELLATION_FEE: 'CANCELLATION_FEE',
  SALE_PAYMENT: 'SALE_PAYMENT',
  SALE_REFUND: 'SALE_REFUND',
} as const;
export type PhotographerTransactionType =
  (typeof PhotographerTransactionType)[keyof typeof PhotographerTransactionType];

export const PHOTOGRAPHER_TRANSACTION_TYPE_ORDER: readonly PhotographerTransactionType[] = [
  PhotographerTransactionType.ORDER_PAYMENT,
  PhotographerTransactionType.ORDER_TOP_UP,
  PhotographerTransactionType.ORDER_REFUND,
  PhotographerTransactionType.CANCELLATION_FEE,
  PhotographerTransactionType.SALE_PAYMENT,
  PhotographerTransactionType.SALE_REFUND,
];

export const PHOTOGRAPHER_TRANSACTION_TYPE_LABELS: Readonly<
  Record<PhotographerTransactionType, string>
> = {
  [PhotographerTransactionType.ORDER_PAYMENT]: 'Thanh toán đơn dịch vụ',
  [PhotographerTransactionType.ORDER_TOP_UP]: 'Thanh toán bổ sung',
  [PhotographerTransactionType.ORDER_REFUND]: 'Hoàn tiền đơn dịch vụ',
  [PhotographerTransactionType.CANCELLATION_FEE]: 'Phí hủy đơn',
  [PhotographerTransactionType.SALE_PAYMENT]: 'Mua thiết bị ký gửi',
  [PhotographerTransactionType.SALE_REFUND]: 'Hoàn tiền đơn mua ký gửi',
};

export const ConsignmentExpiryChoice = {
  EXTEND: 'EXTEND',
  REDUCE_PRICE: 'REDUCE_PRICE',
  TAKE_BACK: 'TAKE_BACK',
} as const;
export type ConsignmentExpiryChoice =
  (typeof ConsignmentExpiryChoice)[keyof typeof ConsignmentExpiryChoice];

export const CONSIGNMENT_EXPIRY_CHOICE_LABELS: Readonly<Record<ConsignmentExpiryChoice, string>> = {
  [ConsignmentExpiryChoice.EXTEND]: 'Gia hạn thêm 30 ngày',
  [ConsignmentExpiryChoice.REDUCE_PRICE]: 'Đề xuất giảm giá',
  [ConsignmentExpiryChoice.TAKE_BACK]: 'Thu hồi thiết bị',
};

export const ConsignmentReturnRequestStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  ESCALATED: 'ESCALATED',
  COMPLETED: 'COMPLETED',
} as const;
export type ConsignmentReturnRequestStatus =
  (typeof ConsignmentReturnRequestStatus)[keyof typeof ConsignmentReturnRequestStatus];

export const CONSIGNMENT_RETURN_REQUEST_STATUS_LABELS: Readonly<
  Record<ConsignmentReturnRequestStatus, string>
> = {
  [ConsignmentReturnRequestStatus.PENDING]: 'Chờ Lab xử lý',
  [ConsignmentReturnRequestStatus.ACCEPTED]: 'Đã chấp nhận trả hàng',
  [ConsignmentReturnRequestStatus.REJECTED]: 'Bị từ chối',
  [ConsignmentReturnRequestStatus.ESCALATED]: 'Đang chuyển Admin xem xét',
  [ConsignmentReturnRequestStatus.COMPLETED]: 'Đã hoàn tất trả hàng',
};
