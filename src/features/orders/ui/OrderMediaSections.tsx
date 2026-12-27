import { router } from 'expo-router';
import { useRef } from 'react';
import type {
  AnyOrderPrintLine,
  FilmRollResponse,
  OrderHandoverResponse,
  PhotographerOrderProgressRollResponse,
} from '@/shared/api';
import {
  FILM_ROLL_STATUS_LABELS,
  HANDOVER_POINT_LABELS,
  PAPER_SURFACE_LABELS,
  PaperSurface,
  PROFILE_SOURCE_LABELS,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, MediaImage, Text, VStack } from '@/shared/ui';
import { resolveRollPreviewCount } from '../model/orders';

function OrderRollRowItem({
  roll,
  previewCount = 0,
  onRefreshSignedUrls,
}: {
  readonly roll: FilmRollResponse;
  readonly previewCount?: number;
  readonly onRefreshSignedUrls: () => void;
}) {
  const stockLabel = roll.filmStockNameText ?? `Danh mục #${roll.filmStockId ?? '-'}`;
  const stopsLabel = roll.pushPullStops > 0 ? `+${roll.pushPullStops}` : String(roll.pushPullStops);
  const archiveRollId = roll.archiveRollId;
  const retriedUrlsRef = useRef<Set<string>>(new Set());
  const scanSourceLabel = roll.scanProfileSource
    ? PROFILE_SOURCE_LABELS[roll.scanProfileSource]
    : 'Xác nhận';

  const handlePhotoError = (uri: string) => {
    if (retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    onRefreshSignedUrls();
  };

  return (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="caption">
            Cuộn #{roll.rollSequence} · {stockLabel}
          </Text>
          <Text variant="caption" tone="muted">
            {roll.exposureCount} kiểu · ISO {roll.shootingIso ?? 'Mặc định'} · Push/Pull{' '}
            {stopsLabel}
          </Text>
          {previewCount > 0 ? (
            <Text variant="caption" tone="secondary">
              {`${previewCount} ảnh xem trước`}
            </Text>
          ) : null}
          {roll.scanProfile ? (
            <Text variant="caption" tone="secondary">
              Profile Scan ({scanSourceLabel}): Nhiệt {roll.scanProfile.temperature} · Tint{' '}
              {roll.scanProfile.tint} · Bão hòa {roll.scanProfile.saturation} · Tương phản{' '}
              {roll.scanProfile.contrast} · EV {roll.scanProfile.density.toFixed(1)}
            </Text>
          ) : null}
        </VStack>
        <Badge label={FILM_ROLL_STATUS_LABELS[roll.status]} tone="neutral" />
      </HStack>
      {archiveRollId !== null ? (
        <Button
          testID={`orders.roll-archive.${archiveRollId}`}
          label="Mở Lưu trữ số cuộn này"
          size="sm"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/archive/[archiveRollId]',
              params: { archiveRollId: String(archiveRollId) },
            })
          }
        />
      ) : null}
      {roll.film && roll.film.warnings.length > 0 ? (
        <VStack gap="xs">
          {roll.film.warnings.map((warning) => (
            <Alert
              key={`${roll.id}-${warning.code}`}
              testID={`orders.roll-warning.${roll.id}.${warning.code}`}
              tone={warning.code === 'INCOMPATIBLE_PROCESS' ? 'danger' : 'warning'}
              message={warning.message}
            />
          ))}
        </VStack>
      ) : null}
      {roll.damageNote || roll.damagePhotos.length > 0 ? (
        <VStack gap="xs">
          <Alert
            testID={`orders.roll-damage.${roll.id}`}
            tone="warning"
            message={
              roll.damageNote
                ? `Sự cố cuộn phim: ${roll.damageNote}`
                : 'Phòng Lab đã đính kèm ảnh ghi nhận sự cố cuộn phim.'
            }
          />
          {roll.damagePhotos.map((photo) => (
            <MediaImage
              key={photo.id}
              uri={photo.url}
              accessibilityLabel={`Ảnh sự cố cuộn ${roll.rollSequence}-${photo.id}`}
              onError={() => handlePhotoError(photo.url)}
            />
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
}

export function OrderRollsSection({
  rolls,
  progressRolls,
  onRefreshSignedUrls,
}: {
  readonly rolls: readonly FilmRollResponse[];
  readonly progressRolls?: readonly PhotographerOrderProgressRollResponse[];
  readonly onRefreshSignedUrls: () => void;
}) {
  if (rolls.length === 0) {
    return null;
  }
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <Text variant="secondary">Chi tiết cuộn phim ({rolls.length})</Text>
        {rolls.map((roll, index) => (
          <OrderRollRowItem
            key={roll.id}
            roll={roll}
            previewCount={resolveRollPreviewCount(index, progressRolls)}
            onRefreshSignedUrls={onRefreshSignedUrls}
          />
        ))}
      </VStack>
    </Card>
  );
}

function resolvePrintLineDisplay(line: AnyOrderPrintLine) {
  const code = 'code' in line ? (line.code ?? `#${line.printSizeId}`) : line.printSizeCode;
  const displayName =
    'displayName' in line
      ? (line.displayName ?? `Khổ in #${line.printSizeId}`)
      : line.printSizeName;
  const hasDimensions =
    'widthMm' in line && 'heightMm' in line && line.widthMm !== null && line.heightMm !== null;
  return {
    code,
    displayName,
    noteText: 'note' in line ? line.note : null,
    rollSeq: 'rollSequence' in line ? line.rollSequence : null,
    dimensions: hasDimensions ? `${line.widthMm}×${line.heightMm} mm · ` : '',
    billable: 'billable' in line ? line.billable : true,
    printProfile: 'printProfile' in line ? line.printProfile : null,
    profileSource: 'printProfileSource' in line ? line.printProfileSource : null,
  };
}

function OrderPrintLineRowItem({ line }: { readonly line: AnyOrderPrintLine }) {
  const info = resolvePrintLineDisplay(line);
  const profileSourceLabel = info.profileSource
    ? PROFILE_SOURCE_LABELS[info.profileSource]
    : 'Xác nhận';
  const paperSurfaceLabel = info.printProfile
    ? PAPER_SURFACE_LABELS[info.printProfile.paperSurface ?? PaperSurface.LUSTRE]
    : null;
  return (
    <VStack gap="none">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="caption">
            Khổ {info.code} · {info.displayName}
            {info.rollSeq !== null ? ` · Cuộn #${info.rollSeq}` : ''}
          </Text>
          <Text variant="caption" tone="muted">
            {info.dimensions}Số lượng: {line.quantity} ảnh · Đơn giá {formatVnd(line.unitPriceVnd)}
          </Text>
          {info.printProfile ? (
            <Text variant="caption" tone="secondary">
              Profile In ({profileSourceLabel}): Sáng {info.printProfile.brightness} · CMY{' '}
              {info.printProfile.cyan}/{info.printProfile.magenta}/{info.printProfile.yellow} · Giấy{' '}
              {paperSurfaceLabel}
            </Text>
          ) : null}
        </VStack>
        <Badge
          label={info.billable ? formatVnd(line.amountVnd) : 'Không tính phí'}
          tone={info.billable ? 'brand' : 'warning'}
        />
      </HStack>
      {info.noteText ? (
        <Text variant="caption" tone="muted">
          Ghi chú: {info.noteText}
        </Text>
      ) : null}
    </VStack>
  );
}

export function OrderPrintLinesSection({
  printLines,
  printSubtotalVnd,
}: {
  readonly printLines: readonly AnyOrderPrintLine[];
  readonly printSubtotalVnd?: number;
}) {
  if (printLines.length === 0) {
    return null;
  }
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary">Chi tiết ảnh in ({printLines.length})</Text>
          {typeof printSubtotalVnd === 'number' && printSubtotalVnd > 0 ? (
            <Badge label={`Tính phí: ${formatVnd(printSubtotalVnd)}`} tone="brand" />
          ) : null}
        </HStack>
        {printLines.map((line) => (
          <OrderPrintLineRowItem key={line.id} line={line} />
        ))}
      </VStack>
    </Card>
  );
}

export function OrderHandoversSection({
  orderId,
  handovers,
  onRefreshSignedUrls,
}: {
  readonly orderId: number;
  readonly handovers: readonly OrderHandoverResponse[];
  readonly onRefreshSignedUrls: () => void;
}) {
  if (handovers.length === 0) {
    return null;
  }
  const hasPhotos = handovers.some((handover) => handover.photos.length > 0);

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="min-w-0 shrink">
            Biên bản & Ảnh bàn giao ({handovers.length})
          </Text>
          {hasPhotos ? (
            <Button
              testID={`orders.refresh-photos.${orderId}`}
              label="Làm mới ảnh"
              size="sm"
              variant="ghost"
              onPress={onRefreshSignedUrls}
            />
          ) : null}
        </HStack>
        {handovers.map((handover) => {
          const sortedPhotos = [...handover.photos].sort((a, b) => a.displayOrder - b.displayOrder);
          const handoverScopeLabel =
            handover.rollCount === 0 ? 'Bàn giao ảnh in' : `${handover.rollCount} cuộn`;
          return (
            <VStack key={handover.id} gap="xs">
              <Text variant="caption">
                {HANDOVER_POINT_LABELS[handover.handoverPoint]} · {handoverScopeLabel} ·{' '}
                {formatDateTimeVn(handover.occurredAt)}
              </Text>
              {handover.note ? (
                <Text variant="caption" tone="muted">
                  {handover.note}
                </Text>
              ) : null}
              {sortedPhotos.map((photo) => (
                <MediaImage
                  key={photo.id}
                  uri={photo.url}
                  accessibilityLabel={`Ảnh bàn giao ${handover.id}-${photo.id}`}
                />
              ))}
            </VStack>
          );
        })}
      </VStack>
    </Card>
  );
}
