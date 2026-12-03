import { View } from 'react-native';
import { networkStore, useStore } from '@/shared/lib';
import { Alert } from './Alert';

export type OfflineBannerProps = {
  readonly visible?: boolean;
};

export function OfflineBanner({ visible }: OfflineBannerProps = {}) {
  const isOnline = useStore(networkStore, (state) => state.isOnline);
  const shouldShow = visible ?? !isOnline;
  if (!shouldShow) {
    return null;
  }
  return (
    <View className="w-full max-w-lg self-center px-4 pt-2">
      <Alert
        testID="offline.banner"
        tone="warning"
        message="Mất kết nối mạng · Bản nháp được lưu cục bộ và sẽ tự đồng bộ khi có mạng."
      />
    </View>
  );
}
