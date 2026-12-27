import { View, type ViewStyle } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Card } from './Card';
import { HStack, VStack } from './Stack';

export type SkeletonProps = {
  readonly className?: string;
  readonly width?: ViewStyle['width'];
  readonly height?: ViewStyle['height'];
  readonly rounded?: 'sm' | 'md' | 'lg' | 'full';
  readonly testID?: string;
};

export type SkeletonListVariant = 'card' | 'grid' | 'feed' | 'section';

export type SkeletonListPlaceholderProps = {
  readonly variant?: SkeletonListVariant;
  readonly count?: number;
  readonly testID?: string;
};

const roundedClass = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-xl',
  full: 'rounded-full',
} as const;

export function Skeleton({
  className,
  width = '100%',
  height = 16,
  rounded = 'md',
  testID,
}: SkeletonProps) {
  const { palette } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(roundedClass[rounded], className)}
      style={{
        width,
        height,
        backgroundColor: palette.surfaceMuted,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    />
  );
}

function SkeletonCardItem() {
  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="sm">
          <Skeleton width="58%" height={16} />
          <Skeleton width={68} height={22} rounded="full" />
        </HStack>
        <Skeleton width="82%" height={12} />
        <HStack justify="between" align="center" gap="sm">
          <Skeleton width="36%" height={12} />
          <Skeleton width="26%" height={14} />
        </HStack>
      </VStack>
    </Card>
  );
}

function SkeletonGridCard() {
  return (
    <Card tone="muted" className="flex-1 p-2.5">
      <VStack gap="xs">
        <Skeleton width="100%" height={96} rounded="lg" />
        <Skeleton width="78%" height={14} />
        <Skeleton width="54%" height={12} />
      </VStack>
    </Card>
  );
}

function SkeletonFeedCard() {
  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack align="center" gap="sm">
          <Skeleton width={36} height={36} rounded="full" />
          <VStack gap="xs" className="flex-1">
            <Skeleton width="46%" height={14} />
            <Skeleton width="28%" height={10} />
          </VStack>
        </HStack>
        <Skeleton width="90%" height={12} />
        <Skeleton width="100%" height={160} rounded="lg" />
        <HStack gap="sm">
          <Skeleton width={64} height={28} rounded="lg" />
          <Skeleton width={76} height={28} rounded="lg" />
        </HStack>
      </VStack>
    </Card>
  );
}

function SkeletonSectionItem() {
  return (
    <Card tone="muted">
      <HStack align="center" gap="sm">
        <Skeleton width={32} height={32} rounded="md" />
        <VStack gap="xs" className="flex-1">
          <Skeleton width="52%" height={14} />
          <Skeleton width="76%" height={11} />
        </VStack>
      </HStack>
    </Card>
  );
}

export function SkeletonListPlaceholder({
  variant = 'card',
  count = variant === 'grid' ? 4 : 2,
  testID,
}: SkeletonListPlaceholderProps) {
  const safeCount = Math.max(1, count);
  const indices = Array.from({ length: safeCount }, (_, index) => index);

  if (variant === 'grid') {
    const rowCount = Math.ceil(safeCount / 2);
    const rows = Array.from({ length: rowCount }, (_, index) => index);
    return (
      <VStack testID={testID} gap="sm">
        {rows.map((rowIndex) => {
          const hasSecond = rowIndex * 2 + 1 < safeCount;
          return (
            <HStack key={`grid-row-${rowIndex}`} gap="sm">
              <SkeletonGridCard />
              {hasSecond ? <SkeletonGridCard /> : <View className="flex-1" />}
            </HStack>
          );
        })}
      </VStack>
    );
  }

  return (
    <VStack testID={testID} gap={variant === 'feed' ? 'md' : 'sm'}>
      {indices.map((itemIndex) => {
        if (variant === 'feed') {
          return <SkeletonFeedCard key={`feed-${itemIndex}`} />;
        }
        if (variant === 'section') {
          return <SkeletonSectionItem key={`section-${itemIndex}`} />;
        }
        return <SkeletonCardItem key={`card-${itemIndex}`} />;
      })}
    </VStack>
  );
}
