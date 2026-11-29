import { z } from 'zod';
import {
  createPlatformDraftAdapter,
  type DraftFileAdapter,
  toDraftAccountKey,
} from './draft-storage';

export const CHAT_HISTORY_DIRECTORY_NAME = 'filmlink-chat-history';
export const CHAT_HISTORY_MAX_SESSIONS = 50;
export const CHAT_TITLE_MAX_LENGTH = 80;
export const CHAT_PREVIEW_MAX_LENGTH = 140;

export const ChatSessionHistoryItemSchema = z.object({
  sessionId: z.number().int().positive(),
  title: z.string().min(1),
  lastMessagePreview: z.string(),
  messageCount: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime(),
});
export type ChatSessionHistoryItem = z.infer<typeof ChatSessionHistoryItemSchema>;

const ChatSessionHistoryEnvelopeSchema = z.object({
  schemaVersion: z.literal(1),
  accountKey: z.string().min(1),
  sessions: z.array(ChatSessionHistoryItemSchema),
});

export type ChatSessionUpsertInput = {
  readonly sessionId: number;
  readonly question: string;
  readonly preview: string;
  readonly messageCount?: number;
  readonly updatedAt: string;
};

export type ChatHistoryStorage = {
  readonly load: (accountKey: string) => Promise<readonly ChatSessionHistoryItem[]>;
  readonly save: (
    accountKey: string,
    sessions: readonly ChatSessionHistoryItem[],
  ) => Promise<readonly ChatSessionHistoryItem[]>;
  readonly clear: (accountKey: string) => Promise<void>;
};

export function truncateChatText(text: string, maxLength: number): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLength) {
    return collapsed;
  }
  return `${collapsed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function normalizeChatSessionList(
  sessions: readonly ChatSessionHistoryItem[],
): readonly ChatSessionHistoryItem[] {
  const deduped = new Map<number, ChatSessionHistoryItem>();
  for (const item of sessions) {
    const existing = deduped.get(item.sessionId);
    if (!existing || Date.parse(item.updatedAt) >= Date.parse(existing.updatedAt)) {
      deduped.set(item.sessionId, item);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => {
      const timeDiff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      return timeDiff !== 0 ? timeDiff : b.sessionId - a.sessionId;
    })
    .slice(0, CHAT_HISTORY_MAX_SESSIONS);
}

export function upsertChatSessionItem(
  items: readonly ChatSessionHistoryItem[],
  input: ChatSessionUpsertInput,
): readonly ChatSessionHistoryItem[] {
  const existing = items.find((item) => item.sessionId === input.sessionId);
  const candidateTitle = truncateChatText(input.question, CHAT_TITLE_MAX_LENGTH);
  const title =
    existing && existing.title.trim().length > 0
      ? existing.title
      : candidateTitle || `Phiên #${input.sessionId}`;
  const lastMessagePreview = truncateChatText(
    input.preview || input.question,
    CHAT_PREVIEW_MAX_LENGTH,
  );
  const messageCount = Math.max(
    input.messageCount ?? (existing ? existing.messageCount + 2 : 2),
    existing?.messageCount ?? 0,
  );

  const nextItem: ChatSessionHistoryItem = {
    sessionId: input.sessionId,
    title,
    lastMessagePreview,
    messageCount,
    updatedAt: input.updatedAt,
  };

  return normalizeChatSessionList([
    nextItem,
    ...items.filter((item) => item.sessionId !== input.sessionId),
  ]);
}

export function removeChatSessionItem(
  items: readonly ChatSessionHistoryItem[],
  sessionId: number,
): readonly ChatSessionHistoryItem[] {
  return items.filter((item) => item.sessionId !== sessionId);
}

function historyFileName(accountKey: string): string {
  return `${toDraftAccountKey(accountKey)}__sessions.json`;
}

export function createChatHistoryStorage(adapter: DraftFileAdapter): ChatHistoryStorage {
  const discard = (fileName: string) => adapter.remove(fileName).catch(() => undefined);

  return {
    load: async (accountKey) => {
      const normalizedAccountKey = toDraftAccountKey(accountKey);
      const fileName = historyFileName(normalizedAccountKey);
      const raw = await adapter.read(fileName).catch(() => null);
      if (raw === null) {
        return [];
      }
      try {
        const parsed = ChatSessionHistoryEnvelopeSchema.safeParse(JSON.parse(raw));
        if (!parsed.success || parsed.data.accountKey !== normalizedAccountKey) {
          await discard(fileName);
          return [];
        }
        return normalizeChatSessionList(parsed.data.sessions);
      } catch {
        await discard(fileName);
        return [];
      }
    },
    save: async (accountKey, sessions) => {
      const normalizedAccountKey = toDraftAccountKey(accountKey);
      const normalized = normalizeChatSessionList(sessions);
      const envelope = {
        schemaVersion: 1 as const,
        accountKey: normalizedAccountKey,
        sessions: [...normalized],
      };
      await adapter.writeAtomic(historyFileName(normalizedAccountKey), JSON.stringify(envelope));
      return normalized;
    },
    clear: (accountKey) => discard(historyFileName(accountKey)),
  };
}

let defaultChatHistoryStorage: ChatHistoryStorage | null = null;

export function getDefaultChatHistoryStorage(): ChatHistoryStorage {
  defaultChatHistoryStorage ??= createChatHistoryStorage(
    createPlatformDraftAdapter(undefined, undefined, CHAT_HISTORY_DIRECTORY_NAME),
  );
  return defaultChatHistoryStorage;
}
