import { Platform, Share } from 'react-native';

export type ShareContentInput = {
  readonly title?: string;
  readonly message: string;
};

export type ShareContentOutcome = 'shared' | 'copied' | 'dismissed' | 'unavailable';

type WebNavigatorShareLike = {
  readonly share?: (data: { readonly title?: string; readonly text?: string }) => Promise<void>;
  readonly clipboard?: {
    readonly writeText?: (text: string) => Promise<void>;
  };
};

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

async function shareOnWeb(input: ShareContentInput): Promise<ShareContentOutcome> {
  const nav = (globalThis as { readonly navigator?: WebNavigatorShareLike }).navigator;
  if (typeof nav?.share === 'function') {
    try {
      await nav.share({ title: input.title, text: input.message });
      return 'shared';
    } catch (error) {
      if (isAbortError(error)) {
        return 'dismissed';
      }
    }
  }
  const combined = input.title ? `${input.title}\n${input.message}` : input.message;
  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(combined);
      return 'copied';
    } catch {
      return 'unavailable';
    }
  }
  return 'unavailable';
}

export async function shareTextContent(
  input: ShareContentInput,
  platform: string = Platform.OS,
): Promise<ShareContentOutcome> {
  if (platform === 'web') {
    return shareOnWeb(input);
  }
  try {
    const result = await Share.share({
      title: input.title,
      message: input.message,
    });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return 'unavailable';
  }
}
