import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTheme } from '@/shared/theme';
import { Screen } from './Screen';

type SlotComponent = ComponentType | ReactElement | null | undefined;

export type VirtualizedScreenListProps<TItem> = {
  readonly testID: string;
  readonly listTestID?: string;
  readonly edges?: 'all' | 'top';
  readonly padded?: boolean;
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly showOfflineBanner?: boolean;
  readonly data: readonly TItem[];
  readonly renderItem: ListRenderItem<TItem>;
  readonly keyExtractor: (item: TItem, index: number) => string;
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

function DefaultItemSeparator() {
  return <View className="h-3" />;
}

export function VirtualizedScreenList<TItem>({
  testID,
  listTestID,
  edges = 'all',
  padded = true,
  header,
  footer,
  showOfflineBanner = true,
  data,
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  ItemSeparatorComponent = DefaultItemSeparator,
  refreshing = false,
  onRefresh,
  onEndReached,
  onEndReachedThreshold = 0.4,
  extraData,
}: VirtualizedScreenListProps<TItem>) {
  const { palette } = useTheme();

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
          testID={listTestID ?? `${testID}.list`}
          data={data}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={ListHeaderComponent}
          ListFooterComponent={ListFooterComponent}
          ListEmptyComponent={ListEmptyComponent}
          ItemSeparatorComponent={ItemSeparatorComponent}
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
