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
