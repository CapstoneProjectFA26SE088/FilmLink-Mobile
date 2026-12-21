import { router } from 'expo-router';
import { useState } from 'react';
import { authStore, type PrintOrderDraft, PrintOrderDraftSchema } from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  HStack,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildCreatePrintOrderPayload,
  buildQuotePrintOrderPayload,
  INITIAL_PRINT_ORDER_DRAFT,
  isPrintOrderDraftEmpty,
  mapNegativePreviewApiError,
  PRINT_NOTE_MAX_LENGTH,
  validatePrintOrderForm,
} from '../model/negative-preview';
import { usePrintOrderQueries } from '../queries/usePrintOrderQueries';
import {
  HandoverAddressFields,
  PrintLabSelectorCard,
  PrintQuantityAndOptionsCard,
  PrintQuoteSummaryCard,
  PrintSizeSelectorCard,
} from './PrintOrderSheetCards';

export type PrintOrderSheetSectionProps = {
  readonly sessionId: number;
  readonly onClose: () => void;
};

export function PrintOrderSheetSection({ sessionId, onClose }: PrintOrderSheetSectionProps) {
  const accountId = useStore(authStore, (state) => state.user?.id ?? null);
  const [printError, setPrintError] = useState<string | null>(null);

  const {
    draft,
    idempotencyKey,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    markSubmissionFailed,
    clearDraft,
  } = useDraftPersistence<PrintOrderDraft>({
    flowKey: 'print_order',
    accountId,
    schema: PrintOrderDraftSchema,
    initialDraft: INITIAL_PRINT_ORDER_DRAFT,
    isEmpty: isPrintOrderDraftEmpty,
  });

  const {
    labsQuery,
    printSizesQuery,
    labPricesQuery,
    quoteMutation,
    submitMutation,
    labs,
    priceTiers,
    supportedSizes,
  } = usePrintOrderQueries({ sessionId, filmLabId: draft.filmLabId });

  const patchDraft = (patch: Partial<PrintOrderDraft>) => {
    setPrintError(null);
    quoteMutation.reset();
    updateDraft((prev) => ({ ...prev, ...patch, sessionId }));
  };

  const handleQuote = async () => {
    const validation = validatePrintOrderForm(draft);
    if (validation) {
      setPrintError(validation);
      return;
    }
    setPrintError(null);
    try {
      await quoteMutation.mutateAsync(buildQuotePrintOrderPayload(draft));
    } catch (err) {
      setPrintError(mapNegativePreviewApiError(err));
    }
  };

  const handleSubmit = async () => {
    const validation = validatePrintOrderForm(draft);
    if (validation) {
      setPrintError(validation);
      return;
    }
    setPrintError(null);
    try {
      await submitMutation.mutateAsync(buildCreatePrintOrderPayload(draft, idempotencyKey));
      await clearDraft();
      router.push('/(tabs)/orders');
    } catch (err) {
      setPrintError(mapNegativePreviewApiError(err));
      await markSubmissionFailed(err);
    }
  };

  return (
    <VStack gap="md">
      <Card tone="brand">
        <HStack justify="between" align="center" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Badge label="Đặt in ảnh tại Lab" tone="brand" />
            <Text variant="heading">Thông số in ảnh dương bản</Text>
          </VStack>
          <Button
            testID="neg-preview.print-close"
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={onClose}
          />
        </HStack>
      </Card>

      <DraftRecoveryBanner
        testID="neg-preview.print.draft-recovery"
        visible={hasRecoverableDraft}
        pendingRetry={pendingRetry}
        lastErrorDetail={lastErrorDetail}
        lastSavedAt={lastSavedAt}
        onRestore={() => {
          setPrintError(null);
          void restoreDraft();
        }}
        onDiscard={() => {
          setPrintError(null);
          void clearDraft();
        }}
      />

      {printError ? (
        <Alert testID="neg-preview.print.error" tone="danger" message={printError} />
      ) : null}

      <PrintLabSelectorCard
        labs={labs}
        isLoading={labsQuery.isLoading}
        error={labsQuery.isError ? labsQuery.error : null}
        selectedLabId={draft.filmLabId}
        onSelectLab={(filmLabId) => patchDraft({ filmLabId, printSizeId: null })}
      />

      <PrintSizeSelectorCard
        supportedSizes={supportedSizes}
        priceTiers={priceTiers}
        isLoading={printSizesQuery.isLoading || labPricesQuery.isLoading}
        error={labPricesQuery.isError ? labPricesQuery.error : null}
        selectedLabId={draft.filmLabId}
        selectedSizeId={draft.printSizeId}
        quantity={draft.quantity}
        onSelectSize={(printSizeId) => patchDraft({ printSizeId })}
      />

      <PrintQuantityAndOptionsCard draft={draft} onUpdate={patchDraft} />

      <HandoverAddressFields draft={draft} onUpdate={patchDraft} />

      <Input
        testID="neg-preview.print-note"
        label="Ghi chú cho Phòng Lab (tùy chọn)"
        value={draft.note}
        onChangeText={(note) => patchDraft({ note: note.slice(0, PRINT_NOTE_MAX_LENGTH) })}
        placeholder="Ví dụ: In giấy lụa mờ, không bo viền trắng"
      />

      {quoteMutation.data ? <PrintQuoteSummaryCard quote={quoteMutation.data} /> : null}

      <VStack gap="xs">
        <Button
          testID="neg-preview.print-quote"
          label={quoteMutation.isPending ? 'Đang tính báo giá...' : 'Xem báo giá in'}
          variant="outline"
          loading={quoteMutation.isPending}
          disabled={quoteMutation.isPending || submitMutation.isPending}
          onPress={() => void handleQuote()}
        />
        <Button
          testID="neg-preview.print-submit"
          label={submitMutation.isPending ? 'Đang gửi đơn in...' : 'Đặt in tại Lab'}
          variant="primary"
          loading={submitMutation.isPending}
          disabled={submitMutation.isPending || quoteMutation.isPending}
          onPress={() => void handleSubmit()}
        />
      </VStack>
    </VStack>
  );
}
