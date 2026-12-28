import {
  type ChangePasswordRequest,
  ChangePasswordRequestSchema,
  type ForgotPasswordRequest,
  ForgotPasswordRequestSchema,
  type LoginRequest,
  LoginRequestSchema,
  type LogoutRequest,
  LogoutRequestSchema,
  NoContentSchema,
  type RefreshTokenRequest,
  RefreshTokenRequestSchema,
  type RegisterRequest,
  RegisterRequestSchema,
  type ResendOtpRequest,
  ResendOtpRequestSchema,
  type ResetPasswordRequest,
  ResetPasswordRequestSchema,
  type ResetTokenResponse,
  ResetTokenResponseSchema,
  type UpdateAccountRequest,
  UpdateAccountRequestSchema,
  type UserAccountResponse,
  UserAccountResponseSchema,
  type VerifyEmailRequest,
  VerifyEmailRequestSchema,
  type VerifyPasswordResetOtpRequest,
  VerifyPasswordResetOtpRequestSchema,
} from '../contracts';
import type { HttpClient, MultipartFile } from '../http';
import { type TokenResponse, TokenResponseSchema } from '../session';

export type AuthAccountsApi = {
  readonly register: (payload: RegisterRequest) => Promise<UserAccountResponse>;
  readonly verifyEmail: (payload: VerifyEmailRequest) => Promise<TokenResponse>;
  readonly resendOtp: (payload: ResendOtpRequest) => Promise<undefined>;
  readonly login: (payload: LoginRequest) => Promise<TokenResponse>;
  readonly refresh: (payload: RefreshTokenRequest) => Promise<TokenResponse>;
  readonly logout: (payload: LogoutRequest) => Promise<undefined>;
  readonly forgotPassword: (payload: ForgotPasswordRequest) => Promise<undefined>;
  readonly verifyPasswordResetOtp: (
    payload: VerifyPasswordResetOtpRequest,
  ) => Promise<ResetTokenResponse>;
  readonly resetPassword: (payload: ResetPasswordRequest) => Promise<undefined>;
  readonly getMyAccount: () => Promise<UserAccountResponse>;
  readonly updateMyAccount: (payload: UpdateAccountRequest) => Promise<UserAccountResponse>;
  readonly uploadMyAvatar: (file: Omit<MultipartFile, 'field'>) => Promise<UserAccountResponse>;
  readonly deleteMyAvatar: () => Promise<undefined>;
  readonly uploadMyCover: (file: Omit<MultipartFile, 'field'>) => Promise<UserAccountResponse>;
  readonly deleteMyCover: () => Promise<undefined>;
  readonly changeMyPassword: (payload: ChangePasswordRequest) => Promise<undefined>;
};

export function createAuthAccountsApi(client: HttpClient): AuthAccountsApi {
  return {
    register: (payload) =>
      client.post(
        '/auth/register',
        RegisterRequestSchema.parse(payload),
        UserAccountResponseSchema,
        {
          auth: false,
        },
      ),
    verifyEmail: (payload) =>
      client.post(
        '/auth/verify-email',
        VerifyEmailRequestSchema.parse(payload),
        TokenResponseSchema,
        {
          auth: false,
        },
      ),
    resendOtp: (payload) =>
      client.post('/auth/resend-otp', ResendOtpRequestSchema.parse(payload), NoContentSchema, {
        auth: false,
      }),
    login: (payload) =>
      client.post('/auth/login', LoginRequestSchema.parse(payload), TokenResponseSchema, {
        auth: false,
      }),
    refresh: (payload) =>
      client.post('/auth/refresh', RefreshTokenRequestSchema.parse(payload), TokenResponseSchema, {
        auth: false,
      }),
    logout: (payload) =>
      client.post('/auth/logout', LogoutRequestSchema.parse(payload), NoContentSchema),
    forgotPassword: (payload) =>
      client.post(
        '/auth/forgot-password',
        ForgotPasswordRequestSchema.parse(payload),
        NoContentSchema,
        { auth: false },
      ),
    verifyPasswordResetOtp: (payload) =>
      client.post(
        '/auth/verify-password-reset-otp',
        VerifyPasswordResetOtpRequestSchema.parse(payload),
        ResetTokenResponseSchema,
        { auth: false },
      ),
    resetPassword: (payload) =>
      client.post(
        '/auth/reset-password',
        ResetPasswordRequestSchema.parse(payload),
        NoContentSchema,
        {
          auth: false,
        },
      ),
    getMyAccount: () => client.get('/accounts/me', UserAccountResponseSchema),
    updateMyAccount: (payload) =>
      client.put(
        '/accounts/me',
        UpdateAccountRequestSchema.parse(payload),
        UserAccountResponseSchema,
      ),
    uploadMyAvatar: (file) =>
      client.multipartPut(
        '/accounts/me/avatar',
        { files: [{ ...file, field: 'file' }] },
        UserAccountResponseSchema,
      ),
    deleteMyAvatar: () => client.del('/accounts/me/avatar', NoContentSchema),
    uploadMyCover: (file) =>
      client.multipartPut(
        '/accounts/me/cover',
        { files: [{ ...file, field: 'file' }] },
        UserAccountResponseSchema,
      ),
    deleteMyCover: () => client.del('/accounts/me/cover', NoContentSchema),
    changeMyPassword: (payload) =>
      client.put(
        '/accounts/me/password',
        ChangePasswordRequestSchema.parse(payload),
        NoContentSchema,
      ),
  };
}
