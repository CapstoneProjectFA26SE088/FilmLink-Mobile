import type { HttpClient } from '../http';
import { type AiChatbotApi, createAiChatbotApi } from './ai-chatbot';
import { type AuthAccountsApi, createAuthAccountsApi } from './auth-accounts';
import { type CatalogsLabsApi, createCatalogsLabsApi } from './catalogs-labs';
import { type CommunityApi, createCommunityApi } from './community';
import { type ComplaintsApi, createComplaintsApi } from './complaints';
import { type ConsignmentApi, createConsignmentApi } from './consignment';
import { createExpertApi, type ExpertApi } from './expert';
import {
  createLegacyNegativePreviewApi,
  type LegacyNegativePreviewApi,
} from './legacy-negative-preview';
import { createNotificationsApi, type NotificationsApi } from './notifications';
import { createOrdersArchiveApi, type OrdersArchiveApi } from './orders-archive';
import { createPaymentsPayoutsApi, type PaymentsPayoutsApi } from './payments-payouts';
import { createReviewsModerationApi, type ReviewsModerationApi } from './reviews-moderation';

export type FilmLinkApi = AuthAccountsApi &
  CatalogsLabsApi &
  OrdersArchiveApi &
  AiChatbotApi &
  PaymentsPayoutsApi &
  NotificationsApi &
  LegacyNegativePreviewApi &
  ConsignmentApi &
  ExpertApi &
  CommunityApi &
  ComplaintsApi &
  ReviewsModerationApi;

export function createFilmLinkApi(client: HttpClient): FilmLinkApi {
  return {
    ...createAuthAccountsApi(client),
    ...createCatalogsLabsApi(client),
    ...createOrdersArchiveApi(client),
    ...createAiChatbotApi(client),
    ...createPaymentsPayoutsApi(client),
    ...createNotificationsApi(client),
    ...createLegacyNegativePreviewApi(client),
    ...createConsignmentApi(client),
    ...createExpertApi(client),
    ...createCommunityApi(client),
    ...createComplaintsApi(client),
    ...createReviewsModerationApi(client),
  };
}
