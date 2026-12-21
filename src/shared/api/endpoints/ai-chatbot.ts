import {
  type AskChatbotQuestionRequest,
  AskChatbotQuestionRequestSchema,
  type ChatbotAnswerResponse,
  ChatbotAnswerResponseSchema,
  ChatbotMessagePageSchema,
  type ChatbotMessageResponse,
  type ChatbotMessagesParams,
  ChatbotMessagesParamsSchema,
  type CreateFilmSimulationRequest,
  CreateFilmSimulationRequestSchema,
  type FilmSimulationResponse,
  FilmSimulationResponseSchema,
  type PageResponse,
  PositiveIdSchema,
  type ScanPrintProfileRangesResponse,
  ScanPrintProfileRangesResponseSchema,
  type ScanPrintProfileResponse,
  ScanPrintProfileResponseSchema,
  SimulationFilmStockListSchema,
  type SimulationFilmStockResponse,
  type SuggestScanPrintProfileRequest,
  SuggestScanPrintProfileRequestSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';

export type AiChatbotApi = {
  readonly askChatbotQuestion: (
    payload: AskChatbotQuestionRequest,
  ) => Promise<ChatbotAnswerResponse>;
  readonly fetchChatbotSessionMessages: (
    sessionId: number,
    params?: ChatbotMessagesParams,
  ) => Promise<PageResponse<ChatbotMessageResponse>>;
  readonly suggestScanPrintProfile: (
    payload: SuggestScanPrintProfileRequest,
  ) => Promise<ScanPrintProfileResponse>;
  readonly fetchScanPrintProfileRanges: () => Promise<ScanPrintProfileRangesResponse>;
  readonly fetchSimulationFilmStocks: () => Promise<readonly SimulationFilmStockResponse[]>;
  readonly createFilmSimulation: (
    payload: CreateFilmSimulationRequest,
    file: Omit<MultipartFile, 'field'>,
  ) => Promise<FilmSimulationResponse>;
  readonly fetchFilmSimulation: (simulationId: number) => Promise<FilmSimulationResponse>;
};

export function createAiChatbotApi(client: HttpClient): AiChatbotApi {
  return {
    askChatbotQuestion: (payload) =>
      client.post(
        '/chatbot/questions',
        AskChatbotQuestionRequestSchema.parse(payload),
        ChatbotAnswerResponseSchema,
      ),
    fetchChatbotSessionMessages: (sessionId, params) => {
      const id = PositiveIdSchema.parse(sessionId);
      const query = ChatbotMessagesParamsSchema.parse(params ?? {});
      return client.get(`/chatbot/sessions/${id}/messages`, ChatbotMessagePageSchema, { query });
    },
    suggestScanPrintProfile: (payload) =>
      client.post(
        '/ai/scan-print-profiles',
        SuggestScanPrintProfileRequestSchema.parse(payload),
        ScanPrintProfileResponseSchema,
      ),
    fetchScanPrintProfileRanges: () =>
      client.get('/ai/scan-print-profiles/ranges', ScanPrintProfileRangesResponseSchema),
    fetchSimulationFilmStocks: () =>
      client.get('/ai/simulations/film-stocks', SimulationFilmStockListSchema),
    createFilmSimulation: (payload, file) => {
      const parsed = CreateFilmSimulationRequestSchema.parse(payload);
      return client.multipartPost(
        '/ai/simulations',
        {
          fields: {
            filmStockId: String(parsed.filmStockId),
            formatPreset: parsed.formatPreset,
            pushPullStops: String(parsed.pushPullStops),
          },
          files: [{ ...file, field: 'file' }],
        },
        FilmSimulationResponseSchema,
      );
    },
    fetchFilmSimulation: (simulationId) => {
      const id = PositiveIdSchema.parse(simulationId);
      return client.get(`/ai/simulations/${id}`, FilmSimulationResponseSchema);
    },
  };
}
