import { router } from 'expo-router';
import type { FilmArchiveRollSummaryResponse } from '@/shared/api';
import {
  Alert,
  Button,
  Card,
  HorizontalScroll,
  HStack,
  MediaImage,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';

export function HomeMustChangePasswordBanner({ visible }: { readonly visible: boolean }) {
  if (!visible) {
    return null;
  }
  return (
    <Alert
      testID="home.must-change-password"
      tone="warning"
      title="Cần đổi mật khẩu"
      message="Tài khoản của bạn đang dùng mật khẩu tạm thời. Vui lòng cập nhật mật khẩu mới để bảo vệ dữ liệu."
      action={
        <Button
          testID="home.must-change-password.action"
          label="Đổi mật khẩu ngay"
          size="sm"
          variant="outline"
          onPress={() =>
            router.push({ pathname: '/(tabs)/profile', params: { openPassword: '1' } })
          }
        />
      }
    />
  );
}

export function HomeRecentArchiveStrip({
  rolls,
  isLoading,
}: {
  readonly rolls: readonly FilmArchiveRollSummaryResponse[];
  readonly isLoading: boolean;
}) {
  if (!isLoading && rolls.length === 0) {
    return null;
  }
  return (
    <VStack testID="home.recent-archive.section" gap="xs" className="pt-1">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <Text variant="section" className="min-w-0 shrink">
          Kho ảnh gần đây
        </Text>
        <Button
          testID="home.recent-archive.see-all"
          label="Xem tất cả"
          variant="ghost"
          size="sm"
          onPress={() => router.push({ pathname: '/(tabs)/orders', params: { tab: 'archive' } })}
        />
      </HStack>
      {isLoading ? (
        <SkeletonListPlaceholder variant="card" count={1} />
      ) : (
        <HorizontalScroll>
          <HStack gap="sm">
            {rolls.map((roll) => (
              <Card
                key={roll.archiveRollId}
                testID={`home.recent-archive.item.${roll.archiveRollId}`}
                className="w-44 p-2.5"
                accessibilityLabel={`Mở cuộn phim ${roll.filmStockName ?? roll.orderCode}`}
                onPress={() =>
                  router.push({
                    pathname: '/archive/[archiveRollId]',
                    params: { archiveRollId: String(roll.archiveRollId) },
                  })
                }
              >
                <VStack gap="xs">
                  {roll.coverPreviewUrl ? (
                    <MediaImage
                      uri={roll.coverPreviewUrl}
                      accessibilityLabel={roll.filmStockName ?? roll.orderCode}
                      className="h-24 w-full rounded-lg"
                    />
                  ) : null}
                  <Text variant="secondary" numberOfLines={1} className="font-semibold">
                    {roll.filmStockName ?? roll.orderCode}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {roll.labName} · {roll.previewCount} ảnh
                  </Text>
                </VStack>
              </Card>
            ))}
          </HStack>
        </HorizontalScroll>
      )}
    </VStack>
  );
}
