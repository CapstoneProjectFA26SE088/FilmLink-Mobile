import { router } from 'expo-router';
import { useState } from 'react';
import { decodeAccessTokenClaims, sessionManager } from '@/shared/api';
import {
  authStore,
  type ExpertUpgradeDraft,
  ExpertUpgradeDraftSchema,
  MAX_EXPERT_PORTFOLIO_URLS,
  Role,
  setAuthUser,
} from '@/shared/domain';
import { accountResponseToUser, useDraftPersistence, useRefreshOnFocus } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  DraftRecoveryBanner,
  HStack,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import {
  extractDraftPortfolioUrls,
  shouldShowUpgradeForm,
  validateExpertApplicationDraft,
} from '../model/expert';
import { useExpertApplicationQueries } from '../queries/useExpertApplicationQueries';
import {
  AlreadyExpertCard,
  ExpertApplicationStatusCard,
  ExpertPrivilegesCard,
  ExpertUpgradeAuthCard,
  ExpertUpgradeFormCard,
} from './ExpertUpgradeSections';

const INITIAL_EXPERT_UPGRADE_DRAFT: ExpertUpgradeDraft = {
  specialization: '',
  experience: '',
  portfolioUrls: [''],
};

function isExpertUpgradeDraftEmpty(draft: ExpertUpgradeDraft): boolean {
  const urls = extractDraftPortfolioUrls(draft);
  return draft.experience.trim().length === 0 && urls.every((url) => url.trim().length === 0);
}

function AuthenticatedUpgradeBody({
  userId,
  userRole,
}: {
  readonly userId: string;
  readonly userRole: Role;
}) {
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

  const {
    applicationQuery,
    application,
    accountQuery,
    submitMutation,
    syncAccountToStore,
    refreshRoleAndAccount,
  } = useExpertApplicationQueries({
    onSubmitSuccess: () => {
      setPortfolioError(null);
      setExperienceError(null);
      setSubmitNotice(null);
      setIsResubmitting(false);
      void clearDraft();
    },
    onSubmitError: (classified) => {
      setPortfolioError(classified.fieldErrors.portfolio ?? null);
      setExperienceError(classified.fieldErrors.experience ?? null);
      setSubmitNotice(classified.message);
    },
  });

  useRefreshOnFocus(() => {
    void applicationQuery.refetch();
  });

  if (applicationQuery.isPending || (applicationQuery.isFetching && !applicationQuery.isFetched)) {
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

  const handleRefreshRole = async () => {
    setRefreshBusy(true);
    try {
      await refreshRoleAndAccount();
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
  const isAlreadyExpert =
    user !== null && (user.role === Role.PHOTOGRAPHY_EXPERT || user.role === Role.ADMIN);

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

        {!user ? (
          <ExpertUpgradeAuthCard />
        ) : isAlreadyExpert ? (
          <AlreadyExpertCard onOpenStudio={() => router.push('/(tabs)/expert')} />
        ) : (
          <AuthenticatedUpgradeBody userId={user.id} userRole={user.role} />
        )}
      </VStack>
    </Screen>
  );
}
