import { router } from 'expo-router';
import { useState } from 'react';
import { filmLinkApi, sessionManager } from '@/shared/api';
import { authStore, checkRoleCapabilities, draftStore, Role, setAuthUser } from '@/shared/domain';
import {
  raceTimeout,
  usePermissionPrompt,
  useRefreshOnFocus,
  useUnreadNotificationsCount,
} from '@/shared/hooks';
import {
  captureAvatarFromCamera,
  pickAvatarFromLibrary,
  purgeAccountLocalData,
  useStore,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  PermissionRationaleModal,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { MyComplaintsModal, MyReportsModal, MyReviewsModal } from '@/shared/widgets';
import { extractProfileInitials } from '../model/profile';
import { type ProfileUpdateValues, useProfileQueries } from '../queries/useProfileQueries';
import { ChangePasswordCard } from './ChangePasswordCard';
import { NotificationPreferencesCard } from './NotificationPreferencesCard';
import { PersonalInfoFormCard, ProfileAccordionSection, ProfileHeroCard } from './ProfileSections';
import { ProfileThemeSelector } from './ProfileThemeSelector';

export function ProfileScreen() {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const { unreadCount } = useUnreadNotificationsCount();

  const [personalInfoOpen, setPersonalInfoOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [myReviewsOpen, setMyReviewsOpen] = useState(false);
  const [myReportsOpen, setMyReportsOpen] = useState(false);
  const [myComplaintsOpen, setMyComplaintsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [failedAvatarUri, setFailedAvatarUri] = useState<string | null>(null);
  const [refetchedAvatarUri, setRefetchedAvatarUri] = useState<string | null>(null);
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const { accountQuery, updateAccountMutation, uploadAvatarMutation, removeAvatarMutation } =
    useProfileQueries({
      isAuthenticated,
      onAccountSaved: () => {
        setSaveError(null);
        setSavedNotice(true);
      },
      onAccountError: (message) => {
        setSavedNotice(false);
        setSaveError(message);
      },
      onAvatarSuccess: () => {
        setAvatarError(null);
        setFailedAvatarUri(null);
        setRefetchedAvatarUri(null);
      },
      onAvatarRemoved: () => {
        setAvatarError(null);
        setFailedAvatarUri(null);
        setRefetchedAvatarUri(null);
      },
      onAvatarError: setAvatarError,
    });

  const accountProfile = accountQuery.data;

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

  const rawAvatarUrl = accountProfile?.avatarUrl ?? user?.avatarUrl ?? null;
  const showAvatarImage = Boolean(rawAvatarUrl && rawAvatarUrl !== failedAvatarUri);

  const handleUploadAvatar = () => {
    setAvatarError(null);
    void ensurePermission(
      'photoLibrary',
      () => {
        void (async () => {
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
        })();
      },
      (blocked) => {
        if (!blocked) {
          setAvatarError('Cần cấp quyền thư viện ảnh để chọn ảnh đại diện.');
        }
      },
    );
  };

  const handleCaptureAvatar = () => {
    setAvatarError(null);
    void ensurePermission(
      'camera',
      () => {
        void (async () => {
          const picked = await captureAvatarFromCamera();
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
        })();
      },
      (blocked) => {
        if (!blocked) {
          setAvatarError('Cần cấp quyền máy ảnh để chụp ảnh đại diện.');
        }
      },
    );
  };

  const handleAvatarLoadError = (uri: string) => {
    setFailedAvatarUri(uri);
    if (isAuthenticated && refetchedAvatarUri !== uri) {
      setRefetchedAvatarUri(uri);
      void accountQuery.refetch();
    }
  };

  const handleSaveProfile = (values: ProfileUpdateValues) => {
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
          onCaptureAvatar={() => void handleCaptureAvatar()}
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
                <Button
                  testID="profile.my-complaints.open"
                  label="Khiếu nại của tôi"
                  size="sm"
                  variant="outline"
                  icon={<Icon name="alert-circle-outline" size="xs" tone="brand" />}
                  onPress={() => setMyComplaintsOpen(true)}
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
      <MyComplaintsModal visible={myComplaintsOpen} onClose={() => setMyComplaintsOpen(false)} />
      <PermissionRationaleModal {...permissionModalProps} />
    </Screen>
  );
}
