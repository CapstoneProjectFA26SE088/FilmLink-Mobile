import { View } from 'react-native';
import { brandMarkPalette, useTheme } from '@/shared/theme';
import type { IconName } from './Icon';

export type BrandMarkVariant = 'circle' | 'tile' | 'badge';
export type BrandMarkSize = 'sm' | 'md' | 'lg';

export type BrandMarkProps = {
  readonly testID: string;
  readonly icon?: IconName;
  readonly variant?: BrandMarkVariant;
  readonly size?: BrandMarkSize;
};

const DIMENSIONS: Readonly<
  Record<
    BrandMarkSize,
    {
      readonly box: number;
      readonly offset: number;
      readonly radius: number;
      readonly border: number;
      readonly holeW: number;
      readonly holeH: number;
      readonly sprocketW: number;
      readonly gap: number;
      readonly pad: number;
    }
  >
> = {
  sm: {
    box: 36,
    offset: 2,
    radius: 8,
    border: 2,
    holeW: 4,
    holeH: 4,
    sprocketW: 8,
    gap: 3,
    pad: 4,
  },
  md: {
    box: 52,
    offset: 3,
    radius: 12,
    border: 2.5,
    holeW: 5,
    holeH: 5,
    sprocketW: 11,
    gap: 4,
    pad: 6,
  },
  lg: {
    box: 64,
    offset: 4,
    radius: 14,
    border: 2.5,
    holeW: 6,
    holeH: 7,
    sprocketW: 14,
    gap: 5,
    pad: 7,
  },
};

const HOLE_KEYS = ['top', 'mid', 'bottom'] as const;

export function BrandMark({ testID, variant = 'circle', size = 'md' }: BrandMarkProps) {
  const { isDark, palette } = useTheme();
  const dim = DIMENSIONS[size];
  const shadowColor = isDark ? palette.borderStrong : brandMarkPalette.shadow;
  const frameRadius = variant === 'circle' ? dim.radius + 2 : dim.radius;

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: dim.box + dim.offset,
        height: dim.box + dim.offset,
        position: 'relative',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: dim.offset,
          left: dim.offset,
          width: dim.box,
          height: dim.box,
          borderRadius: frameRadius,
          backgroundColor: shadowColor,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: dim.box,
          height: dim.box,
          borderRadius: frameRadius,
          borderWidth: dim.border,
          borderColor: brandMarkPalette.frameBorder,
          backgroundColor: brandMarkPalette.frameBg,
          padding: dim.pad,
          flexDirection: 'row',
          gap: dim.gap,
        }}
      >
        <View
          style={{
            width: dim.sprocketW,
            borderRadius: 3,
            backgroundColor: brandMarkPalette.sprocket,
            alignItems: 'center',
            justifyContent: 'space-evenly',
            paddingVertical: 2,
          }}
        >
          {HOLE_KEYS.map((key) => (
            <View
              key={key}
              style={{
                width: dim.holeW,
                height: dim.holeH,
                borderRadius: 1,
                backgroundColor: brandMarkPalette.frameBg,
              }}
            />
          ))}
        </View>
        <View style={{ flex: 1, gap: dim.gap }}>
          <View
            style={{
              flex: 1,
              borderRadius: 3,
              backgroundColor: brandMarkPalette.blueFrame,
            }}
          />
          <View
            style={{
              flex: 1,
              borderRadius: 3,
              backgroundColor: brandMarkPalette.greenFrame,
            }}
          />
        </View>
      </View>
    </View>
  );
}
