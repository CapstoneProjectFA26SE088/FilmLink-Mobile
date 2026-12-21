import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

function runSafeHaptic(task: () => Promise<void>): void {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    void task().catch(() => undefined);
  } catch {
    return;
  }
}

export function triggerLightHaptic(): void {
  runSafeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

export function triggerSelectionHaptic(): void {
  runSafeHaptic(() => Haptics.selectionAsync());
}

export function triggerSuccessHaptic(): void {
  runSafeHaptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
