const MAX_CONSIGNMENT_PRICE_VND = 500_000_000;
const BANK_ACCOUNT_REGEX = /^[0-9]{6,30}$/;

export type ConsignmentBookingValidationResult = {
  readonly valid: boolean;
  readonly error?: string;
  readonly parsedDesiredPriceVnd: number | null;
  readonly fieldErrors?: {
    readonly filmLabId?: string;
    readonly slotStartAt?: string;
    readonly itemName?: string;
    readonly sellerDescription?: string;
    readonly desiredPriceText?: string;
  };
};

function parseOptionalDesiredPriceVnd(desiredPriceText: string): {
  readonly valid: boolean;
  readonly value: number | null;
  readonly error?: string;
} {
  const trimmedPrice = desiredPriceText.trim();
  if (trimmedPrice.length === 0) {
    return { valid: true, value: null };
  }
  const normalizedPrice = trimmedPrice.replace(/[\s.,]/g, '');
  if (!/^[0-9]+$/.test(normalizedPrice)) {
    return { valid: false, value: null, error: 'Giá mong muốn chỉ được chứa chữ số VNĐ.' };
  }
  const numeric = Number(normalizedPrice);
  if (!Number.isSafeInteger(numeric) || numeric < 1 || numeric > MAX_CONSIGNMENT_PRICE_VND) {
    return { valid: false, value: null, error: 'Giá mong muốn phải từ 1 đến 500.000.000 ₫.' };
  }
  return { valid: true, value: numeric };
}

export function validateConsignmentBookingInput(input: {
  readonly filmLabId: number | null;
  readonly slotStartAt: string | null;
  readonly itemName: string;
  readonly sellerDescription: string;
  readonly desiredPriceText: string;
}): ConsignmentBookingValidationResult {
  const fieldErrors: {
    filmLabId?: string;
    slotStartAt?: string;
    itemName?: string;
    sellerDescription?: string;
    desiredPriceText?: string;
  } = {};

  if (input.filmLabId === null || !Number.isInteger(input.filmLabId) || input.filmLabId <= 0) {
    fieldErrors.filmLabId = 'Vui lòng chọn Film Lab kiểm định.';
  }
  if (!input.slotStartAt || input.slotStartAt.trim().length === 0) {
    fieldErrors.slotStartAt = 'Vui lòng chọn khung giờ mang thiết bị tới Lab.';
  }
  const trimmedName = input.itemName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 150) {
    fieldErrors.itemName = 'Tên thiết bị phải từ 2 đến 150 ký tự.';
  }
  const trimmedDescription = input.sellerDescription.trim();
  if (trimmedDescription.length < 20 || trimmedDescription.length > 2000) {
    fieldErrors.sellerDescription = 'Mô tả tình trạng phải từ 20 đến 2000 ký tự.';
  }

  const priceResult = parseOptionalDesiredPriceVnd(input.desiredPriceText);
  if (!priceResult.valid) {
    fieldErrors.desiredPriceText = priceResult.error;
  }

  const firstError =
    fieldErrors.filmLabId ??
    fieldErrors.slotStartAt ??
    fieldErrors.itemName ??
    fieldErrors.sellerDescription ??
    fieldErrors.desiredPriceText;

  if (firstError) {
    return {
      valid: false,
      error: firstError,
      parsedDesiredPriceVnd: null,
      fieldErrors,
    };
  }

  return {
    valid: true,
    parsedDesiredPriceVnd: priceResult.value,
  };
}

export type PayoutAccountValidationResult = {
  readonly valid: boolean;
  readonly error?: string;
  readonly sanitized?: {
    readonly bankName: string;
    readonly bankAccountNumber: string;
    readonly accountHolderName: string;
  };
};

export function validatePayoutAccountInput(input: {
  readonly bankName: string;
  readonly bankAccountNumber: string;
  readonly accountHolderName: string;
}): PayoutAccountValidationResult {
  const bankName = input.bankName.trim();
  const bankAccountNumber = input.bankAccountNumber.trim();
  const accountHolderName = input.accountHolderName.trim();

  if (bankName.length === 0 || bankName.length > 100) {
    return { valid: false, error: 'Tên ngân hàng phải từ 1 đến 100 ký tự.' };
  }
  if (!BANK_ACCOUNT_REGEX.test(bankAccountNumber)) {
    return { valid: false, error: 'Số tài khoản phải gồm 6 đến 30 chữ số.' };
  }
  if (accountHolderName.length < 2 || accountHolderName.length > 100) {
    return { valid: false, error: 'Tên chủ tài khoản phải từ 2 đến 100 ký tự.' };
  }

  return {
    valid: true,
    sanitized: {
      bankName,
      bankAccountNumber,
      accountHolderName,
    },
  };
}

export function validatePriceOfferIdInput(offerIdText: string): {
  readonly valid: boolean;
  readonly offerId?: number;
  readonly error?: string;
} {
  const trimmed = offerIdText.trim();
  if (!/^[0-9]+$/.test(trimmed)) {
    return { valid: false, error: 'Vui lòng nhập mã đề xuất giá hợp lệ (số nguyên dương).' };
  }
  const offerId = Number(trimmed);
  if (!Number.isSafeInteger(offerId) || offerId < 1) {
    return { valid: false, error: 'Mã đề xuất giá phải lớn hơn 0.' };
  }
  return { valid: true, offerId };
}
