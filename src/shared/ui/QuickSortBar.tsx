import { View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';
import { Text } from './Text';

export type QuickSortOption<T extends string> = {
  readonly value: T;
  readonly label: string;
};

export type QuickSortBarProps<T extends string> = {
  readonly options: readonly QuickSortOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly testIDPrefix: string;
  readonly className?: string;
};

function QuickSortTab<T extends string>({
  option,
  selected,
  testID,
  onSelect,
}: {
  readonly option: QuickSortOption<T>;
  readonly selected: boolean;
  readonly testID: string;
  readonly onSelect: (value: T) => void;
}) {
  const { palette } = useTheme();
  const motion = useInteractivePressState(false);
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: false,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.97,
    hoverScale: 1.01,
    activeOpacity: 0.85,
  });

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Sắp xếp: ${option.label}`}
      accessibilityState={{ selected }}
      onPress={() => onSelect(option.value)}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      className="flex-1 items-center justify-center border-b-2 py-2.5"
      style={[
        {
          borderBottomColor: selected ? palette.brand : 'transparent',
          backgroundColor:
            !selected && (motion.isHovered || motion.isPressed)
              ? palette.surfaceMuted
              : 'transparent',
        },
        motionStyle,
      ]}
    >
      <Text
        variant="secondary"
        tone={selected ? 'brand' : 'secondary'}
        className={cn(selected ? 'font-bold' : 'font-medium')}
      >
        {option.label}
      </Text>
    </AnimatedPressable>
  );
}

export function QuickSortBar<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
  className,
}: QuickSortBarProps<T>) {
  const { palette } = useTheme();

  return (
    <View
      className={cn('flex-row items-center border-b', className)}
      style={{ borderBottomColor: palette.border }}
    >
      {options.map((option) => (
        <QuickSortTab
          key={option.value}
          option={option}
          selected={option.value === value}
          testID={`${testIDPrefix}.${option.value}`}
          onSelect={onChange}
        />
      ))}
    </View>
  );
}
