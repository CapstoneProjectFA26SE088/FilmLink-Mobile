import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  decodeAccessTokenClaims,
  type ExpertApplicationResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type SubmitExpertApplicationRequest,
  sessionManager,
} from '@/shared/api';
import {
  authStore,
  type ExpertUpgradeDraft,
  ExpertUpgradeDraftSchema,
  MAX_EXPERT_EXPERIENCE_CHARS,
  MAX_EXPERT_PORTFOLIO_TOTAL_CHARS,
  MAX_EXPERT_PORTFOLIO_URLS,
  Role,
  setAuthUser,
} from '@/shared/domain';
import { accountResponseToUser, useDraftPersistence, useRefreshOnFocus } from '@/shared/hooks';
import {
  formatDateTimeVn,
  normalizeProblemDetail,
  openSafeExternalUrl,
  useStore,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  HStack,
  Input,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import {
  classifyExpertApplicationError,
  computePortfolioTotalChars,
  extractDraftPortfolioUrls,
  getExpertApplicationStatusMeta,
  shouldShowUpgradeForm,
  validateExpertApplicationDraft,
} from '../model/expert';

const PORTFOLIO_SLOT_KEYS = ['slot-first', 'slot-second', 'slot-third'] as const;

const INITIAL_EXPERT_UPGRADE_DRAFT: ExpertUpgradeDraft = {
  specialization: '',
  experience: '',
  portfolioUrls: [''],
};

function isExpertUpgradeDraftEmpty(draft: ExpertUpgradeDraft): boolean {
  const urls = extractDraftPortfolioUrls(draft);
  return draft.experience.trim().length === 0 && urls.every((url) => url.trim().length === 0);
}

function ExpertPrivilegesCard() {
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

function ExpertApplicationStatusCard({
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

function ExpertUpgradeFormCard({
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

function ExpertUpgradeAuthCard() {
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

function AuthenticatedUpgradeBody({
  userId,
  userRole,
}: {
  readonly userId: string;
  readonly userRole: Role;
}) {
  const queryClient = useQueryClient();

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
    accountId: userId,
    schema: ExpertUpgradeDraftSchema,
    initialDraft: INITIAL_EXPERT_UPGRADE_DRAFT,
    isEmpty: isExpertUpgradeDraftEmpty,
  });

  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [experienceError, setExperienceError] = useState<string | null>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [refreshBusy, setRefreshBusy] = useState(false);

  const applicationQuery = useQuery({
    queryKey: filmLinkQueryKeys.expert.myApplication(),
    queryFn: async () => {
      try {
        return await filmLinkApi.fetchMyExpertApplication();
      } catch (err) {
        if (normalizeProblemDetail(err).status === 404) {
          return null;
        }
        throw err;
      }
    },
  });

  const application = applicationQuery.data ?? null;

  const accountQuery = useQuery({
    queryKey: filmLinkQueryKeys.accounts.me(),
    queryFn: () => filmLinkApi.getMyAccount(),
    enabled: application?.status === 'APPROVED',
  });

  useRefreshOnFocus(() => {
    void applicationQuery.refetch();
  });

  const submitMutation = useMutation({
    mutationFn: (payload: SubmitExpertApplicationRequest) =>
      filmLinkApi.submitExpertApplication(payload),
    onSuccess: (created) => {
      setPortfolioError(null);
      setExperienceError(null);
      setSubmitNotice(null);
      setIsResubmitting(false);
      queryClient.setQueryData(filmLinkQueryKeys.expert.myApplication(), created);
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.expert.myApplication() });
      void clearDraft();
    },
    onError: (err) => {
      const classified = classifyExpertApplicationError(err);
      setPortfolioError(classified.fieldErrors.portfolio ?? null);
      setExperienceError(classified.fieldErrors.experience ?? null);
      setSubmitNotice(classified.message);
      if (classified.refreshApplication) {
        void applicationQuery.refetch();
      }
      if (classified.refreshAccount) {
        void accountQuery.refetch();
      }
    },
  });

  if (applicationQuery.isLoading) {
    return (
      <Card testID="expert.upgrade.loading">
        <Text variant="secondary" tone="muted">
          Đang tải trạng thái hồ sơ nâng cấp...
        </Text>
      </Card>
    );
  }

  if (applicationQuery.isError) {
    return (
      <Card testID="expert.upgrade.load-error">
        <VStack gap="sm">
          <Alert
            testID="expert.upgrade.load-error.alert"
            tone="danger"
            message="Không thể tải trạng thái hồ sơ nâng cấp. Vui lòng thử lại."
          />
          <Button
            testID="expert.upgrade.retry"
            label="Thử lại"
            variant="outline"
            size="sm"
            onPress={() => void applicationQuery.refetch()}
          />
        </VStack>
      </Card>
    );
  }

  const portfolioUrls = extractDraftPortfolioUrls(draft);
  const showForm = shouldShowUpgradeForm({
    hasApplication: application !== null,
    status: application?.status ?? null,
    isResubmitting,
  });

  const resolvedRole = accountQuery.data?.role ?? userRole;
  const roleIsSynced = resolvedRole === Role.PHOTOGRAPHY_EXPERT || resolvedRole === Role.ADMIN;
  const sessionAccessToken = sessionManager.getSession()?.accessToken;
  const tokenClaims = sessionAccessToken ? decodeAccessTokenClaims(sessionAccessToken) : null;
  const tokenNeedsRefresh =
    tokenClaims?.role !== Role.PHOTOGRAPHY_EXPERT && tokenClaims?.role !== Role.ADMIN;

  const syncAccountToStore = async () => {
    try {
      const account = await filmLinkApi.getMyAccount();
      queryClient.setQueryData(filmLinkQueryKeys.accounts.me(), account);
      setAuthUser(accountResponseToUser(account));
    } catch {
      if (accountQuery.data) {
        setAuthUser(accountResponseToUser(accountQuery.data));
      }
    }
  };

  const handleRefreshRole = async () => {
    setRefreshBusy(true);
    try {
      await sessionManager.refreshAccessToken();
      await syncAccountToStore();
    } finally {
      setRefreshBusy(false);
    }
  };

  const handleOpenStudio = async () => {
    if (accountQuery.data && userRole !== accountQuery.data.role) {
      setAuthUser(accountResponseToUser(accountQuery.data));
    } else if (!roleIsSynced) {
      await syncAccountToStore();
    }
    router.push('/(tabs)/expert');
  };

  const handleResubmitStart = () => {
    if (!application) {
      return;
    }
    setPortfolioError(null);
    setExperienceError(null);
    setSubmitNotice(null);
    updateDraft({
      specialization: '',
      experience: application.experienceSummary,
      portfolioUrls: application.portfolioUrls.length > 0 ? [...application.portfolioUrls] : [''],
    });
    setIsResubmitting(true);
  };

  const handleSubmit = () => {
    const validation = validateExpertApplicationDraft({
      portfolioUrls,
      experience: draft.experience,
    });
    setPortfolioError(validation.portfolioError);
    setExperienceError(validation.experienceError);
    if (validation.portfolioError || validation.experienceError) {
      setSubmitNotice(null);
      return;
    }
    setSubmitNotice(null);
    submitMutation.mutate({
      portfolioUrls: [...validation.cleanedUrls],
      experienceSummary: validation.trimmedExperience,
    });
  };

  return (
    <>
      {application && !isResubmitting ? (
        <ExpertApplicationStatusCard
          application={application}
          roleIsSynced={roleIsSynced}
          tokenNeedsRefresh={tokenNeedsRefresh}
          refreshBusy={refreshBusy}
          onResubmit={handleResubmitStart}
          onRefreshRole={() => void handleRefreshRole()}
          onOpenStudio={() => void handleOpenStudio()}
        />
      ) : null}

      {showForm ? (
        <>
          <DraftRecoveryBanner
            testID="expert.upgrade.draft-recovery"
            visible={hasRecoverableDraft && !isResubmitting}
            pendingRetry={pendingRetry}
            lastErrorDetail={lastErrorDetail}
            lastSavedAt={lastSavedAt}
            onRestore={() => {
              setPortfolioError(null);
              setExperienceError(null);
              setSubmitNotice(null);
              void restoreDraft();
            }}
            onDiscard={() => {
              setPortfolioError(null);
              setExperienceError(null);
              setSubmitNotice(null);
              void clearDraft();
            }}
          />

          <ExpertUpgradeFormCard
            portfolioUrls={portfolioUrls}
            experience={draft.experience}
            portfolioError={portfolioError}
            experienceError={experienceError}
            submitNotice={submitNotice}
            submitting={submitMutation.isPending}
            isResubmitMode={isResubmitting}
            onChangeUrl={(index, nextValue) => {
              setPortfolioError(null);
              const nextUrls = portfolioUrls.map((item, idx) => (idx === index ? nextValue : item));
              updateDraft((prev) => ({ ...prev, portfolioUrls: nextUrls }));
            }}
            onAddUrl={() => {
              if (portfolioUrls.length < MAX_EXPERT_PORTFOLIO_URLS) {
                updateDraft((prev) => ({ ...prev, portfolioUrls: [...portfolioUrls, ''] }));
              }
            }}
            onRemoveUrl={(index) => {
              if (portfolioUrls.length > 1) {
                const nextUrls = portfolioUrls.filter((_, idx) => idx !== index);
                updateDraft((prev) => ({ ...prev, portfolioUrls: nextUrls }));
              }
            }}
            onChangeExperience={(experience) => {
              setExperienceError(null);
              setSubmitNotice(null);
              updateDraft((prev) => ({ ...prev, experience }));
            }}
            onSubmit={handleSubmit}
            onCancelResubmit={() => {
              setIsResubmitting(false);
              setSubmitNotice(null);
            }}
          />
        </>
      ) : null}
    </>
  );
}

export function ExpertUpgradeScreen() {
  const user = useStore(authStore, (state) => state.user);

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

        <ExpertPrivilegesCard />

        {user ? (
          <AuthenticatedUpgradeBody userId={user.id} userRole={user.role} />
        ) : (
          <ExpertUpgradeAuthCard />
        )}
      </VStack>
    </Screen>
  );
}
