import type { ServiceOrderDetailResponse } from '@/shared/api';
import { MAX_ROLL_COUNT, type ReorderBookingSeed, type ReorderRollSeed } from '@/shared/domain';

export function canReorderServiceOrder(detail: ServiceOrderDetailResponse): boolean {
  return detail.lab !== null && detail.rolls.length > 0;
}

export function buildReorderSeedFromOrderDetail(
  detail: ServiceOrderDetailResponse,
): ReorderBookingSeed | null {
  if (!detail.lab || detail.rolls.length === 0) {
    return null;
  }

  const rolls: ReorderRollSeed[] = [...detail.rolls]
    .sort((a, b) => a.rollSequence - b.rollSequence)
    .slice(0, MAX_ROLL_COUNT)
    .map((roll) => ({
      servicePackageId: roll.servicePackageId,
      scanOptionId: roll.servicePackageScanOptionId ?? null,
      filmStockId: roll.filmStockId ?? null,
      filmStockNameText: roll.filmStockId ? '' : (roll.filmStockNameText ?? ''),
      exposureCount: roll.exposureCount,
      shootingIso: roll.shootingIso ?? 400,
      pushPullStops: roll.pushPullStops,
    }));

  return {
    sourceOrderId: detail.id,
    labId: detail.lab.id,
    serviceTier: detail.serviceTier,
    handoverMethod: detail.filmHandoverMethod,
    ...(detail.customerAddressLine ? { pickupAddress: detail.customerAddressLine } : {}),
    ...(detail.customerDistrict ? { pickupDistrict: detail.customerDistrict } : {}),
    ...(detail.customerProvince ? { pickupProvince: detail.customerProvince } : {}),
    ...(detail.customerPhone ? { pickupPhone: detail.customerPhone } : {}),
    ...(detail.specialRequest ? { customerNote: detail.specialRequest } : {}),
    rolls,
  };
}
