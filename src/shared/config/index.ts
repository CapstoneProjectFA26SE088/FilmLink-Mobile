import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { parseEnv, resolveRuntimeApiUrl } from './env';

const isDevMode = typeof __DEV__ === 'boolean' ? __DEV__ : true;

const parsedEnv = parseEnv(
  {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  },
  { allowHttp: isDevMode },
);

const devHostUri =
  Constants.expoConfig?.hostUri ??
  (Constants.expoGoConfig as { readonly debuggerHost?: string } | null)?.debuggerHost ??
  null;

export const env = {
  ...parsedEnv,
  EXPO_PUBLIC_API_URL: resolveRuntimeApiUrl(parsedEnv.EXPO_PUBLIC_API_URL, {
    platform: Platform.OS,
    hostUri: devHostUri,
  }),
};

export {
  type Env,
  EnvError,
  type ParseEnvOptions,
  parseEnv,
  type RuntimeApiUrlOptions,
  resolveRuntimeApiUrl,
} from './env';
export {
  FEATURE_FLAGS,
  type FeatureFlagKey,
  isFeatureEnabled,
} from './feature-flags';
