import {
  COMPLAINT_CONCLUSION_LABELS,
  COMPLAINT_STATUS_LABELS,
  type ComplaintConclusion,
  ComplaintStatus,
  ComplaintType,
  ErrorCode,
  type ServiceOrderComplaintType,
} from '../enums';

export const MIN_COMPLAINT_DESCRIPTION_CHARS = 20;
export const MAX_COMPLAINT_DESCRIPTION_CHARS = 2000;
export const MIN_COMPLAINT_STATEMENT_CHARS = 20;
export const MAX_COMPLAINT_STATEMENT_CHARS = 2000;
export const MAX_COMPLAINT_EVIDENCE_FILES = 10;
export const MAX_COMPLAINT_EVIDENCE_BYTES = 10 * 1024 * 1024;

export type ServiceOrderComplaintOption = {
  readonly value: ServiceOrderComplaintType;
  readonly label: string;
  readonly hint: string;
};

export const SERVICE_ORDER_COMPLAINT_OPTIONS: readonly ServiceOrderComplaintOption[] = [
  {
    value: ComplaintType.REFUND_REQUEST,
    label: 'Yêu cầu hoàn tiền',
    hint: 'Đơn hủy hoặc chưa thực hiện đúng cam kết cần hoàn tiền.',
  },
  {
    value: ComplaintType.DAMAGED_FILM,
    label: 'Phim bị hư hỏng',
    hint: 'Phim bị xước, cháy sáng bất thường hoặc hư hỏng vật lý.',
  },
  {
    value: ComplaintType.PAYMENT_DISPUTE,
    label: 'Tranh chấp thanh toán',
    hint: 'Sai lệch số tiền đã thanh toán, phụ phí hoặc giao dịch trùng.',
  },
  {
    value: ComplaintType.ROLL_COUNT_DISPUTE,
    label: 'Sai lệch số lượng cuộn phim',
    hint: 'Số cuộn Lab nhận hoặc trả lại không khớp với số cuộn đã giao.',
  },
  {
    value: ComplaintType.SCAN_QUALITY,
    label: 'Chất lượng ảnh scan',
    hint: 'File scan sai độ phân giải, lỗi màu nặng hoặc thiếu khung hình.',
  },
  {
    value: ComplaintType.LOST_IN_TRANSIT,
    label: 'Thất lạc khi vận chuyển',
    hint: 'Cuộn phim hoặc kiện hàng bị mất trong quá trình bàn giao.',
  },
  {
    value: ComplaintType.OTHER,
    label: 'Lý do khác',
    hint: 'Vấn đề khác liên quan đến đơn dịch vụ.',
  },
];

export function validateComplaintDescription(description: string): string | null {
  const trimmed = description.trim();
  if (trimmed.length < MIN_COMPLAINT_DESCRIPTION_CHARS) {
    return `Mô tả khiếu nại phải có ít nhất ${MIN_COMPLAINT_DESCRIPTION_CHARS} ký tự.`;
  }
  if (trimmed.length > MAX_COMPLAINT_DESCRIPTION_CHARS) {
    return `Mô tả khiếu nại không được vượt quá ${MAX_COMPLAINT_DESCRIPTION_CHARS} ký tự.`;
  }
  return null;
}

export function validateComplaintStatement(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.length < MIN_COMPLAINT_STATEMENT_CHARS) {
    return `Nội dung giải trình phải có ít nhất ${MIN_COMPLAINT_STATEMENT_CHARS} ký tự.`;
  }
  if (trimmed.length > MAX_COMPLAINT_STATEMENT_CHARS) {
    return `Nội dung giải trình không được vượt quá ${MAX_COMPLAINT_STATEMENT_CHARS} ký tự.`;
  }
  return null;
}

export function validateComplaintEvidenceCount(
  existingCount: number,
  addedCount: number,
  requireAtLeastOne = false,
): string | null {
  const safeExisting = Math.max(0, existingCount);
  const safeAdded = Math.max(0, addedCount);
  if (requireAtLeastOne && safeAdded === 0) {
    return 'Vui lòng chọn ít nhất 1 tệp bằng chứng để tải lên.';
  }
  if (safeExisting + safeAdded > MAX_COMPLAINT_EVIDENCE_FILES) {
    return `Tổng số tệp bằng chứng tối đa là ${MAX_COMPLAINT_EVIDENCE_FILES} tệp.`;
  }
  return null;
}

export function canRespondToComplaint(status: ComplaintStatus): boolean {
  return status !== ComplaintStatus.RESOLVED;
}

export function getComplaintStatusMeta(status: ComplaintStatus): {
  readonly label: string;
  readonly tone: 'warning' | 'danger' | 'success';
} {
  if (status === ComplaintStatus.AWAITING_INFORMATION) {
    return { label: COMPLAINT_STATUS_LABELS[status], tone: 'danger' };
  }
  if (status === ComplaintStatus.RESOLVED) {
    return { label: COMPLAINT_STATUS_LABELS[status], tone: 'success' };
  }
  return { label: COMPLAINT_STATUS_LABELS[status], tone: 'warning' };
}

export function getComplaintConclusionMeta(conclusion: ComplaintConclusion): {
  readonly label: string;
  readonly tone: 'success' | 'info' | 'neutral';
} {
  if (conclusion === 'FULLY_UPHELD') {
    return { label: COMPLAINT_CONCLUSION_LABELS[conclusion], tone: 'success' };
  }
  if (conclusion === 'PARTIALLY_UPHELD') {
    return { label: COMPLAINT_CONCLUSION_LABELS[conclusion], tone: 'info' };
  }
  return { label: COMPLAINT_CONCLUSION_LABELS[conclusion], tone: 'neutral' };
}

type ProblemLike = {
  readonly errorCode?: string;
  readonly detail?: string;
  readonly status?: number;
};

function extractProblemFields(error: unknown): ProblemLike {
  if (error && typeof error === 'object' && 'problem' in error) {
    const wrapped = (error as { readonly problem?: unknown }).problem;
    if (wrapped && typeof wrapped === 'object') {
      return wrapped as ProblemLike;
    }
  }
  if (error && typeof error === 'object') {
    return error as ProblemLike;
  }
  return {};
}

export function mapComplaintApiError(error: unknown): string {
  const problem = extractProblemFields(error);
  if (problem.errorCode === 'NETWORK_ERROR' || problem.status === 0) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  switch (problem.errorCode) {
    case ErrorCode.COMPLAINT_NOT_FOUND:
      return 'Không tìm thấy khiếu nại hoặc bạn không có quyền truy cập.';
    case ErrorCode.COMPLAINT_WINDOW_EXPIRED:
      return 'Đã quá thời hạn gửi khiếu nại sau khi đơn hàng đóng.';
    case ErrorCode.COMPLAINT_STATUS_INVALID:
      return 'Khiếu nại đã kết thúc hoặc trạng thái hiện tại không cho phép thao tác này.';
    case ErrorCode.COMPLAINT_EVIDENCE_INVALID:
      return 'Tệp bằng chứng không hợp lệ. Chỉ hỗ trợ ảnh JPEG/PNG hoặc PDF tối đa 10 MB (tối đa 10 tệp).';
    case ErrorCode.ORDER_NOT_FOUND:
      return 'Không tìm thấy đơn dịch vụ để mở khiếu nại.';
    case ErrorCode.VALIDATION_ERROR:
      if (typeof problem.detail === 'string' && problem.detail.trim().length > 0) {
        return problem.detail;
      }
      return 'Thông tin khiếu nại chưa hợp lệ. Vui lòng kiểm tra lại nội dung và tệp đính kèm.';
    default:
      if (typeof problem.detail === 'string' && problem.detail.trim().length > 0) {
        return problem.detail;
      }
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Không thể xử lý yêu cầu khiếu nại. Vui lòng thử lại.';
  }
}
