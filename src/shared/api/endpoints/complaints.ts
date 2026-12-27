import { z } from 'zod';
import { MAX_COMPLAINT_EVIDENCE_FILES } from '@/shared/domain';
import {
  type ComplaintDetailResponse,
  ComplaintDetailResponseSchema,
  ComplaintSummaryPageSchema,
  type ComplaintSummaryResponse,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  PositiveIdSchema,
  type SubmitComplaintRequest,
  SubmitComplaintRequestSchema,
  type SubmitComplaintStatementRequest,
  SubmitComplaintStatementRequestSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';

export type ComplaintEvidenceUploadFile = Omit<MultipartFile, 'field'>;

export type ComplaintsApi = {
  readonly submitOrderComplaint: (
    payload: SubmitComplaintRequest,
    evidence?: readonly ComplaintEvidenceUploadFile[],
  ) => Promise<ComplaintDetailResponse>;
  readonly fetchMyComplaints: (
    params?: PaginationParams,
  ) => Promise<PageResponse<ComplaintSummaryResponse>>;
  readonly fetchComplaintDetail: (complaintId: number) => Promise<ComplaintDetailResponse>;
  readonly addComplaintStatement: (
    complaintId: number,
    payload: SubmitComplaintStatementRequest,
    evidence?: readonly ComplaintEvidenceUploadFile[],
  ) => Promise<ComplaintDetailResponse>;
  readonly addComplaintEvidence: (
    complaintId: number,
    evidence: readonly ComplaintEvidenceUploadFile[],
  ) => Promise<ComplaintDetailResponse>;
};

const OptionalEvidenceSchema = z.array(z.unknown()).max(MAX_COMPLAINT_EVIDENCE_FILES);
const RequiredEvidenceSchema = z.array(z.unknown()).min(1).max(MAX_COMPLAINT_EVIDENCE_FILES);

function mapEvidenceFiles(files: readonly ComplaintEvidenceUploadFile[], count: number) {
  return files.slice(0, count).map((file) => ({ ...file, field: 'evidence' }));
}

export function createComplaintsApi(client: HttpClient): ComplaintsApi {
  return {
    submitOrderComplaint: (payload, evidence = []) => {
      const parsedPayload = SubmitComplaintRequestSchema.parse(payload);
      const validatedFiles = OptionalEvidenceSchema.parse(evidence);
      return client.multipartPost(
        '/complaints',
        {
          data: parsedPayload,
          files: mapEvidenceFiles(evidence, validatedFiles.length),
        },
        ComplaintDetailResponseSchema,
      );
    },
    fetchMyComplaints: (params) => {
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get('/me/complaints', ComplaintSummaryPageSchema, { query });
    },
    fetchComplaintDetail: (complaintId) => {
      const id = PositiveIdSchema.parse(complaintId);
      return client.get(`/complaints/${id}`, ComplaintDetailResponseSchema);
    },
    addComplaintStatement: (complaintId, payload, evidence = []) => {
      const id = PositiveIdSchema.parse(complaintId);
      const parsedPayload = SubmitComplaintStatementRequestSchema.parse(payload);
      const validatedFiles = OptionalEvidenceSchema.parse(evidence);
      return client.multipartPost(
        `/complaints/${id}/statements`,
        {
          data: parsedPayload,
          files: mapEvidenceFiles(evidence, validatedFiles.length),
        },
        ComplaintDetailResponseSchema,
      );
    },
    addComplaintEvidence: (complaintId, evidence) => {
      const id = PositiveIdSchema.parse(complaintId);
      const validatedFiles = RequiredEvidenceSchema.parse(evidence);
      return client.multipartPost(
        `/complaints/${id}/evidence`,
        {
          files: mapEvidenceFiles(evidence, validatedFiles.length),
        },
        ComplaintDetailResponseSchema,
      );
    },
  };
}
