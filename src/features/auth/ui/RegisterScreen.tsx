import { router } from 'expo-router';
import { useState } from 'react';
import { filmLinkApi } from '@/shared/api';
import {
  DEFAULT_PHONE_COUNTRY,
  OtpPurpose,
  type PhoneCountryCode,
  validateRegisterFields,
} from '@/shared/domain';
import { getFieldErrors } from '@/shared/lib';
import {
  Alert,
  Badge,
  BrandMark,
  Button,
  Card,
  Checkbox,
  HStack,
  Icon,
  IconButton,
  Input,
  PhoneInput,
  Screen,
  StepProgressBar,
  Text,
  VStack,
} from '@/shared/ui';
import { mapAuthError } from '../model/auth';
import { PasswordRequirements } from './PasswordRequirements';

function RegisterBrandHeader() {
  return (
    <VStack gap="md" align="center" className="w-full">
      <HStack align="center" justify="between" className="w-full">
        <IconButton
          testID="auth.register.top-back"
          icon="chevron-back"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
        />
        <Badge label="Bước 1 / 2" tone="brand" dot className="self-center" />
        <HStack className="h-11 w-11">{null}</HStack>
      </HStack>

      <VStack gap="sm" align="center">
        <BrandMark testID="auth.register.brand-mark" variant="badge" />
        <Text variant="title" accessibilityRole="header" className="text-center">
          Tạo tài khoản mới
        </Text>
        <Text variant="secondary" tone="secondary" className="text-center font-normal">
          {'Tham gia cộng đồng và dịch vụ tráng ảnh '}
          <Text variant="secondary" tone="link" className="font-semibold">
            FilmLink
          </Text>
        </Text>
      </VStack>
    </VStack>
  );
}

function applyRegisterApiError(
  err: unknown,
  setFieldErrors: (next: Readonly<Record<string, string>>) => void,
  setError: (next: string | null) => void,
  setShowDuplicateLoginCta: (show: boolean) => void,
) {
  const apiFieldErrors = getFieldErrors(err);
  const mapped = mapAuthError(err);
  if (mapped.kind === 'duplicate_email') {
    setFieldErrors({ ...apiFieldErrors, email: mapped.message });
    setShowDuplicateLoginCta(true);
    setError(null);
    return;
  }
  setShowDuplicateLoginCta(false);
  setFieldErrors(apiFieldErrors);
  if (Object.keys(apiFieldErrors).length > 0) {
    const firstFieldError = Object.values(apiFieldErrors)[0];
    setError(
      mapped.kind !== 'validation' && mapped.message !== firstFieldError ? mapped.message : null,
    );
    return;
  }
  setError(mapped.message);
}

export function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState<PhoneCountryCode>(DEFAULT_PHONE_COUNTRY);
  const [phoneRaw, setPhoneRaw] = useState('');
  const [phoneE164, setPhoneE164] = useState<string | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, string>>>({});
  const [showDuplicateLoginCta, setShowDuplicateLoginCta] = useState(false);
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field: string) => {
    setError(null);
    if (field === 'email') {
      setShowDuplicateLoginCta(false);
    }
    if (field in fieldErrors) {
      const next = { ...fieldErrors };
      delete next[field];
      setFieldErrors(next);
    }
  };

  const handleRegister = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const validationErrors = validateRegisterFields({
      fullName: trimmedName,
      email: trimmedEmail,
      phoneNumber: phoneRaw.trim() || undefined,
      countryCode,
      password,
      acceptedTerms,
    });
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError(null);
      setShowDuplicateLoginCta(false);
      return;
    }
    setError(null);
    setFieldErrors({});
    setShowDuplicateLoginCta(false);
    setLoading(true);
    try {
      await filmLinkApi.register({
        email: trimmedEmail,
        password,
        fullName: trimmedName,
        phoneNumber: phoneE164 || undefined,
        termsAccepted: true,
      });
      router.push({
        pathname: '/(auth)/verify-otp',
        params: {
          email: trimmedEmail,
          fullName: trimmedName,
          purpose: OtpPurpose.EMAIL_VERIFICATION,
        },
      });
    } catch (err) {
      applyRegisterApiError(err, setFieldErrors, setError, setShowDuplicateLoginCta);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen testID="auth.register.screen" scroll centerContent>
      <VStack gap="lg" className="w-full max-w-sm self-center">
        <RegisterBrandHeader />

        <StepProgressBar
          testID="auth.register.stepper"
          steps={['Điền thông tin', 'Xác thực email']}
          currentStep={1}
        />

        <Card className="w-full">
          <VStack gap="md">
            {error ? <Alert testID="auth.register.error" tone="danger" message={error} /> : null}

            <Input
              testID="auth.register.name"
              label="Họ và tên"
              required
              helperText="2–100 ký tự"
              value={fullName}
              onChangeText={(text) => {
                clearFieldError('fullName');
                setFullName(text);
              }}
              error={fieldErrors.fullName}
              placeholder="Minh Khôi Analog"
              icon={<Icon name="person-outline" size="sm" tone="secondary" />}
            />

            <VStack gap="xs">
              <Input
                testID="auth.register.email"
                label="Email"
                required
                helperText="Dùng nhận ảnh tráng scan"
                value={email}
                onChangeText={(text) => {
                  clearFieldError('email');
                  setEmail(text);
                }}
                error={fieldErrors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="name@filmlink.vn"
                icon={<Icon name="mail-outline" size="sm" tone="secondary" />}
              />
              {showDuplicateLoginCta ? (
                <HStack justify="start">
                  <Button
                    testID="auth.register.duplicate-login"
                    label="Đăng nhập ngay"
                    variant="link"
                    size="sm"
                    underline
                    className="px-0"
                    onPress={() => router.replace('/(auth)/login')}
                  />
                </HStack>
              ) : null}
            </VStack>

            <PhoneInput
              testID="auth.register.phone"
              label="Số điện thoại"
              helperText="Tùy chọn"
              countryCode={countryCode}
              value={phoneRaw}
              onChange={({ raw, countryCode: nextCountry, e164 }) => {
                clearFieldError('phoneNumber');
                setCountryCode(nextCountry);
                setPhoneRaw(raw);
                setPhoneE164(e164);
              }}
              error={fieldErrors.phoneNumber}
            />

            <VStack gap="xs">
              <Input
                testID="auth.register.password"
                label="Mật khẩu"
                required
                value={password}
                onChangeText={(text) => {
                  clearFieldError('password');
                  setPassword(text);
                }}
                error={fieldErrors.password}
                secureTextEntry
                autoCapitalize="none"
                placeholder="Tối thiểu 8 ký tự"
                icon={<Icon name="lock-closed-outline" size="sm" tone="secondary" />}
              />
              <PasswordRequirements
                testID="auth.register.password-requirements"
                password={password}
              />
            </VStack>

            <Checkbox
              testID="auth.register.terms"
              checked={acceptedTerms}
              error={fieldErrors.acceptedTerms}
              onToggle={() => {
                clearFieldError('acceptedTerms');
                setAcceptedTerms((prev) => !prev);
              }}
              accessibilityLabel="Tôi đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của FilmLink"
            >
              <Text variant="secondary" tone="secondary" className="font-normal leading-5">
                {'Tôi đồng ý với '}
                <Text variant="secondary" tone="link" className="underline">
                  Điều khoản dịch vụ
                </Text>
                {' và '}
                <Text variant="secondary" tone="link" className="underline">
                  Chính sách bảo mật
                </Text>
                {' của FilmLink'}
              </Text>
            </Checkbox>

            <Button
              testID="auth.register.submit"
              label={loading ? 'Đang tạo tài khoản...' : 'Tiếp tục xác thực OTP'}
              variant="primary"
              size="lg"
              elevated
              loading={loading}
              disabled={loading}
              trailingIcon={<Icon name="arrow-forward" size="sm" tone="inverse" />}
              onPress={() => void handleRegister()}
            />
          </VStack>
        </Card>

        <HStack gap="xs" justify="center" align="center">
          <Text variant="secondary" tone="secondary" className="font-normal">
            Đã có tài khoản?
          </Text>
          <Button
            testID="auth.register.back"
            label="Quay lại Đăng nhập"
            variant="link"
            size="sm"
            underline
            className="px-1"
            onPress={() => router.back()}
          />
        </HStack>
      </VStack>
    </Screen>
  );
}
