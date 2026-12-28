import { router } from 'expo-router';
import {
  Alert,
  type AlertTone,
  Badge,
  BrandMark,
  Button,
  HStack,
  Icon,
  IconButton,
  Text,
  VStack,
} from '@/shared/ui';

export function formatResendButtonLabel(resending: boolean, resendSeconds: number): string {
  if (resending) {
    return 'Đang gửi lại mã...';
  }
  if (resendSeconds > 0) {
    return `Gửi lại mã mới (sau ${resendSeconds}s)`;
  }
  return 'Gửi lại mã mới';
}

export function VerifyOtpHeader({
  isPasswordReset,
  email,
  onHelp,
}: {
  readonly isPasswordReset: boolean;
  readonly email: string;
  readonly onHelp: () => void;
}) {
  return (
    <VStack gap="md" align="center" className="w-full">
      <HStack align="center" justify="between" className="w-full">
        <IconButton
          testID="auth.otp.top-back"
          icon="chevron-back"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
        />
        <Badge
          label={isPasswordReset ? 'KHÔI PHỤC MẬT KHẨU' : 'Bước 2 / 2 · Xác thực OTP'}
          tone="brand"
          dot
          className="self-center"
        />
        <IconButton
          testID="auth.otp.help"
          icon="help-outline"
          accessibilityLabel="Trợ giúp xác thực OTP"
          onPress={onHelp}
        />
      </HStack>

      <VStack gap="sm" align="center">
        <BrandMark testID="auth.otp.brand-mark" variant="badge" />
        <Text variant="title" accessibilityRole="header" className="text-center">
          {isPasswordReset ? 'Xác thực đặt lại mật khẩu' : 'Xác thực OTP qua Email'}
        </Text>
        <Text variant="secondary" tone="secondary" className="text-center font-normal">
          Mã xác thực 6 chữ số đã gửi tới
        </Text>
        <Badge
          testID="auth.otp.recipient"
          label={email || 'Chưa xác định địa chỉ email'}
          tone="surface"
          className="min-h-9 self-center px-3.5 py-1.5"
          icon={<Icon name="mail-outline" size="xs" tone="brand" />}
          trailingIcon={<Icon name="pencil-outline" size="xs" tone="muted" />}
          accessibilityLabel={`Đổi địa chỉ email ${email || 'hiện tại'}`}
          onPress={() => router.back()}
        />
      </VStack>
    </VStack>
  );
}

export function OtpNoticeAlert({
  notice,
  noticeTone,
  showHelpAction,
}: {
  readonly notice: string | null;
  readonly noticeTone: Extract<AlertTone, 'success' | 'info'>;
  readonly showHelpAction: boolean;
}) {
  if (!notice) {
    return null;
  }
  return (
    <Alert
      testID="auth.otp.notice"
      tone={noticeTone}
      message={notice}
      action={
        showHelpAction ? (
          <Button
            testID="auth.otp.help-change-email"
            label="Đổi địa chỉ email"
            variant="link"
            size="sm"
            underline
            className="px-0"
            onPress={() => router.back()}
          />
        ) : undefined
      }
    />
  );
}
