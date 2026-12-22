import { Platform } from 'react-native';
import type { z } from 'zod';
import { ApiError, createNetworkProblem, toProblemDetail } from '@/shared/lib';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export type TokenProvider = {
  readonly getAccessToken: () => Promise<string | null>;
  readonly refreshAccessToken: () => Promise<string | null>;
};

export type QueryPrimitive = string | number | boolean;
export type QueryValue = QueryPrimitive | null | undefined | readonly QueryPrimitive[];
export type QueryParams = Readonly<Record<string, QueryValue>>;

export type RequestConfig = {
  readonly query?: QueryParams;
  readonly auth?: boolean;
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
};

export type MultipartFile = {
  readonly field: string;
  readonly uri: string;
  readonly name: string;
  readonly type: string;
  readonly blob?: Blob;
};

export type MultipartParts = {
  readonly data?: unknown;
  readonly fields?: Readonly<Record<string, string | number | boolean>>;
  readonly files?: readonly MultipartFile[];
};

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpClientOptions = {
  readonly baseUrl: string;
  readonly fetchFn?: FetchFn;
  readonly multipartFetchFn?: FetchFn;
  readonly tokenProvider?: TokenProvider;
  readonly platform?: string;
};

export const MULTIPART_UPLOAD_TIMEOUT_MS = 60_000;
const CLIENT_MULTIPART_ERROR_CODE = 'CLIENT_MULTIPART_ERROR';

export type HttpClient = {
  readonly get: <S extends z.ZodType>(
    path: string,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly post: <S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly put: <S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly patch: <S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly del: <S extends z.ZodType>(
    path: string,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly multipartPost: <S extends z.ZodType>(
    path: string,
    parts: MultipartParts,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
  readonly multipartPut: <S extends z.ZodType>(
    path: string,
    parts: MultipartParts,
    schema: S,
    config?: RequestConfig,
  ) => Promise<z.infer<S>>;
};

export class ResponseShapeError extends Error {
  override readonly name = 'ResponseShapeError';
  readonly url: string;
  readonly issues: readonly string[];

  constructor(url: string, issues: readonly string[] = []) {
    super(`Unexpected response shape from ${url}`);
    this.url = url;
    this.issues = issues;
  }
}

let defaultApiFetch: FetchFn = (input, init) => fetch(input, init);

export function configureDefaultApiFetch(fetchFn?: FetchFn): void {
  defaultApiFetch = fetchFn ?? ((input, init) => fetch(input, init));
}

export function getDefaultApiFetch(): FetchFn {
  return defaultApiFetch;
}

export function joinUrl(baseUrl: string, path: string): string {
  const trimmedPath = path.trim();
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmedPath)) {
    throw new Error('Request path must be relative to the configured API base URL.');
  }
  return `${baseUrl.replace(/\/+$/, '')}/${trimmedPath.replace(/^\/+/, '')}`;
}

export function buildQueryString(params: QueryParams | undefined): string {
  if (!params) {
    return '';
  }
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) {
      continue;
    }
    const values: readonly QueryPrimitive[] = Array.isArray(value)
      ? value
      : [value as QueryPrimitive];
    for (const item of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export function buildMultipartFormData(
  parts: MultipartParts,
  platform: string = Platform.OS,
): FormData {
  const formData = new FormData();
  if (parts.data !== undefined) {
    const json = JSON.stringify(parts.data);
    const jsonPart =
      platform === 'web'
        ? new Blob([json], { type: 'application/json' })
        : ({ string: json, type: 'application/json' } as unknown as Blob);
    formData.append('data', jsonPart);
  }
  if (parts.fields !== undefined) {
    for (const [key, value] of Object.entries(parts.fields)) {
      formData.append(key, String(value));
    }
  }
  for (const file of parts.files ?? []) {
    if (platform === 'web') {
      if (file.blob === undefined) {
        throw new Error(`Missing web Blob for multipart file "${file.name}".`);
      }
      formData.append(file.field, file.blob, file.name);
    } else {
      formData.append(file.field, {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as unknown as Blob);
    }
  }
  return formData;
}

type BodyPayload =
  | { readonly kind: 'none' }
  | { readonly kind: 'json'; readonly value: unknown }
  | { readonly kind: 'multipart'; readonly parts: MultipartParts };

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) {
    return undefined;
  }
  const text = await response.text();
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function parseRetryAfterHeader(response: Response): number | undefined {
  const raw = response.headers?.get?.('Retry-After')?.trim();
  if (!raw) {
    return undefined;
  }
  if (/^\d+$/.test(raw)) {
    const parsed = Number.parseInt(raw, 10);
    return parsed > 0 ? parsed : undefined;
  }
  const timestamp = Date.parse(raw);
  if (Number.isNaN(timestamp)) {
    return undefined;
  }
  const diffSeconds = Math.ceil((timestamp - Date.now()) / 1000);
  return diffSeconds > 0 ? diffSeconds : undefined;
}

function createAbortError(): Error {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

function parseRawHeaders(rawHeaders: string): Headers {
  const headers = new Headers();
  if (!rawHeaders) {
    return headers;
  }
  for (const line of rawHeaders.split(/\r?\n/)) {
    const separator = line.indexOf(':');
    if (separator <= 0) {
      continue;
    }
    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (name.length > 0) {
      headers.append(name, value);
    }
  }
  return headers;
}

function headerEntriesFromInit(
  headers: HeadersInit | undefined,
): readonly (readonly [string, string])[] {
  if (!headers) {
    return [];
  }
  if (headers instanceof Headers) {
    const entries: [string, string][] = [];
    headers.forEach((value, key) => {
      entries.push([key, value]);
    });
    return entries;
  }
  if (Array.isArray(headers)) {
    return headers.map(([key, value]) => [key, value] as const);
  }
  return Object.entries(headers);
}

function isClientMultipartError(error: Error): boolean {
  return /Unsupported FormData|Missing web Blob/i.test(error.message);
}

export function sendMultipartXhr(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = MULTIPART_UPLOAD_TIMEOUT_MS,
): Promise<Response> {
  if (init.signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const signal = init.signal;
    const onAbort = () => {
      xhr.abort();
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    xhr.open(init.method ?? 'POST', url, true);
    if (timeoutMs > 0) {
      xhr.timeout = timeoutMs;
    }
    for (const [key, value] of headerEntriesFromInit(init.headers)) {
      if (key.toLowerCase() === 'content-type') {
        continue;
      }
      xhr.setRequestHeader(key, value);
    }

    xhr.onload = () => {
      cleanup();
      if (xhr.status === 0) {
        reject(new ApiError(createNetworkProblem(), url));
        return;
      }
      const responseHeaders = parseRawHeaders(xhr.getAllResponseHeaders());
      const responseBody = xhr.status === 204 || xhr.status === 205 ? null : xhr.responseText;
      resolve(new Response(responseBody, { status: xhr.status, headers: responseHeaders }));
    };
    xhr.onerror = () => {
      cleanup();
      reject(new ApiError(createNetworkProblem(), url));
    };
    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Request timed out'));
    };
    xhr.onabort = () => {
      cleanup();
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    xhr.send((init.body ?? null) as Document | XMLHttpRequestBodyInit | null);
  });
}

export function createHttpClient({
  baseUrl,
  fetchFn,
  multipartFetchFn,
  tokenProvider,
  platform = Platform.OS,
}: HttpClientOptions): HttpClient {
  const resolvedFetch: FetchFn = fetchFn ?? ((input, init) => defaultApiFetch(input, init));
  const resolvedMultipartFetch: FetchFn =
    multipartFetchFn ??
    (fetchFn !== undefined || platform === 'web' ? resolvedFetch : sendMultipartXhr);

  const buildInit = async (
    method: HttpMethod,
    payload: BodyPayload,
    config: RequestConfig,
    useAuth: boolean,
  ): Promise<RequestInit> => {
    const headers: Record<string, string> = { Accept: 'application/json', ...config.headers };
    let body: BodyInit | undefined;
    if (payload.kind === 'json') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(payload.value);
    } else if (payload.kind === 'multipart') {
      body = buildMultipartFormData(payload.parts, platform);
    }
    if (useAuth && tokenProvider) {
      const token = await tokenProvider.getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    return { method, headers, body, signal: config.signal };
  };

  const normalizeSendError = (error: unknown, url: string): Error => {
    if (error instanceof ApiError) {
      return error;
    }
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return error;
      }
      if (isClientMultipartError(error)) {
        return new ApiError(
          {
            status: 400,
            detail: 'Không thể đóng gói tệp tải lên trên thiết bị. Vui lòng thử chọn lại ảnh.',
            errorCode: CLIENT_MULTIPART_ERROR_CODE,
          },
          url,
        );
      }
      if (error.message === 'Request timed out') {
        return new ApiError(
          createNetworkProblem('Yêu cầu mất quá nhiều thời gian phản hồi. Vui lòng thử lại.'),
          url,
        );
      }
    }
    return new ApiError(createNetworkProblem(), url);
  };

  const send = async (url: string, init: RequestInit, transport: FetchFn): Promise<Response> => {
    try {
      return await transport(url, init);
    } catch (error) {
      throw normalizeSendError(error, url);
    }
  };

  const request = async <S extends z.ZodType>(
    method: HttpMethod,
    path: string,
    payload: BodyPayload,
    schema: S,
    config: RequestConfig = {},
  ): Promise<z.infer<S>> => {
    const url = `${joinUrl(baseUrl, path)}${buildQueryString(config.query)}`;
    const useAuth = config.auth !== false && tokenProvider !== undefined;
    const transport = payload.kind === 'multipart' ? resolvedMultipartFetch : resolvedFetch;
    let init: RequestInit;
    try {
      init = await buildInit(method, payload, config, useAuth);
    } catch (error) {
      throw normalizeSendError(error, url);
    }
    let response = await send(url, init, transport);

    if (response.status === 401 && useAuth && tokenProvider) {
      const refreshed = await tokenProvider.refreshAccessToken();
      if (refreshed) {
        const retryInit = await buildInit(method, payload, config, useAuth);
        response = await send(url, retryInit, transport);
      }
    }

    const body = await readBody(response);
    if (!response.ok) {
      throw new ApiError(
        toProblemDetail(body, response.status, undefined, parseRetryAfterHeader(response)),
        url,
      );
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ResponseShapeError(
        url,
        parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      );
    }
    return parsed.data;
  };

  return {
    get: (path, schema, config) => request('GET', path, { kind: 'none' }, schema, config),
    post: (path, body, schema, config) =>
      request('POST', path, { kind: 'json', value: body }, schema, config),
    put: (path, body, schema, config) =>
      request('PUT', path, { kind: 'json', value: body }, schema, config),
    patch: (path, body, schema, config) =>
      request('PATCH', path, { kind: 'json', value: body }, schema, config),
    del: (path, schema, config) => request('DELETE', path, { kind: 'none' }, schema, config),
    multipartPost: (path, parts, schema, config) =>
      request('POST', path, { kind: 'multipart', parts }, schema, config),
    multipartPut: (path, parts, schema, config) =>
      request('PUT', path, { kind: 'multipart', parts }, schema, config),
  };
}
