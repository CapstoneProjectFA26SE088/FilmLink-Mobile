import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/shared/theme';

export type FullScreenModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly testID?: string;
  readonly headerTestID?: string;
  readonly animationType?: 'slide' | 'fade' | 'none';
  readonly backgroundColor?: string;
  readonly headerBackgroundColor?: string;
  readonly headerBorderColor?: string;
  readonly headerBorderWidth?: 1 | 2;
  readonly header?: ReactNode;
  readonly padBottom?: boolean;
  readonly keyboardAvoiding?: boolean;
  readonly children: ReactNode;
};

function FullScreenModalHeader({
  header,
  testID,
  headerTestID,
  topInset,
  backgroundColor,
  borderColor,
  borderWidth,
}: {
  readonly header: ReactNode;
  readonly testID?: string;
  readonly headerTestID?: string;
  readonly topInset: number;
  readonly backgroundColor: string;
  readonly borderColor: string;
  readonly borderWidth: 1 | 2;
}) {
  return (
    <View
      testID={headerTestID ?? (testID ? `${testID}.header` : undefined)}
      className={borderWidth === 2 ? 'border-b-2' : 'border-b'}
      style={{
        paddingTop: topInset,
        backgroundColor,
        borderColor,
      }}
    >
      <View className="px-4 py-3">{header}</View>
    </View>
  );
}

function getKeyboardBehavior(): 'padding' | 'height' | undefined {
  if (Platform.OS === 'ios') {
    return 'padding';
  }
  if (Platform.OS === 'android') {
    return 'height';
  }
  return undefined;
}

export function FullScreenModal({
  visible,
  onClose,
  testID,
  headerTestID,
  animationType = 'slide',
  backgroundColor,
  headerBackgroundColor,
  headerBorderColor,
  headerBorderWidth = 1,
  header,
  padBottom = false,
  keyboardAvoiding = false,
  children,
}: FullScreenModalProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  const body = keyboardAvoiding ? (
    <KeyboardAvoidingView behavior={getKeyboardBehavior()} className="flex-1">
      {children}
    </KeyboardAvoidingView>
  ) : (
    children
  );

  return (
    <Modal
      visible={visible}
      animationType={animationType}
      presentationStyle="fullScreen"
      transparent={false}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View
        testID={testID}
        className="flex-1"
        style={{
          backgroundColor: backgroundColor ?? palette.background,
          paddingBottom: padBottom ? insets.bottom : 0,
        }}
      >
        {header ? (
          <FullScreenModalHeader
            header={header}
            testID={testID}
            headerTestID={headerTestID}
            topInset={insets.top}
            backgroundColor={headerBackgroundColor ?? palette.surface}
            borderColor={headerBorderColor ?? palette.border}
            borderWidth={headerBorderWidth}
          />
        ) : null}
        {body}
      </View>
    </Modal>
  );
}
