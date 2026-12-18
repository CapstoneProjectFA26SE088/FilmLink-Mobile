import { router } from 'expo-router';
import { authStore, Role } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { EmptyState, Screen, Text, VStack } from '@/shared/ui';
import { canAccessExpertStudio } from '../model/expert';
import { ExpertArticlesSection } from './ExpertStudioSections';

export function ExpertStudioScreen() {
  const user = useStore(authStore, (state) => state.user);
  const role = user?.role ?? Role.PHOTOGRAPHER;
  const hasAccess = canAccessExpertStudio(role);

  return (
    <Screen testID="expert.studio.screen" scroll edges="top">
      {!hasAccess ? (
        <EmptyState
          testID="expert.studio.locked"
          actionTestID="expert.studio.open-upgrade"
          title="Khu vực dành riêng cho Chuyên gia Nhiếp ảnh"
          description="Bạn cần nâng cấp lên Chuyên gia FilmLink để xuất bản bài viết chuyên môn và đề xuất vào Knowledge Base."
          actionLabel="Nộp hồ sơ nâng cấp Chuyên gia"
          onAction={() => router.push('/(modals)/expert-upgrade')}
        />
      ) : (
        <VStack gap="md">
          <VStack gap="none" className="pt-2">
            <Text variant="title">Không gian Chuyên gia</Text>
            <Text variant="caption" tone="muted">
              Expert Studio: Xuất bản cẩm nang &amp; Knowledge Base
            </Text>
          </VStack>
          <ExpertArticlesSection />
        </VStack>
      )}
    </Screen>
  );
}
