import { z } from 'zod';
import { PaperSurface, ProfileSource, SimulationFormatPreset } from '@/shared/domain';
import { IsoTimestampSchema, PositiveIdSchema } from './common';

export const ScanProfileSchema = z.object({
  temperature: z.number().int().min(-100).max(100),
  tint: z.number().int().min(-100).max(100),
  saturation: z.number().int().min(-100).max(100),
  contrast: z.number().int().min(-100).max(100),
  density: z.number().min(-2).max(2),
});
export type ScanProfile = z.infer<typeof ScanProfileSchema>;

export const PrintProfileSchema = z.object({
  brightness: z.number().int().min(-100).max(100),
  cyan: z.number().int().min(-50).max(50),
  magenta: z.number().int().min(-50).max(50),
  yellow: z.number().int().min(-50).max(50),
  paperSurface: z.enum(PaperSurface).nullable().optional().default(PaperSurface.LUSTRE),
});
export type PrintProfile = z.infer<typeof PrintProfileSchema>;

export const ScanPrintProfileSchema = z.object({
  scan: ScanProfileSchema,
  print: PrintProfileSchema,
});
export type ScanPrintProfile = z.infer<typeof ScanPrintProfileSchema>;

export const SuggestScanPrintProfileRequestSchema = z.object({
  filmLabId: PositiveIdSchema,
  description: z.string().trim().min(1).max(300),
});
export type SuggestScanPrintProfileRequest = z.infer<typeof SuggestScanPrintProfileRequestSchema>;

export const ScanPrintProfileResponseSchema = z.object({
  source: z.enum(ProfileSource),
  profile: ScanPrintProfileSchema,
  explanations: z.record(z.string(), z.string()),
  fallbackMessage: z.string().nullable(),
  clampedFields: z.array(z.string()),
});
export type ScanPrintProfileResponse = z.infer<typeof ScanPrintProfileResponseSchema>;

export const ProfileRangeSpecSchema = z.object({
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
});
export type ProfileRangeSpec = z.infer<typeof ProfileRangeSpecSchema>;

export const ScanPrintProfileRangesResponseSchema = z.object({
  scan: z.record(z.string(), ProfileRangeSpecSchema),
  print: z.record(z.string(), ProfileRangeSpecSchema),
  paperSurfaces: z.array(z.enum(PaperSurface)),
  defaultPaperSurface: z.enum(PaperSurface),
});
export type ScanPrintProfileRangesResponse = z.infer<typeof ScanPrintProfileRangesResponseSchema>;

export const SimulationFilmStockResponseSchema = z.object({
  filmStockId: PositiveIdSchema,
  manufacturer: z.string().min(1),
  stockName: z.string().min(1),
  iso: z.number().int().nullable(),
  monochrome: z.boolean(),
});
export type SimulationFilmStockResponse = z.infer<typeof SimulationFilmStockResponseSchema>;
export const SimulationFilmStockListSchema = z.array(SimulationFilmStockResponseSchema);

export const CreateFilmSimulationRequestSchema = z.object({
  filmStockId: PositiveIdSchema,
  formatPreset: z.enum(SimulationFormatPreset),
  pushPullStops: z.number().int(),
});
export type CreateFilmSimulationRequest = z.infer<typeof CreateFilmSimulationRequestSchema>;

export const FilmSimulationResponseSchema = z.object({
  id: PositiveIdSchema,
  filmStockId: PositiveIdSchema,
  filmStockName: z.string().min(1),
  formatPreset: z.enum(SimulationFormatPreset),
  pushPullStops: z.number().int().min(-1).max(2),
  previewUrl: z.string().min(1),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  outputSha256: z.string().min(1),
  expiresAt: IsoTimestampSchema,
  notice: z.string().min(1),
});
export type FilmSimulationResponse = z.infer<typeof FilmSimulationResponseSchema>;

export const RECOMMENDATION_CRITERION_CODES = [
  'PROFILE_MATCH',
  'DISTANCE',
  'RATING',
  'ON_TIME',
  'ORDER_HISTORY',
] as const;
export type RecommendationCriterionCode = (typeof RECOMMENDATION_CRITERION_CODES)[number];

export const RecommendationCriterionResponseSchema = z.object({
  code: z.enum(RECOMMENDATION_CRITERION_CODES),
  label: z.string().min(1),
  weight: z.number().nonnegative(),
  included: z.boolean(),
  effectiveWeight: z.number().nonnegative().nullable(),
  value: z.number().min(0).max(1).nullable(),
  points: z.number().nonnegative().nullable(),
  neutral: z.boolean(),
  evidence: z.string().min(1),
});
export type RecommendationCriterionResponse = z.infer<typeof RecommendationCriterionResponseSchema>;

export const LabRecommendationItemResponseSchema = z.object({
  labId: PositiveIdSchema,
  name: z.string().min(1),
  address: z.string(),
  distanceKm: z.number().nonnegative().nullable(),
  score: z.number().min(0).max(100),
  reason: z.string().min(1),
  sponsored: z.boolean(),
  averageRating: z.number().min(0).max(5).nullable(),
  onTimeRate: z.number().min(0).max(1).nullable(),
  minPriceVnd: z.number().int().nonnegative(),
  criteria: z.array(RecommendationCriterionResponseSchema),
});
export type LabRecommendationItemResponse = z.infer<typeof LabRecommendationItemResponseSchema>;

export const LabRecommendationResponseSchema = z.object({
  items: z.array(LabRecommendationItemResponseSchema),
  fallback: z.boolean(),
  messageCode: z.string().nullable().optional().default(null),
  coldStart: z.boolean(),
  radiusKm: z.number().nonnegative().nullable().optional().default(null),
  radiusExpandedTo: z.number().nonnegative().nullable().optional().default(null),
  notice: z.string().nullable().optional().default(null),
  generatedAt: IsoTimestampSchema,
  cached: z.boolean(),
});
export type LabRecommendationResponse = z.infer<typeof LabRecommendationResponseSchema>;

export const RecommendationCriterionDescriptionResponseSchema = z.object({
  code: z.enum(RECOMMENDATION_CRITERION_CODES),
  label: z.string().min(1),
  weight: z.number().nonnegative(),
  description: z.string().min(1),
});
export type RecommendationCriterionDescriptionResponse = z.infer<
  typeof RecommendationCriterionDescriptionResponseSchema
>;

export const LabRecommendationCriteriaResponseSchema = z.object({
  scoreRange: z.string().min(1),
  deterministic: z.boolean(),
  criteria: z.array(RecommendationCriterionDescriptionResponseSchema),
  neutralValue: z.number().min(0).max(1),
  neutralRule: z.string().min(1),
  missingLocationRule: z.string().min(1),
  hardFilters: z.array(z.string()),
  exclusions: z.array(z.string()),
  notUsed: z.array(z.string()),
  tieBreak: z.string().min(1),
  aiRole: z.string().min(1),
});
export type LabRecommendationCriteriaResponse = z.infer<
  typeof LabRecommendationCriteriaResponseSchema
>;

export const LabRecommendationParamsSchema = z
  .object({
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    radiusKm: z.number().min(1).max(50).optional(),
    filmFormatId: PositiveIdSchema.optional(),
    filmProcessId: PositiveIdSchema.optional(),
  })
  .superRefine((params, ctx) => {
    const hasLat = params.lat !== undefined;
    const hasLng = params.lng !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: 'custom',
        path: [hasLat ? 'lng' : 'lat'],
        message: 'lat and lng must both be provided together.',
      });
    }
  });
export type LabRecommendationParams = z.infer<typeof LabRecommendationParamsSchema>;
