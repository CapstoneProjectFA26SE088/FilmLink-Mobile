import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { filmLinkApi, sessionManager } from '@/shared/api';
import { authStore, checkRoleCapabilities, draftStore, Role, setAuthUser } from '@/shared/domain';
import {
  raceTimeout,
  useDeferredMount,
  useOnSignal,
  usePermissionPrompt,
  useRefreshOnFocus,
} from '@/shared/hooks';
import {
  captureAvatarFromCamera,
  captureCoverFromCamera,
  firstRouteParam,
  pickAvatarFromLibrary,
  pickCoverFromLibrary,
  purgeAccountLocalData,
  type RawRouteParam,
  useStore,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Button, HStack, PermissionRationaleModal, Screen, Text, VStack } from '@/shared/ui';
import { NotificationBellButton } from '@/shared/widgets';
import { extractProfileInitials, resolveProfileDisplayFields } from '../model/profile';
import { type ProfileUpdateValues, useProfileQueries } from '../queries/useProfileQueries';
import {
  ProfileActivityCard,
  ProfileActivityModals,
  ProfileSecondarySections,
  ProfileUpgradeCard,
  runProfileMediaPicker,
} from './ProfileSecondarySections';
import { ProfileHeroCard } from './ProfileSections';
import { ProfileThemeSelector } from './ProfileThemeSelector';
import { ProfileUpdateCard } from './ProfileUpdateCard';

export function ProfileScreen() {
  const params = useLocalSearchParams<{ openPassword?: RawRouteParam }>();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isSecondaryReady = useDeferredMount(true);

  const [personalInfoOpen, setPersonalInfoOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useOnSignal(firstRouteParam(params.openPassword), (flag) => {
    if (flag === '1' || flag === 'true') {
      setPasswordOpen(true);
    }
  });
  const [myReviewsOpen, setMyReviewsOpen] = useState(false);
  const [myReportsOpen, setMyReportsOpen] = useState(false);
  const [myComplaintsOpen, setMyComplaintsOpen] = useState(false);
  const [myTransactionsOpen, setMyTransactionsOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [failedAvatarUri, setFailedAvatarUri] = useState<string | null>(null);
  const [refetchedAvatarUri, setRefetchedAvatarUri] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [failedCoverUri, setFailedCoverUri] = useState<string | null>(null);
  const [refetchedCoverUri, setRefetchedCoverUri] = useState<string | null>(null);
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const clearAvatarErrors = () => {
    setAvatarError(null);
    setFailedAvatarUri(null);
    setRefetchedAvatarUri(null);
  };
  const clearCoverErrors = () => {
    setCoverError(null);
    setFailedCoverUri(null);
    setRefetchedCoverUri(null);
  };

  const {
    accountQuery,
    updateAccountMutation,
    uploadAvatarMutation,
    removeAvatarMutation,
    uploadCoverMutation,
    removeCoverMutation,
  } = useProfileQueries({
    isAuthenticated,
    onAccountSaved: () => {
      setSaveError(null);
      setSavedNotice(true);
    },
    onAccountError: (message) => {
      setSavedNotice(false);
      setSaveError(message);
    },
    onAvatarSuccess: clearAvatarErrors,
    onAvatarRemoved: clearAvatarErrors,
    onAvatarError: setAvatarError,
    onCoverSuccess: clearCoverErrors,
    onCoverRemoved: clearCoverErrors,
    onCoverError: setCoverError,
  });

  const accountProfile = accountQuery.data;
  const mustChangePassword = Boolean(
    accountProfile?.mustChangePassword ?? user?.mustChangePassword,
  );
  const handleRefetchAccount = () => {
    if (isAuthenticated) {
      void accountQuery.refetch();
    }
  };
  useRefreshOnFocus(handleRefetchAccount);

  const activeRole = accountProfile?.role ?? user?.role ?? Role.PHOTOGRAPHER;
  const { isExpert } = checkRoleCapabilities(activeRole);
  const {
    displayName,
    displayEmail,
    displayPhone,
    personalInfoSubtitle,
    rawAvatarUrl,
    rawCoverUrl,
    initialFullName,
    initialBio,
  } = resolveProfileDisplayFields({ account: accountProfile, user });

  const handleClearFeedback = () => {
    setSaveError(null);
    setSavedNotice(false);
  };
  const handleAvatarLoadError = (uri: string) => {
    setFailedAvatarUri(uri);
    if (isAuthenticated && refetchedAvatarUri !== uri) {
      setRefetchedAvatarUri(uri);
      void accountQuery.refetch();
    }
  };
  const handleCoverLoadError = (uri: string) => {
    setFailedCoverUri(uri);
    if (isAuthenticated && refetchedCoverUri !== uri) {
      setRefetchedCoverUri(uri);
      void accountQuery.refetch();
    }
  };
  const handleSaveProfile = (values: ProfileUpdateValues) => {
    handleClearFeedback();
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
      onRefresh={handleRefetchAccount}
    >
      <VStack gap="md">
        <HStack justify="between" align="center" gap="sm" className="pt-2">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="title">Hồ sơ & Cài đặt</Text>
            <Text variant="caption" tone="muted">
              Quản lý tài khoản, giao diện & bảo mật thiết bị
            </Text>
          </VStack>
          <NotificationBellButton testID="profile.open-notifications" />
        </HStack>

        {mustChangePassword ? (
          <Alert
            testID="profile.must-change-password"
            tone="warning"
            title="Cần đổi mật khẩu"
            message="Tài khoản đang sử dụng mật khẩu tạm thời. Vui lòng cập nhật mật khẩu mới bên dưới để đảm bảo an toàn."
          />
        ) : null}

        <ProfileHeroCard
          displayName={displayName}
          displayEmail={displayEmail}
          displayPhone={displayPhone}
          displayInitials={extractProfileInitials(displayName)}
          avatarUrl={rawAvatarUrl}
          showAvatarImage={Boolean(rawAvatarUrl && rawAvatarUrl !== failedAvatarUri)}
          coverUrl={rawCoverUrl}
          showCoverImage={Boolean(rawCoverUrl && rawCoverUrl !== failedCoverUri)}
          isExpert={isExpert}
          isAuthenticated={isAuthenticated}
          avatarBusy={uploadAvatarMutation.isPending || removeAvatarMutation.isPending}
          avatarError={avatarError}
          coverBusy={uploadCoverMutation.isPending || removeCoverMutation.isPending}
          coverError={coverError}
          onAvatarError={handleAvatarLoadError}
          onCoverError={handleCoverLoadError}
          onUploadAvatar={() =>
            runProfileMediaPicker({
              ensurePermission,
              permission: 'photoLibrary',
              picker: pickAvatarFromLibrary,
              deniedFallback: 'Cần cấp quyền thư viện ảnh để chọn ảnh đại diện.',
              onError: setAvatarError,
              onPicked: (file) => uploadAvatarMutation.mutate(file),
            })
          }
          onCaptureAvatar={() =>
            runProfileMediaPicker({
              ensurePermission,
              permission: 'camera',
              picker: captureAvatarFromCamera,
              deniedFallback: 'Cần cấp quyền máy ảnh để chụp ảnh đại diện.',
              onError: setAvatarError,
              onPicked: (file) => uploadAvatarMutation.mutate(file),
            })
          }
          onRemoveAvatar={() => {
            setAvatarError(null);
            removeAvatarMutation.mutate();
          }}
          onUploadCover={() =>
            runProfileMediaPicker({
              ensurePermission,
              permission: 'photoLibrary',
              picker: pickCoverFromLibrary,
              deniedFallback: 'Cần cấp quyền thư viện ảnh để chọn ảnh bìa trang cá nhân.',
              onError: setCoverError,
              onPicked: (file) => uploadCoverMutation.mutate(file),
            })
          }
          onCaptureCover={() =>
            runProfileMediaPicker({
              ensurePermission,
              permission: 'camera',
              picker: captureCoverFromCamera,
              deniedFallback: 'Cần cấp quyền máy ảnh để chụp ảnh bìa trang cá nhân.',
              onError: setCoverError,
              onPicked: (file) => uploadCoverMutation.mutate(file),
            })
          }
          onRemoveCover={() => {
            setCoverError(null);
            removeCoverMutation.mutate();
          }}
        />

        {!isExpert ? (
          <ProfileUpgradeCard onOpenUpgrade={() => router.push('/(modals)/expert-upgrade')} />
        ) : null}

        <ProfileThemeSelector
          preference={preference}
          resolvedTheme={resolvedTheme}
          onSelectPreference={setPreference}
        />

        {isAuthenticated ? (
          <ProfileActivityCard
            onOpenReviews={() => setMyReviewsOpen(true)}
            onOpenReports={() => setMyReportsOpen(true)}
            onOpenComplaints={() => setMyComplaintsOpen(true)}
            onOpenTransactions={() => setMyTransactionsOpen(true)}
          />
        ) : null}

        <ProfileSecondarySections
          ready={isSecondaryReady}
          displayName={displayName}
          displayPhone={displayPhone}
          initialInApp={accountProfile?.inAppNotificationEnabled}
          initialEmail={accountProfile?.emailNotificationEnabled}
          initialPush={accountProfile?.pushNotificationEnabled}
          isAuthenticated={isAuthenticated}
          personalInfoSubtitle={personalInfoSubtitle}
          personalInfoOpen={personalInfoOpen}
          onTogglePersonalInfo={() => setPersonalInfoOpen((prev) => !prev)}
          initialFullName={initialFullName}
          initialBio={initialBio}
          isSaving={updateAccountMutation.isPending}
          saveError={saveError}
          savedNotice={savedNotice}
          onClearFeedback={handleClearFeedback}
          onSaveProfile={handleSaveProfile}
          passwordOpen={passwordOpen}
          onTogglePassword={() => setPasswordOpen((prev) => !prev)}
        />

        <ProfileUpdateCard />

        <Button
          testID="profile.logout"
          label={loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất khỏi thiết bị'}
          variant="danger"
          disabled={loggingOut}
          onPress={() => void handleLogout()}
        />
      </VStack>
      <ProfileActivityModals
        myReviewsOpen={myReviewsOpen}
        myReportsOpen={myReportsOpen}
        myComplaintsOpen={myComplaintsOpen}
        myTransactionsOpen={myTransactionsOpen}
        onCloseReviews={() => setMyReviewsOpen(false)}
        onCloseReports={() => setMyReportsOpen(false)}
        onCloseComplaints={() => setMyComplaintsOpen(false)}
        onCloseTransactions={() => setMyTransactionsOpen(false)}
      />
      <PermissionRationaleModal {...permissionModalProps} />
    </Screen>
  );
}
