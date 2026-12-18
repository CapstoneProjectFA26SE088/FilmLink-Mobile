import {
  AsYouType,
  type CountryCode,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js/min';

export type PhoneCountryCode = CountryCode;

export const DEFAULT_PHONE_COUNTRY: PhoneCountryCode = 'VN';
export const MAX_E164_PHONE_LENGTH = 15;
const VN_PHONE_SEPARATORS = /[\s.\-\u2010-\u2015()]+/g;

export function normalizeVnPhone(value: string): string {
  return value.replace(VN_PHONE_SEPARATORS, '').replace(/^\+840?/, '0');
}

export type PhoneCountryOption = {
  readonly code: PhoneCountryCode;
  readonly callingCode: string;
  readonly name: string;
  readonly searchText: string;
};

export type PhoneValidationResult = {
  readonly valid: boolean;
  readonly e164?: string;
  readonly countryCode: PhoneCountryCode;
  readonly error: string | null;
};

const POPULAR_COUNTRY_NAMES_VI: Readonly<Partial<Record<PhoneCountryCode, string>>> = {
  VN: 'Việt Nam',
  US: 'Hoa Kỳ',
  GB: 'Vương quốc Anh',
  JP: 'Nhật Bản',
  KR: 'Hàn Quốc',
  SG: 'Singapore',
  AU: 'Úc',
  CA: 'Canada',
  FR: 'Pháp',
  DE: 'Đức',
  TH: 'Thái Lan',
  TW: 'Đài Loan',
};

let cachedCountryOptions: readonly PhoneCountryOption[] | null = null;

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

function createRegionDisplayNames(): Intl.DisplayNames | null {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      return new Intl.DisplayNames(['vi'], { type: 'region' });
    }
  } catch {
    return null;
  }
  return null;
}

function resolveCountryName(
  code: PhoneCountryCode,
  displayNames: Intl.DisplayNames | null,
): string {
  const staticName = POPULAR_COUNTRY_NAMES_VI[code];
  if (staticName) {
    return staticName;
  }
  if (displayNames) {
    try {
      const resolved = displayNames.of(code);
      if (resolved && resolved.length > 0) {
        return resolved;
      }
    } catch {
      return code;
    }
  }
  return code;
}

export function buildPhoneCountryOptions(): readonly PhoneCountryOption[] {
  if (cachedCountryOptions) {
    return cachedCountryOptions;
  }
  const displayNames = createRegionDisplayNames();
  const options = getCountries().map((code): PhoneCountryOption => {
    const callingCode = getCountryCallingCode(code);
    const name = resolveCountryName(code, displayNames);
    const searchText = normalizeSearchText(`${name} ${code} +${callingCode}`);
    return { code, callingCode, name, searchText };
  });
  options.sort((a, b) => {
    if (a.code === DEFAULT_PHONE_COUNTRY) {
      return -1;
    }
    if (b.code === DEFAULT_PHONE_COUNTRY) {
      return 1;
    }
    return a.name.localeCompare(b.name);
  });
  cachedCountryOptions = options;
  return options;
}

export function filterPhoneCountryOptions(
  options: readonly PhoneCountryOption[],
  query: string,
): readonly PhoneCountryOption[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) {
    return options;
  }
  return options.filter((item) => item.searchText.includes(normalized));
}

export function resolveCallingCode(countryCode: PhoneCountryCode): string {
  return getCountryCallingCode(countryCode);
}

export function detectCountryFromPaste(
  input: string,
  fallbackCountry: PhoneCountryCode = DEFAULT_PHONE_COUNTRY,
): PhoneCountryCode {
  const trimmed = input.trim();
  if (!trimmed.startsWith('+')) {
    return fallbackCountry;
  }
  const parsed = parsePhoneNumberFromString(trimmed);
  return parsed?.country ?? fallbackCountry;
}

export function formatPhoneAsYouType(
  input: string,
  countryCode: PhoneCountryCode = DEFAULT_PHONE_COUNTRY,
): string {
  if (!input) {
    return '';
  }
  return new AsYouType(countryCode).input(input);
}

export function validateInternationalPhone(
  rawPhone: string,
  countryCode: PhoneCountryCode = DEFAULT_PHONE_COUNTRY,
  required = false,
): PhoneValidationResult {
  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return {
      valid: !required,
      countryCode,
      error: required ? 'Vui lòng nhập số điện thoại.' : null,
    };
  }
  const parsed = parsePhoneNumberFromString(trimmed, countryCode);
  if (!parsed?.isValid() || parsed.number.length > MAX_E164_PHONE_LENGTH) {
    return {
      valid: false,
      countryCode,
      error: 'Số điện thoại không hợp lệ với mã quốc gia đã chọn.',
    };
  }
  return {
    valid: true,
    e164: parsed.number,
    countryCode: parsed.country ?? countryCode,
    error: null,
  };
}
