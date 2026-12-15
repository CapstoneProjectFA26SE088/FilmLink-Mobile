import { router } from 'expo-router';
import { useState } from 'react';
import {
  decodeAccessTokenClaims,
  filmLinkApi,
  isSupportedMobileRole,
  sessionFromTokenResponse,
  sessionManager,
  type TokenResponse,
} from '@/shared/api';
import { ErrorCode, OtpPurpose, setAuthUser, validateLoginFields } from '@/shared/domain';
import { useCountdown } from '@/shared/hooks';
import { hasErrorCode } from '@/shared/lib';
import {
  Alert,
  Badge,
  BrandMark,
  Button,
  Card,
  HStack,
  Icon,
  Input,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import {
  formatCountdownMmSs,
  LOCKOUT_DEFAULT_SECONDS,
  mapAuthError,
  userAccountFromResponse,
  userAccountFromSession,
} from '../model/auth';

type SessionPersistOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly kind: 'role' | 'session'; readonly message: string };

async function persistLoginSession(tokens: TokenResponse): Promise<SessionPersistOutcome> {
  const claims = decodeAccessTokenClaims(tokens.accessToken);
  if (!claims) {
    return {
      ok: false,
      kind: 'session',
      message: 'Không thể khởi tạo phiên đăng nhập. Vui lòng thử lại.',
    };
  }
  if (!isSupportedMobileRole(claims.role)) {
    return {
      ok: false,
      kind: 'role',
      message:
        'Tài khoản Lab hoặc Quản trị viên hoạt động trên cổng Web FilmLink. Ứng dụng di động dành cho Nhiếp ảnh gia và Chuyên gia.',
    };
  }
  const session = sessionFromTokenResponse(tokens);
  if (!session) {
    return {
      ok: false,
      kind: 'session',
      message: 'Không thể khởi tạo phiên đăng nhập. Vui lòng thử lại.',
    };
  }
  await sessionManager.saveSession(session);
  const profile = await filmLinkApi.getMyAccount().catch(() => null);
  setAuthUser(profile ? userAccountFromResponse(profile) : userAccountFromSession(session));
  return { ok: true };
}

function LoginFeedbackBanner({
  isCurrentEmailLocked,
  lockSeconds,
  unverifiedEmail,
  notice,
  error,
}: {
  readonly isCurrentEmailLocked: boolean;
  readonly lockSeconds: number;
  readonly unverifiedEmail: string | null;
  readonly notice: string | null;
  readonly error: string | null;
}) {
  if (isCurrentEmailLocked) {
    return (
      <Alert
        testID="auth.login.lock-countdown"
        tone="warning"
        title="Tài khoản tạm thời bị khóa"
        badge={<Badge label={formatCountdownMmSs(lockSeconds)} tone="warning" tabularNums />}
        message="Bạn đã nhập sai mật khẩu quá nhiều lần. Vui lòng chờ hết thời gian khóa hoặc đặt lại mật khẩu."
        action={
          <Button
            testID="auth.login.lock-reset"
            label="Đặt lại mật khẩu"
            variant="outline"
            size="sm"
            onPress={() => router.push('/(auth)/forgot-password')}
          />
        }
      />
    );
  }
  if (unverifiedEmail) {
    return (
      <Alert
        testID="auth.login.unverified-banner"
        tone="warning"
        title="Email chưa được xác thực"
        message="Tài khoản của bạn cần xác thực mã OTP trước khi đăng nhập."
        action={
          <Button
            testID="auth.login.unverified-prompt"
            label="Xác thực mã OTP ngay"
            variant="outline"
            size="sm"
            onPress={() =>
              router.push({
                pathname: '/(auth)/verify-otp',
                params: {
                  email: unverifiedEmail,
                  purpose: OtpPurpose.EMAIL_VERIFICATION,
                  cooldownSeconds: '0',
                },
              })
            }
          />
        }
      />
    );
  }
  if (notice) {
    return (
      <Alert
        testID="auth.login.notice"
        tone="info"
        title="Tài khoản cổng Web quản trị"
        message={notice}
      />
    );
  }
  if (error) {
    return <Alert testID="auth.login.error" tone="danger" message={error} />;
  }
  return null;
}

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [lockedEmail, setLockedEmail] = useState<string | null>(null);
  const {
    seconds: lockSeconds,
    isExpired: isLockExpired,
    restart: restartLockCountdown,
  } = useCountdown(0);

  const normalizedEmail = email.trim().toLowerCase();
  const isCurrentEmailLocked =
    !isLockExpired && lockedEmail !== null && normalizedEmail === lockedEmail;

  const clearFeedback = (field?: string) => {
    setError(null);
    setNotice(null);
    if (field && field in fieldErrors) {
      const next = { ...fieldErrors };
      delete next[field];
      setFieldErrors(next);
    }
  };

  const applyLoginError = (err: unknown, attemptedEmail: string) => {
    const mapped = mapAuthError(err);
    if (hasErrorCode(err, ErrorCode.ACCOUNT_NOT_VERIFIED)) {
      setUnverifiedEmail(attemptedEmail);
      setError(null);
      return;
    }
    if (mapped.kind === 'locked_temporary') {
      setLockedEmail(attemptedEmail.toLowerCase());
      restartLockCountdown(mapped.retryAfterSeconds ?? LOCKOUT_DEFAULT_SECONDS);
      setError(null);
      return;
    }
    setError(mapped.message);
  };

  const handleLiveLogin = async () => {
    const trimmedEmail = email.trim();
    setNotice(null);
    if (isCurrentEmailLocked) {
      return;
    }
    const validationErrors = validateLoginFields(trimmedEmail, password);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError(null);
      return;
    }
    setFieldErrors({});
    setError(null);
    setUnverifiedEmail(null);
    setLoading(true);
    try {
      const tokens = await filmLinkApi.login({ email: trimmedEmail, password });
      const outcome = await persistLoginSession(tokens);
      if (!outcome.ok) {
        if (outcome.kind === 'role') {
          setNotice(outcome.message);
        } else {
          setError(outcome.message);
        }
        return;
      }
      router.replace('/(tabs)');
    } catch (err) {
      applyLoginError(err, trimmedEmail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen testID="auth.login.screen" scroll centerContent>
      <VStack gap="lg" className="w-full max-w-sm self-center">
        <VStack gap="sm" align="center">
          <BrandMark testID="auth.login.brand-mark" variant="badge" />
          <Text variant="caption" tone="link" className="mt-1 tracking-widest">
            FILMLINK
          </Text>
          <Text variant="title" accessibilityRole="header" className="text-center">
            Đăng nhập tài khoản
          </Text>
          <Text variant="secondary" tone="secondary" className="text-center font-normal">
            Kết nối cộng đồng chụp phim, tráng scan và chuyên gia
          </Text>
        </VStack>

        <Card className="w-full">
          <VStack gap="md">
            <LoginFeedbackBanner
              isCurrentEmailLocked={isCurrentEmailLocked}
              lockSeconds={lockSeconds}
              unverifiedEmail={unverifiedEmail}
              notice={notice}
              error={error}
            />

            <Input
              testID="auth.login.email"
              label="Email"
              value={email}
              onChangeText={(text) => {
                clearFeedback('email');
                setUnverifiedEmail(null);
                setEmail(text);
              }}
              error={fieldErrors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="vidu@email.com"
              icon={<Icon name="at" size="sm" tone="secondary" />}
            />
            <VStack gap="xs">
              <Input
                testID="auth.login.password"
                label="Mật khẩu"
                value={password}
                disabled={isCurrentEmailLocked}
                onChangeText={(text) => {
                  clearFeedback('password');
                  setPassword(text);
                }}
                error={fieldErrors.password}
                secureTextEntry
                autoCapitalize="none"
                placeholder="Tối thiểu 8 ký tự"
                icon={<Icon name="lock-closed-outline" size="sm" tone="secondary" />}
              />
              <HStack justify="end">
                <Button
                  testID="auth.login.forgot-password"
                  label="Quên mật khẩu?"
                  variant="link"
                  size="sm"
                  className="px-1"
                  onPress={() => router.push('/(auth)/forgot-password')}
                />
              </HStack>
            </VStack>

            <Button
              testID="auth.login.submit"
              label={loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              variant="primary"
              size="lg"
              loading={loading}
              disabled={isCurrentEmailLocked || loading}
              onPress={() => void handleLiveLogin()}
            />
          </VStack>
        </Card>

        <HStack gap="xs" align="center" justify="center">
          <Text variant="secondary" tone="secondary" className="font-normal">
            Chưa có tài khoản?
          </Text>
          <Button
            testID="auth.login.to-register"
            label="Đăng ký tài khoản mới"
            variant="link"
            size="sm"
            className="px-1"
            onPress={() => router.push('/(auth)/register')}
          />
        </HStack>
      </VStack>
    </Screen>
  );
}
