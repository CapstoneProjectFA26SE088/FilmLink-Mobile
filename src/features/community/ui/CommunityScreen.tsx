import { useState } from 'react';
import { authStore } from '@/shared/domain';
import { useDeferredMount } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Button,
  HStack,
  Icon,
  Screen,
  SegmentedControl,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';
import { MyReportsModal } from '@/shared/widgets';
import type { CommunitySection } from '../model/community';
import type { ForumScopeFilter, ForumTopicFilter } from '../model/forum';
import { FeedSection } from './FeedSection';
import { ForumSection } from './ForumSection';
import { PublicArticlesSection } from './PublicArticlesSection';

export function CommunityScreen() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isBodyReady = useDeferredMount(true);
  const [section, setSection] = useState<CommunitySection>('feed');
  const [myReportsOpen, setMyReportsOpen] = useState(false);
  const [forumScope, setForumScope] = useState<ForumScopeFilter>('public');
  const [forumTopic, setForumTopic] = useState<ForumTopicFilter>('all');
  const [forumUnansweredOnly, setForumUnansweredOnly] = useState(false);
  const [forumSearch, setForumSearch] = useState('');
  const [forumPage, setForumPage] = useState(0);

  return (
    <>
      <Screen testID="community.screen" scroll edges="top">
        <VStack gap="md">
          <HStack justify="between" align="center" gap="sm" className="pt-2">
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="title">Cộng đồng &amp; Cẩm nang</Text>
              <Text variant="caption" tone="muted">
                Bảng tin ảnh film, Hỏi đáp &amp; bài viết Chuyên gia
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
              { value: 'forum', label: 'Hỏi đáp' },
              { value: 'articles', label: 'Bài viết' },
            ]}
            value={section}
            onChange={setSection}
          />

          {!isBodyReady ? (
            <SkeletonListPlaceholder variant="feed" count={2} />
          ) : section === 'feed' ? (
            <FeedSection />
          ) : section === 'forum' ? (
            <ForumSection
              scope={forumScope}
              topicFilter={forumTopic}
              unansweredOnly={forumUnansweredOnly}
              searchQuery={forumSearch}
              page={forumPage}
              onChangeScope={setForumScope}
              onChangeTopic={setForumTopic}
              onToggleUnanswered={() => setForumUnansweredOnly((prev) => !prev)}
              onChangeSearch={setForumSearch}
              onChangePage={setForumPage}
            />
          ) : (
            <PublicArticlesSection />
          )}
        </VStack>
      </Screen>
      {myReportsOpen ? <MyReportsModal visible onClose={() => setMyReportsOpen(false)} /> : null}
    </>
  );
}
