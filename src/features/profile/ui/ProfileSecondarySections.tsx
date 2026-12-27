import { SkeletonListPlaceholder } from '@/shared/ui';
import type { ProfileUpdateValues } from '../queries/useProfileQueries';
import { ChangePasswordCard } from './ChangePasswordCard';
import { NotificationPreferencesCard } from './NotificationPreferencesCard';
import { PersonalInfoFormCard, ProfileAccordionSection } from './ProfileSections';

export function ProfileSecondarySections({
  ready,
  displayName,
  displayPhone,
  initialInApp,
  initialEmail,
  initialPush,
  isAuthenticated,
  personalInfoSubtitle,
  personalInfoOpen,
  onTogglePersonalInfo,
  initialFullName,
  initialBio,
  isSaving,
  saveError,
  savedNotice,
  onClearFeedback,
  onSaveProfile,
  passwordOpen,
  onTogglePassword,
}: {
  readonly ready: boolean;
  readonly displayName: string;
  readonly displayPhone: string;
  readonly initialInApp: boolean | undefined;
  readonly initialEmail: boolean | undefined;
  readonly initialPush: boolean | undefined;
  readonly isAuthenticated: boolean;
  readonly personalInfoSubtitle: string;
  readonly personalInfoOpen: boolean;
  readonly onTogglePersonalInfo: () => void;
  readonly initialFullName: string;
  readonly initialBio: string;
  readonly isSaving: boolean;
  readonly saveError: string | null;
  readonly savedNotice: boolean;
  readonly onClearFeedback: () => void;
  readonly onSaveProfile: (values: ProfileUpdateValues) => void;
  readonly passwordOpen: boolean;
  readonly onTogglePassword: () => void;
}) {
  if (!ready) {
    return <SkeletonListPlaceholder variant="section" count={2} />;
  }
  return (
    <>
      <NotificationPreferencesCard
        displayName={displayName}
        displayPhone={displayPhone}
        initialInApp={initialInApp}
        initialEmail={initialEmail}
        initialPush={initialPush}
        isAuthenticated={isAuthenticated}
      />

      <ProfileAccordionSection
        testID="profile.personal-info.toggle"
        title="Thông tin cá nhân"
        subtitle={personalInfoSubtitle}
        iconName="person-circle-outline"
        iconTone="brand"
        expanded={personalInfoOpen}
        onToggle={onTogglePersonalInfo}
      >
        <PersonalInfoFormCard
          initialFullName={initialFullName}
          initialPhoneNumber={displayPhone}
          initialBio={initialBio}
          isSaving={isSaving}
          saveError={saveError}
          savedNotice={savedNotice}
          onClearFeedback={onClearFeedback}
          onSaveProfile={onSaveProfile}
        />
      </ProfileAccordionSection>

      <ProfileAccordionSection
        testID="profile.password.toggle"
        title="Bảo mật & Đổi mật khẩu"
        subtitle="Cập nhật mật khẩu định kỳ để bảo vệ tài khoản"
        iconName="shield-checkmark-outline"
        iconTone="secondary"
        expanded={passwordOpen}
        onToggle={onTogglePassword}
      >
        <ChangePasswordCard />
      </ProfileAccordionSection>
    </>
  );
}
