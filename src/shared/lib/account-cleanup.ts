import { getDefaultChatHistoryStorage } from './chat-history-storage';
import { getDefaultConsignmentHistoryStorage } from './consignment-history-storage';
import { getDefaultDraftStorage, toDraftAccountKey } from './draft-storage';
import { clearAllDraftMediaFiles } from './media-files';

export async function purgeAccountLocalData(
  accountId: string | number | null | undefined,
): Promise<void> {
  const accountKey = toDraftAccountKey(accountId);
  await Promise.all([
    getDefaultDraftStorage()
      .purgeAccount(accountKey)
      .catch(() => 0),
    getDefaultChatHistoryStorage()
      .clear(accountKey)
      .catch(() => undefined),
    getDefaultConsignmentHistoryStorage()
      .clear(accountKey)
      .catch(() => undefined),
  ]);
  clearAllDraftMediaFiles();
}
