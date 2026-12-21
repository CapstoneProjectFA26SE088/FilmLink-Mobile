import { getDefaultChatHistoryStorage } from './chat-history-storage';
import { getDefaultConsignmentHistoryStorage } from './consignment-history-storage';
import { getDefaultDraftStorage, toDraftAccountKey } from './draft-storage';
import { clearAllDraftMediaFiles } from './media-files';

export type AccountLocalStoreEntry = {
  readonly name: string;
  readonly clear: (accountKey: string) => Promise<unknown> | undefined;
};

export type AccountCleanupFailure = {
  readonly store: string;
  readonly reason: unknown;
};

export type AccountCleanupResult = {
  readonly ok: boolean;
  readonly cleared: readonly string[];
  readonly failures: readonly AccountCleanupFailure[];
};

export const ACCOUNT_LOCAL_STORES: readonly AccountLocalStoreEntry[] = [
  {
    name: 'drafts',
    clear: (accountKey) => getDefaultDraftStorage().purgeAccount(accountKey),
  },
  {
    name: 'chat-history',
    clear: (accountKey) => getDefaultChatHistoryStorage().clear(accountKey),
  },
  {
    name: 'consignment-history',
    clear: (accountKey) => getDefaultConsignmentHistoryStorage().clear(accountKey),
  },
  {
    name: 'draft-media',
    clear: () => {
      clearAllDraftMediaFiles();
    },
  },
];

export async function purgeAccountLocalData(
  accountId: string | number | null | undefined,
  stores: readonly AccountLocalStoreEntry[] = ACCOUNT_LOCAL_STORES,
): Promise<AccountCleanupResult> {
  const accountKey = toDraftAccountKey(accountId);
  const outcomes = await Promise.allSettled(
    stores.map(async (entry) => {
      await entry.clear(accountKey);
      return entry.name;
    }),
  );

  const cleared: string[] = [];
  const failures: AccountCleanupFailure[] = [];

  for (let index = 0; index < outcomes.length; index += 1) {
    const outcome = outcomes[index];
    const entry = stores[index];
    if (!outcome || !entry) {
      continue;
    }
    if (outcome.status === 'fulfilled') {
      cleared.push(entry.name);
    } else {
      failures.push({ store: entry.name, reason: outcome.reason });
    }
  }

  return {
    ok: failures.length === 0,
    cleared,
    failures,
  };
}
