import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  sessionManager,
  type UserAccountResponse,
} from '@/shared/api';
import {
  authStore,
  checkRoleCapabilities,
  draftStore,
  normalizeVnPhone,
  Role,
  setAuthUser,
  updateProfile,
  validatePhoneNumber,
  validateProfileFullName,
} from '@/shared/domain';
import { raceTimeout, useRefreshOnFocus, useUnreadNotificationsCount } from '@/shared/hooks';
import { pickAvatarFromLibrary, purgeAccountLocalData, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  type IconName,
  type IconTone,
  Input,
  MediaImage,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { MyReportsModal, MyReviewsModal } from '@/shared/widgets';
import {
  extractProfileInitials,
  mapAvatarUploadErrorMessage,
  mapUpdateAccountErrorMessage,
} from '../model/profile';
import { ChangePasswordCard } from './ChangePasswordCard';
import { NotificationPreferencesCard } from './NotificationPreferencesCard';
import { ProfileThemeSelector } from './ProfileThemeSelector';

function ProfileHeroCard({
  displayName,
  displayEmail,
  displayPhone,
  displayInitials,
  avatarUrl,
  showAvatarImage,
  isExpert,
  isAuthenticated,
  avatarBusy,
  avatarError,
  onAvatarError,
  onUploadAvatar,
  onRemoveAvatar,
}: {
  readonly displayName: string;
  readonly displayEmail: string;
  readonly displayPhone: string;
  readonly displayInitials: string;
  readonly avatarUrl: string | null;
  readonly showAvatarImage: boolean;
  readonly isExpert: boolean;
  readonly isAuthenticated: boolean;
  readonly avatarBusy: boolean;
  readonly avatarError: string | null;
  readonly onAvatarError: (uri: string) => void;
  readonly onUploadAvatar: () => void;
  readonly onRemoveAvatar: () => void;
}) {
  const { palette } = useTheme();
  const hasPhone = displayPhone.trim().length > 0;
  return (
    <Card tone="elevated">
      <VStack gap="sm">
        <HStack gap="md" align="center">
          {showAvatarImage && avatarUrl ? (
            <MediaImage
              testID="profile.avatar.image"
              uri={avatarUrl}
              accessibilityLabel={`Ảnh đại diện của ${displayName}`}
              className="h-14 w-14 rounded-full"
              onError={() => onAvatarError(avatarUrl)}
            />
          ) : (
            <View
              testID="profile.avatar.fallback"
              className="h-14 w-14 items-center justify-center rounded-full border"
              style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
            >
              <Text variant="heading" tone="brand">
                {displayInitials}
              </Text>
            </View>
          )}
          <VStack gap="xs" className="flex-1 min-w-0">
            <Text variant="heading" numberOfLines={1}>
              {displayName}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {displayEmail}
            </Text>
            <HStack gap="xs" align="center" className="flex-wrap">
              <Badge
                label={isExpert ? 'Expert' : 'Photographer'}
                tone={isExpert ? 'brand' : 'neutral'}
              />
              {hasPhone ? <Badge label={displayPhone} tone="surface" /> : null}
            </HStack>
          </VStack>
        </HStack>
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID="profile.avatar.upload"
            label={avatarBusy ? 'Đang xử lý...' : 'Tải ảnh đại diện'}
            size="sm"
            variant="secondary"
            disabled={!isAuthenticated || avatarBusy}
            onPress={onUploadAvatar}
          />
          {avatarUrl ? (
            <Button
              testID="profile.avatar.remove"
              label="Xóa ảnh đại diện"
              size="sm"
              variant="ghost"
              disabled={!isAuthenticated || avatarBusy}
              onPress={onRemoveAvatar}
            />
          ) : null}
        </HStack>
        {avatarError ? (
          <Alert testID="profile.avatar.error" tone="danger" message={avatarError} />
        ) : null}
      </VStack>
    </Card>
  );
}

function ProfileAccordionSection({
  testID,
  title,
  subtitle,
  iconName,
  iconTone,
  expanded,
  onToggle,
  children,
}: {
  readonly testID: string;
  readonly title: string;
  readonly subtitle: string;
  readonly iconName: IconName;
  readonly iconTone: IconTone;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}) {
  return (
    <VStack gap="xs">
      <Card
        testID={testID}
        tone={expanded ? 'elevated' : 'default'}
        accessibilityLabel={title}
        accessibilityState={{ expanded }}
        onPress={onToggle}
      >
        <HStack justify="between" align="center" gap="sm">
          <HStack gap="sm" align="center" className="flex-1 min-w-0">
            <Icon name={iconName} size="md" tone={iconTone} />
            <VStack gap="none" className="flex-1 min-w-0">
              <Text variant="heading">{title}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {subtitle}
              </Text>
            </VStack>
          </HStack>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size="sm" tone="secondary" />
        </HStack>
      </Card>
      {expanded ? children : null}
    </VStack>
  );
}

function PersonalInfoFormCard({
  initialFullName,
  initialPhoneNumber,
  initialBio,
  isSaving,
  saveError,
  savedNotice,
  onClearFeedback,
  onSaveProfile,
}: {
  readonly initialFullName: string;
  readonly initialPhoneNumber: string;
  readonly initialBio: string;
  readonly isSaving: boolean;
  readonly saveError: string | null;
  readonly savedNotice: boolean;
  readonly onClearFeedback: () => void;
  readonly onSaveProfile: (values: {
    readonly fullName: string;
    readonly phoneNumber: string;
    readonly bio: string;
  }) => void;
}) {
  const [fullName, setFullName] = useState(initialFullName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber);
  const [bio, setBio] = useState(initialBio);
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const handleSave = () => {
    const trimmedName = fullName.trim();
    const normalizedPhone = normalizeVnPhone(phoneNumber.trim());
    const nextNameError = validateProfileFullName(trimmedName);
    const nextPhoneError = validatePhoneNumber(normalizedPhone, false);
    if (nextNameError || nextPhoneError) {
      setNameError(nextNameError);
      setPhoneError(nextPhoneError);
      onClearFeedback();
      return;
    }
    setNameError(null);
    setPhoneError(null);
    onSaveProfile({
      fullName: trimmedName,
      phoneNumber: normalizedPhone,
      bio: bio.trim(),
    });
  };

  return (
    <Card tone="muted">
      <VStack gap="md">
        <Input
          testID="profile.name"
          label="Họ và tên"
          value={fullName}
          onChangeText={(text) => {
            onClearFeedback();
            if (nameError) {
              setNameError(null);
            }
            setFullName(text);
          }}
          error={nameError}
        />
        <Input
          testID="profile.phone"
          label="Số điện thoại"
          value={phoneNumber}
          onChangeText={(text) => {
            onClearFeedback();
            if (phoneError) {
              setPhoneError(null);
            }
            setPhoneNumber(text);
          }}
          keyboardType="phone-pad"
          error={phoneError}
        />
        <Input
          testID="profile.bio"
          label="Giới thiệu (Bio)"
          value={bio}
          onChangeText={(text) => {
            onClearFeedback();
            setBio(text);
          }}
          multiline
        />
        {saveError ? <Alert testID="profile.save.error" tone="danger" message={saveError} /> : null}
        {savedNotice ? (
          <Alert testID="profile.save.notice" tone="success" message="Đã lưu thay đổi hồ sơ." />
        ) : null}
        <Button
          testID="profile.save"
          label={isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
          variant="primary"
          disabled={isSaving}
          onPress={handleSave}
        />
      </VStack>
    </Card>
  );
}

export function ProfileScreen() {
  const queryClient = useQueryClient();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const accountQuery = useQuery({
    queryKey: filmLinkQueryKeys.accounts.me(),
    queryFn: filmLinkApi.getMyAccount,
    staleTime: ORDER_STALE_TIME_MS,
    enabled: isAuthenticated,
  });
  const accountProfile = accountQuery.data;
  const { unreadCount } = useUnreadNotificationsCount();

  const handleRefresh = () => {
    if (isAuthenticated) {
      void accountQuery.refetch();
    }
  };

  useRefreshOnFocus(handleRefresh);

  const activeRole = accountProfile?.role ?? user?.role ?? Role.PHOTOGRAPHER;
  const { isExpert } = checkRoleCapabilities(activeRole);
  const displayName = accountProfile?.fullName ?? user?.fullName ?? 'Chưa đăng nhập';
  const displayEmail = accountProfile?.email ?? user?.email ?? '';
  const displayPhone = accountProfile?.phoneNumber ?? user?.phoneNumber ?? '';
  const personalInfoSubtitle = displayPhone.trim()
    ? `${displayName} · ${displayPhone}`
    : displayName;

  const [personalInfoOpen, setPersonalInfoOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [myReviewsOpen, setMyReviewsOpen] = useState(false);
  const [myReportsOpen, setMyReportsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [failedAvatarUri, setFailedAvatarUri] = useState<string | null>(null);
  const [refetchedAvatarUri, setRefetchedAvatarUri] = useState<string | null>(null);

  const rawAvatarUrl = accountProfile?.avatarUrl ?? user?.avatarUrl ?? null;
  const showAvatarImage = Boolean(rawAvatarUrl && rawAvatarUrl !== failedAvatarUri);

  const updateAccountMutation = useMutation({
    mutationFn: (values: {
      readonly fullName: string;
      readonly phoneNumber: string;
      readonly bio: string;
    }) =>
      filmLinkApi.updateMyAccount({
        fullName: values.fullName,
        phoneNumber: values.phoneNumber,
      }),
    onSuccess: (updated, values) => {
      setSaveError(null);
      setSavedNotice(true);
      updateProfile({
        fullName: updated.fullName,
        phoneNumber: updated.phoneNumber ?? '',
        bio: values.bio,
      });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        updated,
      );
    },
    onError: (err) => {
      setSavedNotice(false);
      setSaveError(mapUpdateAccountErrorMessage(err));
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: {
      readonly uri: string;
      readonly name: string;
      readonly type: string;
      readonly blob?: Blob;
    }) => filmLinkApi.uploadMyAvatar(file),
    onSuccess: (updated) => {
      setAvatarError(null);
      setFailedAvatarUri(null);
      setRefetchedAvatarUri(null);
      updateProfile({ avatarUrl: updated.avatarUrl ?? undefined });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        updated,
      );
    },
    onError: (err) => {
      setAvatarError(mapAvatarUploadErrorMessage(err));
    },
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => filmLinkApi.deleteMyAvatar(),
    onSuccess: () => {
      setAvatarError(null);
      setFailedAvatarUri(null);
      setRefetchedAvatarUri(null);
      updateProfile({ avatarUrl: undefined });
      queryClient.setQueryData<UserAccountResponse | undefined>(
        filmLinkQueryKeys.accounts.me(),
        (prev) => (prev ? { ...prev, avatarUrl: null, avatarBlobKey: null } : prev),
      );
    },
    onError: (err) => {
      setAvatarError(mapAvatarUploadErrorMessage(err));
    },
  });

  const handleUploadAvatar = async () => {
    setAvatarError(null);
    const picked = await pickAvatarFromLibrary();
    if (picked.kind === 'cancelled') {
      return;
    }
    if (picked.kind === 'denied' || picked.kind === 'invalid') {
      setAvatarError(picked.message);
      return;
    }
    uploadAvatarMutation.mutate({
      uri: picked.asset.uri,
      name: picked.asset.name,
      type: picked.asset.mimeType,
      ...(picked.asset.blob ? { blob: picked.asset.blob } : {}),
    });
  };

  const handleAvatarLoadError = (uri: string) => {
    setFailedAvatarUri(uri);
    if (isAuthenticated && refetchedAvatarUri !== uri) {
      setRefetchedAvatarUri(uri);
      void accountQuery.refetch();
    }
  };

  const handleSaveProfile = (values: {
    readonly fullName: string;
    readonly phoneNumber: string;
    readonly bio: string;
  }) => {
    setSaveError(null);
    setSavedNotice(false);
    updateAccountMutation.mutate(values);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const session = sessionManager.getSession();
      const accountId = user?.id ?? session?.accountId ?? null;
      if (session?.refreshToken) {
        await raceTimeout(filmLinkApi.logout({ refreshToken: session.refreshToken }), 3_000).catch(
          () => undefined,
        );
      }
      await sessionManager.endSession('signed-out');
      await purgeAccountLocalData(accountId);
      draftStore.reset();
      setAuthUser(null);
      router.replace('/(auth)/login');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Screen
      testID="profile.screen"
      scroll
      edges="top"
      refreshing={isAuthenticated && accountQuery.isRefetching}
      onRefresh={handleRefresh}
    >
      <VStack gap="md">
        <HStack justify="between" align="center" gap="sm" className="pt-2">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="title">Hồ sơ & Cài đặt</Text>
            <Text variant="caption" tone="muted">
              Quản lý tài khoản, giao diện & bảo mật thiết bị
            </Text>
          </VStack>
          <IconButton
            testID="profile.open-notifications"
            icon="notifications-outline"
            badgeCount={unreadCount}
            accessibilityLabel={
              unreadCount > 0 ? `Mở thông báo, ${unreadCount} chưa đọc` : 'Mở thông báo'
            }
            onPress={() => router.push('/notifications')}
          />
        </HStack>

        <ProfileHeroCard
          displayName={displayName}
          displayEmail={displayEmail}
          displayPhone={displayPhone}
          displayInitials={extractProfileInitials(displayName)}
          avatarUrl={rawAvatarUrl}
          showAvatarImage={showAvatarImage}
          isExpert={isExpert}
          isAuthenticated={isAuthenticated}
          avatarBusy={uploadAvatarMutation.isPending || removeAvatarMutation.isPending}
          avatarError={avatarError}
          onAvatarError={handleAvatarLoadError}
          onUploadAvatar={() => void handleUploadAvatar()}
          onRemoveAvatar={() => {
            setAvatarError(null);
            removeAvatarMutation.mutate();
          }}
        />

        {!isExpert ? (
          <Card tone="brand">
            <VStack gap="xs">
              <Badge label="ĐẶC QUYỀN CHUYÊN GIA" tone="brand" />
              <Text variant="heading">Nâng cấp tài khoản Chuyên gia</Text>
              <Text variant="secondary" tone="secondary">
                Mở khóa Expert Studio, đăng bài chia sẻ kỹ thuật và tổ chức workshop analog.
              </Text>
              <Button
                testID="profile.open-upgrade"
                label="Nâng cấp Chuyên gia"
                size="sm"
                variant="primary"
                icon={<Icon name="ribbon-outline" size="xs" tone="inverse" />}
                onPress={() => router.push('/(modals)/expert-upgrade')}
              />
            </VStack>
          </Card>
        ) : null}

        <ProfileThemeSelector
          preference={preference}
          resolvedTheme={resolvedTheme}
          onSelectPreference={setPreference}
        />

        {isAuthenticated ? (
          <Card tone="muted">
            <VStack gap="xs">
              <Text variant="heading">Đánh giá & Báo cáo nội dung</Text>
              <Text variant="caption" tone="muted">
                Xem lại các đánh giá Phòng Lab đã viết và tiến độ xử lý báo cáo vi phạm.
              </Text>
              <HStack gap="xs" className="flex-wrap">
                <Button
                  testID="profile.my-reviews.open"
                  label="Đánh giá của tôi"
                  size="sm"
                  variant="outline"
                  icon={<Icon name="star-outline" size="xs" tone="brand" />}
                  onPress={() => setMyReviewsOpen(true)}
                />
                <Button
                  testID="profile.my-reports.open"
                  label="Báo cáo đã gửi"
                  size="sm"
                  variant="outline"
                  icon={<Icon name="flag-outline" size="xs" tone="brand" />}
                  onPress={() => setMyReportsOpen(true)}
                />
              </HStack>
            </VStack>
          </Card>
        ) : null}

        <NotificationPreferencesCard
          displayName={displayName}
          displayPhone={displayPhone}
          initialInApp={accountProfile?.inAppNotificationEnabled}
          initialEmail={accountProfile?.emailNotificationEnabled}
          initialPush={accountProfile?.pushNotificationEnabled}
          isAuthenticated={isAuthenticated}
        />

        <ProfileAccordionSection
          testID="profile.personal-info.toggle"
          title="Thông tin cá nhân"
          subtitle={personalInfoSubtitle}
          iconName="person-circle-outline"
          iconTone="brand"
          expanded={personalInfoOpen}
          onToggle={() => setPersonalInfoOpen((prev) => !prev)}
        >
          <PersonalInfoFormCard
            initialFullName={accountProfile?.fullName ?? user?.fullName ?? ''}
            initialPhoneNumber={displayPhone}
            initialBio={user?.bio ?? ''}
            isSaving={updateAccountMutation.isPending}
            saveError={saveError}
            savedNotice={savedNotice}
            onClearFeedback={() => {
              if (saveError) {
                setSaveError(null);
              }
              if (savedNotice) {
                setSavedNotice(false);
              }
            }}
            onSaveProfile={handleSaveProfile}
          />
        </ProfileAccordionSection>

        <ProfileAccordionSection
          testID="profile.password.toggle"
          title="Bảo mật & Đổi mật khẩu"
          subtitle="Cập nhật mật khẩu định kỳ để bảo vệ tài khoản"
          iconName="shield-checkmark-outline"
          iconTone="secondary"
          expanded={passwordOpen}
          onToggle={() => setPasswordOpen((prev) => !prev)}
        >
          <ChangePasswordCard />
        </ProfileAccordionSection>

        <Button
          testID="profile.logout"
          label={loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất khỏi thiết bị'}
          variant="danger"
          disabled={loggingOut}
          onPress={() => void handleLogout()}
        />
      </VStack>
      <MyReviewsModal visible={myReviewsOpen} onClose={() => setMyReviewsOpen(false)} />
      <MyReportsModal visible={myReportsOpen} onClose={() => setMyReportsOpen(false)} />
    </Screen>
  );
}
