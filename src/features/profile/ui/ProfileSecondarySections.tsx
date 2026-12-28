import type { MediaPickOutcome, SensitivePermissionKind } from '@/shared/lib';
import {
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';
import {
  MyComplaintsModal,
  MyReportsModal,
  MyReviewsModal,
  MyTransactionsModal,
} from '@/shared/widgets';
import type { ProfileUpdateValues } from '../queries/useProfileQueries';
import { ChangePasswordCard } from './ChangePasswordCard';
import { NotificationPreferencesCard } from './NotificationPreferencesCard';
import { PersonalInfoFormCard, ProfileAccordionSection } from './ProfileSections';

export type ProfileUploadPayload = {
  readonly uri: string;
  readonly name: string;
  readonly type: string;
  readonly blob?: Blob;
};

export function runProfileMediaPicker({
  ensurePermission,
  permission,
  picker,
  deniedFallback,
  onError,
  onPicked,
}: {
  readonly ensurePermission: (
    kind: SensitivePermissionKind,
    onGranted: () => void,
    onDenied?: (blocked: boolean) => void,
  ) => Promise<void>;
  readonly permission: SensitivePermissionKind;
  readonly picker: () => Promise<MediaPickOutcome>;
  readonly deniedFallback: string;
  readonly onError: (message: string | null) => void;
  readonly onPicked: (file: ProfileUploadPayload) => void;
}): void {
  onError(null);
  void ensurePermission(
    permission,
    () => {
      void (async () => {
        const picked = await picker();
        if (picked.kind === 'cancelled') {
          return;
        }
        if (picked.kind === 'denied' || picked.kind === 'invalid') {
          onError(picked.message);
          return;
        }
        onPicked({
          uri: picked.asset.uri,
          name: picked.asset.name,
          type: picked.asset.mimeType,
          ...(picked.asset.blob ? { blob: picked.asset.blob } : {}),
        });
      })();
    },
    (blocked) => {
      if (!blocked) {
        onError(deniedFallback);
      }
    },
  );
}

export function ProfileUpgradeCard({ onOpenUpgrade }: { readonly onOpenUpgrade: () => void }) {
  return (
    <Card tone="brand">
      <VStack gap="xs">
        <Badge label="ĐẶC QUYỀN CHUYÊN GIA" tone="brand" />
        <Text variant="heading">Nâng cấp tài khoản Chuyên gia</Text>
        <Text variant="secondary" tone="secondary">
          Mở khóa Expert Studio, xuất bản bài viết kỹ thuật và đóng góp Cẩm nang analog.
        </Text>
        <Button
          testID="profile.open-upgrade"
          label="Nâng cấp Chuyên gia"
          size="sm"
          variant="primary"
          icon={<Icon name="ribbon-outline" size="xs" tone="inverse" />}
          onPress={onOpenUpgrade}
        />
      </VStack>
    </Card>
  );
}

export function ProfileActivityCard({
  onOpenReviews,
  onOpenReports,
  onOpenComplaints,
  onOpenTransactions,
}: {
  readonly onOpenReviews: () => void;
  readonly onOpenReports: () => void;
  readonly onOpenComplaints: () => void;
  readonly onOpenTransactions: () => void;
}) {
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <Text variant="heading">Hoạt động & Giao dịch</Text>
        <Text variant="caption" tone="muted">
          Xem lại đánh giá Phòng Lab, báo cáo vi phạm, khiếu nại và lịch sử dòng tiền.
        </Text>
        <HStack gap="xs" className="flex-wrap">
          <Button
            testID="profile.my-reviews.open"
            label="Đánh giá của tôi"
            size="sm"
            variant="outline"
            icon={<Icon name="star-outline" size="xs" tone="brand" />}
            onPress={onOpenReviews}
          />
          <Button
            testID="profile.my-reports.open"
            label="Báo cáo đã gửi"
            size="sm"
            variant="outline"
            icon={<Icon name="flag-outline" size="xs" tone="brand" />}
            onPress={onOpenReports}
          />
          <Button
            testID="profile.my-complaints.open"
            label="Khiếu nại của tôi"
            size="sm"
            variant="outline"
            icon={<Icon name="alert-circle-outline" size="xs" tone="brand" />}
            onPress={onOpenComplaints}
          />
          <Button
            testID="profile.my-transactions.open"
            label="Lịch sử giao dịch"
            size="sm"
            variant="outline"
            icon={<Icon name="wallet-outline" size="xs" tone="brand" />}
            onPress={onOpenTransactions}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function ProfileActivityModals({
  myReviewsOpen,
  myReportsOpen,
  myComplaintsOpen,
  myTransactionsOpen,
  onCloseReviews,
  onCloseReports,
  onCloseComplaints,
  onCloseTransactions,
}: {
  readonly myReviewsOpen: boolean;
  readonly myReportsOpen: boolean;
  readonly myComplaintsOpen: boolean;
  readonly myTransactionsOpen: boolean;
  readonly onCloseReviews: () => void;
  readonly onCloseReports: () => void;
  readonly onCloseComplaints: () => void;
  readonly onCloseTransactions: () => void;
}) {
  return (
    <>
      {myReviewsOpen ? <MyReviewsModal visible onClose={onCloseReviews} /> : null}
      {myReportsOpen ? <MyReportsModal visible onClose={onCloseReports} /> : null}
      {myComplaintsOpen ? <MyComplaintsModal visible onClose={onCloseComplaints} /> : null}
      {myTransactionsOpen ? <MyTransactionsModal visible onClose={onCloseTransactions} /> : null}
    </>
  );
}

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
