import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { filmLinkApi, filmLinkQueryKeys, SIGNED_URL_STALE_TIME_MS } from '@/shared/api';
import { authStore, Role } from '@/shared/domain';
import {
  firstRouteParam,
  formatDateVn,
  formatInitials,
  type RawRouteParam,
  useStore,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  IconButton,
  MediaImage,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { mapCommunityApiError } from '../model/community';

function parseAccountId(raw: RawRouteParam): number | null {
  const value = firstRouteParam(raw);
  if (!value) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function resolveRoleLabel(role: Role): string {
  switch (role) {
    case Role.PHOTOGRAPHY_EXPERT:
      return 'Chuyên gia Nhiếp ảnh';
    case Role.FILM_LAB_OWNER:
      return 'Chủ Phòng Lab';
    default:
      return 'Nhiếp ảnh gia';
  }
}

function PublicProfileBody({ accountId }: { readonly accountId: number }) {
  const { palette } = useTheme();
  const [page, setPage] = useState(0);
  const retriedUrlsRef = useRef<Set<string>>(new Set());

  const profileQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.publicProfile(accountId),
    queryFn: () => filmLinkApi.fetchPublicProfile(accountId),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const postsQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.publicProfilePosts(accountId, { page, size: 10 }),
    queryFn: () => filmLinkApi.fetchPublicProfilePosts(accountId, { page, size: 10 }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
    enabled: profileQuery.isSuccess,
  });

  const handleImageError = (uri: string) => {
    if (retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    void profileQuery.refetch();
    void postsQuery.refetch();
  };

  if (profileQuery.isLoading) {
    return (
      <Card testID="community.public-profile.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải hồ sơ công khai...
        </Text>
      </Card>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <VStack gap="sm">
        <Alert
          testID="community.public-profile.error"
          tone="danger"
          message={mapCommunityApiError(profileQuery.error)}
        />
        <Button
          testID="community.public-profile.retry"
          label="Thử lại"
          variant="outline"
          size="sm"
          onPress={() => void profileQuery.refetch()}
        />
      </VStack>
    );
  }

  const profile = profileQuery.data;
  const posts = postsQuery.data?.content ?? [];
  const totalPages = postsQuery.data?.totalPages ?? 0;

  return (
    <VStack gap="md">
      <Card testID="community.public-profile.header" tone="hero">
        <VStack gap="sm">
          {profile.coverUrl ? (
            <MediaImage
              testID="community.public-profile.cover"
              uri={profile.coverUrl}
              accessibilityLabel={`Ảnh bìa của ${profile.displayName}`}
              className="h-32 w-full rounded-xl"
              onError={() => handleImageError(profile.coverUrl ?? '')}
            />
          ) : null}
          <HStack gap="md" align="center">
            {profile.avatarUrl ? (
              <MediaImage
                uri={profile.avatarUrl}
                accessibilityLabel={profile.displayName}
                className="h-14 w-14 shrink-0 rounded-full"
                onError={() => handleImageError(profile.avatarUrl ?? '')}
              />
            ) : (
              <View
                className="h-14 w-14 shrink-0 items-center justify-center rounded-full border"
                style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
              >
                <Text variant="heading" tone="brand">
                  {formatInitials(profile.displayName)}
                </Text>
              </View>
            )}
            <VStack gap="xs" className="flex-1 min-w-0">
              <Text variant="title" numberOfLines={2}>
                {profile.displayName}
              </Text>
              <HStack gap="xs" align="center" className="flex-wrap">
                <Badge
                  label={resolveRoleLabel(profile.role)}
                  tone={profile.expert ? 'brand' : 'neutral'}
                />
                {profile.expert ? <Badge label="Expert" tone="success" /> : null}
              </HStack>
              <Text variant="caption" tone="muted">
                {`Thành viên từ ${formatDateVn(profile.memberSince)}`}
              </Text>
              {profile.labName ? (
                <Text variant="caption" tone="secondary">
                  {`Phòng Lab: ${profile.labName}`}
                </Text>
              ) : null}
            </VStack>
          </HStack>

          <HStack justify="between" gap="xs" className="flex-wrap pt-1">
            <VStack gap="none" align="center" className="flex-1 min-w-0">
              <Text variant="heading" tabularNums>
                {String(profile.stats.feedPosts)}
              </Text>
              <Text variant="caption" tone="muted">
                Ảnh Feed
              </Text>
            </VStack>
            <VStack gap="none" align="center" className="flex-1 min-w-0">
              <Text variant="heading" tabularNums>
                {String(profile.stats.forumThreads)}
              </Text>
              <Text variant="caption" tone="muted">
                Chủ đề
              </Text>
            </VStack>
            <VStack gap="none" align="center" className="flex-1 min-w-0">
              <Text variant="heading" tabularNums>
                {String(profile.stats.forumAnswers)}
              </Text>
              <Text variant="caption" tone="muted">
                Trả lời
              </Text>
            </VStack>
            <VStack gap="none" align="center" className="flex-1 min-w-0">
              <Text variant="heading" tone="success" tabularNums>
                {String(profile.stats.acceptedAnswers)}
              </Text>
              <Text variant="caption" tone="muted">
                Hữu ích
              </Text>
            </VStack>
          </HStack>
        </VStack>
      </Card>

      <VStack gap="sm">
        <Text variant="heading">Bài đăng Photo Feed</Text>
        {postsQuery.isLoading ? (
          <Text variant="caption" tone="muted">
            Đang tải bài đăng...
          </Text>
        ) : posts.length === 0 ? (
          <Card testID="community.public-profile.posts-empty" tone="muted">
            <Text variant="caption" tone="muted">
              Thành viên này chưa có bài đăng công khai nào.
            </Text>
          </Card>
        ) : (
          posts.map((post) => {
            const cover = post.images[0];
            return (
              <Card key={post.id} testID={`community.public-profile.post.${post.id}`}>
                <VStack gap="xs">
                  {cover ? (
                    <MediaImage
                      uri={cover.url}
                      accessibilityLabel={post.caption ?? 'Ảnh đăng bởi thành viên'}
                      className="h-44 w-full rounded-lg"
                      onError={() => handleImageError(cover.url)}
                    />
                  ) : null}
                  {post.caption ? (
                    <Text variant="secondary" numberOfLines={3}>
                      {post.caption}
                    </Text>
                  ) : null}
                  <Text variant="caption" tone="muted">
                    {`${post.likeCount} lượt thích · ${post.commentCount} bình luận · ${formatDateVn(post.createdAt)}`}
                  </Text>
                </VStack>
              </Card>
            );
          })
        )}

        {totalPages > 1 ? (
          <HStack justify="between" align="center" gap="sm">
            <Button
              testID="community.public-profile.prev"
              label="Trang trước"
              size="sm"
              variant="outline"
              disabled={page <= 0}
              onPress={() => setPage((prev) => Math.max(0, prev - 1))}
            />
            <Text variant="caption" tone="muted">
              {`Trang ${page + 1} / ${totalPages}`}
            </Text>
            <Button
              testID="community.public-profile.next"
              label="Trang sau"
              size="sm"
              variant="outline"
              disabled={!postsQuery.data?.hasNext}
              onPress={() => setPage((prev) => prev + 1)}
            />
          </HStack>
        ) : null}
      </VStack>
    </VStack>
  );
}

export function PublicProfileScreen() {
  const params = useLocalSearchParams<{ accountId?: RawRouteParam }>();
  const accountId = parseAccountId(params.accountId);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  return (
    <Screen testID="community.public-profile.screen" scroll edges="top">
      <VStack gap="md">
        <HStack align="center" gap="sm" className="pt-2">
          <IconButton
            testID="community.public-profile.back"
            icon="chevron-back"
            accessibilityLabel="Quay lại"
            onPress={() => router.back()}
          />
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="title">Hồ sơ thành viên</Text>
            <Text variant="caption" tone="muted">
              Thông tin công khai trên cộng đồng FilmLink
            </Text>
          </VStack>
        </HStack>

        {!isAuthenticated ? (
          <VStack gap="sm">
            <Alert
              testID="community.public-profile.auth-required"
              tone="info"
              message="Vui lòng đăng nhập để xem hồ sơ thành viên công khai."
            />
            <Button
              testID="community.public-profile.login"
              label="Đăng nhập"
              variant="primary"
              onPress={() => router.push('/(auth)/login')}
            />
          </VStack>
        ) : accountId === null ? (
          <Alert
            testID="community.public-profile.invalid-id"
            tone="danger"
            message="Mã tài khoản không hợp lệ."
          />
        ) : (
          <PublicProfileBody accountId={accountId} />
        )}
      </VStack>
    </Screen>
  );
}
