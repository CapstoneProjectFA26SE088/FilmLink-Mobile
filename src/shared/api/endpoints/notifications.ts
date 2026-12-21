import {
  type MarkAllNotificationsReadResponse,
  MarkAllNotificationsReadResponseSchema,
  type NotificationItemResponse,
  NotificationItemResponseSchema,
  type NotificationListParams,
  NotificationListParamsSchema,
  NotificationPageSchema,
  type PageResponse,
  PositiveIdSchema,
  type UnreadNotificationCountResponse,
  UnreadNotificationCountResponseSchema,
} from '../contracts';
import type { HttpClient } from '../http';

export type NotificationsApi = {
  readonly fetchNotifications: (
    params?: NotificationListParams,
  ) => Promise<PageResponse<NotificationItemResponse>>;
  readonly fetchUnreadNotificationCount: () => Promise<UnreadNotificationCountResponse>;
  readonly markNotificationRead: (notificationId: number) => Promise<NotificationItemResponse>;
  readonly markAllNotificationsRead: () => Promise<MarkAllNotificationsReadResponse>;
};

export function createNotificationsApi(client: HttpClient): NotificationsApi {
  return {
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
  };
}
