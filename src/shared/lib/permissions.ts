import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as MediaLibrary from 'expo-media-library';
import { Linking, Platform } from 'react-native';

export type SensitivePermissionKind = 'location' | 'camera' | 'photoLibrary' | 'saveMedia';

export type PermissionRationaleMode = 'rationale' | 'blocked';

export type PermissionCheckStatus =
  | 'granted'
  | 'undetermined'
  | 'denied_can_ask'
  | 'denied_blocked'
  | 'unavailable';

export type PermissionRationaleCopy = {
  readonly title: string;
  readonly description: string;
  readonly blockedDescription: string;
  readonly allowLabel: string;
  readonly icon: 'location-outline' | 'camera-outline' | 'images-outline' | 'download-outline';
};

export type RawPermissionResponse = {
  readonly granted: boolean;
  readonly status?: string;
  readonly canAskAgain?: boolean;
};

const RATIONALE_COPY: Readonly<Record<SensitivePermissionKind, PermissionRationaleCopy>> = {
  location: {
    title: 'Cho phép truy cập vị trí',
    description:
      'FilmLink cần quyền vị trí khi bạn dùng ứng dụng để tìm Phòng Lab gần nhất, tính khoảng cách và tự động điền địa chỉ lấy phim.',
    blockedDescription:
      'Quyền vị trí đã bị tắt trong Cài đặt. Vui lòng mở Cài đặt thiết bị và bật quyền Vị trí (Khi dùng ứng dụng) để tiếp tục.',
    allowLabel: 'Cho phép vị trí',
    icon: 'location-outline',
  },
  camera: {
    title: 'Cho phép sử dụng máy ảnh',
    description:
      'FilmLink cần quyền máy ảnh để bạn chụp trực tiếp ảnh âm bản phim hoặc ảnh tham chiếu.',
    blockedDescription:
      'Quyền máy ảnh đã bị tắt trong Cài đặt. Vui lòng mở Cài đặt thiết bị để bật lại quyền Máy ảnh.',
    allowLabel: 'Cho phép máy ảnh',
    icon: 'camera-outline',
  },
  photoLibrary: {
    title: 'Cho phép truy cập thư viện ảnh',
    description:
      'FilmLink cần quyền thư viện ảnh để bạn chọn ảnh đại diện, ảnh bảng tin, ảnh đánh giá Lab hoặc ảnh phim từ máy.',
    blockedDescription:
      'Quyền thư viện ảnh đã bị tắt trong Cài đặt. Vui lòng mở Cài đặt thiết bị để cấp lại quyền Ảnh.',
    allowLabel: 'Cho phép thư viện ảnh',
    icon: 'images-outline',
  },
  saveMedia: {
    title: 'Cho phép lưu ảnh vào thiết bị',
    description:
      'FilmLink cần quyền lưu trữ ảnh để tải ảnh dương bản độ phân giải cao về Thư viện ảnh của bạn.',
    blockedDescription:
      'Quyền lưu ảnh đã bị tắt trong Cài đặt. Vui lòng mở Cài đặt thiết bị để cấp lại quyền lưu ảnh.',
    allowLabel: 'Cho phép lưu ảnh',
    icon: 'download-outline',
  },
};

export function getPermissionRationaleCopy(kind: SensitivePermissionKind): PermissionRationaleCopy {
  return RATIONALE_COPY[kind];
}

export function normalizePermissionStatus(response: RawPermissionResponse): PermissionCheckStatus {
  if (response.granted) {
    return 'granted';
  }
  if (response.status === 'undetermined') {
    return 'undetermined';
  }
  if (response.canAskAgain === false) {
    return 'denied_blocked';
  }
  return 'denied_can_ask';
}

export function shouldBypassNativePermissionPrompt(
  kind: SensitivePermissionKind,
  platform: string = Platform.OS,
): boolean {
  return platform === 'web' && kind !== 'location';
}

export async function checkSensitivePermission(
  kind: SensitivePermissionKind,
  platform: string = Platform.OS,
): Promise<PermissionCheckStatus> {
  if (shouldBypassNativePermissionPrompt(kind, platform)) {
    return 'granted';
  }
  try {
    switch (kind) {
      case 'location':
        return normalizePermissionStatus(await Location.getForegroundPermissionsAsync());
      case 'camera':
        return normalizePermissionStatus(await ImagePicker.getCameraPermissionsAsync());
      case 'photoLibrary':
        return normalizePermissionStatus(await ImagePicker.getMediaLibraryPermissionsAsync());
      case 'saveMedia':
        return normalizePermissionStatus(await MediaLibrary.getPermissionsAsync(true, ['photo']));
    }
  } catch {
    return 'unavailable';
  }
}

export async function requestSensitivePermission(
  kind: SensitivePermissionKind,
  platform: string = Platform.OS,
): Promise<PermissionCheckStatus> {
  if (shouldBypassNativePermissionPrompt(kind, platform)) {
    return 'granted';
  }
  try {
    switch (kind) {
      case 'location':
        return normalizePermissionStatus(await Location.requestForegroundPermissionsAsync());
      case 'camera':
        return normalizePermissionStatus(await ImagePicker.requestCameraPermissionsAsync());
      case 'photoLibrary':
        return normalizePermissionStatus(await ImagePicker.requestMediaLibraryPermissionsAsync());
      case 'saveMedia':
        return normalizePermissionStatus(
          await MediaLibrary.requestPermissionsAsync(true, ['photo']),
        );
    }
  } catch {
    return 'unavailable';
  }
}

export async function openAppPermissionSettings(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}
