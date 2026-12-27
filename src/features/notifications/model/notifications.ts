import type { Href } from 'expo-router';
import {
  NOTIFICATION_TYPES,
  type NotificationItemResponse,
  type NotificationType,
  type PageResponse,
} from '@/shared/api';
import { ErrorCode } from '@/shared/domain';
import { ApiError, getErrorMessage, isNetworkError } from '@/shared/lib';

export type NotificationFilter = 'all' | 'unread';

export const NOTIFICATION_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'unread', label: 'Chưa đọc' },
] as const;

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  SECURITY: 'Bảo mật',
  ORDER_STATUS: 'Đơn dịch vụ',
  PAYMENT: 'Thanh toán',
  COMMISSION_DEBT: 'Hoa hồng & Công nợ',
  MARKETPLACE: 'Ký gửi',
  MODERATION: 'Kiểm duyệt',
  COMMUNITY: 'Cộng đồng',
  APPLICATION_REVIEW: 'Hồ sơ chuyên gia',
  SYSTEM: 'Hệ thống',
};

const DANGEROUS_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

const MARKETPLACE_MINE_ROUTE: Href = {
  pathname: '/(tabs)/marketplace',
  params: { tab: 'mine' },
};

const LINK_PATH_PREFIX_ROUTES: readonly (readonly [string, Href])[] = [
  ['/orders', '/(tabs)/orders'],
  ['/archive', '/(tabs)/orders'],
  ['/marketplace', '/(tabs)/marketplace'],
  ['/consignments', MARKETPLACE_MINE_ROUTE],
  ['/payout', MARKETPLACE_MINE_ROUTE],
  ['/community', '/(tabs)/community'],
  ['/knowledge', '/(tabs)/community'],
  ['/workshops', '/(tabs)/community'],
  ['/services', '/(tabs)/services'],
  ['/film-labs', '/(tabs)/services'],
  ['/ai', '/(tabs)/ai'],
  ['/expert', '/(tabs)/expert'],
  ['/profile', '/(tabs)/profile'],
  ['/me', '/(tabs)/profile'],
];

const TARGET_TYPE_EXACT_ROUTES: Readonly<Record<string, Href>> = {
  SERVICE_ORDER: '/(tabs)/orders',
  ORDER: '/(tabs)/orders',
  PAYMENT: '/(tabs)/orders',
  PAYOUT: MARKETPLACE_MINE_ROUTE,
  COMMISSION_DEBT: MARKETPLACE_MINE_ROUTE,
  ARTICLE: '/(tabs)/community',
  WORKSHOP: '/(tabs)/community',
  KNOWLEDGE_BASE: '/(tabs)/community',
  EXPERT_APPLICATION: '/(modals)/expert-upgrade',
  FILM_SIMULATION: '/(tabs)/ai',
};

export function isSupportedNotificationType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

export function isSafeInternalLinkPath(value: string | null | undefined): value is string {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false;
  }
  if (trimmed.includes('\\') || trimmed.includes('\u0000')) {
    return false;
  }
  return !DANGEROUS_SCHEME_PATTERN.test(trimmed);
}

function extractNumericSegment(path: string, prefix: string): string | null {
  if (!path.startsWith(prefix)) {
    return null;
  }
  const rest = path.slice(prefix.length);
  const segment = rest.split(/[/?#]/)[0] ?? '';
  return /^\d+$/.test(segment) ? segment : null;
}

function resolveRouteFromLinkPath(linkPath: string | null | undefined): Href | null {
  if (!isSafeInternalLinkPath(linkPath)) {
    return null;
  }
  const [rawPath = '', rawQuery = ''] = linkPath.trim().split('?');
  const path = rawPath;
  const archiveId = extractNumericSegment(path, '/archive/');
  if (archiveId) {
    return { pathname: '/archive/[archiveRollId]', params: { archiveRollId: archiveId } };
  }
  const orderId = extractNumericSegment(path, '/orders/');
  if (orderId) {
    return { pathname: '/orders/[orderId]', params: { orderId } };
  }
  const listingId = extractNumericSegment(path, '/marketplace/');
  if (listingId) {
    return { pathname: '/marketplace/[listingId]', params: { listingId } };
  }
  if (path === '/marketplace' && new URLSearchParams(rawQuery).get('tab') === 'mine') {
    return MARKETPLACE_MINE_ROUTE;
  }
  const matched = LINK_PATH_PREFIX_ROUTES.find(([prefix]) => path.startsWith(prefix));
  return matched ? matched[1] : null;
}

function resolveRouteFromTargetType(
  targetType: string | null | undefined,
  targetId: number | null | undefined,
): Href | null {
  const normalized = targetType?.trim().toUpperCase() ?? '';
  if (!normalized) {
    return null;
  }
  if (normalized === 'ARCHIVE_ROLL') {
    return targetId
      ? { pathname: '/archive/[archiveRollId]', params: { archiveRollId: String(targetId) } }
      : '/(tabs)/orders';
  }
  if (normalized === 'SERVICE_ORDER' || normalized === 'ORDER') {
    return targetId
      ? { pathname: '/orders/[orderId]', params: { orderId: String(targetId) } }
      : '/(tabs)/orders';
  }
  if (normalized === 'CONSIGNMENT_LISTING') {
    return targetId
      ? { pathname: '/marketplace/[listingId]', params: { listingId: String(targetId) } }
      : '/(tabs)/marketplace';
  }
  const exactRoute = TARGET_TYPE_EXACT_ROUTES[normalized];
  if (exactRoute) {
    return exactRoute;
  }
  if (normalized.startsWith('CONSIGNMENT')) {
    return MARKETPLACE_MINE_ROUTE;
  }
  if (normalized.startsWith('COMMUNITY')) {
    return '/(tabs)/community';
  }
  return null;
}

export function resolveNotificationRoute(
  item: Pick<NotificationItemResponse, 'linkPath' | 'targetType' | 'targetId'>,
): Href | null {
  return (
    resolveRouteFromLinkPath(item.linkPath) ??
    resolveRouteFromTargetType(item.targetType, item.targetId)
  );
}

export function flattenNotificationPages(
  pages: readonly PageResponse<NotificationItemResponse>[] | undefined,
): readonly NotificationItemResponse[] {
  if (!pages || pages.length === 0) {
    return [];
  }
  const seen = new Set<number>();
  const items: NotificationItemResponse[] = [];
  for (const page of pages) {
    for (const entry of page.content) {
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        items.push(entry);
      }
    }
  }
  return items;
}

export function mapNotificationApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ thông báo. Vui lòng thử lại.';
  }
  if (error instanceof ApiError) {
    if (error.errorCode === ErrorCode.NOTIFICATION_NOT_FOUND || error.status === 404) {
      return 'Thông báo không còn tồn tại hoặc không thuộc tài khoản của bạn.';
    }
    if (error.status === 401) {
      return 'Vui lòng đăng nhập lại để xem thông báo.';
    }
    if (error.status === 403) {
      return 'Bạn không có quyền truy cập thông báo này.';
    }
    if (error.status >= 500) {
      return 'Không thể kết nối máy chủ thông báo. Vui lòng thử lại.';
    }
    return getErrorMessage(error) || 'Đã xảy ra lỗi khi tải thông báo.';
  }
  return 'Đã xảy ra lỗi khi tải thông báo.';
}
