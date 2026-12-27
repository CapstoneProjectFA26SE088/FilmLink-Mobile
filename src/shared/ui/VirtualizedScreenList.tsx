import {
  FlashList,
  type FlashListProps,
  type FlashListRef,
  type ListRenderItem,
  type ListRenderItemInfo,
} from '@shopify/flash-list';
import {
  type ComponentType,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useCallback,
} from 'react';
import { RefreshControl, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Screen } from './Screen';

type SlotComponent = ComponentType | ReactElement | null | undefined;

export type VirtualizedListRef<TItem> = FlashListRef<TItem>;

export type VirtualizedListItemGap = 'sm' | 'md' | 'lg';

const DEFAULT_MAINTAIN_VISIBLE_CONTENT_POSITION = { disabled: true } as const;

export type VirtualizedScreenListProps<TItem> = {
  readonly testID: string;
  readonly listTestID?: string;
  readonly listRef?: RefObject<VirtualizedListRef<TItem> | null>;
  readonly edges?: 'all' | 'top';
  readonly padded?: boolean;
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly showOfflineBanner?: boolean;
  readonly data: readonly TItem[];
  readonly renderItem: ListRenderItem<TItem>;
  readonly keyExtractor: (item: TItem, index: number) => string;
  readonly numColumns?: number;
  readonly itemGap?: VirtualizedListItemGap;
  readonly maintainVisibleContentPosition?: FlashListProps<TItem>['maintainVisibleContentPosition'];
  readonly ListHeaderComponent?: SlotComponent;
  readonly ListFooterComponent?: SlotComponent;
  readonly ListEmptyComponent?: SlotComponent;
  readonly ItemSeparatorComponent?: ComponentType | null;
  readonly refreshing?: boolean;
  readonly onRefresh?: () => void;
  readonly onEndReached?: () => void;
  readonly onEndReachedThreshold?: number;
  readonly extraData?: unknown;
};

function SmallItemSeparator() {
  return <View className="h-2" />;
}

function MediumItemSeparator() {
  return <View className="h-3" />;
}

function LargeItemSeparator() {
  return <View className="h-4" />;
}

const ITEM_GAP_SEPARATORS: Record<VirtualizedListItemGap, ComponentType> = {
  sm: SmallItemSeparator,
  md: MediumItemSeparator,
  lg: LargeItemSeparator,
};

export function VirtualizedScreenList<TItem>({
  testID,
  listTestID,
  listRef,
  edges = 'all',
  padded = true,
  header,
  footer,
  showOfflineBanner = true,
  data,
  renderItem,
  keyExtractor,
  numColumns = 1,
  itemGap = 'md',
  maintainVisibleContentPosition = DEFAULT_MAINTAIN_VISIBLE_CONTENT_POSITION,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  ItemSeparatorComponent,
  refreshing = false,
  onRefresh,
  onEndReached,
  onEndReachedThreshold = 0.4,
  extraData,
}: VirtualizedScreenListProps<TItem>) {
  const { palette } = useTheme();
  const isGrid = numColumns > 1;
  const resolvedSeparator =
    ItemSeparatorComponent === undefined ? ITEM_GAP_SEPARATORS[itemGap] : ItemSeparatorComponent;

  const gridRenderItem = useCallback(
    (info: ListRenderItemInfo<TItem>) => {
      const columnIndex = info.index % numColumns;
      const gutterClass =
        columnIndex === 0 ? 'pr-1.5' : columnIndex === numColumns - 1 ? 'pl-1.5' : 'px-1.5';
      return <View className={cn('flex-1 pb-3', gutterClass)}>{renderItem(info)}</View>;
    },
    [numColumns, renderItem],
  );

  return (
    <Screen
      testID={testID}
      edges={edges}
      padded={false}
      header={header}
      footer={footer}
      showOfflineBanner={showOfflineBanner}
    >
      <View className="flex-1 w-full max-w-lg self-center">
        <FlashList
          ref={listRef}
          testID={listTestID ?? `${testID}.list`}
          data={data}
          numColumns={numColumns}
          renderItem={isGrid ? gridRenderItem : renderItem}
          keyExtractor={keyExtractor}
          maintainVisibleContentPosition={maintainVisibleContentPosition}
          ListHeaderComponent={ListHeaderComponent}
          ListFooterComponent={ListFooterComponent}
          ListEmptyComponent={ListEmptyComponent}
          ItemSeparatorComponent={isGrid ? null : resolvedSeparator}
          keyboardShouldPersistTaps="handled"
          extraData={extraData}
          onEndReached={onEndReached}
          onEndReachedThreshold={onEndReachedThreshold}
          contentContainerStyle={{
            paddingHorizontal: padded ? 16 : 0,
            paddingVertical: padded ? 16 : 0,
          }}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={palette.brand}
                colors={[palette.brand]}
              />
            ) : undefined
          }
        />
      </View>
    </Screen>
  );
}
