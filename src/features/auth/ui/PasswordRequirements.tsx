import { evaluatePasswordRequirements } from '@/shared/domain';
import { HStack, Icon, Text, VStack } from '@/shared/ui';

export type PasswordRequirementsProps = {
  readonly password: string;
  readonly testID: string;
};

function RequirementItem({
  satisfied,
  danger,
  label,
}: {
  readonly satisfied: boolean;
  readonly danger?: boolean;
  readonly label: string;
}) {
  const tone = danger ? 'danger' : satisfied ? 'success' : 'muted';
  const iconName = danger ? 'alert-circle' : satisfied ? 'checkmark-circle' : 'ellipse-outline';

  return (
    <HStack gap="xs" align="center">
      <Icon name={iconName} size="xs" tone={tone} />
      <Text variant="caption" tone={tone} className="font-normal tracking-normal">
        {label}
      </Text>
    </HStack>
  );
}

export function PasswordRequirements({ password, testID }: PasswordRequirementsProps) {
  const { hasMinLength, hasLetterAndNumber, withinMaxLength } =
    evaluatePasswordRequirements(password);

  return (
    <VStack testID={testID} gap="xs" className="px-0.5">
      <HStack gap="md" align="center" className="flex-wrap">
        <RequirementItem satisfied={hasMinLength} label="Từ 8 ký tự" />
        <RequirementItem satisfied={hasLetterAndNumber} label="Chữ cái & chữ số" />
      </HStack>
      {withinMaxLength ? null : (
        <RequirementItem satisfied={false} danger label="Tối đa 72 ký tự" />
      )}
    </VStack>
  );
}
