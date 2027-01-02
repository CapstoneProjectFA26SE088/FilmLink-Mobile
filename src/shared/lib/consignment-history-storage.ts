import { z } from 'zod';
import {
  containsSensitiveDraftData,
  createPlatformDraftAdapter,
  type DraftFileAdapter,
  DraftSecretError,
  toDraftAccountKey,
} from './draft-storage';

export const CONSIGNMENT_HISTORY_DIRECTORY_NAME = 'filmlink-consignment-history';
export const CONSIGNMENT_HISTORY_MAX_ITEMS = 50;

const CONSIGNMENT_ITEM_TYPES = ['CAMERA_BODY', 'LENS', 'FILM', 'ACCESSORY'] as const;
const CONSIGNMENT_BOOKING_STATUSES = ['BOOKED', 'CHECKED_IN', 'CANCELLED', 'MISSED'] as const;
const CONSIGNMENT_SALE_STATUSES = [
  'AWAITING_PAYMENT',
  'AWAITING_HANDOVER',
  'IN_DELIVERY',
  'COMPLETED',
  'CANCELLED',
  'RETURNED',
] as const;
type StoredConsignmentSaleStatus = (typeof CONSIGNMENT_SALE_STATUSES)[number];

export const SavedConsignmentBookingSchema = z.object({
  bookingId: z.number().int().positive(),
  bookingCode: z.string().min(1),
  filmLabId: z.number().int().positive(),
  labName: z.string().nullable(),
  slotStartAt: z.iso.datetime({ offset: true }),
  slotEndAt: z.iso.datetime({ offset: true }),
  itemType: z.enum(CONSIGNMENT_ITEM_TYPES),
  itemName: z.string().min(1),
  desiredPriceVnd: z.number().int().nonnegative().nullable(),
  status: z.enum(CONSIGNMENT_BOOKING_STATUSES),
  createdAt: z.iso.datetime({ offset: true }),
});
export type SavedConsignmentBooking = z.infer<typeof SavedConsignmentBookingSchema>;

export const SavedConsignmentPurchaseSchema = z.object({
  saleId: z.number().int().positive(),
  saleCode: z.string().min(1),
  listingId: z.number().int().positive(),
  title: z.string().min(1),
  filmLabId: z.number().int().positive(),
  labName: z.string().nullable(),
  totalVnd: z.number().int().nonnegative(),
  status: z.enum(CONSIGNMENT_SALE_STATUSES),
  paymentDueAt: z.iso.datetime({ offset: true }),
  transactionCode: z.string().min(1).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type SavedConsignmentPurchase = z.infer<typeof SavedConsignmentPurchaseSchema>;

export type ConsignmentHistorySnapshot = {
  readonly bookings: readonly SavedConsignmentBooking[];
  readonly purchases: readonly SavedConsignmentPurchase[];
};

const ConsignmentHistoryEnvelopeSchema = z.object({
  schemaVersion: z.literal(1),
  accountKey: z.string().min(1),
  bookings: z.array(SavedConsignmentBookingSchema),
  purchases: z.array(SavedConsignmentPurchaseSchema),
});

export type ConsignmentHistoryStorage = {
  readonly load: (accountKey: string) => Promise<ConsignmentHistorySnapshot>;
  readonly saveBooking: (
    accountKey: string,
    booking: SavedConsignmentBooking,
  ) => Promise<ConsignmentHistorySnapshot>;
  readonly savePurchase: (
    accountKey: string,
    purchase: SavedConsignmentPurchase,
  ) => Promise<ConsignmentHistorySnapshot>;
  readonly updatePurchaseStatus: (
    accountKey: string,
    saleId: number,
    status: StoredConsignmentSaleStatus,
  ) => Promise<ConsignmentHistorySnapshot>;
  readonly clear: (accountKey: string) => Promise<void>;
};

const EMPTY_SNAPSHOT: ConsignmentHistorySnapshot = {
  bookings: [],
  purchases: [],
};

function normalizeRecordList<T extends { readonly createdAt: string }>(
  items: readonly T[],
  getId: (item: T) => number,
): readonly T[] {
  const deduped = new Map<number, T>();
  for (const item of items) {
    const id = getId(item);
    if (!deduped.has(id)) {
      deduped.set(id, item);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => {
      const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return timeDiff !== 0 ? timeDiff : getId(b) - getId(a);
    })
    .slice(0, CONSIGNMENT_HISTORY_MAX_ITEMS);
}

function normalizeSnapshot(snapshot: ConsignmentHistorySnapshot): ConsignmentHistorySnapshot {
  return {
    bookings: normalizeRecordList(snapshot.bookings, (item) => item.bookingId),
    purchases: normalizeRecordList(snapshot.purchases, (item) => item.saleId),
  };
}

function historyFileName(accountKey: string): string {
  return `${toDraftAccountKey(accountKey)}__consignments.json`;
}

export function createConsignmentHistoryStorage(
  adapter: DraftFileAdapter,
): ConsignmentHistoryStorage {
  const discard = (fileName: string) => adapter.remove(fileName).catch(() => undefined);

  const loadSnapshot = async (accountKey: string): Promise<ConsignmentHistorySnapshot> => {
    const normalizedAccountKey = toDraftAccountKey(accountKey);
    const fileName = historyFileName(normalizedAccountKey);
    const raw = await adapter.read(fileName).catch(() => null);
    if (raw === null) {
      return EMPTY_SNAPSHOT;
    }
    try {
      const parsed = ConsignmentHistoryEnvelopeSchema.safeParse(JSON.parse(raw));
      if (!parsed.success || parsed.data.accountKey !== normalizedAccountKey) {
        await discard(fileName);
        return EMPTY_SNAPSHOT;
      }
      return normalizeSnapshot({
        bookings: parsed.data.bookings,
        purchases: parsed.data.purchases,
      });
    } catch {
      await discard(fileName);
      return EMPTY_SNAPSHOT;
    }
  };

  const writeSnapshot = async (
    accountKey: string,
    snapshot: ConsignmentHistorySnapshot,
  ): Promise<ConsignmentHistorySnapshot> => {
    const normalizedAccountKey = toDraftAccountKey(accountKey);
    const normalized = normalizeSnapshot(snapshot);
    const envelope = {
      schemaVersion: 1 as const,
      accountKey: normalizedAccountKey,
      bookings: [...normalized.bookings],
      purchases: [...normalized.purchases],
    };
    const content = JSON.stringify(envelope);
    if (containsSensitiveDraftData(content)) {
      throw new DraftSecretError(
        'Sensitive payment URLs, signed URLs, or tokens must never be persisted inside consignment receipts.',
      );
    }
    await adapter.writeAtomic(historyFileName(normalizedAccountKey), content);
    return normalized;
  };

  return {
    load: loadSnapshot,
    saveBooking: async (accountKey, booking) => {
      const safeBooking = SavedConsignmentBookingSchema.parse(booking);
      const serialized = JSON.stringify(safeBooking);
      if (containsSensitiveDraftData(serialized)) {
        throw new DraftSecretError(
          'Sensitive payment URLs, signed URLs, or tokens must never be persisted inside consignment receipts.',
        );
      }
      const current = await loadSnapshot(accountKey);
      return writeSnapshot(accountKey, {
        bookings: [
          safeBooking,
          ...current.bookings.filter((item) => item.bookingId !== safeBooking.bookingId),
        ],
        purchases: current.purchases,
      });
    },
    savePurchase: async (accountKey, purchase) => {
      const safePurchase = SavedConsignmentPurchaseSchema.parse(purchase);
      const serialized = JSON.stringify(safePurchase);
      if (containsSensitiveDraftData(serialized)) {
        throw new DraftSecretError(
          'Sensitive payment URLs, signed URLs, or tokens must never be persisted inside consignment receipts.',
        );
      }
      const current = await loadSnapshot(accountKey);
      return writeSnapshot(accountKey, {
        bookings: current.bookings,
        purchases: [
          safePurchase,
          ...current.purchases.filter((item) => item.saleId !== safePurchase.saleId),
        ],
      });
    },
    updatePurchaseStatus: async (accountKey, saleId, status) => {
      const current = await loadSnapshot(accountKey);
      const updatedPurchases = current.purchases.map((item) =>
        item.saleId === saleId ? { ...item, status } : item,
      );
      return writeSnapshot(accountKey, {
        bookings: current.bookings,
        purchases: updatedPurchases,
      });
    },
    clear: (accountKey) => discard(historyFileName(accountKey)),
  };
}

let defaultConsignmentHistoryStorage: ConsignmentHistoryStorage | null = null;

export function getDefaultConsignmentHistoryStorage(): ConsignmentHistoryStorage {
  defaultConsignmentHistoryStorage ??= createConsignmentHistoryStorage(
    createPlatformDraftAdapter(undefined, undefined, CONSIGNMENT_HISTORY_DIRECTORY_NAME),
  );
  return defaultConsignmentHistoryStorage;
}
