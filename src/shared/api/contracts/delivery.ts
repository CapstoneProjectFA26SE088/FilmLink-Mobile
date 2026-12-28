import { z } from 'zod';
import {
  ShipmentDirection,
  ShipmentFeePayer,
  ShipmentIntegrationMode,
  ShipmentStatus,
  ShippingType,
} from '@/shared/domain';
import { IsoTimestampSchema, PositiveIdSchema } from './common';

const SESSION_TOKEN_REGEX = /^[A-Za-z0-9-]+$/;

export const SessionTokenSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(SESSION_TOKEN_REGEX, 'sessionToken must contain only letters, digits, and hyphens.');

export const AddressSuggestionResponseSchema = z.object({
  placeId: z.string().min(1),
  description: z.string().min(1),
  mainText: z.string().min(1),
  secondaryText: z.string().nullable().optional().default(null),
});
export type AddressSuggestionResponse = z.infer<typeof AddressSuggestionResponseSchema>;
export const AddressSuggestionListSchema = z.array(AddressSuggestionResponseSchema);

export const GeocodeRequestSchema = z.object({
  address: z.string().trim().min(1).max(500),
});
export type GeocodeRequest = z.infer<typeof GeocodeRequestSchema>;

export const GeocodeResponseSchema = z.object({
  formattedAddress: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  placeId: z.string().nullable().optional().default(null),
  province: z.string().nullable().optional().default(null),
  district: z.string().nullable().optional().default(null),
  ward: z.string().nullable().optional().default(null),
});
export type GeocodeResponse = z.infer<typeof GeocodeResponseSchema>;

export const ReverseGeocodeParamsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type ReverseGeocodeParams = z.infer<typeof ReverseGeocodeParamsSchema>;

export const AutocompleteAddressParamsSchema = z
  .object({
    input: z.string().trim().min(3).max(200),
    sessionToken: SessionTokenSchema.optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    limit: z.number().int().min(1).max(10).optional(),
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
export type AutocompleteAddressParams = z.infer<typeof AutocompleteAddressParamsSchema>;

export const PlaceDetailParamsSchema = z.object({
  placeId: z.string().trim().min(1).max(300),
  sessionToken: SessionTokenSchema.optional(),
});
export type PlaceDetailParams = z.infer<typeof PlaceDetailParamsSchema>;

export const ShipmentStatusEventResponseSchema = z.object({
  id: PositiveIdSchema,
  status: z.enum(ShipmentStatus),
  providerStatusCode: z.string().nullable().optional().default(null),
  occurredAt: IsoTimestampSchema,
  receivedAt: IsoTimestampSchema,
});
export type ShipmentStatusEventResponse = z.infer<typeof ShipmentStatusEventResponseSchema>;

export const ShipmentResponseSchema = z.object({
  id: PositiveIdSchema,
  serviceOrderId: PositiveIdSchema,
  direction: z.enum(ShipmentDirection),
  shippingType: z.enum(ShippingType),
  provider: z.string().min(1),
  integrationMode: z.enum(ShipmentIntegrationMode),
  providerOrderCode: z.string().nullable().optional().default(null),
  status: z.enum(ShipmentStatus),
  estimatedFeeVnd: z.number().int().nonnegative().nullable().optional().default(null),
  actualFeeVnd: z.number().int().nonnegative().nullable().optional().default(null),
  feePayer: z.enum(ShipmentFeePayer).nullable().optional().default(null),
  recipientAddressLine: z.string().nullable().optional().default(null),
  recipientDistrict: z.string().nullable().optional().default(null),
  recipientProvince: z.string().nullable().optional().default(null),
  recipientPhone: z.string().nullable().optional().default(null),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
  events: z.array(ShipmentStatusEventResponseSchema).optional().default([]),
});
export type ShipmentResponse = z.infer<typeof ShipmentResponseSchema>;
export const ShipmentListSchema = z.array(ShipmentResponseSchema);
