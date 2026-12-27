import { router } from 'expo-router';
import { useUnreadNotificationsCount } from '@/shared/hooks';
import { IconButton } from '@/shared/ui';

export type NotificationBellButtonProps = {
  readonly testID: string;
};

export function NotificationBellButton({ testID }: NotificationBellButtonProps) {
  const { unreadCount } = useUnreadNotificationsCount();

  return (
    <IconButton
      testID={testID}
      icon="notifications-outline"
      badgeCount={unreadCount}
      accessibilityLabel={
        unreadCount > 0 ? `Mở thông báo, ${unreadCount} chưa đọc` : 'Mở thông báo'
      }
      onPress={() => router.push('/notifications')}
    />
  );
}
