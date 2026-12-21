import { router } from 'expo-router';
import { Platform } from 'react-native';
import type {
  CreateNegativePreviewSessionData,
  MultipartFile,
  NegativePreviewSessionResponse,
  PaymentReturnResponse,
  SuggestedIntentChip,
} from '@/shared/api';
import type { NegativePreviewDraft } from '@/shared/domain';
import {
  describeVnpayResponseCode,
  firstRouteParam,
  formatVnd,
  type RawRouteParam,
} from '@/shared/lib';
import { Alert, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import type { NegativeCompareMode, resolveInitialStep } from '../model/negative-preview';
import { IntentPromptStep } from './IntentPromptStep';
import { NegativeSourceStep } from './NegativeSourceStep';
import { PreviewResultStep } from './PreviewResultStep';
import { PrintOrderSheetSection } from './PrintOrderSheetSection';

export type NegativePreviewMode = 'modal' | 'tab';

export function resolveVnpayOutcomeFeedback(paymentResult: PaymentReturnResponse): {
  readonly notice: string | null;
  readonly error: string | null;
} {
  const isSuccess = paymentResult.success || paymentResult.responseCode === '00';
  const txnSuffix = paymentResult.transactionCode
    ? ` · Mã GD: ${paymentResult.transactionCode}`
    : '';
  const amountSuffix =
    paymentResult.amountVnd !== null ? ` · ${formatVnd(paymentResult.amountVnd)}` : '';
  if (isSuccess) {
    return {
      error: null,
      notice: `Thanh toán VNPay thành công${txnSuffix}${amountSuffix}. Đang đồng bộ quyền tải ảnh gốc.`,
    };
  }
  return {
    notice: null,
    error: paymentResult.message?.trim() || describeVnpayResponseCode(paymentResult.responseCode),
  };
}

export function buildSourceDraftPatch(
  kind: 'uploaded' | 'archive' | 'clear',
  payload?: {
    readonly scanFileId?: number;
    readonly uri?: string;
    readonly name?: string;
    readonly mimeType?: NegativePreviewDraft['localFileMimeType'];
    readonly sizeBytes?: number | null;
  },
): Partial<NegativePreviewDraft> {
  if (kind === 'uploaded' && payload) {
    return {
      sessionId: null,
      sourceType: 'UPLOADED_NEGATIVE',
      scanFileId: null,
      localFileUri: payload.uri ?? null,
      localFileName: payload.name ?? null,
      localFileMimeType: payload.mimeType ?? null,
      localFileSizeBytes: payload.sizeBytes ?? null,
    };
  }
  if (kind === 'archive' && payload?.scanFileId !== undefined) {
    return {
      sessionId: null,
      sourceType: 'ARCHIVE_SCAN_FILE',
      scanFileId: payload.scanFileId,
      localFileUri: null,
      localFileName: null,
      localFileMimeType: null,
      localFileSizeBytes: null,
    };
  }
  return {
    sessionId: null,
    sourceType: 'UPLOADED_NEGATIVE',
    scanFileId: null,
    localFileUri: null,
    localFileName: null,
    localFileMimeType: null,
    localFileSizeBytes: null,
  };
}

export function parsePositiveParam(raw: RawRouteParam): number | null {
  const value = firstRouteParam(raw);
  if (!value) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function buildUploadRequestArgs(
  draft: NegativePreviewDraft,
  activeScanFileId: number | null,
  pickedBlob: Blob | undefined,
): {
  readonly error?: string;
  readonly payload?: {
    readonly data: CreateNegativePreviewSessionData;
    readonly file?: MultipartFile;
  };
} {
  if (activeScanFileId !== null) {
    return {
      payload: {
        data: { sourceType: 'ARCHIVE_SCAN_FILE', scanFileId: activeScanFileId },
      },
    };
  }
  if (!draft.localFileUri || !draft.localFileMimeType) {
    return { error: 'Vui lòng chọn hoặc chụp ảnh âm bản trước khi phân tích.' };
  }
  if (Platform.OS === 'web' && !pickedBlob) {
    return {
      error:
        'Trình duyệt không còn giữ dữ liệu ảnh tạm sau khi tải lại trang. Vui lòng chọn lại ảnh âm bản.',
    };
  }
  return {
    payload: {
      data: { sourceType: 'UPLOADED_NEGATIVE' },
      file: {
        field: 'file',
        uri: draft.localFileUri,
        name: draft.localFileName ?? 'negative.jpg',
        type: draft.localFileMimeType,
        ...(pickedBlob ? { blob: pickedBlob } : {}),
      },
    },
  };
}

export function NegativePreviewAuthGate() {
  return (
    <VStack gap="sm">
      <Alert
        testID="neg-preview.auth-required"
        tone="info"
        message="Đăng nhập tài khoản FilmLink để chụp âm bản, xem thử dương bản AI và đặt in tại Phòng Lab."
      />
      <Button
        testID="neg-preview.login"
        label="Đăng nhập để tiếp tục"
        variant="primary"
        onPress={() => router.push('/(auth)/login')}
      />
    </VStack>
  );
}

export function NegativePreviewHeader({ mode }: { readonly mode: NegativePreviewMode }) {
  return (
    <HStack justify="between" align="center" gap="xs" className="pt-2">
      <VStack gap="none" className="flex-1 min-w-0">
        <Text variant="title">Xem thử Dương bản AI</Text>
        <Text variant="caption" tone="muted">
          Chuyển âm bản theo mô tả tự nhiên & đặt in Lab
        </Text>
      </VStack>
      {mode === 'modal' ? (
        <Button
          testID="neg-preview.close"
          label="Đóng"
          variant="ghost"
          size="sm"
          onPress={() => router.back()}
        />
      ) : null}
    </HStack>
  );
}

export function NegativePreviewStatusBanners({
  displayedError,
  noticeMessage,
  isLoadingSession,
  activeSessionId,
}: {
  readonly displayedError: string | null;
  readonly noticeMessage: string | null;
  readonly isLoadingSession: boolean;
  readonly activeSessionId: number | null;
}) {
  return (
    <>
      {displayedError ? (
        <Alert testID="neg-preview.error" tone="danger" message={displayedError} />
      ) : null}
      {noticeMessage ? (
        <Alert testID="neg-preview.notice" tone="info" message={noticeMessage} />
      ) : null}
      {activeSessionId !== null && isLoadingSession ? (
        <Card tone="muted">
          <Text variant="secondary" tone="muted">
            Đang tải phiên xem thử dương bản #{activeSessionId}...
          </Text>
        </Card>
      ) : null}
    </>
  );
}

export function NegativePreviewStepBody({
  currentStep,
  currentSession,
  draft,
  activeScanFileId,
  pickedBlobPresent,
  compareMode,
  isCreatingSession,
  isGenerating,
  isRefreshing,
  isUnlocking,
  isDownloading,
  sessions,
  sessionsLoading,
  sessionsError,
  archiveRolls,
  archiveLoading,
  archiveError,
  selectedArchiveRollId,
  archiveRollDetail,
  archiveDetailLoading,
  onPickCamera,
  onPickLibrary,
  onSelectScanFile,
  onClearSource,
  onAnalyze,
  onSelectHistorySession,
  onToggleHistory,
  onSelectArchiveRoll,
  onToggleArchive,
  onChangePrompt,
  onSelectChip,
  onGenerate,
  onNewSession,
  onChangeCompareMode,
  onRefreshSession,
  onUnlockDownload,
  onCheckUnlock,
  onDownloadHighRes,
  onOpenPrint,
  onClosePrint,
}: {
  readonly currentStep: ReturnType<typeof resolveInitialStep>;
  readonly currentSession: NegativePreviewSessionResponse | undefined;
  readonly draft: NegativePreviewDraft;
  readonly activeScanFileId: number | null;
  readonly pickedBlobPresent: boolean;
  readonly compareMode: NegativeCompareMode;
  readonly isCreatingSession: boolean;
  readonly isGenerating: boolean;
  readonly isRefreshing: boolean;
  readonly isUnlocking: boolean;
  readonly isDownloading: boolean;
  readonly sessions: Parameters<typeof NegativeSourceStep>[0]['sessions'];
  readonly sessionsLoading: boolean;
  readonly sessionsError: string | null;
  readonly archiveRolls: Parameters<typeof NegativeSourceStep>[0]['archiveRolls'];
  readonly archiveLoading: boolean;
  readonly archiveError: string | null;
  readonly selectedArchiveRollId: number | null;
  readonly archiveRollDetail: Parameters<typeof NegativeSourceStep>[0]['archiveRollDetail'];
  readonly archiveDetailLoading: boolean;
  readonly onPickCamera: () => void;
  readonly onPickLibrary: () => void;
  readonly onSelectScanFile: (scanFileId: number) => void;
  readonly onClearSource: () => void;
  readonly onAnalyze: () => void;
  readonly onSelectHistorySession: (sessionId: number) => void;
  readonly onToggleHistory: (open: boolean) => void;
  readonly onSelectArchiveRoll: (rollId: number) => void;
  readonly onToggleArchive: (open: boolean) => void;
  readonly onChangePrompt: (prompt: string) => void;
  readonly onSelectChip: (chip: SuggestedIntentChip) => void;
  readonly onGenerate: () => void;
  readonly onNewSession: () => void;
  readonly onChangeCompareMode: (mode: NegativeCompareMode) => void;
  readonly onRefreshSession: () => void;
  readonly onUnlockDownload: () => void;
  readonly onCheckUnlock: () => void;
  readonly onDownloadHighRes: () => void;
  readonly onOpenPrint: () => void;
  readonly onClosePrint: () => void;
}) {
  if (currentStep === 'source') {
    return (
      <NegativeSourceStep
        draft={draft}
        activeScanFileId={activeScanFileId}
        pickedBlobPresent={pickedBlobPresent}
        isSubmitting={isCreatingSession}
        onPickCamera={onPickCamera}
        onPickLibrary={onPickLibrary}
        onSelectScanFile={onSelectScanFile}
        onClearSource={onClearSource}
        onAnalyze={onAnalyze}
        onSelectHistorySession={onSelectHistorySession}
        sessions={sessions}
        sessionsLoading={sessionsLoading}
        sessionsError={sessionsError}
        onToggleHistory={onToggleHistory}
        archiveRolls={archiveRolls}
        archiveLoading={archiveLoading}
        archiveError={archiveError}
        selectedArchiveRollId={selectedArchiveRollId}
        onSelectArchiveRoll={onSelectArchiveRoll}
        archiveRollDetail={archiveRollDetail}
        archiveDetailLoading={archiveDetailLoading}
        onToggleArchive={onToggleArchive}
      />
    );
  }
  if (!currentSession) {
    return null;
  }
  if (currentStep === 'intent') {
    return (
      <IntentPromptStep
        session={currentSession}
        localFileUri={draft.localFileUri}
        intentPrompt={draft.intentPrompt}
        selectedStyleCode={draft.selectedStyleCode}
        isGenerating={isGenerating}
        onChangePrompt={onChangePrompt}
        onSelectChip={onSelectChip}
        onGenerate={onGenerate}
        onNewSession={onNewSession}
      />
    );
  }
  if (currentStep === 'preview') {
    return (
      <PreviewResultStep
        session={currentSession}
        localFileUri={draft.localFileUri}
        compareMode={compareMode}
        onChangeCompareMode={onChangeCompareMode}
        followUpPrompt={draft.intentPrompt}
        onChangeFollowUpPrompt={onChangePrompt}
        onSelectFollowUpChip={onSelectChip}
        onRegenerate={onGenerate}
        isRegenerating={isGenerating}
        onRefreshSession={onRefreshSession}
        isRefreshing={isRefreshing}
        onNewSession={onNewSession}
        onUnlockDownload={onUnlockDownload}
        isUnlocking={isUnlocking}
        onCheckUnlock={onCheckUnlock}
        onDownloadHighRes={onDownloadHighRes}
        isDownloading={isDownloading}
        onOpenPrint={onOpenPrint}
      />
    );
  }
  return <PrintOrderSheetSection sessionId={currentSession.id} onClose={onClosePrint} />;
}
