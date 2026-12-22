import { z } from 'zod';
import { createPageResponseSchema, IsoTimestampSchema, PositiveIdSchema } from './common';

export const FilmLabOpeningHourSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  closed: z.boolean(),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
});
export type FilmLabOpeningHour = z.infer<typeof FilmLabOpeningHourSchema>;

export const FilmLabImageResponseSchema = z.object({
  id: PositiveIdSchema,
  displayOrder: z.number().int().nonnegative(),
  url: z.string().min(1),
});
export type FilmLabImageResponse = z.infer<typeof FilmLabImageResponseSchema>;

export const PublicCatalogRefSchema = z.object({
  id: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
});
export type PublicCatalogRef = z.infer<typeof PublicCatalogRefSchema>;

export const PublicScanOptionSchema = z.object({
  id: PositiveIdSchema,
  resolutionLabel: z.string().min(1),
  priceVnd: z.number().int().nonnegative(),
});
export type PublicScanOption = z.infer<typeof PublicScanOptionSchema>;

export const PublicPrintPriceTierSchema = z.object({
  minQuantity: z.number().int().min(1).max(500),
  unitPriceVnd: z.number().int().min(1),
});
export type PublicPrintPriceTier = z.infer<typeof PublicPrintPriceTierSchema>;

export const PublicPrintSizePriceSchema = z.object({
  printSizeId: PositiveIdSchema,
  code: z.string().min(1),
  displayName: z.string().min(1),
  tiers: z.array(PublicPrintPriceTierSchema),
});
export type PublicPrintSizePrice = z.infer<typeof PublicPrintSizePriceSchema>;

export const PublicServicePackageSchema = z.object({
  id: PositiveIdSchema,
  packageName: z.string().min(1),
  serviceType: PublicCatalogRefSchema,
  filmProcess: PublicCatalogRefSchema,
  filmFormat: PublicCatalogRefSchema,
  priceVnd: z.number().int().nonnegative(),
  turnaroundDays: z.number().int().positive(),
  pushPullAvailable: z.boolean(),
  pushPullSurchargePerStopVnd: z.number().int().nonnegative().nullable(),
  scanOptions: z.array(PublicScanOptionSchema),
});
export type PublicServicePackage = z.infer<typeof PublicServicePackageSchema>;

export const PublicFilmLabSummaryResponseSchema = z.object({
  id: PositiveIdSchema,
  labName: z.string().min(1),
  addressLine: z.string(),
  district: z.string(),
  province: z.string(),
  coverImageUrl: z.string().nullable(),
  minPriceVnd: z.number().int().nonnegative(),
  distanceKm: z.number().nonnegative().nullable(),
});
export type PublicFilmLabSummaryResponse = z.infer<typeof PublicFilmLabSummaryResponseSchema>;

export const PublicFilmLabSummaryPageSchema = createPageResponseSchema(
  PublicFilmLabSummaryResponseSchema,
);

export const PublicFilmLabResponseSchema = z.object({
  id: PositiveIdSchema,
  labName: z.string().min(1),
  description: z.string().nullable(),
  addressLine: z.string(),
  district: z.string(),
  province: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  openingHours: z.array(FilmLabOpeningHourSchema),
  images: z.array(FilmLabImageResponseSchema),
  packages: z.array(PublicServicePackageSchema),
  printPrices: z.array(PublicPrintSizePriceSchema).optional().default([]),
  expressAvailable: z.boolean().optional().default(false),
  expressSurchargePercent: z.number().int().nonnegative().nullable().optional().default(null),
  expressCommitmentWorkingDays: z.number().int().positive().nullable().optional().default(null),
});
export type PublicFilmLabResponse = z.infer<typeof PublicFilmLabResponseSchema>;

export const FilmLabOfferResponseSchema = z.object({
  filmFormat: PublicCatalogRefSchema,
  filmProcess: PublicCatalogRefSchema,
  minPriceVnd: z.number().int().nonnegative(),
  minTurnaroundDays: z.number().int().positive(),
});
export type FilmLabOfferResponse = z.infer<typeof FilmLabOfferResponseSchema>;

export const FilmLabComparisonItemResponseSchema = z.object({
  id: PositiveIdSchema,
  labName: z.string().min(1),
  addressLine: z.string(),
  district: z.string(),
  province: z.string(),
  distanceKm: z.number().nonnegative().nullable(),
  filmFormats: z.array(PublicCatalogRefSchema),
  filmProcesses: z.array(PublicCatalogRefSchema),
  offers: z.array(FilmLabOfferResponseSchema),
  printAvailable: z.boolean(),
  standardTurnaroundDaysMin: z.number().int().positive().nullable(),
  standardTurnaroundDaysMax: z.number().int().positive().nullable(),
  expressCommitmentWorkingDays: z.number().int().positive().nullable(),
  expressAvailable: z.boolean(),
  expressSurchargePercent: z.number().int().nonnegative().nullable(),
  averageRating: z.number().min(0).max(5).nullable(),
  reviewCount: z.number().int().nonnegative(),
  onTimeRate: z.number().min(0).max(1).nullable(),
  acceptingOrders: z.boolean(),
});
export type FilmLabComparisonItemResponse = z.infer<typeof FilmLabComparisonItemResponseSchema>;

export const FilmLabComparisonResponseSchema = z.object({
  labs: z.array(FilmLabComparisonItemResponseSchema),
});
export type FilmLabComparisonResponse = z.infer<typeof FilmLabComparisonResponseSchema>;

export const CompareFilmLabsParamsSchema = z
  .object({
    ids: z
      .array(PositiveIdSchema)
      .min(2)
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length, 'ids must be unique.'),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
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
export type CompareFilmLabsParams = z.infer<typeof CompareFilmLabsParamsSchema>;

export const PublicFilmLabSearchParamsSchema = z
  .object({
    filmProcessId: PositiveIdSchema.optional(),
    filmFormatId: PositiveIdSchema.optional(),
    serviceTypeId: PositiveIdSchema.optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    radiusKm: z.number().min(1).max(50).optional(),
    sort: z.enum(['price', 'distance']).optional(),
    page: z.number().int().nonnegative().optional(),
    size: z.number().int().min(1).max(100).optional(),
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
    if ((params.radiusKm !== undefined || params.sort === 'distance') && !(hasLat && hasLng)) {
      ctx.addIssue({
        code: 'custom',
        path: [params.radiusKm !== undefined ? 'radiusKm' : 'sort'],
        message: 'radiusKm and sort=distance require lat and lng.',
      });
    }
  });
export type PublicFilmLabSearchParams = z.infer<typeof PublicFilmLabSearchParamsSchema>;

export const LabSampleResponseSchema = z.object({
  previewUrl: z.string().min(1),
  frameNumber: z.number().int().positive(),
  grantedAt: IsoTimestampSchema,
  authorDisplayName: z.string().min(1),
});
export type LabSampleResponse = z.infer<typeof LabSampleResponseSchema>;

export const LabSamplePageSchema = createPageResponseSchema(LabSampleResponseSchema);
export type LabSamplePageResponse = z.infer<typeof LabSamplePageSchema>;
