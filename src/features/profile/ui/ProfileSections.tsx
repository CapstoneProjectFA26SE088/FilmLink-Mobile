import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { normalizeVnPhone, validatePhoneNumber, validateProfileFullName } from '@/shared/domain';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  type IconName,
  type IconTone,
  Input,
  MediaImage,
  Text,
  VStack,
} from '@/shared/ui';

function ProfileCoverBanner({
  displayName,
  coverUrl,
  showCoverImage,
  isAuthenticated,
  coverBusy,
  coverError,
  onCoverError,
  onUploadCover,
  onCaptureCover,
  onRemoveCover,
}: {
  readonly displayName: string;
  readonly coverUrl: string | null;
  readonly showCoverImage: boolean;
  readonly isAuthenticated: boolean;
  readonly coverBusy: boolean;
  readonly coverError: string | null;
  readonly onCoverError: (uri: string) => void;
  readonly onUploadCover: () => void;
  readonly onCaptureCover: () => void;
  readonly onRemoveCover: () => void;
}) {
  const { palette } = useTheme();
  return (
    <>
      {showCoverImage && coverUrl ? (
        <MediaImage
          testID="profile.cover.image"
          uri={coverUrl}
          accessibilityLabel={`Ảnh bìa của ${displayName}`}
          className="h-28 w-full rounded-xl"
          onError={() => onCoverError(coverUrl)}
        />
      ) : (
        <View
          testID="profile.cover.fallback"
          className="h-20 w-full items-center justify-center rounded-xl border"
          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
        >
          <Icon name="image-outline" size="md" tone="muted" />
        </View>
      )}
      <HStack gap="xs" align="center" className="flex-wrap">
        <Button
          testID="profile.cover.capture"
          label="Chụp ảnh bìa"
          size="sm"
          variant="outline"
          icon={<Icon name="camera-outline" size="xs" tone="brand" />}
          disabled={!isAuthenticated || coverBusy}
          onPress={onCaptureCover}
        />
        <Button
          testID="profile.cover.upload"
          label={coverBusy ? 'Đang xử lý...' : 'Tải ảnh bìa'}
          size="sm"
          variant="secondary"
          disabled={!isAuthenticated || coverBusy}
          onPress={onUploadCover}
        />
        {coverUrl ? (
          <Button
            testID="profile.cover.remove"
            label="Xóa ảnh bìa"
            size="sm"
            variant="ghost"
            disabled={!isAuthenticated || coverBusy}
            onPress={onRemoveCover}
          />
        ) : null}
      </HStack>
      {coverError ? (
        <Alert testID="profile.cover.error" tone="danger" message={coverError} />
      ) : null}
    </>
  );
}

export function ProfileHeroCard({
  displayName,
  displayEmail,
  displayPhone,
  displayInitials,
  avatarUrl,
  showAvatarImage,
  coverUrl,
  showCoverImage,
  isExpert,
  isAuthenticated,
  avatarBusy,
  avatarError,
  coverBusy,
  coverError,
  onAvatarError,
  onCoverError,
  onUploadAvatar,
  onCaptureAvatar,
  onRemoveAvatar,
  onUploadCover,
  onCaptureCover,
  onRemoveCover,
}: {
  readonly displayName: string;
  readonly displayEmail: string;
  readonly displayPhone: string;
  readonly displayInitials: string;
  readonly avatarUrl: string | null;
  readonly showAvatarImage: boolean;
  readonly coverUrl: string | null;
  readonly showCoverImage: boolean;
  readonly isExpert: boolean;
  readonly isAuthenticated: boolean;
  readonly avatarBusy: boolean;
  readonly avatarError: string | null;
  readonly coverBusy: boolean;
  readonly coverError: string | null;
  readonly onAvatarError: (uri: string) => void;
  readonly onCoverError: (uri: string) => void;
  readonly onUploadAvatar: () => void;
  readonly onCaptureAvatar: () => void;
  readonly onRemoveAvatar: () => void;
  readonly onUploadCover: () => void;
  readonly onCaptureCover: () => void;
  readonly onRemoveCover: () => void;
}) {
  const { palette } = useTheme();
  const hasPhone = displayPhone.trim().length > 0;
  return (
    <Card tone="elevated">
      <VStack gap="sm">
        <ProfileCoverBanner
          displayName={displayName}
          coverUrl={coverUrl}
          showCoverImage={showCoverImage}
          isAuthenticated={isAuthenticated}
          coverBusy={coverBusy}
          coverError={coverError}
          onCoverError={onCoverError}
          onUploadCover={onUploadCover}
          onCaptureCover={onCaptureCover}
          onRemoveCover={onRemoveCover}
        />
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
            testID="profile.avatar.capture"
            label="Chụp ảnh"
            size="sm"
            variant="outline"
            icon={<Icon name="camera-outline" size="xs" tone="brand" />}
            disabled={!isAuthenticated || avatarBusy}
            onPress={onCaptureAvatar}
          />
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

export function ProfileAccordionSection({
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

export function PersonalInfoFormCard({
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
