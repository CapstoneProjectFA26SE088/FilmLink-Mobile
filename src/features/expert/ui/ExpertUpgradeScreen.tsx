import { router } from 'expo-router';
import { useState } from 'react';
import {
  authStore,
  EXPERT_SPECIALIZATIONS,
  type ExpertUpgradeDraft,
  ExpertUpgradeDraftSchema,
  validateExpertApplicationExperience,
} from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  FilterChipGroup,
  HStack,
  Input,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';

const INITIAL_EXPERT_UPGRADE_DRAFT: ExpertUpgradeDraft = {
  specialization: EXPERT_SPECIALIZATIONS[0]?.value ?? 'Buồng tối Đen Trắng (B&W)',
  experience: '',
  portfolioUrl: '',
};

function isExpertUpgradeDraftEmpty(draft: ExpertUpgradeDraft): boolean {
  return draft.experience.trim().length === 0 && draft.portfolioUrl.trim().length === 0;
}

export function ExpertUpgradeScreen() {
  const user = useStore(authStore, (state) => state.user);

  const {
    draft,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    clearDraft,
  } = useDraftPersistence<ExpertUpgradeDraft>({
    flowKey: 'expert_draft',
    accountId: user?.id ?? null,
    schema: ExpertUpgradeDraftSchema,
    initialDraft: INITIAL_EXPERT_UPGRADE_DRAFT,
    isEmpty: isExpertUpgradeDraftEmpty,
  });
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!user) {
      setFieldError(null);
      setSubmitNotice('Vui lòng đăng nhập tài khoản trước khi nộp hồ sơ.');
      return;
    }
    const validationError = validateExpertApplicationExperience(draft.experience);
    if (validationError) {
      setSubmitNotice(null);
      setFieldError(validationError);
      return;
    }
    setFieldError(null);
    setSubmitNotice(
      'Hệ thống hiện chưa mở cổng tiếp nhận hồ sơ nâng cấp Chuyên gia. Vui lòng thử lại sau.',
    );
  };

  return (
    <Screen testID="expert.upgrade.screen" scroll edges="top">
      <VStack gap="md">
        <HStack justify="between" align="center" gap="xs" className="pt-2">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="title">Nâng cấp Chuyên gia</Text>
            <Text variant="caption" tone="muted">
              Thẩm định hồ sơ Chuyên gia Nhiếp ảnh
            </Text>
          </VStack>
          <Button
            testID="expert.upgrade.back"
            label="Quay lại"
            variant="ghost"
            size="sm"
            onPress={() => router.back()}
          />
        </HStack>
        <Card tone="brand">
          <VStack gap="xs">
            <Badge label="ĐẶC QUYỀN CHUYÊN GIA" tone="brand" />
            <Text variant="heading">Đặc quyền Kế thừa Vai trò</Text>
            <Text variant="secondary" tone="secondary">
              Khi nâng cấp lên Chuyên gia, bạn giữ nguyên 100% tính năng Photographer và mở khóa tab
              Expert Studio.
            </Text>
          </VStack>
        </Card>

        <Alert
          testID="expert.upgrade.unavailable"
          tone="info"
          message="Cổng nộp hồ sơ nâng cấp Chuyên gia hiện chưa kết nối máy chủ. Bản nháp của bạn vẫn được lưu an toàn trên thiết bị."
        />

        <DraftRecoveryBanner
          testID="expert.upgrade.draft-recovery"
          visible={hasRecoverableDraft}
          pendingRetry={pendingRetry}
          lastErrorDetail={lastErrorDetail}
          lastSavedAt={lastSavedAt}
          onRestore={() => {
            setFieldError(null);
            setSubmitNotice(null);
            void restoreDraft();
          }}
          onDiscard={() => {
            setFieldError(null);
            setSubmitNotice(null);
            void clearDraft();
          }}
        />

        <Card>
          <VStack gap="md">
            <FilterChipGroup
              testIDPrefix="expert.upgrade.spec"
              label="Lĩnh vực chuyên môn"
              options={EXPERT_SPECIALIZATIONS}
              value={draft.specialization}
              onChange={(specialization) => updateDraft((prev) => ({ ...prev, specialization }))}
            />
            <Input
              testID="expert.upgrade.experience"
              label="Kinh nghiệm thực tế"
              required
              helperText="Tối thiểu 20 ký tự"
              placeholder="VD: 5 năm tự tráng rửa C-41/BW và scan phim tại phòng tối cá nhân"
              value={draft.experience}
              onChangeText={(experience) => {
                if (fieldError) {
                  setFieldError(null);
                }
                if (submitNotice) {
                  setSubmitNotice(null);
                }
                updateDraft((prev) => ({ ...prev, experience }));
              }}
              multiline
              error={fieldError}
            />
            <Input
              testID="expert.upgrade.portfolio"
              label="Link Portfolio"
              placeholder="VD: https://filmlink.vn/portfolio/minhkhoi"
              helperText="Không bắt buộc · URL trang cá nhân hoặc bộ sưu tập ảnh"
              value={draft.portfolioUrl}
              onChangeText={(portfolioUrl) => {
                if (submitNotice) {
                  setSubmitNotice(null);
                }
                updateDraft((prev) => ({ ...prev, portfolioUrl }));
              }}
              keyboardType="url"
              autoCapitalize="none"
            />
            {submitNotice ? (
              <Alert testID="expert.upgrade.error" tone="warning" message={submitNotice} />
            ) : null}
            <Button
              testID="expert.upgrade.submit"
              label="Nộp hồ sơ thẩm định"
              variant="primary"
              onPress={handleSubmit}
            />
          </VStack>
        </Card>
      </VStack>
    </Screen>
  );
}
