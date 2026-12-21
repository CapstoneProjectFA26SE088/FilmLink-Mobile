import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type FeedPostResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type SaveFeedPostRequest,
} from '@/shared/api';
import type { PickedNegativeAsset } from '@/shared/lib';
import { mapCommunityApiError } from '../model/community';

export function buildFeedSavePayload(input: {
  readonly caption: string;
  readonly selectedStock: { readonly id: number; readonly name: string } | null;
  readonly customStockText: string;
  readonly camera: string;
  readonly filmLabId: number | null;
}): SaveFeedPostRequest {
  const caption = input.caption.trim();
  const stockText = input.customStockText.trim();
  const camera = input.camera.trim();
  return {
    caption: caption.length > 0 ? caption : null,
    filmStockId: input.selectedStock ? input.selectedStock.id : null,
    filmStockNameText: !input.selectedStock && stockText.length > 0 ? stockText : null,
    camera: camera.length > 0 ? camera : null,
    filmLabId: input.filmLabId,
  };
}

export function useFeedStockSearchQuery(debouncedSearch: string, enabled: boolean) {
  return useQuery({
    queryKey: filmLinkQueryKeys.catalogs.stocks(debouncedSearch),
    queryFn: () => filmLinkApi.searchFilmStocks(debouncedSearch),
    enabled: enabled && debouncedSearch.length > 0,
  });
}

export function useFeedComposerMutation({
  editingPost,
  pickedAssets,
  onClearMedia,
  onSaved,
  onClose,
  onError,
}: {
  readonly editingPost: FeedPostResponse | null;
  readonly pickedAssets: readonly PickedNegativeAsset[];
  readonly onClearMedia: () => void;
  readonly onSaved?: (post: FeedPostResponse) => void;
  readonly onClose: () => void;
  readonly onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const onMutationSuccess = async (saved: FeedPostResponse, clearMedia: boolean) => {
    if (clearMedia) {
      onClearMedia();
    }
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.all });
    onSaved?.(saved);
    onClose();
  };

  const createMutation = useMutation({
    mutationFn: (payload: SaveFeedPostRequest) =>
      filmLinkApi.createFeedPost(
        payload,
        pickedAssets.map((asset) => ({
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType,
          ...(asset.blob ? { blob: asset.blob } : {}),
        })),
      ),
    onSuccess: (saved) => void onMutationSuccess(saved, true),
    onError: (error) => onError(mapCommunityApiError(error)),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: SaveFeedPostRequest) =>
      filmLinkApi.updateFeedPost(editingPost?.id ?? 0, payload),
    onSuccess: (saved) => void onMutationSuccess(saved, false),
    onError: (error) => onError(mapCommunityApiError(error)),
  });

  return {
    createMutation,
    updateMutation,
    isPending: createMutation.isPending || updateMutation.isPending,
  };
}
