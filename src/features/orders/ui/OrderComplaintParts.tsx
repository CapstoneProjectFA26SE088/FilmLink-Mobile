import {
  MAX_COMPLAINT_EVIDENCE_FILES,
  SERVICE_ORDER_COMPLAINT_OPTIONS,
  type ServiceOrderComplaintType,
} from '@/shared/domain';
import type { PickedNegativeAsset } from '@/shared/lib';
import { Button, Card, HStack, Icon, MediaImage, Text, VStack } from '@/shared/ui';

export function ComplaintTypeSelector({
  value,
  disabled,
  onSelect,
}: {
  readonly value: ServiceOrderComplaintType;
  readonly disabled: boolean;
  readonly onSelect: (nextType: ServiceOrderComplaintType) => void;
}) {
  const selectedOption = SERVICE_ORDER_COMPLAINT_OPTIONS.find((item) => item.value === value);
  return (
    <VStack gap="xs">
      <Text variant="secondary" className="font-semibold">
        Loại khiếu nại
      </Text>
      <HStack gap="xs" className="flex-wrap">
        {SERVICE_ORDER_COMPLAINT_OPTIONS.map((option) => (
          <Button
            key={option.value}
            testID={`orders.complaint.type.${option.value}`}
            label={option.label}
            size="sm"
            variant={option.value === value ? 'primary' : 'outline'}
            disabled={disabled}
            onPress={() => onSelect(option.value)}
          />
        ))}
      </HStack>
      {selectedOption ? (
        <Text variant="caption" tone="muted">
          {selectedOption.hint}
        </Text>
      ) : null}
    </VStack>
  );
}

export function ComplaintEvidenceEditor({
  evidence,
  disabled,
  onCapture,
  onPickLibrary,
  onRemove,
}: {
  readonly evidence: readonly PickedNegativeAsset[];
  readonly disabled: boolean;
  readonly onCapture: () => void;
  readonly onPickLibrary: () => void;
  readonly onRemove: (uri: string) => void;
}) {
  const isFull = evidence.length >= MAX_COMPLAINT_EVIDENCE_FILES;
  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm" className="flex-wrap">
          <Text variant="secondary" className="font-semibold">
            Bằng chứng ({evidence.length}/{MAX_COMPLAINT_EVIDENCE_FILES})
          </Text>
          <HStack gap="xs" align="center" className="flex-wrap">
            <Button
              testID="orders.complaint.capture-evidence"
              label="Chụp ảnh"
              size="sm"
              variant="outline"
              disabled={disabled || isFull}
              icon={<Icon name="camera-outline" size="xs" tone="brand" />}
              onPress={onCapture}
            />
            <Button
              testID="orders.complaint.pick-evidence"
              label="Chọn ảnh"
              size="sm"
              variant="outline"
              disabled={disabled || isFull}
              icon={<Icon name="images-outline" size="xs" tone="brand" />}
              onPress={onPickLibrary}
            />
          </HStack>
        </HStack>

        {evidence.length > 0 ? (
          <VStack gap="xs">
            {evidence.map((asset, index) => (
              <HStack key={asset.uri} justify="between" align="center" gap="sm">
                <HStack gap="sm" align="center" className="min-w-0 flex-1">
                  <MediaImage
                    uri={asset.uri}
                    accessibilityLabel={`Bằng chứng khiếu nại #${index + 1}`}
                    className="h-12 w-12 rounded-lg"
                  />
                  <Text
                    variant="caption"
                    tone="secondary"
                    className="min-w-0 shrink"
                    numberOfLines={1}
                  >
                    {asset.name}
                  </Text>
                </HStack>
                <Button
                  testID={`orders.complaint.remove-evidence.${index}`}
                  label="Gỡ"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onPress={() => onRemove(asset.uri)}
                />
              </HStack>
            ))}
          </VStack>
        ) : (
          <Text variant="caption" tone="muted">
            Tùy chọn đính kèm tối đa 10 ảnh bằng chứng (JPEG/PNG, mỗi ảnh ≤ 10 MB).
          </Text>
        )}
      </VStack>
    </Card>
  );
}
