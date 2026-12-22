import { router } from 'expo-router';
import type { ExpertApplicationResponse } from '@/shared/api';
import {
  MAX_EXPERT_EXPERIENCE_CHARS,
  MAX_EXPERT_PORTFOLIO_TOTAL_CHARS,
  MAX_EXPERT_PORTFOLIO_URLS,
} from '@/shared/domain';
import { formatDateTimeVn, openSafeExternalUrl } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';
import { computePortfolioTotalChars, getExpertApplicationStatusMeta } from '../model/expert';

export const PORTFOLIO_SLOT_KEYS = ['slot-first', 'slot-second', 'slot-third'] as const;

export function ExpertPrivilegesCard() {
  return (
    <Card tone="brand">
      <VStack gap="xs">
        <Badge label="ĐẶC QUYỀN CHUYÊN GIA" tone="brand" />
        <Text variant="heading">Đặc quyền Kế thừa Vai trò</Text>
        <Text variant="secondary" tone="secondary">
          Khi nâng cấp lên Chuyên gia, bạn giữ nguyên 100% tính năng Photographer và mở khóa Không
          gian Chuyên gia để xuất bản cẩm nang Knowledge Base.
        </Text>
      </VStack>
    </Card>
  );
}

export function ExpertApplicationStatusCard({
  application,
  roleIsSynced,
  tokenNeedsRefresh,
  refreshBusy,
  onResubmit,
  onRefreshRole,
  onOpenStudio,
}: {
  readonly application: ExpertApplicationResponse;
  readonly roleIsSynced: boolean;
  readonly tokenNeedsRefresh: boolean;
  readonly refreshBusy: boolean;
  readonly onResubmit: () => void;
  readonly onRefreshRole: () => void;
  readonly onOpenStudio: () => void;
}) {
  const meta = getExpertApplicationStatusMeta(application.status);

  return (
    <Card testID="expert.upgrade.status-card" tone="elevated">
      <VStack gap="md">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="heading">Hồ sơ nâng cấp đã gửi</Text>
          <Badge label={meta.label} tone={meta.tone} />
        </HStack>

        <Text variant="caption" tone="muted">
          Gửi lúc: {formatDateTimeVn(application.createdAt)}
          {application.reviewedAt
            ? ` · Duyệt lúc: ${formatDateTimeVn(application.reviewedAt)}`
            : ''}
        </Text>

        {application.status === 'REJECTED' && application.rejectionReason ? (
          <Alert
            testID="expert.upgrade.rejection-reason"
            tone="danger"
            message={`Lý do từ chối: ${application.rejectionReason}`}
          />
        ) : null}

        <VStack gap="xs">
          <Text variant="secondary" className="font-semibold">
            Liên kết Portfolio đã nộp
          </Text>
          {PORTFOLIO_SLOT_KEYS.slice(0, application.portfolioUrls.length).map((slotKey, index) => {
            const url = application.portfolioUrls[index] ?? '';
            return (
              <Button
                key={slotKey}
                testID={`expert.upgrade.submitted-url.${index}`}
                label={url}
                variant="outline"
                size="sm"
                onPress={() => void openSafeExternalUrl(url)}
              />
            );
          })}
        </VStack>

        <VStack gap="xs">
          <Text variant="secondary" className="font-semibold">
            Kinh nghiệm thực tế đã kê khai
          </Text>
          <Card tone="muted">
            <Text variant="secondary">{application.experienceSummary}</Text>
          </Card>
        </VStack>

        {application.status === 'APPROVED' ? (
          <VStack gap="sm">
            {tokenNeedsRefresh || !roleIsSynced ? (
              <Alert
                testID="expert.upgrade.stale-role-alert"
                tone="info"
                message="Hồ sơ đã được duyệt. Hãy làm mới quyền hoặc đăng nhập lại để token truy cập cập nhật vai trò Chuyên gia."
              />
            ) : null}
            <HStack gap="xs">
              <Button
                testID="expert.upgrade.refresh-role"
                label="Làm mới quyền"
                variant="outline"
                size="sm"
                loading={refreshBusy}
                onPress={onRefreshRole}
                className="flex-1"
              />
              <Button
                testID="expert.upgrade.open-studio"
                label="Mở Không gian Chuyên gia"
                variant="primary"
                size="sm"
                onPress={onOpenStudio}
                className="flex-1"
              />
            </HStack>
          </VStack>
        ) : null}

        {application.status === 'REJECTED' ? (
          <Button
            testID="expert.upgrade.resubmit"
            label="Nộp lại hồ sơ"
            variant="primary"
            onPress={onResubmit}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function ExpertUpgradeFormCard({
  portfolioUrls,
  experience,
  portfolioError,
  experienceError,
  submitNotice,
  submitting,
  isResubmitMode,
  onChangeUrl,
  onAddUrl,
  onRemoveUrl,
  onChangeExperience,
  onSubmit,
  onCancelResubmit,
}: {
  readonly portfolioUrls: readonly string[];
  readonly experience: string;
  readonly portfolioError: string | null;
  readonly experienceError: string | null;
  readonly submitNotice: string | null;
  readonly submitting: boolean;
  readonly isResubmitMode: boolean;
  readonly onChangeUrl: (index: number, value: string) => void;
  readonly onAddUrl: () => void;
  readonly onRemoveUrl: (index: number) => void;
  readonly onChangeExperience: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onCancelResubmit: () => void;
}) {
  const totalUrlChars = computePortfolioTotalChars(portfolioUrls);

  return (
    <Card>
      <VStack gap="md">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="heading">
            {isResubmitMode ? 'Chỉnh sửa & Nộp lại hồ sơ' : 'Thông tin đăng ký Chuyên gia'}
          </Text>
          {isResubmitMode ? (
            <Button
              testID="expert.upgrade.cancel-resubmit"
              label="Hủy"
              variant="ghost"
              size="sm"
              onPress={onCancelResubmit}
            />
          ) : null}
        </HStack>

        <VStack gap="xs">
          <HStack justify="between" align="center">
            <Text variant="secondary" className="font-semibold">
              Liên kết Portfolio (1–3 URL) *
            </Text>
            <Text
              variant="caption"
              tone={totalUrlChars > MAX_EXPERT_PORTFOLIO_TOTAL_CHARS ? 'danger' : 'muted'}
            >
              {totalUrlChars} / {MAX_EXPERT_PORTFOLIO_TOTAL_CHARS} ký tự
            </Text>
          </HStack>

          {PORTFOLIO_SLOT_KEYS.slice(0, portfolioUrls.length).map((slotKey, index) => (
            <HStack key={slotKey} gap="xs" align="end">
              <VStack gap="none" className="flex-1 min-w-0">
                <Input
                  testID={`expert.upgrade.portfolio.${index}`}
                  placeholder="VD: https://filmlink.vn/portfolio/minhkhoi"
                  value={portfolioUrls[index] ?? ''}
                  onChangeText={(nextValue) => onChangeUrl(index, nextValue)}
                  keyboardType="url"
                  autoCapitalize="none"
                />
              </VStack>
              {portfolioUrls.length > 1 ? (
                <Button
                  testID={`expert.upgrade.remove-url.${index}`}
                  label="Xóa"
                  variant="ghost"
                  size="sm"
                  onPress={() => onRemoveUrl(index)}
                />
              ) : null}
            </HStack>
          ))}

          {portfolioUrls.length < MAX_EXPERT_PORTFOLIO_URLS ? (
            <Button
              testID="expert.upgrade.add-url"
              label="+ Thêm link portfolio"
              variant="outline"
              size="sm"
              onPress={onAddUrl}
            />
          ) : null}

          {portfolioError ? (
            <Alert testID="expert.upgrade.portfolio-error" tone="danger" message={portfolioError} />
          ) : null}
        </VStack>

        <Input
          testID="expert.upgrade.experience"
          label="Kinh nghiệm thực tế"
          required
          helperText={`Từ 50 đến ${MAX_EXPERT_EXPERIENCE_CHARS} ký tự (${experience.trim().length}/${MAX_EXPERT_EXPERIENCE_CHARS})`}
          placeholder="VD: Hơn 6 năm chụp phim 135/120, tự tráng C-41/BW và rọi ảnh tại phòng tối cá nhân"
          value={experience}
          onChangeText={onChangeExperience}
          multiline
          error={experienceError}
        />

        {submitNotice ? (
          <Alert testID="expert.upgrade.error" tone="warning" message={submitNotice} />
        ) : null}

        <Button
          testID="expert.upgrade.submit"
          label={isResubmitMode ? 'Gửi lại hồ sơ thẩm định' : 'Nộp hồ sơ thẩm định'}
          variant="primary"
          loading={submitting}
          onPress={onSubmit}
        />
      </VStack>
    </Card>
  );
}

export function AlreadyExpertCard({ onOpenStudio }: { readonly onOpenStudio: () => void }) {
  return (
    <Card testID="expert.upgrade.already-expert" tone="elevated">
      <VStack gap="md">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="heading">Tài khoản đã là Chuyên gia</Text>
          <Badge label="ĐÃ KÍCH HOẠT" tone="success" />
        </HStack>
        <Text variant="secondary" tone="secondary">
          Tài khoản của bạn đã có quyền Chuyên gia Nhiếp ảnh. Bạn có thể mở Không gian Chuyên gia để
          viết và gửi bài vào Knowledge Base.
        </Text>
        <Button
          testID="expert.upgrade.open-studio"
          label="Mở Không gian Chuyên gia"
          variant="primary"
          onPress={onOpenStudio}
        />
      </VStack>
    </Card>
  );
}

export function ExpertUpgradeAuthCard() {
  return (
    <Card testID="expert.upgrade.auth-required" tone="elevated">
      <VStack gap="sm">
        <Alert
          testID="expert.upgrade.auth-alert"
          tone="info"
          message="Vui lòng đăng nhập tài khoản Photographer để nộp hoặc theo dõi hồ sơ nâng cấp Chuyên gia."
        />
        <Button
          testID="expert.upgrade.login"
          label="Đăng nhập ngay"
          variant="primary"
          onPress={() => router.push('/(auth)/login')}
        />
      </VStack>
    </Card>
  );
}
