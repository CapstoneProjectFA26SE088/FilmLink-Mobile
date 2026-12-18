import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { filmLinkApi, filmLinkQueryKeys, type MyContentReportResponse } from '@/shared/api';
import {
  authStore,
  formatReportTargetTypeLabel,
  MAX_CONTENT_REPORT_DESCRIPTION_CHARS,
  type ModerationViolationType,
  mapContentReportApiError,
  type ReportableContentType,
  VIOLATION_TYPE_OPTIONS,
  validateContentReportDraft,
} from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { IconButton } from './IconButton';
import { Input } from './Input';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type ReportContentModalProps = {
  readonly visible: boolean;
  readonly targetType: ReportableContentType | null;
  readonly targetId: number | null;
  readonly targetSummary?: string | null;
  readonly onClose: () => void;
  readonly onSubmitted?: (report: MyContentReportResponse) => void;
};

function ReportContentModalBody({
  targetType,
  targetId,
  targetSummary,
  onClose,
  onSubmitted,
}: Omit<ReportContentModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const [violationType, setViolationType] = useState<ModerationViolationType>('SPAM');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const reportMutation = useMutation({
    mutationFn: (payload: {
      readonly targetType: ReportableContentType;
      readonly targetId: number;
      readonly violationType: ModerationViolationType;
      readonly description: string | null;
    }) => filmLinkApi.createContentReport(payload),
    onSuccess: async (report) => {
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.moderation.all });
      onSubmitted?.(report);
      onClose();
    },
    onError: (error) => {
      setFormError(mapContentReportApiError(error));
    },
  });

  const handleSubmit = () => {
    if (!targetType || !targetId) {
      return;
    }
    const localError = validateContentReportDraft(violationType, description);
    if (localError) {
      setFormError(localError);
      return;
    }
    setFormError(null);
    const trimmed = description.trim();
    reportMutation.mutate({
      targetType,
      targetId,
      violationType,
      description: trimmed.length > 0 ? trimmed : null,
    });
  };

  const targetLabel = targetType ? formatReportTargetTypeLabel(targetType) : 'Nội dung';

  return (
    <View
      testID="report-modal.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Báo cáo vi phạm</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {targetLabel}
            </Text>
          </VStack>
          <IconButton
            testID="report-modal.close"
            icon="close-outline"
            accessibilityLabel="Đóng biểu mẫu báo cáo"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {!isAuthenticated ? (
            <Card tone="warning">
              <VStack gap="sm">
                <Alert
                  testID="report-modal.auth-required"
                  tone="warning"
                  message="Bạn cần đăng nhập tài khoản FilmLink để gửi báo cáo vi phạm."
                />
                <Button
                  testID="report-modal.login"
                  label="Đăng nhập ngay"
                  variant="primary"
                  onPress={() => {
                    onClose();
                    router.push('/(auth)/login');
                  }}
                />
              </VStack>
            </Card>
          ) : (
            <>
              {targetSummary ? (
                <Card tone="muted" className="p-3">
                  <Text variant="caption" tone="secondary" numberOfLines={3}>
                    {targetSummary}
                  </Text>
                </Card>
              ) : null}

              {formError ? (
                <Alert testID="report-modal.error" tone="danger" message={formError} />
              ) : null}

              <VStack gap="xs">
                <Text variant="secondary" className="font-semibold">
                  Chọn lý do báo cáo
                </Text>
                {VIOLATION_TYPE_OPTIONS.map((option) => {
                  const selected = violationType === option.value;
                  return (
                    <Card key={option.value} tone={selected ? 'brand' : 'muted'} className="p-3">
                      <HStack justify="between" align="center" gap="sm">
                        <VStack gap="none" className="min-w-0 flex-1">
                          <Text variant="secondary" className="font-semibold">
                            {option.label}
                          </Text>
                          <Text variant="caption" tone="muted">
                            {option.hint}
                          </Text>
                        </VStack>
                        <Button
                          testID={`report-modal.reason.${option.value}`}
                          label={selected ? 'Đã chọn' : 'Chọn'}
                          size="sm"
                          variant={selected ? 'primary' : 'outline'}
                          onPress={() => {
                            setViolationType(option.value);
                            setFormError(null);
                          }}
                        />
                      </HStack>
                    </Card>
                  );
                })}
              </VStack>

              <Input
                testID="report-modal.description"
                label={
                  violationType === 'OTHER'
                    ? 'Mô tả chi tiết (bắt buộc)'
                    : 'Mô tả bổ sung (tùy chọn)'
                }
                placeholder="Mô tả cụ thể nội dung hoặc dấu hiệu vi phạm..."
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  if (formError) {
                    setFormError(null);
                  }
                }}
                multiline
                helperText={`${description.trim().length}/${MAX_CONTENT_REPORT_DESCRIPTION_CHARS} ký tự`}
              />

              <HStack gap="sm">
                <Button
                  testID="report-modal.cancel"
                  label="Hủy"
                  variant="outline"
                  className="flex-1"
                  disabled={reportMutation.isPending}
                  onPress={onClose}
                />
                <Button
                  testID="report-modal.submit"
                  label={reportMutation.isPending ? 'Đang gửi...' : 'Gửi báo cáo'}
                  variant="primary"
                  className="flex-1"
                  loading={reportMutation.isPending}
                  disabled={reportMutation.isPending || !targetType || !targetId}
                  onPress={handleSubmit}
                />
              </HStack>
            </>
          )}
        </VStack>
      </ScrollView>
    </View>
  );
}

export function ReportContentModal({
  visible,
  targetType,
  targetId,
  targetSummary,
  onClose,
  onSubmitted,
}: ReportContentModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <ReportContentModalBody
          targetType={targetType}
          targetId={targetId}
          targetSummary={targetSummary}
          onClose={onClose}
          onSubmitted={onSubmitted}
        />
      ) : null}
    </Modal>
  );
}
