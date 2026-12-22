import { useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { filmLinkApi, type PaymentReturnResponse, type SuggestedIntentChip } from '@/shared/api';
import { isFeatureEnabled } from '@/shared/config';
import { authStore, type NegativePreviewDraft, NegativePreviewDraftSchema } from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import {
  captureNegativeFromCamera,
  type MediaPickOutcome,
  pickNegativeFromLibrary,
  type RawRouteParam,
  removeDraftMediaFile,
  saveRemotePositiveToLibrary,
  useStore,
} from '@/shared/lib';
import { Alert, DraftRecoveryBanner, Screen, VStack } from '@/shared/ui';
import { VnpayCheckoutModal } from '@/shared/widgets';
import {
  INITIAL_NEGATIVE_PREVIEW_DRAFT,
  isNegativePreviewDraftEmpty,
  mapNegativePreviewApiError,
  type NegativeCompareMode,
  resolveInitialStep,
  validateIntentPrompt,
} from '../model/negative-preview';
import { useNegativePreviewQueries } from '../queries/useNegativePreviewQueries';
import {
  buildSourceDraftPatch,
  buildUploadRequestArgs,
  NegativePreviewAuthGate,
  NegativePreviewHeader,
  type NegativePreviewMode,
  NegativePreviewStatusBanners,
  NegativePreviewStepBody,
  parsePositiveParam,
  resolveVnpayOutcomeFeedback,
} from './NegativePreviewParts';

export type { NegativePreviewMode };

export type NegativePreviewScreenProps = {
  readonly mode?: NegativePreviewMode;
  readonly tabSwitcher?: ReactNode;
};

function NegativePreviewAuthenticatedBody() {
  const params = useLocalSearchParams<{
    scanFileId?: RawRouteParam;
    sessionId?: RawRouteParam;
  }>();
  const user = useStore(authStore, (state) => state.user);

  const [routeScanFileId, setRouteScanFileId] = useState<number | null>(() =>
    parsePositiveParam(params.scanFileId),
  );
  const [routeSessionId, setRouteSessionId] = useState<number | null>(() =>
    parsePositiveParam(params.sessionId),
  );
  const [pickedBlob, setPickedBlob] = useState<Blob | undefined>(undefined);
  const [compareMode, setCompareMode] = useState<NegativeCompareMode>('positive');
  const [printOpen, setPrintOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [selectedArchiveRollId, setSelectedArchiveRollId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [vnpayCheckoutUrl, setVnpayCheckoutUrl] = useState<string | null>(null);

  const draftState = useDraftPersistence<NegativePreviewDraft>({
    flowKey: 'negative_preview',
    accountId: user?.id ?? null,
    schema: NegativePreviewDraftSchema,
    initialDraft: INITIAL_NEGATIVE_PREVIEW_DRAFT,
    isEmpty: isNegativePreviewDraftEmpty,
  });
  const { draft, updateDraft, restoreDraft, markSubmissionFailed, clearDraft } = draftState;

  const activeSessionId = draft.sessionId ?? routeSessionId;
  const activeScanFileId = draft.scanFileId ?? routeScanFileId;

  const {
    sessionQuery,
    sessionsListQuery,
    archiveListQuery,
    archiveDetailQuery,
    createSessionMutation,
    generateMutation,
    unlockMutation,
    downloadMutation,
  } = useNegativePreviewQueries({
    activeSessionId,
    historyOpen,
    archiveOpen,
    selectedArchiveRollId,
  });

  const currentSession = sessionQuery.data;
  const currentStep = resolveInitialStep(currentSession, printOpen);

  const resetSourceSelection = () => {
    setActionError(null);
    setNoticeMessage(null);
    setRouteScanFileId(null);
    setRouteSessionId(null);
    removeDraftMediaFile(draft.localFileUri);
  };

  const applyPickOutcome = (outcome: MediaPickOutcome) => {
    if (outcome.kind === 'cancelled') {
      return;
    }
    if (outcome.kind === 'denied' || outcome.kind === 'invalid') {
      setActionError(outcome.message);
      return;
    }
    resetSourceSelection();
    setPickedBlob(outcome.asset.blob);
    updateDraft((prev) => ({
      ...prev,
      ...buildSourceDraftPatch('uploaded', outcome.asset),
    }));
  };

  const handleSelectScanFile = (scanFileId: number) => {
    resetSourceSelection();
    setPickedBlob(undefined);
    updateDraft((prev) => ({ ...prev, ...buildSourceDraftPatch('archive', { scanFileId }) }));
  };

  const handleClearSource = () => {
    resetSourceSelection();
    setPickedBlob(undefined);
    updateDraft((prev) => ({ ...prev, ...buildSourceDraftPatch('clear') }));
  };

  const handleAnalyzeSource = async () => {
    setActionError(null);
    setNoticeMessage(null);
    const requestArgs = buildUploadRequestArgs(draft, activeScanFileId, pickedBlob);
    if (!requestArgs.payload) {
      setActionError(requestArgs.error ?? 'Không thể chuẩn bị ảnh âm bản.');
      return;
    }
    try {
      const created = await createSessionMutation.mutateAsync(requestArgs.payload);
      updateDraft((prev) => ({ ...prev, sessionId: created.id }));
    } catch (err) {
      setActionError(mapNegativePreviewApiError(err));
      await markSubmissionFailed(err);
    }
  };

  const handleSelectChip = (chip: SuggestedIntentChip) => {
    setActionError(null);
    updateDraft((prev) => ({
      ...prev,
      intentPrompt: chip.promptText,
      selectedStyleCode: chip.code,
    }));
  };

  const handleGenerate = async () => {
    if (!currentSession) {
      return;
    }
    const validation = validateIntentPrompt(draft.intentPrompt);
    if (validation) {
      setActionError(validation);
      return;
    }
    setActionError(null);
    setNoticeMessage(null);
    try {
      await generateMutation.mutateAsync({
        sessionId: currentSession.id,
        payload: {
          intentPrompt: draft.intentPrompt.trim(),
          ...(draft.selectedStyleCode ? { styleCode: draft.selectedStyleCode } : {}),
        },
      });
      setCompareMode('positive');
      updateDraft((prev) => ({ ...prev, intentPrompt: '', selectedStyleCode: null }));
    } catch (err) {
      setActionError(mapNegativePreviewApiError(err));
      await markSubmissionFailed(err);
    }
  };

  const handleUnlockDownload = async () => {
    if (!currentSession) {
      return;
    }
    setActionError(null);
    setNoticeMessage(null);
    const useFreeQuota = (currentSession.remainingDailyFreeQuota ?? 0) > 0;
    try {
      const result = await unlockMutation.mutateAsync({
        sessionId: currentSession.id,
        payload: { useFreeQuota, locale: 'vn' },
      });
      if (result.unlocked) {
        await sessionQuery.refetch();
        setNoticeMessage('Đã mở khóa tải ảnh dương bản độ phân giải cao.');
        return;
      }
      if (result.paymentUrl) {
        setVnpayCheckoutUrl(result.paymentUrl);
      }
    } catch (err) {
      setActionError(mapNegativePreviewApiError(err));
    }
  };

  const handleVnpayCompleted = (paymentResult: PaymentReturnResponse) => {
    const outcome = resolveVnpayOutcomeFeedback(paymentResult);
    setActionError(outcome.error);
    setNoticeMessage(outcome.notice);
  };

  const handleDownloadHighRes = async () => {
    if (!currentSession) {
      return;
    }
    setActionError(null);
    setNoticeMessage(null);
    try {
      const downloadInfo = await downloadMutation.mutateAsync(currentSession.id);
      const saveOutcome = await saveRemotePositiveToLibrary(
        downloadInfo.downloadUrl,
        `filmlink-${currentSession.sessionCode}.jpg`,
      );
      if (saveOutcome.kind === 'saved') {
        setNoticeMessage('Đã lưu ảnh dương bản độ phân giải cao vào Thư viện ảnh.');
      } else if (saveOutcome.kind === 'opened-browser') {
        setNoticeMessage('Đã mở liên kết tải ảnh dương bản độ phân giải cao trên trình duyệt.');
      } else {
        setActionError(saveOutcome.message);
      }
    } catch (err) {
      setActionError(mapNegativePreviewApiError(err));
    }
  };

  const handleNewSession = () => {
    resetSourceSelection();
    setPrintOpen(false);
    setPickedBlob(undefined);
    createSessionMutation.reset();
    generateMutation.reset();
    void clearDraft();
  };

  const displayedError =
    actionError ?? (sessionQuery.isError ? mapNegativePreviewApiError(sessionQuery.error) : null);

  return (
    <VStack gap="md">
      <DraftRecoveryBanner
        testID="neg-preview.draft-recovery"
        visible={draftState.hasRecoverableDraft}
        pendingRetry={draftState.pendingRetry}
        lastErrorDetail={draftState.lastErrorDetail}
        lastSavedAt={draftState.lastSavedAt}
        onRestore={() => {
          setActionError(null);
          setRouteScanFileId(null);
          setRouteSessionId(null);
          void restoreDraft();
        }}
        onDiscard={handleNewSession}
      />
      <NegativePreviewStatusBanners
        displayedError={displayedError}
        noticeMessage={noticeMessage}
        isLoadingSession={sessionQuery.isLoading}
        activeSessionId={activeSessionId}
      />
      <NegativePreviewStepBody
        currentStep={currentStep}
        currentSession={currentSession}
        draft={draft}
        activeScanFileId={activeScanFileId}
        pickedBlobPresent={pickedBlob !== undefined}
        compareMode={compareMode}
        isCreatingSession={createSessionMutation.isPending}
        isGenerating={generateMutation.isPending}
        isRefreshing={sessionQuery.isFetching}
        isUnlocking={unlockMutation.isPending}
        isDownloading={downloadMutation.isPending}
        sessions={sessionsListQuery.data?.content ?? []}
        sessionsLoading={sessionsListQuery.isLoading}
        sessionsError={
          sessionsListQuery.isError ? mapNegativePreviewApiError(sessionsListQuery.error) : null
        }
        archiveRolls={archiveListQuery.data?.content ?? []}
        archiveLoading={archiveListQuery.isLoading}
        archiveError={
          archiveListQuery.isError ? mapNegativePreviewApiError(archiveListQuery.error) : null
        }
        selectedArchiveRollId={selectedArchiveRollId}
        archiveRollDetail={archiveDetailQuery.data}
        archiveDetailLoading={archiveDetailQuery.isLoading}
        onPickCamera={() => void captureNegativeFromCamera().then(applyPickOutcome)}
        onPickLibrary={() => void pickNegativeFromLibrary().then(applyPickOutcome)}
        onSelectScanFile={handleSelectScanFile}
        onClearSource={handleClearSource}
        onAnalyze={() => void handleAnalyzeSource()}
        onSelectHistorySession={(selectedId) => {
          setActionError(null);
          setNoticeMessage(null);
          setHistoryOpen(false);
          updateDraft((prev) => ({ ...prev, sessionId: selectedId }));
        }}
        onToggleHistory={setHistoryOpen}
        onSelectArchiveRoll={setSelectedArchiveRollId}
        onToggleArchive={setArchiveOpen}
        onChangePrompt={(intentPrompt) => {
          setActionError(null);
          updateDraft((prev) => ({ ...prev, intentPrompt, selectedStyleCode: null }));
        }}
        onSelectChip={handleSelectChip}
        onGenerate={() => void handleGenerate()}
        onNewSession={handleNewSession}
        onChangeCompareMode={setCompareMode}
        onRefreshSession={() => void sessionQuery.refetch()}
        onUnlockDownload={() => void handleUnlockDownload()}
        onCheckUnlock={() => void sessionQuery.refetch()}
        onDownloadHighRes={() => void handleDownloadHighRes()}
        onOpenPrint={() => {
          setActionError(null);
          setPrintOpen(true);
        }}
        onClosePrint={() => setPrintOpen(false)}
      />
      <VnpayCheckoutModal
        visible={vnpayCheckoutUrl !== null}
        paymentUrl={vnpayCheckoutUrl}
        title="Mở khóa ảnh dương bản qua VNPay"
        onVerifyReturn={(queryParams) => filmLinkApi.verifyVnpayReturn(queryParams)}
        onRefreshStatus={async () => {
          await sessionQuery.refetch();
        }}
        onCompleted={handleVnpayCompleted}
        onClose={() => setVnpayCheckoutUrl(null)}
      />
    </VStack>
  );
}

export function NegativePreviewScreen({
  mode = 'modal',
  tabSwitcher,
}: NegativePreviewScreenProps = {}) {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const featureEnabled = isFeatureEnabled('negativePreviewEntry');

  return (
    <Screen testID="neg-preview.screen" scroll edges={mode === 'modal' ? 'all' : 'top'}>
      <VStack gap="md" className="w-full max-w-lg self-center">
        <NegativePreviewHeader mode={mode} />
        {tabSwitcher}
        {!featureEnabled ? (
          <Alert
            testID="neg-preview.disabled"
            tone="info"
            message="Tính năng Xem thử Dương bản AI đang được bảo trì và tạm tắt trong khi hoàn thiện tích hợp máy chủ."
          />
        ) : isAuthenticated ? (
          <NegativePreviewAuthenticatedBody />
        ) : (
          <NegativePreviewAuthGate />
        )}
      </VStack>
    </Screen>
  );
}
