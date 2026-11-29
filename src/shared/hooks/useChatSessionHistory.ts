import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatbotMessageResponse } from '@/shared/api';
import {
  type ChatHistoryStorage,
  type ChatSessionHistoryItem,
  getDefaultChatHistoryStorage,
  removeChatSessionItem,
  toDraftAccountKey,
  upsertChatSessionItem,
} from '@/shared/lib';

export type UseChatSessionHistoryOptions = {
  readonly accountId?: number | string | null;
  readonly storage?: ChatHistoryStorage;
};

export type UseChatSessionHistoryResult = {
  readonly sessions: readonly ChatSessionHistoryItem[];
  readonly isLoaded: boolean;
  readonly recordTurn: (input: {
    readonly sessionId: number;
    readonly question: string;
    readonly answer: string;
    readonly timestamp: string;
  }) => Promise<void>;
  readonly syncFromMessages: (
    sessionId: number,
    messages: readonly ChatbotMessageResponse[],
  ) => Promise<void>;
  readonly removeSession: (sessionId: number) => Promise<void>;
};

export function useChatSessionHistory({
  accountId,
  storage = getDefaultChatHistoryStorage(),
}: UseChatSessionHistoryOptions): UseChatSessionHistoryResult {
  const hasAccount = accountId !== null && accountId !== undefined && accountId !== '';
  const accountKey = hasAccount ? toDraftAccountKey(accountId) : null;

  const [sessions, setSessions] = useState<readonly ChatSessionHistoryItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(!hasAccount);

  const sessionsRef = useRef<readonly ChatSessionHistoryItem[]>(sessions);
  const accountKeyRef = useRef<string | null>(accountKey);
  const storageRef = useRef(storage);

  sessionsRef.current = sessions;
  accountKeyRef.current = accountKey;
  storageRef.current = storage;

  useEffect(() => {
    let active = true;
    if (!accountKey) {
      sessionsRef.current = [];
      setSessions([]);
      setIsLoaded(true);
      return () => {
        active = false;
      };
    }

    setIsLoaded(false);
    void storageRef.current
      .load(accountKey)
      .then((loaded) => {
        if (!active || accountKeyRef.current !== accountKey) {
          return;
        }
        sessionsRef.current = loaded;
        setSessions(loaded);
        setIsLoaded(true);
      })
      .catch(() => {
        if (!active || accountKeyRef.current !== accountKey) {
          return;
        }
        sessionsRef.current = [];
        setSessions([]);
        setIsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [accountKey]);

  const commit = useCallback(async (nextSessions: readonly ChatSessionHistoryItem[]) => {
    const activeAccountKey = accountKeyRef.current;
    sessionsRef.current = nextSessions;
    setSessions(nextSessions);
    if (!activeAccountKey) {
      return;
    }
    const persisted = await storageRef.current
      .save(activeAccountKey, nextSessions)
      .catch(() => null);
    if (persisted && accountKeyRef.current === activeAccountKey) {
      sessionsRef.current = persisted;
      setSessions(persisted);
    }
  }, []);

  const recordTurn = useCallback(
    async ({
      sessionId,
      question,
      answer,
      timestamp,
    }: {
      readonly sessionId: number;
      readonly question: string;
      readonly answer: string;
      readonly timestamp: string;
    }) => {
      const next = upsertChatSessionItem(sessionsRef.current, {
        sessionId,
        question,
        preview: answer || question,
        updatedAt: timestamp,
      });
      await commit(next);
    },
    [commit],
  );

  const syncFromMessages = useCallback(
    async (sessionId: number, messages: readonly ChatbotMessageResponse[]) => {
      if (messages.length === 0) {
        return;
      }
      const firstUserMessage = messages.find((msg) => msg.sender === 'USER');
      const lastMessage = messages[messages.length - 1];
      if (!lastMessage) {
        return;
      }
      const next = upsertChatSessionItem(sessionsRef.current, {
        sessionId,
        question: firstUserMessage?.content ?? lastMessage.content,
        preview: lastMessage.content,
        messageCount: messages.length,
        updatedAt: lastMessage.createdAt,
      });
      await commit(next);
    },
    [commit],
  );

  const removeSession = useCallback(
    async (sessionId: number) => {
      const next = removeChatSessionItem(sessionsRef.current, sessionId);
      await commit(next);
    },
    [commit],
  );

  return {
    sessions,
    isLoaded,
    recordTurn,
    syncFromMessages,
    removeSession,
  };
}
