import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type { PaymentReturnResponse } from '@/shared/api';
import { env } from '@/shared/config';
import {
  describeVnpayResponseCode,
  extractVnpayReturnParams,
  formatVnd,
  getErrorMessage,
  isAllowedVnpayNavigationUrl,
  isRuntimeDev,
  isVnpayReturnUrl,
  openSafeExternalUrl,
  sanitizeVnpayCheckoutUrl,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert } from './Alert';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type VnpayCheckoutModalProps = {
  readonly visible: boolean;
  readonly paymentUrl: string | null;
  readonly trustedReturnOrigin?: string;
  readonly title?: string;
  readonly isSandboxSpike?: boolean;
  readonly onVerifyReturn: (params: Record<string, string>) => Promise<PaymentReturnResponse>;
  readonly onCompleted: (result: PaymentReturnResponse) => void;
  readonly onRefreshStatus?: () => Promise<void>;
  readonly onClose: () => void;
};

type CheckoutPhase =
  | { readonly kind: 'checkout' }
  | { readonly kind: 'verifying' }
  | { readonly kind: 'result'; readonly data: PaymentReturnResponse }
  | { readonly kind: 'error'; readonly message: string };

function VnpayModalHeader({
  title,
  onClose,
}: {
  readonly title: string;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <HStack justify="between" align="center">
        <VStack gap="none" className="flex-1">
          <Text variant="heading">{title}</Text>
          <Text variant="caption" tone="muted">
            Cổng thanh toán VNPay Sandbox
          </Text>
        </VStack>
        <IconButton
          testID="vnpay.close"
          icon="close-outline"
          accessibilityLabel="Đóng cổng thanh toán VNPay"
          onPress={onClose}
        />
      </HStack>
    </View>
  );
}

function VnpayVerifyingBody() {
  const { palette } = useTheme();
  return (
    <View testID="vnpay.verifying" className="flex-1 items-center justify-center p-6">
      <Card tone="elevated" className="w-full max-w-md">
        <VStack gap="md" align="center">
          <ActivityIndicator size="large" color={palette.brand} />
          <Text variant="heading" className="text-center">
            Đang xác thực giao dịch VNPay
          </Text>
          <Text variant="secondary" tone="muted" className="text-center">
            Hệ thống đang kiểm tra chữ ký và đồng bộ kết quả từ máy chủ FilmLink...
          </Text>
        </VStack>
      </Card>
    </View>
  );
}

function formatVnpayOrderLabel(
  serviceOrderId: number | null,
  consignmentSaleId: number | null,
  isSandboxSpike: boolean,
): string {
  if (serviceOrderId !== null) {
    return `#${serviceOrderId}`;
  }
  if (consignmentSaleId !== null) {
    return `Ký gửi #${consignmentSaleId}`;
  }
  return isSandboxSpike ? 'Sandbox (chưa gắn đơn hàng)' : 'Chưa liên kết đơn hàng';
}

function VnpayResultRow({
  label,
  value,
  tone = 'default',
  variant = 'secondary',
}: {
  readonly label: string;
  readonly value: string;
  readonly tone?: 'default' | 'brand' | 'secondary';
  readonly variant?: 'secondary' | 'caption';
}) {
  return (
    <HStack justify="between" align="center">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant={variant} tone={tone}>
        {value}
      </Text>
    </HStack>
  );
}

function VnpayResultBody({
  result,
  isSandboxSpike,
  isRefreshing,
  hasRefreshCallback,
  onRefreshStatus,
  onDone,
}: {
  readonly result: PaymentReturnResponse;
  readonly isSandboxSpike: boolean;
  readonly isRefreshing: boolean;
  readonly hasRefreshCallback: boolean;
  readonly onRefreshStatus: () => void;
  readonly onDone: () => void;
}) {
  const isSuccess = result.success || result.responseCode === '00';
  const summaryMessage = result.message?.trim() || describeVnpayResponseCode(result.responseCode);
  const orderText = formatVnpayOrderLabel(
    result.serviceOrderId,
    result.consignmentSaleId,
    isSandboxSpike,
  );
  const amountText = result.amountVnd !== null ? formatVnd(result.amountVnd) : '—';

  return (
    <View testID="vnpay.result" className="flex-1 items-center justify-center p-6">
      <Card tone="elevated" className="w-full max-w-md">
        <VStack gap="md">
          <HStack gap="sm" align="center">
            <Icon
              name={isSuccess ? 'checkmark-circle' : 'close-circle'}
              size="lg"
              tone={isSuccess ? 'success' : 'danger'}
            />
            <VStack gap="none" className="flex-1">
              <Text variant="heading">
                {isSuccess ? 'Thanh toán VNPay thành công' : 'Thanh toán VNPay chưa hoàn tất'}
              </Text>
              <Badge
                label={isSuccess ? 'Hoàn tất (00)' : `Mã lỗi ${result.responseCode ?? '99'}`}
                tone={isSuccess ? 'success' : 'danger'}
              />
            </VStack>
          </HStack>

          <Text variant="secondary">{summaryMessage}</Text>

          <Card tone="muted">
            <VStack gap="xs">
              <VnpayResultRow label="Mã giao dịch" value={result.transactionCode ?? '—'} />
              <VnpayResultRow label="Số tiền" value={amountText} tone="brand" />
              <VnpayResultRow label="Mã phản hồi" value={result.responseCode ?? '—'} />
              <VnpayResultRow
                label="Đơn hàng"
                value={orderText}
                tone="secondary"
                variant="caption"
              />
            </VStack>
          </Card>

          <VStack gap="xs">
            {hasRefreshCallback ? (
              <Button
                testID="vnpay.refresh-status"
                label={isRefreshing ? 'Đang đồng bộ trạng thái...' : 'Cập nhật trạng thái'}
                variant="outline"
                loading={isRefreshing}
                onPress={onRefreshStatus}
              />
            ) : null}
            <Button testID="vnpay.done" label="Hoàn tất" variant="primary" onPress={onDone} />
          </VStack>
        </VStack>
      </Card>
    </View>
  );
}

function VnpayErrorBody({
  message,
  onRetry,
  onDone,
}: {
  readonly message: string;
  readonly onRetry: () => void;
  readonly onDone: () => void;
}) {
  return (
    <View testID="vnpay.error" className="flex-1 items-center justify-center p-6">
      <Card tone="elevated" className="w-full max-w-md">
        <VStack gap="md">
          <Alert testID="vnpay.error-alert" tone="danger" message={message} />
          <Button
            testID="vnpay.retry-verify"
            label="Thử xác thực lại"
            variant="primary"
            onPress={onRetry}
          />
          <Button testID="vnpay.done" label="Đóng" variant="outline" onPress={onDone} />
        </VStack>
      </Card>
    </View>
  );
}

function VnpayWebFallbackBody({
  paymentUrl,
  isRefreshing,
  hasRefreshCallback,
  onRefreshStatus,
  onClose,
}: {
  readonly paymentUrl: string;
  readonly isRefreshing: boolean;
  readonly hasRefreshCallback: boolean;
  readonly onRefreshStatus: () => void;
  readonly onClose: () => void;
}) {
  return (
    <View testID="vnpay.web-fallback" className="flex-1 items-center justify-center p-6">
      <Card tone="elevated" className="w-full max-w-md">
        <VStack gap="md">
          <Text variant="heading">Thanh toán VNPay trên trình duyệt</Text>
          <Text variant="secondary" tone="secondary">
            Trình duyệt web không cho phép nhúng trực tiếp cổng VNPay trong khung ứng dụng. Hãy mở
            VNPay ở tab mới, sau đó quay lại nhấn kiểm tra trạng thái.
          </Text>
          <Button
            testID="vnpay.open-external"
            label="Mở cổng VNPay ở tab mới"
            variant="primary"
            onPress={() => void openSafeExternalUrl(paymentUrl)}
          />
          {hasRefreshCallback ? (
            <Button
              testID="vnpay.refresh-status"
              label={isRefreshing ? 'Đang kiểm tra...' : 'Kiểm tra trạng thái thanh toán'}
              variant="outline"
              loading={isRefreshing}
              onPress={onRefreshStatus}
            />
          ) : null}
          <Button testID="vnpay.done" label="Đóng" variant="ghost" onPress={onClose} />
        </VStack>
      </Card>
    </View>
  );
}

function VnpayCheckoutBody({
  phase,
  paymentUrl,
  isSandboxSpike,
  isRefreshing,
  hasRefreshCallback,
  onInterceptUrl,
  onNavigationChange,
  onLoadError,
  onRetryVerify,
  onManualRefresh,
  onClose,
}: {
  readonly phase: CheckoutPhase;
  readonly paymentUrl: string;
  readonly isSandboxSpike: boolean;
  readonly isRefreshing: boolean;
  readonly hasRefreshCallback: boolean;
  readonly onInterceptUrl: (url: string) => boolean;
  readonly onNavigationChange: (navState: WebViewNavigation) => void;
  readonly onLoadError: () => void;
  readonly onRetryVerify: () => void;
  readonly onManualRefresh: () => void;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  if (phase.kind === 'verifying') {
    return <VnpayVerifyingBody />;
  }
  if (phase.kind === 'result') {
    return (
      <VnpayResultBody
        result={phase.data}
        isSandboxSpike={isSandboxSpike}
        isRefreshing={isRefreshing}
        hasRefreshCallback={hasRefreshCallback}
        onRefreshStatus={onManualRefresh}
        onDone={onClose}
      />
    );
  }
  if (phase.kind === 'error') {
    return <VnpayErrorBody message={phase.message} onRetry={onRetryVerify} onDone={onClose} />;
  }
  const safePaymentUrl = sanitizeVnpayCheckoutUrl(paymentUrl);
  if (!safePaymentUrl) {
    return (
      <VnpayErrorBody
        message="Liên kết thanh toán VNPay không hợp lệ hoặc không sử dụng HTTPS."
        onRetry={onClose}
        onDone={onClose}
      />
    );
  }
  if (Platform.OS === 'web') {
    return (
      <VnpayWebFallbackBody
        paymentUrl={safePaymentUrl}
        isRefreshing={isRefreshing}
        hasRefreshCallback={hasRefreshCallback}
        onRefreshStatus={onManualRefresh}
        onClose={onClose}
      />
    );
  }
  const originWhitelist = isRuntimeDev() ? ['https://*', 'http://*'] : ['https://*'];
  return (
    <WebView
      testID="vnpay.webview"
      source={{ uri: safePaymentUrl }}
      originWhitelist={originWhitelist}
      mixedContentMode="never"
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      javaScriptCanOpenWindowsAutomatically={false}
      setSupportMultipleWindows={false}
      thirdPartyCookiesEnabled={false}
      startInLoadingState
      onShouldStartLoadWithRequest={(req) => onInterceptUrl(req.url)}
      onNavigationStateChange={onNavigationChange}
      onError={onLoadError}
      renderLoading={() => (
        <View className="flex-1 items-center justify-center p-6">
          <ActivityIndicator size="large" color={palette.brand} />
        </View>
      )}
    />
  );
}

function VnpayCheckoutContent({
  paymentUrl,
  trustedReturnOrigin,
  title,
  isSandboxSpike,
  onVerifyReturn,
  onCompleted,
  onRefreshStatus,
  onClose,
}: {
  readonly paymentUrl: string;
  readonly trustedReturnOrigin: string;
  readonly title: string;
  readonly isSandboxSpike: boolean;
  readonly onVerifyReturn: (params: Record<string, string>) => Promise<PaymentReturnResponse>;
  readonly onCompleted: (result: PaymentReturnResponse) => void;
  readonly onRefreshStatus?: () => Promise<void>;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<CheckoutPhase>({ kind: 'checkout' });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const interceptedUrlRef = useRef<string | null>(null);
  const lastParamsRef = useRef<Record<string, string> | null>(null);

  const runVerify = async (params: Record<string, string>) => {
    lastParamsRef.current = params;
    setPhase({ kind: 'verifying' });
    try {
      const verified = await onVerifyReturn(params);
      setPhase({ kind: 'result', data: verified });
      onCompleted(verified);
      if (onRefreshStatus) {
        void Promise.resolve(onRefreshStatus()).catch(() => undefined);
      }
    } catch (error) {
      setPhase({ kind: 'error', message: getErrorMessage(error) });
    }
  };

  const handleInterceptUrl = (url: string): boolean => {
    if (isVnpayReturnUrl(url, { trustedReturnOrigin })) {
      if (interceptedUrlRef.current === url) {
        return false;
      }
      interceptedUrlRef.current = url;
      void runVerify(extractVnpayReturnParams(url));
      return false;
    }
    return isAllowedVnpayNavigationUrl(url, { trustedReturnOrigin });
  };

  const handleNavigationChange = (navState: WebViewNavigation) => {
    if (isVnpayReturnUrl(navState.url, { trustedReturnOrigin })) {
      handleInterceptUrl(navState.url);
    }
  };

  const handleManualRefresh = async () => {
    if (!onRefreshStatus) {
      return;
    }
    setIsRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRetryVerify = () => {
    if (lastParamsRef.current) {
      void runVerify(lastParamsRef.current);
      return;
    }
    interceptedUrlRef.current = null;
    setPhase({ kind: 'checkout' });
  };

  return (
    <View
      testID="vnpay.modal"
      className="flex-1"
      style={{
        backgroundColor: palette.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <VnpayModalHeader title={title} onClose={onClose} />
      <VnpayCheckoutBody
        phase={phase}
        paymentUrl={paymentUrl}
        isSandboxSpike={isSandboxSpike}
        isRefreshing={isRefreshing}
        hasRefreshCallback={onRefreshStatus !== undefined}
        onInterceptUrl={handleInterceptUrl}
        onNavigationChange={handleNavigationChange}
        onLoadError={() =>
          setPhase({
            kind: 'error',
            message: 'Không thể tải trang thanh toán VNPay. Vui lòng kiểm tra kết nối mạng.',
          })
        }
        onRetryVerify={handleRetryVerify}
        onManualRefresh={() => void handleManualRefresh()}
        onClose={onClose}
      />
    </View>
  );
}

export function VnpayCheckoutModal({
  visible,
  paymentUrl,
  trustedReturnOrigin = env.EXPO_PUBLIC_API_URL,
  title = 'Thanh toán VNPay',
  isSandboxSpike = false,
  onVerifyReturn,
  onCompleted,
  onRefreshStatus,
  onClose,
}: VnpayCheckoutModalProps) {
  return (
    <Modal visible={visible && Boolean(paymentUrl)} animationType="slide" onRequestClose={onClose}>
      {visible && paymentUrl ? (
        <VnpayCheckoutContent
          key={paymentUrl}
          paymentUrl={paymentUrl}
          trustedReturnOrigin={trustedReturnOrigin}
          title={title}
          isSandboxSpike={isSandboxSpike}
          onVerifyReturn={onVerifyReturn}
          onCompleted={onCompleted}
          onRefreshStatus={onRefreshStatus}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
