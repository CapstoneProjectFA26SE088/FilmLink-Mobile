import type { SimulationFilmStockResponse } from '@/shared/api';
import { ErrorCode, SimulationFormatPreset } from '@/shared/domain';
import {
  getErrorMessage,
  hasErrorCode,
  isNetworkError,
  normalizeProblemDetail,
  shortSha256,
} from '@/shared/lib';

export type SimulationPushPullStop = -1 | 0 | 1 | 2;

export const SIMULATION_PUSH_PULL_STOPS: readonly SimulationPushPullStop[] = [-1, 0, 1, 2];

export const SIMULATION_FORMAT_PRESET_OPTIONS: ReadonlyArray<{
  readonly value: SimulationFormatPreset;
  readonly label: string;
}> = [
  { value: SimulationFormatPreset.FORMAT_35MM, label: '35mm (3:2)' },
  { value: SimulationFormatPreset.FORMAT_120_645, label: '120 6×4.5 (4:3)' },
  { value: SimulationFormatPreset.FORMAT_120_66, label: '120 6×6 (1:1)' },
  { value: SimulationFormatPreset.FORMAT_120_67, label: '120 6×7 (7:6)' },
];

export function formatSimulationFormatLabel(preset: SimulationFormatPreset): string {
  const found = SIMULATION_FORMAT_PRESET_OPTIONS.find((item) => item.value === preset);
  return found ? found.label : preset;
}

export function formatSimulationPushPullLabel(stops: number): string {
  if (stops === 0) {
    return '0 stop';
  }
  return stops > 0 ? `+${stops} stop` : `${stops} stop`;
}

export function formatSimulationStockLabel(stock: SimulationFilmStockResponse): string {
  const isoText = stock.iso !== null ? ` · ISO ${stock.iso}` : '';
  const modeText = stock.monochrome ? ' · Đen trắng' : '';
  return `${stock.manufacturer} ${stock.stockName}${isoText}${modeText}`;
}

export function shortSimulationSha256(hash: string): string {
  return shortSha256(hash, 10, 6);
}

export function isSimulationExpiredError(error: unknown): boolean {
  if (
    hasErrorCode(error, ErrorCode.AI_SIMULATION_EXPIRED) ||
    hasErrorCode(error, ErrorCode.AI_SIMULATION_NOT_FOUND)
  ) {
    return true;
  }
  const { status } = normalizeProblemDetail(error);
  return status === 410 || status === 404;
}

export function validateSimulationSubmission(input: {
  readonly isAuthenticated: boolean;
  readonly filmStockId: number | null;
  readonly hasAsset: boolean;
}): string | null {
  if (!input.isAuthenticated) {
    return 'Vui lòng đăng nhập để sử dụng phòng giả lập màu Film.';
  }
  if (!input.hasAsset) {
    return 'Vui lòng chọn hoặc chụp một ảnh JPG/PNG (tối đa 10 MB) để giả lập.';
  }
  if (input.filmStockId === null || input.filmStockId <= 0) {
    return 'Vui lòng chọn dòng phim hỗ trợ giả lập.';
  }
  return null;
}

function pickMessageOrFallback(error: unknown, fallback: string): string {
  const detail = getErrorMessage(error, fallback).trim();
  return detail.length > 0 ? detail : fallback;
}

export function mapSimulationApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra mạng.';
  }
  if (hasErrorCode(error, ErrorCode.AI_SIMULATION_EXPIRED)) {
    return pickMessageOrFallback(error, 'Ảnh giả lập đã hết hạn sau 24 giờ. Hãy tạo lại.');
  }
  if (hasErrorCode(error, ErrorCode.AI_SIMULATION_NOT_AVAILABLE)) {
    return pickMessageOrFallback(
      error,
      'Dòng phim chưa giả lập được hoặc push/pull nằm ngoài −1 đến +2 stop.',
    );
  }
  if (hasErrorCode(error, ErrorCode.AI_SIMULATION_NOT_FOUND)) {
    return pickMessageOrFallback(error, 'Không tìm thấy ảnh giả lập hoặc ảnh đã bị dọn.');
  }
  if (hasErrorCode(error, ErrorCode.AUTHENTICATION_REQUIRED)) {
    return 'Vui lòng đăng nhập để sử dụng phòng giả lập màu Film.';
  }
  if (hasErrorCode(error, ErrorCode.VALIDATION_ERROR)) {
    return pickMessageOrFallback(
      error,
      'Ảnh hoặc thông số giả lập chưa hợp lệ (JPG/PNG tối đa 10 MB).',
    );
  }
  return getErrorMessage(error);
}
