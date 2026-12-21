import type { ScanPrintProfile, ScanPrintProfileRangesResponse } from '@/shared/api';
import type { PaperSurface } from '@/shared/domain';
import { Badge, Button, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  DEFAULT_SCAN_PRINT_PROFILE_RANGES,
  PAPER_SURFACE_LABELS,
  PROFILE_FIELD_LABELS,
  stepScanPrintNumber,
} from '../model/services';

export type ScanNumericField = 'temperature' | 'tint' | 'saturation' | 'contrast' | 'density';
export type PrintNumericField = 'brightness' | 'cyan' | 'magenta' | 'yellow';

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

export function ProfileParametersEditor({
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
