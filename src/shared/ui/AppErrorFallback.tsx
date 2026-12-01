import { isRuntimeDev } from '@/shared/lib';
import { Alert } from './Alert';
import { BrandMark } from './BrandMark';
import { Button } from './Button';
import { Card } from './Card';
import { Screen } from './Screen';
import { VStack } from './Stack';
import { Text } from './Text';

export type AppErrorFallbackProps = {
  readonly error: Error;
  readonly retry: () => void | Promise<void>;
};

export function AppErrorFallback({ error, retry }: AppErrorFallbackProps) {
  const message = isRuntimeDev()
    ? error.message || 'Đã có lỗi xảy ra khi tải giao diện.'
    : 'Ứng dụng gặp sự cố ngoài ý muốn. Vui lòng thử tải lại.';

  return (
    <Screen testID="app.error-boundary" centerContent>
      <VStack gap="md" className="w-full max-w-sm self-center">
        <VStack gap="sm" align="center">
          <BrandMark testID="app.error-boundary.brand-mark" />
          <Text variant="title" className="text-center">
            Không thể hiển thị màn hình
          </Text>
        </VStack>
        <Card tone="elevated">
          <VStack gap="md">
            <Alert testID="app.error-boundary.alert" tone="danger" message={message} />
            <Button
              testID="app.error-boundary.retry"
              label="Thử lại"
              variant="primary"
              onPress={() => void retry()}
            />
          </VStack>
        </Card>
      </VStack>
    </Screen>
  );
}
