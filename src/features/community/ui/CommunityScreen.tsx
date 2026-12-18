import { useState } from 'react';
import { authStore } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  EmptyState,
  HStack,
  Icon,
  MyReportsModal,
  Screen,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import type { CommunitySection } from '../model/community';

const SECTION_EMPTY_META: Readonly<
  Record<CommunitySection, { readonly title: string; readonly description: string }>
> = {
  feed: {
    title: 'Chưa có bài viết Photo Feed',
    description: 'Dữ liệu bảng tin ảnh film hiện chưa có sẵn từ máy chủ.',
  },
  forum: {
    title: 'Chưa có chủ đề Hỏi đáp Q&A',
    description: 'Dữ liệu diễn đàn thảo luận kỹ thuật hiện chưa có sẵn từ máy chủ.',
  },
  articles: {
    title: 'Chưa có bài viết Cẩm nang KB',
    description: 'Thư viện cẩm nang analog hiện chưa có sẵn từ máy chủ.',
  },
};

export function CommunityScreen() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [section, setSection] = useState<CommunitySection>('feed');
  const [myReportsOpen, setMyReportsOpen] = useState(false);
  const emptyMeta = SECTION_EMPTY_META[section];

  return (
    <>
      <Screen testID="community.screen" scroll edges="top">
        <VStack gap="md">
          <HStack justify="between" align="center" gap="sm" className="pt-2">
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="title">Cộng đồng &amp; Cẩm nang</Text>
              <Text variant="caption" tone="muted">
                Photo Feed EXIF, Hỏi đáp Q&amp;A &amp; Cẩm nang Chuyên gia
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
              { value: 'feed', label: 'Photo Feed' },
              { value: 'forum', label: 'Hỏi đáp Q&A' },
              { value: 'articles', label: 'Cẩm nang KB' },
            ]}
            value={section}
            onChange={setSection}
          />
          <Alert
            testID="community.api-unavailable"
            tone="info"
            message="Dữ liệu cộng đồng hiện chưa được kết nối với máy chủ. Tính năng sẽ tự động hiển thị khi API sẵn sàng."
          />
          <EmptyState
            testID="community.empty"
            title={emptyMeta.title}
            description={emptyMeta.description}
          />
        </VStack>
      </Screen>
      <MyReportsModal visible={myReportsOpen} onClose={() => setMyReportsOpen(false)} />
    </>
  );
}
