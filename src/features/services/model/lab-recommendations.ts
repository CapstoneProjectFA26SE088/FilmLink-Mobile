import type { LabRecommendationParams, RecommendationCriterionResponse } from '@/shared/api';
import { getErrorMessage, isNetworkError } from '@/shared/lib';

export type LabRecommendationFilterInput = {
  readonly filmFormatId?: number | 'ALL';
  readonly filmProcessId?: number | 'ALL';
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
};

export function buildRecommendationParams(
  input: LabRecommendationFilterInput,
): LabRecommendationParams {
  const hasCoords =
    typeof input.lat === 'number' &&
    Number.isFinite(input.lat) &&
    typeof input.lng === 'number' &&
    Number.isFinite(input.lng);
  return {
    ...(typeof input.filmFormatId === 'number' && input.filmFormatId > 0
      ? { filmFormatId: input.filmFormatId }
      : {}),
    ...(typeof input.filmProcessId === 'number' && input.filmProcessId > 0
      ? { filmProcessId: input.filmProcessId }
      : {}),
    ...(hasCoords ? { lat: input.lat as number, lng: input.lng as number } : {}),
    ...(hasCoords &&
    typeof input.radiusKm === 'number' &&
    input.radiusKm >= 1 &&
    input.radiusKm <= 50
      ? { radiusKm: input.radiusKm }
      : {}),
  };
}

export function formatRecommendationScore(score: number): string {
  if (!Number.isFinite(score)) {
    return '0';
  }
  const clamped = Math.min(100, Math.max(0, score));
  return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1);
}

export function formatOnTimeRatePercent(rate: number | null): string {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    return 'Chưa đủ dữ liệu';
  }
  const pct = Math.min(100, Math.max(0, Math.round(rate * 100)));
  return `${pct}%`;
}

export function formatRatingDisplay(rating: number | null): string {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    return 'Chưa có đánh giá';
  }
  return `${rating.toFixed(1)}/5`;
}

export function computeCriterionBarPercent(
  criterion: Pick<RecommendationCriterionResponse, 'included' | 'value'>,
): number {
  if (!criterion.included || typeof criterion.value !== 'number') {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(criterion.value * 100)));
}

export function mapRecommendationApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ gợi ý Lab. Vui lòng thử lại.';
  }
  return getErrorMessage(error) || 'Chưa thể tải gợi ý Phòng Lab lúc này. Vui lòng thử lại.';
}
