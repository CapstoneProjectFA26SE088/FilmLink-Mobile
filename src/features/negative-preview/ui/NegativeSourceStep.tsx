import { useState } from 'react';
import type {
  FilmArchiveRollResponse,
  FilmArchiveRollSummaryResponse,
  NegativePreviewSessionSummaryResponse,
} from '@/shared/api';
import type { NegativePreviewDraft } from '@/shared/domain';
import { Badge, Button, Card, Icon, Text, VStack } from '@/shared/ui';
import { ArchivePickerCard, SelectedSourceCard, SessionHistoryCard } from './NegativeSourceCards';

export type NegativeSourceStepProps = {
  readonly draft: NegativePreviewDraft;
  readonly activeScanFileId: number | null;
  readonly pickedBlobPresent: boolean;
  readonly isSubmitting: boolean;
  readonly onPickCamera: () => void;
  readonly onPickLibrary: () => void;
  readonly onSelectScanFile: (scanFileId: number) => void;
  readonly onClearSource: () => void;
  readonly onAnalyze: () => void;
  readonly onSelectHistorySession: (sessionId: number) => void;
  readonly sessions: readonly NegativePreviewSessionSummaryResponse[];
  readonly sessionsLoading: boolean;
  readonly sessionsError: string | null;
  readonly onToggleHistory: (open: boolean) => void;
  readonly archiveRolls: readonly FilmArchiveRollSummaryResponse[];
  readonly archiveLoading: boolean;
  readonly archiveError: string | null;
  readonly selectedArchiveRollId: number | null;
  readonly onSelectArchiveRoll: (archiveRollId: number) => void;
  readonly archiveRollDetail: FilmArchiveRollResponse | undefined;
  readonly archiveDetailLoading: boolean;
  readonly onToggleArchive: (open: boolean) => void;
};

export function NegativeSourceStep({
  draft,
  activeScanFileId,
  pickedBlobPresent,
  isSubmitting,
  onPickCamera,
  onPickLibrary,
  onSelectScanFile,
  onClearSource,
  onAnalyze,
  onSelectHistorySession,
  sessions,
  sessionsLoading,
  sessionsError,
  onToggleHistory,
  archiveRolls,
  archiveLoading,
  archiveError,
  selectedArchiveRollId,
  onSelectArchiveRoll,
  archiveRollDetail,
  archiveDetailLoading,
  onToggleArchive,
}: NegativeSourceStepProps) {
  const [showArchive, setShowArchive] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const handleToggleArchive = () => {
    const next = !showArchive;
    setShowArchive(next);
    onToggleArchive(next);
  };

  const handleToggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    onToggleHistory(next);
  };

  return (
    <VStack gap="md">
      <Card tone="brand">
        <VStack gap="sm">
          <Badge label="Bước 1 · Chọn ảnh âm bản" tone="brand" />
          <Text variant="heading">Chụp hoặc chọn ảnh phim âm bản</Text>
          <Text variant="secondary" tone="secondary">
            Hỗ trợ JPEG/PNG tối đa 10 MB từ máy ảnh, thư viện ảnh hoặc Lưu trữ số của bạn.
          </Text>
          <VStack gap="xs">
            <Button
              testID="neg-preview.pick-camera"
              label="Chụp ảnh âm bản"
              variant="primary"
              icon={<Icon name="camera-outline" size="sm" tone="inverse" />}
              disabled={isSubmitting}
              onPress={onPickCamera}
            />
            <Button
              testID="neg-preview.pick-library"
              label="Chọn từ Thư viện ảnh"
              variant="secondary"
              icon={<Icon name="images-outline" size="sm" tone="default" />}
              disabled={isSubmitting}
              onPress={onPickLibrary}
            />
            <Button
              testID="neg-preview.pick-archive"
              label={showArchive ? 'Ẩn Lưu trữ số' : 'Chọn từ Lưu trữ số'}
              variant="outline"
              icon={<Icon name="albums-outline" size="sm" tone="brand" />}
              disabled={isSubmitting}
              onPress={handleToggleArchive}
            />
          </VStack>
        </VStack>
      </Card>

      <SelectedSourceCard
        draft={draft}
        activeScanFileId={activeScanFileId}
        pickedBlobPresent={pickedBlobPresent}
        isSubmitting={isSubmitting}
        onClearSource={onClearSource}
        onAnalyze={onAnalyze}
      />

      {showArchive ? (
        <ArchivePickerCard
          archiveRolls={archiveRolls}
          archiveLoading={archiveLoading}
          archiveError={archiveError}
          selectedArchiveRollId={selectedArchiveRollId}
          onSelectArchiveRoll={onSelectArchiveRoll}
          archiveRollDetail={archiveRollDetail}
          archiveDetailLoading={archiveDetailLoading}
          onSelectScanFile={(scanFileId) => {
            setShowArchive(false);
            onSelectScanFile(scanFileId);
          }}
        />
      ) : null}

      <Button
        testID="neg-preview.history-toggle"
        label={showHistory ? 'Ẩn phiên gần đây' : 'Phiên gần đây'}
        variant="ghost"
        size="sm"
        icon={<Icon name="time-outline" size="sm" tone="muted" />}
        onPress={handleToggleHistory}
      />

      {showHistory ? (
        <SessionHistoryCard
          sessions={sessions}
          sessionsLoading={sessionsLoading}
          sessionsError={sessionsError}
          onSelectHistorySession={onSelectHistorySession}
        />
      ) : null}
    </VStack>
  );
}
