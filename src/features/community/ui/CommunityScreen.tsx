import { useState } from 'react';
import { authStore } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { Button, HStack, Icon, Screen, SegmentedControl, Text, VStack } from '@/shared/ui';
import { MyReportsModal } from '@/shared/widgets';
import type { CommunitySection } from '../model/community';
import { FeedSection } from './FeedSection';
import { PublicArticlesSection } from './PublicArticlesSection';

export function CommunityScreen() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [section, setSection] = useState<CommunitySection>('feed');
  const [myReportsOpen, setMyReportsOpen] = useState(false);

  return (
    <>
      <Screen testID="community.screen" scroll edges="top">
        <VStack gap="md">
          <HStack justify="between" align="center" gap="sm" className="pt-2">
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="title">Cộng đồng &amp; Cẩm nang</Text>
              <Text variant="caption" tone="muted">
                Bảng tin ảnh film &amp; bài viết từ Chuyên gia
              </Text>
            </VStack>
            {isAuthenticated ? (
              <Button
                testID="community.my-reports.open"
                label="Báo cáo đã gửi"
                size="sm"
                variant="outline"
                icon={<Icon name="flag-outline" size="xs" tone="brand" />}
                onPress={() => setMyReportsOpen(true)}
              />
            ) : null}
          </HStack>

          <SegmentedControl
            testIDPrefix="community.section"
            options={[
              { value: 'feed', label: 'Bảng tin' },
              { value: 'articles', label: 'Bài viết' },
            ]}
            value={section}
            onChange={setSection}
          />

          {section === 'feed' ? <FeedSection /> : <PublicArticlesSection />}
        </VStack>
      </Screen>
      <MyReportsModal visible={myReportsOpen} onClose={() => setMyReportsOpen(false)} />
    </>
  );
}
