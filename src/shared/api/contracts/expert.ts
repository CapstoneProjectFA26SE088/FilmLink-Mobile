import { z } from 'zod';
import {
  isValidExpertHttpUrl,
  MAX_EXPERT_ARTICLE_CONTENT_CHARS,
  MAX_EXPERT_ARTICLE_TITLE_CHARS,
  MAX_EXPERT_EXPERIENCE_CHARS,
  MAX_EXPERT_PORTFOLIO_TOTAL_CHARS,
  MAX_EXPERT_PORTFOLIO_URLS,
  MIN_EXPERT_ARTICLE_CONTENT_CHARS,
  MIN_EXPERT_ARTICLE_TITLE_CHARS,
  MIN_EXPERT_EXPERIENCE_CHARS,
  MIN_EXPERT_PORTFOLIO_URLS,
  sumExpertPortfolioUrlChars,
} from '@/shared/domain';
import { createPageResponseSchema, IsoTimestampSchema, PositiveIdSchema } from './common';

export const EXPERT_APPLICATION_STATUS_VALUES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED'] as const;
export const ExpertApplicationStatusSchema = z.enum(EXPERT_APPLICATION_STATUS_VALUES);
export type ExpertApplicationStatusValue = z.infer<typeof ExpertApplicationStatusSchema>;

export const ExpertApplicantResponseSchema = z.object({
  accountId: PositiveIdSchema,
  displayName: z.string().min(1),
  email: z.string().min(1),
  accountCreatedAt: IsoTimestampSchema,
  closedOrderCount: z.number().int().nonnegative(),
});
export type ExpertApplicantResponse = z.infer<typeof ExpertApplicantResponseSchema>;

export const ExpertApplicationResponseSchema = z.object({
  id: PositiveIdSchema,
  status: ExpertApplicationStatusSchema,
  portfolioUrls: z.array(z.string()),
  experienceSummary: z.string(),
  rejectionReason: z.string().nullable(),
  reviewedAt: IsoTimestampSchema.nullable(),
  createdAt: IsoTimestampSchema,
  applicant: ExpertApplicantResponseSchema.optional(),
});
export type ExpertApplicationResponse = z.infer<typeof ExpertApplicationResponseSchema>;

const PortfolioHttpUrlSchema = z
  .string()
  .trim()
  .refine(isValidExpertHttpUrl, { message: 'Portfolio URL must use http or https scheme' });

export const SubmitExpertApplicationRequestSchema = z.object({
  portfolioUrls: z
    .array(PortfolioHttpUrlSchema)
    .min(MIN_EXPERT_PORTFOLIO_URLS)
    .max(MAX_EXPERT_PORTFOLIO_URLS)
    .refine((urls) => sumExpertPortfolioUrlChars(urls) <= MAX_EXPERT_PORTFOLIO_TOTAL_CHARS, {
      message: 'Combined portfolioUrls length exceeds 500 characters',
    }),
  experienceSummary: z
    .string()
    .trim()
    .min(MIN_EXPERT_EXPERIENCE_CHARS)
    .max(MAX_EXPERT_EXPERIENCE_CHARS),
});
export type SubmitExpertApplicationRequest = z.infer<typeof SubmitExpertApplicationRequestSchema>;

export const EXPERT_ARTICLE_CATEGORIES = [
  'TUTORIAL',
  'FILM_REVIEW',
  'CAMERA_REVIEW',
  'LENS_REVIEW',
] as const;
export const ExpertArticleCategorySchema = z.enum(EXPERT_ARTICLE_CATEGORIES);
export type ExpertArticleCategory = z.infer<typeof ExpertArticleCategorySchema>;

export const EXPERT_ARTICLE_STATUSES = ['PUBLISHED', 'HIDDEN', 'REMOVED'] as const;
export const ExpertArticleStatusSchema = z.enum(EXPERT_ARTICLE_STATUSES);
export type ExpertArticleStatus = z.infer<typeof ExpertArticleStatusSchema>;

export const EXPERT_ARTICLE_KB_STATUSES = [
  'NOT_SUBMITTED',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export const ExpertArticleKbStatusSchema = z.enum(EXPERT_ARTICLE_KB_STATUSES);
export type ExpertArticleKbStatus = z.infer<typeof ExpertArticleKbStatusSchema>;

export const ExpertArticleAuthorResponseSchema = z.object({
  accountId: PositiveIdSchema.optional(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  expert: z.boolean(),
});
export type ExpertArticleAuthorResponse = z.infer<typeof ExpertArticleAuthorResponseSchema>;

export const ExpertArticleResponseSchema = z.object({
  id: PositiveIdSchema,
  title: z.string().min(1),
  category: ExpertArticleCategorySchema,
  content: z.string().nullable().optional(),
  excerpt: z.string(),
  status: ExpertArticleStatusSchema,
  kbStatus: ExpertArticleKbStatusSchema,
  inKnowledgeBase: z.boolean(),
  kbRejectionReason: z.string().nullable().optional(),
  author: ExpertArticleAuthorResponseSchema,
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  version: z.number().int().nonnegative(),
  editable: z.boolean(),
});
export type ExpertArticleResponse = z.infer<typeof ExpertArticleResponseSchema>;

export const ExpertArticlePageSchema = createPageResponseSchema(ExpertArticleResponseSchema);

export const SaveExpertArticleRequestSchema = z.object({
  title: z.string().trim().min(MIN_EXPERT_ARTICLE_TITLE_CHARS).max(MAX_EXPERT_ARTICLE_TITLE_CHARS),
  category: ExpertArticleCategorySchema,
  content: z
    .string()
    .trim()
    .min(MIN_EXPERT_ARTICLE_CONTENT_CHARS)
    .max(MAX_EXPERT_ARTICLE_CONTENT_CHARS),
});
export type SaveExpertArticleRequest = z.infer<typeof SaveExpertArticleRequestSchema>;
