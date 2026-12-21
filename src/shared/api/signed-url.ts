import { ErrorCode } from '@/shared/domain';
import { normalizeProblemDetail } from '@/shared/lib';

export function isSignedUrlExpiredError(error: unknown): boolean {
  const problem = normalizeProblemDetail(error);
  return problem.status === 403 && problem.errorCode === ErrorCode.STORAGE_LINK_INVALID;
}
