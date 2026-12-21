import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { filmLinkApi, sessionFromTokenResponse, sessionManager } from '@/shared/api';
import {
  ErrorCode,
  OTP_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  OtpPurpose,
  setAuthUser,
  validateOtpCode,
} from '@/shared/domain';
import { useCountdown } from '@/shared/hooks';
import { firstRouteParam, hasErrorCode, type RawRouteParam } from '@/shared/lib';
import {
  Alert,
  type AlertTone,
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  OtpCodeInput,
  Screen,
  StepProgressBar,
  Text,
  VStack,
} from '@/shared/ui';
import {
  formatCountdownMmSs,
  formatRemainingOtpAttemptsMessage,
  mapAuthErrorMessage,
  OTP_EXPIRY_SECONDS,
  userAccountFromResponse,
  userAccountFromSession,
} from '../model/auth';
import { formatResendButtonLabel, OtpNoticeAlert, VerifyOtpHeader } from './VerifyOtpParts';

const HELP_NOTICE_MESSAGE =
  'Kiểm tra hộp thư đến, mục Spam hoặc Quảng cáo. Mã OTP gồm 6 chữ số có hiệu lực trong 5 phút.';

function parseInitialCooldown(raw?: RawRouteParam): number {
  const param = firstRouteParam(raw);
  if (!param) {
    return OTP_COOLDOWN_SECONDS;
  }
  const parsed = Number.parseInt(param, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : OTP_COOLDOWN_SECONDS;
}

async function completeOtpVerification(
  isPasswordReset: boolean,
  email: string,
  otpCode: string,
): Promise<void> {
  if (isPasswordReset) {
    const { resetToken } = await filmLinkApi.verifyPasswordResetOtp({
      email,
      otp: otpCode,
    });
    router.push({
      pathname: '/(auth)/reset-password',
      params: { email, resetToken },
    });
    return;
  }
  const tokens = await filmLinkApi.verifyEmail({ email, otp: otpCode });
  const session = sessionFromTokenResponse(tokens);
  if (session) {
    await sessionManager.saveSession(session);
    const profile = await filmLinkApi.getMyAccount().catch(() => null);
    setAuthUser(profile ? userAccountFromResponse(profile) : userAccountFromSession(session));
  }
  router.replace('/(tabs)');
}

async function dispatchOtpResend(
  isPasswordReset: boolean,
  email: string,
  purpose: OtpPurpose,
): Promise<void> {
  if (isPasswordReset) {
    await filmLinkApi.forgotPassword({ email });
    return;
  }
  await filmLinkApi.resendOtp({ email, purpose });
}

export function VerifyOtpScreen() {
  const params = useLocalSearchParams<{
    email?: RawRouteParam;
    fullName?: RawRouteParam;
    purpose?: RawRouteParam;
    cooldownSeconds?: RawRouteParam;
  }>();
  const email = firstRouteParam(params.email)?.trim() ?? '';
  const purpose =
    firstRouteParam(params.purpose) === OtpPurpose.PASSWORD_RESET
      ? OtpPurpose.PASSWORD_RESET
      : OtpPurpose.EMAIL_VERIFICATION;
  const isPasswordReset = purpose === OtpPurpose.PASSWORD_RESET;

  const [otp, setOtp] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<Extract<AlertTone, 'success' | 'info'>>('success');
  const [showHelpAction, setShowHelpAction] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { seconds: resendSeconds, restart: restartResend } = useCountdown(
    parseInitialCooldown(params.cooldownSeconds),
  );
  const {
    seconds: expirySeconds,
    isExpired: isOtpExpired,
    restart: restartExpiry,
  } = useCountdown(OTP_EXPIRY_SECONDS);

  const clearNotice = () => {
    setNotice(null);
    setShowHelpAction(false);
  };

  const handleVerify = async () => {
    if (isOtpExpired) {
      clearNotice();
      setError('Mã OTP đã hết hạn. Vui lòng nhấn "Gửi lại mã mới".');
      return;
    }
    if (!email) {
      clearNotice();
      setError('Thiếu địa chỉ email xác thực. Vui lòng quay lại bước trước.');
      return;
    }
    const check = validateOtpCode(otp, attempts, OTP_MAX_ATTEMPTS);
    if (!check.valid) {
      setAttempts(check.nextAttempts);
      clearNotice();
      setError(check.error);
      return;
    }
    setError(null);
    clearNotice();
    setLoading(true);
    try {
      await completeOtpVerification(isPasswordReset, email, otp.trim());
    } catch (err) {
      if (hasErrorCode(err, ErrorCode.ACCOUNT_OTP_INVALID)) {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        setError(formatRemainingOtpAttemptsMessage(nextAttempts, OTP_MAX_ATTEMPTS));
      } else {
        setError(mapAuthErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      clearNotice();
      setError('Thiếu địa chỉ email xác thực. Vui lòng quay lại bước trước.');
      return;
    }
    if (resending || loading || resendSeconds > 0) {
      return;
    }
    setError(null);
    clearNotice();
    setResending(true);
    try {
      await dispatchOtpResend(isPasswordReset, email, purpose);
      setOtp('');
      setAttempts(0);
      restartResend(OTP_COOLDOWN_SECONDS);
      restartExpiry(OTP_EXPIRY_SECONDS);
      setNoticeTone('success');
      setShowHelpAction(false);
      setNotice('Đã gửi lại mã OTP mới tới email của bạn.');
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const handleHelp = () => {
    setError(null);
    if (showHelpAction && notice) {
      clearNotice();
      return;
    }
    setNoticeTone('info');
    setShowHelpAction(true);
    setNotice(HELP_NOTICE_MESSAGE);
  };

  const inputDisabled = isOtpExpired || loading || resending;

  return (
    <Screen testID="auth.otp.screen" scroll centerContent>
      <VStack gap="lg" className="w-full max-w-sm self-center">
        <VerifyOtpHeader isPasswordReset={isPasswordReset} email={email} onHelp={handleHelp} />

        {!isPasswordReset ? (
          <StepProgressBar
            testID="auth.otp.stepper"
            steps={['Điền thông tin', 'Xác thực email']}
            currentStep={2}
          />
        ) : null}

        <Card className="w-full">
          <VStack gap="md">
            {error ? <Alert testID="auth.otp.error" tone="danger" message={error} /> : null}
            <OtpNoticeAlert
              notice={notice}
              noticeTone={noticeTone}
              showHelpAction={showHelpAction}
            />

            <HStack align="center" justify="between">
              <Text variant="caption" tone="default">
                Mã OTP (6 chữ số)
              </Text>
              <Badge
                testID="auth.otp.expiry"
                tabularNums
                label={isOtpExpired ? '00:00 · Đã hết hạn' : formatCountdownMmSs(expirySeconds)}
                tone={isOtpExpired ? 'danger' : 'success'}
                icon={
                  <Icon name="time-outline" size="xs" tone={isOtpExpired ? 'danger' : 'success'} />
                }
              />
            </HStack>

            <OtpCodeInput
              testID="auth.otp.code"
              value={otp}
              error={Boolean(error)}
              disabled={inputDisabled}
              onChangeText={(code) => {
                setError(null);
                setOtp(code);
              }}
            />

            <HStack gap="xs" align="center">
              <Icon name="information-circle-outline" size="xs" tone="secondary" />
              <Text variant="caption" tone="secondary" className="flex-1 font-normal">
                {isOtpExpired
                  ? 'Mã OTP hiện tại đã hết hạn. Vui lòng yêu cầu mã mới để tiếp tục.'
                  : 'Mã bảo mật gồm 6 chữ số có hiệu lực trong 5 phút.'}
              </Text>
            </HStack>

            <Button
              testID="auth.otp.verify"
              label={loading ? 'Đang xác thực...' : 'Xác nhận OTP'}
              variant="primary"
              size="lg"
              elevated
              loading={loading}
              disabled={inputDisabled}
              trailingIcon={<Icon name="arrow-forward" size="sm" tone="inverse" />}
              onPress={() => void handleVerify()}
            />

            <Button
              testID="auth.otp.resend"
              label={formatResendButtonLabel(resending, resendSeconds)}
              variant={isOtpExpired ? 'primary' : 'outline'}
              size="lg"
              elevated={isOtpExpired}
              loading={resending}
              icon={
                <Icon
                  name="refresh-outline"
                  size="sm"
                  tone={isOtpExpired ? 'inverse' : 'default'}
                />
              }
              disabled={resendSeconds > 0 || loading || resending}
              onPress={() => void handleResend()}
            />
          </VStack>
        </Card>

        <HStack gap="xs" justify="center" align="center">
          <Text variant="secondary" tone="secondary" className="font-normal">
            Đã có tài khoản?
          </Text>
          <Button
            testID="auth.otp.to-login"
            label="Quay lại Đăng nhập"
            variant="link"
            size="sm"
            underline
            className="px-1"
            onPress={() => router.replace('/(auth)/login')}
          />
        </HStack>
      </VStack>
    </Screen>
  );
}
