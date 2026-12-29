import { Modal, View } from 'react-native';
import {
  getPermissionRationaleCopy,
  type PermissionRationaleMode,
  type SensitivePermissionKind,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type PermissionRationaleModalProps = {
  readonly visible: boolean;
  readonly kind: SensitivePermissionKind | null;
  readonly mode: PermissionRationaleMode;
  readonly busy?: boolean;
  readonly onConfirm: () => void;
  readonly onOpenSettings: () => void;
  readonly onClose: () => void;
};

export function PermissionRationaleModal({
  visible,
  kind,
  mode,
  busy = false,
  onConfirm,
  onOpenSettings,
  onClose,
}: PermissionRationaleModalProps) {
  const { palette } = useTheme();
  if (!visible || !kind) {
    return null;
  }
  const copy = getPermissionRationaleCopy(kind);
  const isBlocked = mode === 'blocked';

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center px-5">
        <View className="absolute inset-0 opacity-50" style={{ backgroundColor: palette.ink }} />
        <Card testID="permission.rationale.modal" className="w-full max-w-md p-5">
          <VStack gap="md">
            <HStack gap="sm" align="center">
              <View
                className="h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: palette.surfaceMuted }}
              >
                <Icon name={copy.icon} size="md" tone="brand" />
              </View>
              <Text variant="heading" className="flex-1">
                {copy.title}
              </Text>
            </HStack>

            {isBlocked ? (
              <Alert
                testID="permission.rationale.blocked"
                tone="warning"
                message={copy.blockedDescription}
              />
            ) : (
              <Text testID="permission.rationale.description" variant="body" tone="secondary">
                {copy.description}
              </Text>
            )}

            <HStack gap="xs" justify="end">
              <Button
                testID="permission.rationale.cancel"
                label={isBlocked ? 'Đóng' : 'Để sau'}
                size="sm"
                variant="ghost"
                disabled={busy}
                onPress={onClose}
              />
              {isBlocked ? (
                <Button
                  testID="permission.rationale.settings"
                  label="Mở Cài đặt"
                  size="sm"
                  variant="primary"
                  loading={busy}
                  onPress={onOpenSettings}
                />
              ) : (
                <Button
                  testID="permission.rationale.allow"
                  label={copy.allowLabel}
                  size="sm"
                  variant="primary"
                  loading={busy}
                  onPress={onConfirm}
                />
              )}
            </HStack>
          </VStack>
        </Card>
      </View>
    </Modal>
  );
}
