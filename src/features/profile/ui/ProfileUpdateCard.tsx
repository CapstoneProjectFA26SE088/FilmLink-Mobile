import { View } from 'react-native';
import type { OtaUpdateStatus, OtaUpdateStoreState } from '@/shared/domain';
import { type OtaRuntimeMetadata, useOtaUpdateActions } from '@/shared/hooks';
import { formatDateTimeVn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Badge, type BadgeTone, Button, Card, HStack, Text, VStack } from '@/shared/ui';

type BadgeMeta = {
  readonly label: string;
  readonly tone: BadgeTone;
  readonly dot?: boolean;
};

function resolveUpdateBadgeMeta(status: OtaUpdateStatus, isRollback: boolean): BadgeMeta {
  switch (status) {
    case 'unsupported':
      return { label: 'Gói cài đặt cục bộ', tone: 'neutral' };
    case 'checking':
      return { label: 'Đang kiểm tra', tone: 'info' };
    case 'available':
      return { label: isRollback ? 'Có bản khôi phục' : 'Có bản mới', tone: 'brand', dot: true };
    case 'downloading':
      return { label: 'Đang tải xuống', tone: 'info' };
    case 'ready':
      return { label: 'Sẵn sàng áp dụng', tone: 'success', dot: true };
    case 'error':
      return { label: 'Lỗi cập nhật', tone: 'danger' };
    default:
      return { label: 'Mới nhất', tone: 'success' };
  }
}

function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

function formatRuntimeVersionMeta(metadata: OtaRuntimeMetadata): string {
  const parts = [`Phiên bản ${metadata.appVersion}`];
  if (metadata.channel) {
    parts.push(`Kênh ${metadata.channel}`);
  }
  if (metadata.updateId) {
    parts.push(`Bản ${shortId(metadata.updateId)}`);
  } else if (metadata.isEmbeddedLaunch) {
    parts.push('Gói gốc');
  }
  return parts.join(' · ');
}

function resolveAvailableMessage(state: OtaUpdateStoreState): string {
  if (state.isRollback) {
    return 'Có chỉ thị khôi phục về gói gốc ổn định hơn. Tải xuống khi bạn sẵn sàng.';
  }
  if (state.availableUpdateId) {
    return `Có bản cập nhật mới (${shortId(state.availableUpdateId)}). Bạn có thể tải khi kết nối ổn định.`;
  }
  return 'Có bản cập nhật mới. Bạn có thể tải khi kết nối ổn định.';
}

type ProfileUpdateBodyProps = {
  readonly state: OtaUpdateStoreState;
  readonly isOnline: boolean;
  readonly onCheck: () => void;
  readonly onDownload: () => void;
  readonly onRestart: () => void;
};

function DownloadingBody({
  progress,
  onDownload,
}: {
  readonly progress: number | null;
  readonly onDownload: () => void;
}) {
  const { palette } = useTheme();
  const percent = progress === null ? null : Math.round(progress * 100);
  const progressLabel =
    percent === null ? 'Đang tải bản cập nhật...' : `Đang tải bản cập nhật (${percent}%)`;

  return (
    <VStack gap="sm">
      <Text variant="caption" tone="muted">
        {progressLabel}
      </Text>
      <View
        testID="profile.update.progress"
        accessibilityRole="progressbar"
        accessibilityValue={percent === null ? undefined : { min: 0, max: 100, now: percent }}
        className="h-2 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: palette.surfaceMuted }}
      >
        <View
          className="h-full rounded-full"
          style={{
            width: `${percent ?? 15}%`,
            backgroundColor: palette.brand,
          }}
        />
      </View>
      <Button
        testID="profile.update.download"
        label={percent === null ? 'Đang tải...' : `Đang tải ${percent}%`}
        variant="secondary"
        size="sm"
        loading
        disabled
        onPress={onDownload}
      />
    </VStack>
  );
}

function ProfileUpdateBody({
  state,
  isOnline,
  onCheck,
  onDownload,
  onRestart,
}: ProfileUpdateBodyProps) {
  if (state.status === 'unsupported') {
    return (
      <Text variant="caption" tone="muted">
        Cập nhật trực tiếp chỉ khả dụng trên bản cài đặt chính thức (APK/iOS).
      </Text>
    );
  }

  if (state.status === 'available') {
    return (
      <VStack gap="sm">
        <Text variant="caption" tone="muted">
          {resolveAvailableMessage(state)}
        </Text>
        <Button
          testID="profile.update.download"
          label="Tải bản cập nhật"
          variant="primary"
          size="sm"
          disabled={!isOnline}
          onPress={onDownload}
        />
      </VStack>
    );
  }

  if (state.status === 'downloading') {
    return <DownloadingBody progress={state.downloadProgress} onDownload={onDownload} />;
  }

  if (state.status === 'ready') {
    return (
      <VStack gap="sm">
        <Text variant="caption" tone="muted">
          Đã tải xong bản cập nhật. Khởi động lại để áp dụng ngay hoặc tự động áp dụng ở lần mở tiếp
          theo.
        </Text>
        <Button
          testID="profile.update.restart"
          label="Khởi động lại để áp dụng"
          variant="primary"
          size="sm"
          onPress={onRestart}
        />
      </VStack>
    );
  }

  if (state.status === 'error') {
    return (
      <VStack gap="sm">
        <Alert
          testID="profile.update.error"
          tone="danger"
          title="Không thể cập nhật"
          message={state.errorMessage ?? 'Đã xảy ra lỗi khi kiểm tra bản cập nhật.'}
        />
        <Button
          testID="profile.update.check"
          label="Thử kiểm tra lại"
          variant="outline"
          size="sm"
          disabled={!isOnline}
          onPress={onCheck}
        />
      </VStack>
    );
  }

  const isChecking = state.status === 'checking';
  return (
    <VStack gap="sm">
      <Text variant="caption" tone="muted">
        {isChecking
          ? 'Đang kiểm tra bản cập nhật mới...'
          : 'Bạn đang dùng phiên bản mới nhất trên thiết bị.'}
      </Text>
      <Button
        testID="profile.update.check"
        label={isChecking ? 'Đang kiểm tra...' : 'Kiểm tra cập nhật'}
        variant="outline"
        size="sm"
        loading={isChecking}
        disabled={!isOnline}
        onPress={onCheck}
      />
    </VStack>
  );
}

export function ProfileUpdateCard() {
  const {
    state,
    isOnline,
    metadata,
    checkForUpdateNow,
    downloadAvailableUpdate,
    applyDownloadedUpdate,
  } = useOtaUpdateActions();
  const badge = resolveUpdateBadgeMeta(state.status, state.isRollback);
  const lastCheckedLabel =
    state.status !== 'unsupported' && state.lastCheckedAt !== null
      ? formatDateTimeVn(new Date(state.lastCheckedAt))
      : '';

  return (
    <Card testID="profile.update.card" tone="elevated">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading" className="min-w-0 shrink">
            Cập nhật ứng dụng
          </Text>
          <Badge label={badge.label} tone={badge.tone} dot={badge.dot} />
        </HStack>
        <VStack gap="none">
          <Text variant="caption" tone="muted">
            {formatRuntimeVersionMeta(metadata)}
          </Text>
          {lastCheckedLabel ? (
            <Text variant="caption" tone="muted">
              {`Kiểm tra gần nhất: ${lastCheckedLabel}`}
            </Text>
          ) : null}
        </VStack>
        <ProfileUpdateBody
          state={state}
          isOnline={isOnline}
          onCheck={() => void checkForUpdateNow()}
          onDownload={() => void downloadAvailableUpdate()}
          onRestart={() => void applyDownloadedUpdate()}
        />
      </VStack>
    </Card>
  );
}
