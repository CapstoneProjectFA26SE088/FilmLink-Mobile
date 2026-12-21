import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CATALOG_STALE_TIME_MS,
  type CreateNegativePreviewSessionData,
  filmLinkApi,
  filmLinkQueryKeys,
  type GenerateNegativePreviewRequest,
  getNegativePreviewRefetchInterval,
  type MultipartFile,
  ORDER_STALE_TIME_MS,
  SIGNED_URL_STALE_TIME_MS,
  type UnlockNegativePreviewDownloadRequest,
} from '@/shared/api';

export const NEGATIVE_PREVIEW_LIST_PAGE_SIZE = 10;

export function useNegativePreviewQueries({
  activeSessionId,
  historyOpen,
  archiveOpen,
  selectedArchiveRollId,
}: {
  readonly activeSessionId: number | null;
  readonly historyOpen: boolean;
  readonly archiveOpen: boolean;
  readonly selectedArchiveRollId: number | null;
}) {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: filmLinkQueryKeys.negativePreview.session(activeSessionId ?? 0),
    queryFn: () => filmLinkApi.fetchNegativePreviewSession(activeSessionId ?? 0),
    enabled: activeSessionId !== null,
    staleTime: SIGNED_URL_STALE_TIME_MS,
    refetchInterval: (query) => getNegativePreviewRefetchInterval(query.state.data?.status),
    refetchIntervalInBackground: false,
  });

  const sessionsListQuery = useQuery({
    queryKey: filmLinkQueryKeys.negativePreview.sessions({
      page: 0,
      size: NEGATIVE_PREVIEW_LIST_PAGE_SIZE,
    }),
    queryFn: () =>
      filmLinkApi.fetchNegativePreviewSessions({ page: 0, size: NEGATIVE_PREVIEW_LIST_PAGE_SIZE }),
    enabled: historyOpen,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const archiveListQuery = useQuery({
    queryKey: filmLinkQueryKeys.archive.list({ page: 0, size: NEGATIVE_PREVIEW_LIST_PAGE_SIZE }),
    queryFn: () => filmLinkApi.fetchFilmArchive({ page: 0, size: NEGATIVE_PREVIEW_LIST_PAGE_SIZE }),
    enabled: archiveOpen,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const archiveDetailQuery = useQuery({
    queryKey: filmLinkQueryKeys.archive.roll(selectedArchiveRollId ?? 0),
    queryFn: () => filmLinkApi.fetchArchiveRollDetail(selectedArchiveRollId ?? 0),
    enabled: archiveOpen && selectedArchiveRollId !== null,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const createSessionMutation = useMutation({
    mutationFn: ({
      data,
      file,
    }: {
      readonly data: CreateNegativePreviewSessionData;
      readonly file?: MultipartFile;
    }) => filmLinkApi.createNegativePreviewSession(data, file),
    onSuccess: (created) => {
      queryClient.setQueryData(filmLinkQueryKeys.negativePreview.session(created.id), created);
    },
  });

  const generateMutation = useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      readonly sessionId: number;
      readonly payload: GenerateNegativePreviewRequest;
    }) => filmLinkApi.generateNegativePreview(sessionId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(filmLinkQueryKeys.negativePreview.session(updated.id), updated);
    },
  });

  const unlockMutation = useMutation({
    mutationFn: ({
      sessionId,
      payload,
    }: {
      readonly sessionId: number;
      readonly payload: UnlockNegativePreviewDownloadRequest;
    }) => filmLinkApi.unlockNegativePreviewDownload(sessionId, payload),
  });

  const downloadMutation = useMutation({
    mutationFn: (sessionId: number) => filmLinkApi.fetchNegativePreviewDownload(sessionId),
  });

  return {
    sessionQuery,
    sessionsListQuery,
    archiveListQuery,
    archiveDetailQuery,
    createSessionMutation,
    generateMutation,
    unlockMutation,
    downloadMutation,
  };
}
