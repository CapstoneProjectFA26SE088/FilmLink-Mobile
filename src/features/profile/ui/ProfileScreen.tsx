import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  Role,
  setAuthUser,
  updateProfile,
  validateProfileFullName,
} from '@/shared/domain';
import { raceTimeout, useRefreshOnFocus, useUnreadNotificationsCount } from '@/shared/hooks';
import { purgeAccountLocalData, useStore } from '@/shared/lib';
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
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { extractProfileInitials } from '../model/profile';
import { ChangePasswordCard } from './ChangePasswordCard';
import { ProfileThemeSelector } from './ProfileThemeSelector';

function ProfileHeroCard({
  displayName,
  displayEmail,
  displayPhone,
  displayInitials,
  isExpert,
}: {
  readonly displayName: string;
  readonly displayEmail: string;
  readonly displayPhone: string;
  readonly displayInitials: string;
  readonly isExpert: boolean;
}) {
  const { palette } = useTheme();
  const hasPhone = displayPhone.trim().length > 0;
  return (
    <Card tone="elevated">
      <HStack gap="md" align="center">
        <View
          className="h-14 w-14 items-center justify-center rounded-full border"
          style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
        >
          <Text variant="heading" tone="brand">
            {displayInitials}
          </Text>
        </View>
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
  onSaveProfile,
}: {
  readonly initialFullName: string;
  readonly initialPhoneNumber: string;
  readonly initialBio: string;
  readonly onSaveProfile: (values: {
    readonly fullName: string;
    readonly phoneNumber: string;
    readonly bio: string;
  }) => void;
}) {
  const [fullName, setFullName] = useState(initialFullName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhoneNumber);
  const [bio, setBio] = useState(initialBio);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = () => {
    const trimmedName = fullName.trim();
    const validationError = validateProfileFullName(trimmedName);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onSaveProfile({
      fullName: trimmedName,
      phoneNumber: phoneNumber.trim(),
      bio: bio.trim(),
    });
    setSavedNotice(true);
  };

  return (
    <Card tone="muted">
      <VStack gap="md">
        <Input
          testID="profile.name"
          label="Họ và tên"
          value={fullName}
          onChangeText={(text) => {
            setSavedNotice(false);
            if (error) {
              setError(null);
            }
            setFullName(text);
          }}
          error={error}
        />
        <Input
          testID="profile.phone"
          label="Số điện thoại"
          value={phoneNumber}
          onChangeText={(text) => {
            setSavedNotice(false);
            setPhoneNumber(text);
          }}
          keyboardType="phone-pad"
        />
        <Input
          testID="profile.bio"
          label="Giới thiệu (Bio)"
          value={bio}
          onChangeText={(text) => {
            setSavedNotice(false);
            setBio(text);
          }}
          multiline
        />
        {savedNotice ? (
          <Alert testID="profile.save.notice" tone="success" message="Đã lưu thay đổi hồ sơ." />
        ) : null}
        <Button testID="profile.save" label="Lưu thay đổi" variant="primary" onPress={handleSave} />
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
  const [loggingOut, setLoggingOut] = useState(false);

  const handleSaveProfile = (values: {
    readonly fullName: string;
    readonly phoneNumber: string;
    readonly bio: string;
  }) => {
    updateProfile(values);
    queryClient.setQueryData<UserAccountResponse | undefined>(
      filmLinkQueryKeys.accounts.me(),
      (prev) =>
        prev
          ? {
              ...prev,
              fullName: values.fullName,
              phoneNumber: values.phoneNumber || null,
            }
          : prev,
    );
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
          isExpert={isExpert}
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
    </Screen>
  );
}
