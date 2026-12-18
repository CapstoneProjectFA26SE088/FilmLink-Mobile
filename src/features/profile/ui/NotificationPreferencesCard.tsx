import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { filmLinkApi, filmLinkQueryKeys, type UserAccountResponse } from '@/shared/api';
import { normalizeVnPhone, validatePhoneNumber } from '@/shared/domain';
import { Alert, Button, Card, HStack, Icon, Text, ToggleSwitch, VStack } from '@/shared/ui';
import { mapUpdateAccountErrorMessage } from '../model/profile';

export type NotificationPreferencesCardProps = {
  readonly displayName: string;
  readonly displayPhone: string;
  readonly initialInApp?: boolean;
  readonly initialEmail?: boolean;
  readonly initialPush?: boolean;
  readonly isAuthenticated: boolean;
};

type NotifDraft = {
  readonly inApp: boolean;
  readonly email: boolean;
  readonly push: boolean;
};

export function NotificationPreferencesCard({
  displayName,
  displayPhone,
  initialInApp,
  initialEmail,
  initialPush,
  isAuthenticated,
}: NotificationPreferencesCardProps) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<NotifDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const inAppEnabled = draft?.inApp ?? initialInApp ?? true;
  const emailEnabled = draft?.email ?? initialEmail ?? true;
  const pushEnabled = draft?.push ?? initialPush ?? true;

  const updateNotifMutation = useMutation({
    mutationFn: (flags: NotifDraft) => {
      const normalizedPhone = normalizeVnPhone(displayPhone.trim());
      const validPhone = validatePhoneNumber(normalizedPhone, false) === null;
      return filmLinkApi.updateMyAccount({
        fullName: displayName.trim().length >= 2 ? displayName.trim() : 'Thành viên FilmLink',
        ...(validPhone ? { phoneNumber: normalizedPhone } : {}),
        inAppNotificationEnabled: flags.inApp,
        emailNotificationEnabled: flags.email,
        pushNotificationEnabled: flags.push,
      });
    },
    onSuccess: (updated) => {
      setError(null);
      setDraft(null);
      setSavedNotice(true);
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        updated,
      );
    },
    onError: (err) => {
      setSavedNotice(false);
      setDraft(null);
      setError(mapUpdateAccountErrorMessage(err));
    },
  });

  const updateChannel = (key: keyof NotifDraft) => {
    setError(null);
    setSavedNotice(false);
    const current: NotifDraft = {
      inApp: inAppEnabled,
      email: emailEnabled,
      push: pushEnabled,
    };
    setDraft({ ...current, [key]: !current[key] });
  };

  const disabled = !isAuthenticated || updateNotifMutation.isPending;

  return (
    <Card tone="default">
      <VStack gap="sm">
        <HStack gap="sm" align="center">
          <Icon name="notifications-outline" size="md" tone="brand" />
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Kênh nhận thông báo</Text>
            <Text variant="caption" tone="muted">
              Tùy chỉnh thông báo đơn tráng scan, ký gửi và hồ sơ
            </Text>
          </VStack>
        </HStack>

        <ToggleSwitch
          testID="profile.notif.in-app"
          accessibilityLabel="Thông báo trong ứng dụng"
          label="Thông báo trong ứng dụng"
          description="Hiển thị cập nhật trực tiếp tại hộp thư thông báo"
          checked={inAppEnabled}
          disabled={disabled}
          onToggle={() => updateChannel('inApp')}
        />

        <ToggleSwitch
          testID="profile.notif.email"
          accessibilityLabel="Thông báo qua Email"
          label="Thông báo qua Email"
          description="Gửi email khi có kết quả scan, duyệt hồ sơ hoặc thanh toán"
          checked={emailEnabled}
          disabled={disabled}
          onToggle={() => updateChannel('email')}
        />

        <ToggleSwitch
          testID="profile.notif.push"
          accessibilityLabel="Thông báo đẩy (Push)"
          label="Thông báo đẩy (Push)"
          description="Nhận cảnh báo tức thì khi trạng thái đơn hàng thay đổi"
          checked={pushEnabled}
          disabled={disabled}
          onToggle={() => updateChannel('push')}
        />

        {error ? <Alert testID="profile.notif.error" tone="danger" message={error} /> : null}
        {savedNotice ? (
          <Alert
            testID="profile.notif.notice"
            tone="success"
            message="Đã lưu tùy chọn thông báo."
          />
        ) : null}

        <Button
          testID="profile.notif.save"
          label={updateNotifMutation.isPending ? 'Đang lưu...' : 'Lưu tùy chọn thông báo'}
          variant="secondary"
          disabled={disabled}
          onPress={() => {
            setError(null);
            setSavedNotice(false);
            updateNotifMutation.mutate({
              inApp: inAppEnabled,
              email: emailEnabled,
              push: pushEnabled,
            });
          }}
        />
      </VStack>
    </Card>
  );
}
