import { useCallback, useEffect, useRef, useState } from 'react';
import type { ConsignmentSaleStatus } from '@/shared/domain';
import {
  type ConsignmentHistorySnapshot,
  type ConsignmentHistoryStorage,
  getDefaultConsignmentHistoryStorage,
  type SavedConsignmentBooking,
  type SavedConsignmentPurchase,
  toDraftAccountKey,
} from '@/shared/lib';

export type UseConsignmentHistoryOptions = {
  readonly accountId?: number | string | null;
  readonly storage?: ConsignmentHistoryStorage;
};

export type UseConsignmentHistoryResult = {
  readonly bookings: readonly SavedConsignmentBooking[];
  readonly purchases: readonly SavedConsignmentPurchase[];
  readonly isLoaded: boolean;
  readonly recordBooking: (booking: SavedConsignmentBooking) => Promise<void>;
  readonly recordPurchase: (purchase: SavedConsignmentPurchase) => Promise<void>;
  readonly updatePurchaseStatus: (saleId: number, status: ConsignmentSaleStatus) => Promise<void>;
};

const EMPTY_HISTORY: ConsignmentHistorySnapshot = {
  bookings: [],
  purchases: [],
};

export function useConsignmentHistory({
  accountId,
  storage = getDefaultConsignmentHistoryStorage(),
}: UseConsignmentHistoryOptions): UseConsignmentHistoryResult {
  const hasAccount = accountId !== null && accountId !== undefined && accountId !== '';
  const accountKey = hasAccount ? toDraftAccountKey(accountId) : null;

  const [snapshot, setSnapshot] = useState<ConsignmentHistorySnapshot>(EMPTY_HISTORY);
  const [isLoaded, setIsLoaded] = useState(!hasAccount);

  const accountKeyRef = useRef<string | null>(accountKey);
  const storageRef = useRef(storage);

  accountKeyRef.current = accountKey;
  storageRef.current = storage;

  useEffect(() => {
    let active = true;
    if (!accountKey) {
      setSnapshot(EMPTY_HISTORY);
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
        setSnapshot(loaded);
        setIsLoaded(true);
      })
      .catch(() => {
        if (!active || accountKeyRef.current !== accountKey) {
          return;
        }
        setSnapshot(EMPTY_HISTORY);
        setIsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [accountKey]);

  const recordBooking = useCallback(async (booking: SavedConsignmentBooking) => {
    const activeAccountKey = accountKeyRef.current;
    if (!activeAccountKey) {
      setSnapshot((prev) => ({
        bookings: [
          booking,
          ...prev.bookings.filter((item) => item.bookingId !== booking.bookingId),
        ],
        purchases: prev.purchases,
      }));
      return;
    }
    const next = await storageRef.current.saveBooking(activeAccountKey, booking).catch(() => null);
    if (next && accountKeyRef.current === activeAccountKey) {
      setSnapshot(next);
    }
  }, []);

  const recordPurchase = useCallback(async (purchase: SavedConsignmentPurchase) => {
    const activeAccountKey = accountKeyRef.current;
    if (!activeAccountKey) {
      setSnapshot((prev) => ({
        bookings: prev.bookings,
        purchases: [purchase, ...prev.purchases.filter((item) => item.saleId !== purchase.saleId)],
      }));
      return;
    }
    const next = await storageRef.current
      .savePurchase(activeAccountKey, purchase)
      .catch(() => null);
    if (next && accountKeyRef.current === activeAccountKey) {
      setSnapshot(next);
    }
  }, []);

  const updatePurchaseStatus = useCallback(
    async (saleId: number, status: ConsignmentSaleStatus) => {
      const activeAccountKey = accountKeyRef.current;
      if (!activeAccountKey) {
        setSnapshot((prev) => ({
          bookings: prev.bookings,
          purchases: prev.purchases.map((item) =>
            item.saleId === saleId ? { ...item, status } : item,
          ),
        }));
        return;
      }
      const next = await storageRef.current
        .updatePurchaseStatus(activeAccountKey, saleId, status)
        .catch(() => null);
      if (next && accountKeyRef.current === activeAccountKey) {
        setSnapshot(next);
      }
    },
    [],
  );

  return {
    bookings: snapshot.bookings,
    purchases: snapshot.purchases,
    isLoaded,
    recordBooking,
    recordPurchase,
    updatePurchaseStatus,
  };
}
