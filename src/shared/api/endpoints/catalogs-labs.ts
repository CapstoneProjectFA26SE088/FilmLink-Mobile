import { z } from 'zod';
import {
  AddressSuggestionListSchema,
  type AddressSuggestionResponse,
  type AutocompleteAddressParams,
  AutocompleteAddressParamsSchema,
  type CompareFilmLabsParams,
  CompareFilmLabsParamsSchema,
  type FilmFormatResponse,
  FilmFormatResponseSchema,
  type FilmLabComparisonResponse,
  FilmLabComparisonResponseSchema,
  type FilmProcessResponse,
  FilmProcessResponseSchema,
  type FilmStockResponse,
  FilmStockResponseSchema,
  type GeocodeRequest,
  GeocodeRequestSchema,
  type GeocodeResponse,
  GeocodeResponseSchema,
  type LabPrintPriceTierResponse,
  type LabRecommendationCriteriaResponse,
  LabRecommendationCriteriaResponseSchema,
  type LabRecommendationParams,
  LabRecommendationParamsSchema,
  type LabRecommendationResponse,
  LabRecommendationResponseSchema,
  LabSamplePageSchema,
  type LabSampleResponse,
  type PageResponse,
  type PaginationParams,
  PaginationParamsSchema,
  type PlaceDetailParams,
  PlaceDetailParamsSchema,
  PositiveIdSchema,
  type PrintSizeResponse,
  PrintSizeResponseSchema,
  type PublicFilmLabResponse,
  PublicFilmLabResponseSchema,
  type PublicFilmLabSearchParams,
  PublicFilmLabSearchParamsSchema,
  PublicFilmLabSummaryPageSchema,
  type PublicFilmLabSummaryResponse,
  type ReverseGeocodeParams,
  ReverseGeocodeParamsSchema,
  type ServiceTypeResponse,
  ServiceTypeResponseSchema,
} from '../contracts';
import type { HttpClient } from '../http';

const FilmFormatListSchema = z.array(FilmFormatResponseSchema);
const FilmProcessListSchema = z.array(FilmProcessResponseSchema);
const ServiceTypeListSchema = z.array(ServiceTypeResponseSchema);
const FilmStockListSchema = z.array(FilmStockResponseSchema);
const PrintSizeListSchema = z.array(PrintSizeResponseSchema);

export type CatalogsLabsApi = {
  readonly fetchFilmFormats: () => Promise<readonly FilmFormatResponse[]>;
  readonly fetchFilmProcesses: () => Promise<readonly FilmProcessResponse[]>;
  readonly fetchServiceTypes: () => Promise<readonly ServiceTypeResponse[]>;
  readonly searchFilmStocks: (query?: string) => Promise<readonly FilmStockResponse[]>;
  readonly searchPublicFilmLabs: (
    params?: PublicFilmLabSearchParams,
  ) => Promise<PageResponse<PublicFilmLabSummaryResponse>>;
  readonly fetchPublicFilmLabDetail: (labId: number) => Promise<PublicFilmLabResponse>;
  readonly fetchPublicLabSamples: (
    labId: number,
    params?: PaginationParams,
  ) => Promise<PageResponse<LabSampleResponse>>;
  readonly comparePublicFilmLabs: (
    params: CompareFilmLabsParams,
  ) => Promise<FilmLabComparisonResponse>;
  readonly autocompleteAddress: (
    params: AutocompleteAddressParams,
  ) => Promise<readonly AddressSuggestionResponse[]>;
  readonly fetchPlaceDetail: (params: PlaceDetailParams) => Promise<GeocodeResponse>;
  readonly forwardGeocodeGet: (address: string) => Promise<GeocodeResponse>;
  readonly forwardGeocodePost: (payload: GeocodeRequest) => Promise<GeocodeResponse>;
  readonly reverseGeocode: (params: ReverseGeocodeParams) => Promise<GeocodeResponse>;
  readonly fetchLabRecommendations: (
    params?: LabRecommendationParams,
  ) => Promise<LabRecommendationResponse>;
  readonly fetchLabRecommendationCriteria: () => Promise<LabRecommendationCriteriaResponse>;
  readonly fetchPrintSizes: () => Promise<readonly PrintSizeResponse[]>;
  readonly fetchLabPrintPrices: (labId: number) => Promise<readonly LabPrintPriceTierResponse[]>;
  readonly fetchActivePrintSizes: () => Promise<readonly PrintSizeResponse[]>;
};

export function createCatalogsLabsApi(client: HttpClient): CatalogsLabsApi {
  return {
    fetchFilmFormats: () => client.get('/film-formats', FilmFormatListSchema, { auth: false }),
    fetchFilmProcesses: () => client.get('/film-processes', FilmProcessListSchema, { auth: false }),
    fetchServiceTypes: () => client.get('/service-types', ServiceTypeListSchema, { auth: false }),
    searchFilmStocks: (query) => {
      const trimmed = query?.trim();
      return client.get('/film-stocks', FilmStockListSchema, {
        auth: false,
        query: trimmed ? { q: trimmed } : undefined,
      });
    },
    searchPublicFilmLabs: (params) => {
      const query = PublicFilmLabSearchParamsSchema.parse(params ?? {});
      return client.get('/public/film-labs', PublicFilmLabSummaryPageSchema, {
        auth: false,
        query,
      });
    },
    fetchPublicFilmLabDetail: (labId) => {
      const id = PositiveIdSchema.parse(labId);
      return client.get(`/public/film-labs/${id}`, PublicFilmLabResponseSchema, { auth: false });
    },
    fetchPublicLabSamples: (labId, params) => {
      const id = PositiveIdSchema.parse(labId);
      const query = PaginationParamsSchema.parse(params ?? {});
      return client.get(`/public/film-labs/${id}/samples`, LabSamplePageSchema, {
        auth: false,
        query,
      });
    },
    comparePublicFilmLabs: (params) => {
      const parsed = CompareFilmLabsParamsSchema.parse(params);
      return client.get('/public/film-labs/compare', FilmLabComparisonResponseSchema, {
        auth: false,
        query: {
          ids: parsed.ids.join(','),
          ...(parsed.lat !== undefined ? { lat: parsed.lat } : {}),
          ...(parsed.lng !== undefined ? { lng: parsed.lng } : {}),
        },
      });
    },
    autocompleteAddress: (params) => {
      const query = AutocompleteAddressParamsSchema.parse(params);
      return client.get('/delivery/geocoding/autocomplete', AddressSuggestionListSchema, { query });
    },
    fetchPlaceDetail: (params) => {
      const parsed = PlaceDetailParamsSchema.parse(params);
      return client.get(
        `/delivery/geocoding/places/${encodeURIComponent(parsed.placeId)}`,
        GeocodeResponseSchema,
        {
          query: parsed.sessionToken ? { sessionToken: parsed.sessionToken } : undefined,
        },
      );
    },
    forwardGeocodeGet: (address) => {
      const query = GeocodeRequestSchema.parse({ address });
      return client.get('/delivery/geocoding/forward', GeocodeResponseSchema, { query });
    },
    forwardGeocodePost: (payload) =>
      client.post(
        '/delivery/geocoding/forward',
        GeocodeRequestSchema.parse(payload),
        GeocodeResponseSchema,
      ),
    reverseGeocode: (params) => {
      const query = ReverseGeocodeParamsSchema.parse(params);
      return client.get('/delivery/geocoding/reverse', GeocodeResponseSchema, { query });
    },
    fetchLabRecommendations: (params) => {
      const query = LabRecommendationParamsSchema.parse(params ?? {});
      return client.get('/ai/lab-recommendations', LabRecommendationResponseSchema, { query });
    },
    fetchLabRecommendationCriteria: () =>
      client.get('/ai/lab-recommendations/criteria', LabRecommendationCriteriaResponseSchema),
    fetchPrintSizes: () => client.get('/print-sizes', PrintSizeListSchema, { auth: false }),
    fetchLabPrintPrices: async (labId) => {
      const id = PositiveIdSchema.parse(labId);
      const lab = await client.get(`/public/film-labs/${id}`, PublicFilmLabResponseSchema, {
        auth: false,
      });
      return lab.printPrices.flatMap((size) =>
        size.tiers.map((tier) => ({
          printSizeId: size.printSizeId,
          minQuantity: tier.minQuantity,
          unitPriceVnd: tier.unitPriceVnd,
        })),
      );
    },
    fetchActivePrintSizes: () => client.get('/print-sizes', PrintSizeListSchema, { auth: false }),
  };
}
