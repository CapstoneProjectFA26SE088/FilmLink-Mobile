import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CATALOG_STALE_TIME_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  type ScanPrintProfile,
  type ScanPrintProfileRangesResponse,
  type ScanPrintProfileResponse,
} from '@/shared/api';
import { PaperSurface, ProfileSource } from '@/shared/domain';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  FilterChipGroup,
  HStack,
  IconButton,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  DEFAULT_SCAN_PRINT_PROFILE_RANGES,
  formatPrintProfileSummary,
  formatScanProfileSummary,
  type LiveBookingProfileDraft,
  mapServiceApiError,
  NEUTRAL_SCAN_PRINT_PROFILE,
  PAPER_SURFACE_LABELS,
  PROFILE_FIELD_LABELS,
  PROFILE_SOURCE_LABELS,
  stepScanPrintNumber,
} from '../model/services';

type ScanNumericField = 'temperature' | 'tint' | 'saturation' | 'contrast' | 'density';
type PrintNumericField = 'brightness' | 'cyan' | 'magenta' | 'yellow';

const SCAN_FIELDS: readonly ScanNumericField[] = [
  'temperature',
  'tint',
  'saturation',
  'contrast',
  'density',
];
const PRINT_FIELDS: readonly PrintNumericField[] = ['brightness', 'cyan', 'magenta', 'yellow'];

function NumericProfileStepperRow({
  field,
  value,
  min,
  max,
  step,
  explanation,
  onStep,
}: {
  readonly field: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly explanation?: string;
  readonly onStep: (deltaSteps: number) => void;
}) {
  const formatted = step < 1 ? value.toFixed(1) : String(value);
  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="secondary">{PROFILE_FIELD_LABELS[field] ?? field}</Text>
            <Text variant="caption" tone="muted">
              Khoảng {min}..{max}
            </Text>
          </VStack>
          <HStack gap="xs" align="center">
            <Button
              testID={`services.booking.profile-dec.${field}`}
              label="-"
              size="sm"
              variant="outline"
              onPress={() => onStep(-1)}
            />
            <Badge label={formatted} tone="brand" />
            <Button
              testID={`services.booking.profile-inc.${field}`}
              label="+"
              size="sm"
              variant="outline"
              onPress={() => onStep(1)}
            />
          </HStack>
        </HStack>
        {explanation ? (
          <Text variant="caption" tone="secondary">
            {explanation}
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
}

function resolveNumericRange(
  sourceMap: Readonly<
    Record<string, { readonly min: number; readonly max: number; readonly step: number }>
  >,
  fallbackMap: Readonly<
    Record<string, { readonly min: number; readonly max: number; readonly step: number }>
  >,
  field: string,
) {
  return sourceMap[field] ?? fallbackMap[field] ?? { min: -100, max: 100, step: 1 };
}

function ProfileParametersEditor({
  profile,
  ranges,
  explanations,
  onUpdateScan,
  onUpdatePrint,
  onUpdatePaper,
}: {
  readonly profile: ScanPrintProfile;
  readonly ranges: ScanPrintProfileRangesResponse;
  readonly explanations: Readonly<Record<string, string>>;
  readonly onUpdateScan: (field: ScanNumericField, value: number) => void;
  readonly onUpdatePrint: (field: PrintNumericField, value: number) => void;
  readonly onUpdatePaper: (surface: PaperSurface) => void;
}) {
  return (
    <VStack gap="sm">
      <Text variant="heading">Thông số Scan</Text>
      {SCAN_FIELDS.map((field) => {
        const spec = resolveNumericRange(
          ranges.scan,
          DEFAULT_SCAN_PRINT_PROFILE_RANGES.scan,
          field,
        );
        const current = profile.scan[field];
        const stepSize = spec.step >= 1 ? 5 : spec.step;
        return (
          <NumericProfileStepperRow
            key={field}
            field={field}
            value={current}
            min={spec.min}
            max={spec.max}
            step={spec.step}
            explanation={explanations[field]}
            onStep={(delta) =>
              onUpdateScan(field, stepScanPrintNumber(current, delta, spec.min, spec.max, stepSize))
            }
          />
        );
      })}

      <Text variant="heading">Thông số In ảnh</Text>
      {PRINT_FIELDS.map((field) => {
        const spec = resolveNumericRange(
          ranges.print,
          DEFAULT_SCAN_PRINT_PROFILE_RANGES.print,
          field,
        );
        const current = profile.print[field];
        return (
          <NumericProfileStepperRow
            key={field}
            field={field}
            value={current}
            min={spec.min}
            max={spec.max}
            step={spec.step}
            explanation={explanations[field]}
            onStep={(delta) =>
              onUpdatePrint(field, stepScanPrintNumber(current, delta, spec.min, spec.max, 5))
            }
          />
        );
      })}

      <FilterChipGroup
        testIDPrefix="services.booking.profile-paper"
        label="Bề mặt giấy in"
        options={ranges.paperSurfaces.map((surface) => ({
          value: surface,
          label: PAPER_SURFACE_LABELS[surface],
        }))}
        value={profile.print.paperSurface ?? ranges.defaultPaperSurface}
        onChange={(val) => onUpdatePaper(val as PaperSurface)}
      />
      {explanations.paperSurface ? (
        <Text variant="caption" tone="secondary">
          {explanations.paperSurface}
        </Text>
      ) : null}
    </VStack>
  );
}

function ScanPrintProfileModal({
  visible,
  labId,
  initialValue,
  onClose,
  onApply,
}: {
  readonly visible: boolean;
  readonly labId: number;
  readonly initialValue: LiveBookingProfileDraft | null;
  readonly onClose: () => void;
  readonly onApply: (next: LiveBookingProfileDraft) => void;
}) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [draftProfile, setDraftProfile] = useState<ScanPrintProfile>(
    () => initialValue?.profile ?? NEUTRAL_SCAN_PRINT_PROFILE,
  );
  const [source, setSource] = useState<ProfileSource>(
    () => initialValue?.source ?? ProfileSource.MANUAL,
  );
  const [meta, setMeta] = useState<Pick<
    ScanPrintProfileResponse,
    'explanations' | 'fallbackMessage' | 'clampedFields'
  > | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const rangesQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.scanPrintProfileRanges(),
    queryFn: () => filmLinkApi.fetchScanPrintProfileRanges(),
    enabled: visible,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const suggestMutation = useMutation({
    mutationFn: (description: string) =>
      filmLinkApi.suggestScanPrintProfile({ filmLabId: labId, description }),
  });

  const handleSuggest = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorText('Vui lòng nhập mô tả màu sắc hoặc phong cách (1–300 ký tự).');
      return;
    }
    if (trimmed.length > 300) {
      setErrorText('Mô tả tối đa 300 ký tự.');
      return;
    }
    setErrorText(null);
    try {
      const response = await suggestMutation.mutateAsync(trimmed);
      setSource(response.source);
      setDraftProfile({
        scan: response.profile.scan,
        print: {
          ...response.profile.print,
          paperSurface: response.profile.print.paperSurface ?? PaperSurface.LUSTRE,
        },
      });
      setMeta({
        explanations: response.explanations ?? {},
        fallbackMessage: response.fallbackMessage ?? null,
        clampedFields: response.clampedFields ?? [],
      });
    } catch (err) {
      setErrorText(mapServiceApiError(err));
    }
  };

  const ranges = rangesQuery.data ?? DEFAULT_SCAN_PRINT_PROFILE_RANGES;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        testID="services.booking.profile-modal"
        className="flex-1"
        style={{ backgroundColor: palette.background, paddingTop: insets.top }}
      >
        <View
          className="border-b px-4 py-3"
          style={{ borderColor: palette.border, backgroundColor: palette.surface }}
        >
          <HStack justify="between" align="center">
            <VStack gap="none" className="flex-1 min-w-0">
              <Text variant="heading">Gợi ý & Chỉnh Profile Scan/In</Text>
              <Text variant="caption" tone="muted">
                Không làm thay đổi giá đơn hàng (BR-63, UC77)
              </Text>
            </VStack>
            <IconButton
              testID="services.booking.profile-close"
              icon="close-outline"
              accessibilityLabel="Đóng chỉnh profile"
              onPress={onClose}
            />
          </HStack>
        </View>

        <ScrollView
          className="flex-1 px-4 py-4"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          <VStack gap="md">
            <Input
              testID="services.booking.profile-prompt"
              label="Mô tả gu màu & chất liệu giấy (tối đa 300 ký tự)"
              value={prompt}
              onChangeText={(val) => {
                setErrorText(null);
                setPrompt(val);
              }}
              placeholder="Ví dụ: tông ấm nhẹ, tương phản mềm, in giấy mờ..."
            />
            <HStack gap="xs">
              <Button
                testID="services.booking.profile-suggest"
                label={suggestMutation.isPending ? 'Đang hỏi AI...' : 'Xin gợi ý AI'}
                variant="secondary"
                size="sm"
                className="flex-1"
                loading={suggestMutation.isPending}
                onPress={() => void handleSuggest()}
              />
              <Button
                testID="services.booking.profile-reset"
                label="Trung tính"
                variant="outline"
                size="sm"
                onPress={() => {
                  setSource(ProfileSource.MANUAL);
                  setDraftProfile(NEUTRAL_SCAN_PRINT_PROFILE);
                  setMeta(null);
                  setErrorText(null);
                }}
              />
            </HStack>

            {errorText ? (
              <Alert testID="services.booking.profile-error" tone="danger" message={errorText} />
            ) : null}

            {meta?.fallbackMessage ? (
              <Alert
                testID="services.booking.profile-fallback"
                tone="warning"
                message={meta.fallbackMessage}
              />
            ) : null}

            {meta && meta.clampedFields.length > 0 ? (
              <Alert
                testID="services.booking.profile-clamped"
                tone="info"
                message={`Đã giới hạn các thông số về biên an toàn: ${meta.clampedFields
                  .map((f) => PROFILE_FIELD_LABELS[f] ?? f)
                  .join(', ')}.`}
              />
            ) : null}

            <HStack justify="between" align="center">
              <Text variant="caption" tone="secondary">
                Nguồn cấu hình hiện tại
              </Text>
              <Badge label={PROFILE_SOURCE_LABELS[source]} tone="info" />
            </HStack>

            <ProfileParametersEditor
              profile={draftProfile}
              ranges={ranges}
              explanations={meta?.explanations ?? {}}
              onUpdateScan={(field, value) =>
                setDraftProfile((prev) => ({ ...prev, scan: { ...prev.scan, [field]: value } }))
              }
              onUpdatePrint={(field, value) =>
                setDraftProfile((prev) => ({ ...prev, print: { ...prev.print, [field]: value } }))
              }
              onUpdatePaper={(surface) =>
                setDraftProfile((prev) => ({
                  ...prev,
                  print: { ...prev.print, paperSurface: surface },
                }))
              }
            />

            <Button
              testID="services.booking.profile-apply"
              label="Xác nhận hồ sơ Scan & In"
              variant="primary"
              size="lg"
              onPress={() =>
                onApply({
                  source,
                  profile: {
                    scan: draftProfile.scan,
                    print: {
                      ...draftProfile.print,
                      paperSurface: draftProfile.print.paperSurface ?? PaperSurface.LUSTRE,
                    },
                  },
                })
              }
            />
          </VStack>
        </ScrollView>
      </View>
    </Modal>
  );
}

export function ScanPrintProfileModalSection({
  labId,
  value,
  onChange,
}: {
  readonly labId: number;
  readonly value: LiveBookingProfileDraft | null;
  readonly onChange: (next: LiveBookingProfileDraft | null) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <Card testID="services.booking.profile-card">
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <VStack gap="none" className="min-w-0 shrink">
              <Text variant="heading">AI Gợi ý Scan & In (UC77)</Text>
              <Text variant="caption" tone="muted">
                Tùy chọn đính kèm gu màu khi tạo đơn
              </Text>
            </VStack>
            {value ? (
              <Badge
                testID="services.booking.profile-badge"
                label={PROFILE_SOURCE_LABELS[value.source]}
                tone="brand"
              />
            ) : null}
          </HStack>

          {value ? (
            <VStack gap="none">
              <Text variant="caption" tone="secondary">
                Scan: {formatScanProfileSummary(value.profile.scan)}
              </Text>
              <Text variant="caption" tone="secondary">
                In: {formatPrintProfileSummary(value.profile.print)}
              </Text>
            </VStack>
          ) : (
            <Text variant="caption" tone="muted">
              Chưa đính kèm hồ sơ màu. Lab sẽ xử lý theo tiêu chuẩn thông thường.
            </Text>
          )}

          <HStack gap="xs">
            <Button
              testID="services.booking.profile-open"
              label={value ? 'Chỉnh sửa hồ sơ' : 'Xin gợi ý AI / Tự chỉnh'}
              size="sm"
              variant="outline"
              className="flex-1"
              onPress={() => setModalOpen(true)}
            />
            {value ? (
              <Button
                testID="services.booking.profile-clear"
                label="Bỏ hồ sơ"
                size="sm"
                variant="ghost"
                onPress={() => onChange(null)}
              />
            ) : null}
          </HStack>
        </VStack>
      </Card>

      {modalOpen ? (
        <ScanPrintProfileModal
          visible={modalOpen}
          labId={labId}
          initialValue={value}
          onClose={() => setModalOpen(false)}
          onApply={(next) => {
            onChange(next);
            setModalOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
