import Fuse from 'fuse.js';

export type VietnamProvince = {
  readonly code: string;
  readonly name: string;
  readonly shortName: string;
  readonly mergedFrom: readonly string[];
  readonly aliases: readonly string[];
  readonly center: { readonly lat: number; readonly lng: number };
};

export const VIETNAM_PROVINCES_34: readonly VietnamProvince[] = [
  {
    code: 'ho-chi-minh',
    name: 'TP. Hồ Chí Minh',
    shortName: 'Hồ Chí Minh',
    mergedFrom: ['Bình Dương', 'Bà Rịa - Vũng Tàu'],
    aliases: [
      'hcm',
      'tphcm',
      'tp hcm',
      'tp.hcm',
      'sai gon',
      'saigon',
      'sg',
      'brvt',
      'ba ria vung tau',
      'vung tau',
      'hcmc',
    ],
    center: { lat: 10.7769, lng: 106.7009 },
  },
  {
    code: 'ha-noi',
    name: 'TP. Hà Nội',
    shortName: 'Hà Nội',
    mergedFrom: [],
    aliases: ['hn', 'hanoi', 'tp ha noi'],
    center: { lat: 21.0285, lng: 105.8542 },
  },
  {
    code: 'da-nang',
    name: 'TP. Đà Nẵng',
    shortName: 'Đà Nẵng',
    mergedFrom: ['Quảng Nam'],
    aliases: ['dn', 'danang', 'tp da nang', 'hoi an'],
    center: { lat: 16.0544, lng: 108.2022 },
  },
  {
    code: 'hue',
    name: 'TP. Huế',
    shortName: 'Huế',
    mergedFrom: [],
    aliases: ['tp hue', 'thua thien hue', 'tt hue', 'tth'],
    center: { lat: 16.4637, lng: 107.5909 },
  },
  {
    code: 'hai-phong',
    name: 'TP. Hải Phòng',
    shortName: 'Hải Phòng',
    mergedFrom: ['Hải Dương'],
    aliases: ['hp', 'tp hai phong'],
    center: { lat: 20.8449, lng: 106.6881 },
  },
  {
    code: 'can-tho',
    name: 'TP. Cần Thơ',
    shortName: 'Cần Thơ',
    mergedFrom: ['Sóc Trăng', 'Hậu Giang'],
    aliases: ['ct', 'tp can tho'],
    center: { lat: 10.0452, lng: 105.7469 },
  },
  {
    code: 'cao-bang',
    name: 'Cao Bằng',
    shortName: 'Cao Bằng',
    mergedFrom: [],
    aliases: [],
    center: { lat: 22.6657, lng: 106.2579 },
  },
  {
    code: 'dien-bien',
    name: 'Điện Biên',
    shortName: 'Điện Biên',
    mergedFrom: [],
    aliases: [],
    center: { lat: 21.386, lng: 103.023 },
  },
  {
    code: 'ha-tinh',
    name: 'Hà Tĩnh',
    shortName: 'Hà Tĩnh',
    mergedFrom: [],
    aliases: [],
    center: { lat: 18.3428, lng: 105.9057 },
  },
  {
    code: 'lai-chau',
    name: 'Lai Châu',
    shortName: 'Lai Châu',
    mergedFrom: [],
    aliases: [],
    center: { lat: 22.3864, lng: 103.4703 },
  },
  {
    code: 'lang-son',
    name: 'Lạng Sơn',
    shortName: 'Lạng Sơn',
    mergedFrom: [],
    aliases: [],
    center: { lat: 21.8537, lng: 106.7615 },
  },
  {
    code: 'nghe-an',
    name: 'Nghệ An',
    shortName: 'Nghệ An',
    mergedFrom: [],
    aliases: ['vinh'],
    center: { lat: 18.6796, lng: 105.6813 },
  },
  {
    code: 'quang-ninh',
    name: 'Quảng Ninh',
    shortName: 'Quảng Ninh',
    mergedFrom: [],
    aliases: ['ha long', 'halong'],
    center: { lat: 20.9599, lng: 107.0425 },
  },
  {
    code: 'son-la',
    name: 'Sơn La',
    shortName: 'Sơn La',
    mergedFrom: [],
    aliases: [],
    center: { lat: 21.3256, lng: 103.9188 },
  },
  {
    code: 'thanh-hoa',
    name: 'Thanh Hóa',
    shortName: 'Thanh Hóa',
    mergedFrom: [],
    aliases: [],
    center: { lat: 19.8067, lng: 105.7852 },
  },
  {
    code: 'tuyen-quang',
    name: 'Tuyên Quang',
    shortName: 'Tuyên Quang',
    mergedFrom: ['Hà Giang'],
    aliases: [],
    center: { lat: 21.8236, lng: 105.2142 },
  },
  {
    code: 'lao-cai',
    name: 'Lào Cai',
    shortName: 'Lào Cai',
    mergedFrom: ['Yên Bái'],
    aliases: [],
    center: { lat: 22.4856, lng: 103.9707 },
  },
  {
    code: 'thai-nguyen',
    name: 'Thái Nguyên',
    shortName: 'Thái Nguyên',
    mergedFrom: ['Bắc Kạn'],
    aliases: [],
    center: { lat: 21.5942, lng: 105.8482 },
  },
  {
    code: 'phu-tho',
    name: 'Phú Thọ',
    shortName: 'Phú Thọ',
    mergedFrom: ['Vĩnh Phúc', 'Hòa Bình'],
    aliases: [],
    center: { lat: 21.3227, lng: 105.402 },
  },
  {
    code: 'bac-ninh',
    name: 'Bắc Ninh',
    shortName: 'Bắc Ninh',
    mergedFrom: ['Bắc Giang'],
    aliases: [],
    center: { lat: 21.1861, lng: 106.0763 },
  },
  {
    code: 'hung-yen',
    name: 'Hưng Yên',
    shortName: 'Hưng Yên',
    mergedFrom: ['Thái Bình'],
    aliases: [],
    center: { lat: 20.6464, lng: 106.0511 },
  },
  {
    code: 'ninh-binh',
    name: 'Ninh Bình',
    shortName: 'Ninh Bình',
    mergedFrom: ['Hà Nam', 'Nam Định'],
    aliases: [],
    center: { lat: 20.2506, lng: 105.9745 },
  },
  {
    code: 'quang-tri',
    name: 'Quảng Trị',
    shortName: 'Quảng Trị',
    mergedFrom: ['Quảng Bình'],
    aliases: [],
    center: { lat: 16.7504, lng: 107.1856 },
  },
  {
    code: 'quang-ngai',
    name: 'Quảng Ngãi',
    shortName: 'Quảng Ngãi',
    mergedFrom: ['Kon Tum'],
    aliases: [],
    center: { lat: 15.1214, lng: 108.8044 },
  },
  {
    code: 'gia-lai',
    name: 'Gia Lai',
    shortName: 'Gia Lai',
    mergedFrom: ['Bình Định'],
    aliases: ['quy nhon', 'pleiku'],
    center: { lat: 13.9833, lng: 108.0 },
  },
  {
    code: 'khanh-hoa',
    name: 'Khánh Hòa',
    shortName: 'Khánh Hòa',
    mergedFrom: ['Ninh Thuận'],
    aliases: ['nha trang'],
    center: { lat: 12.2388, lng: 109.1967 },
  },
  {
    code: 'lam-dong',
    name: 'Lâm Đồng',
    shortName: 'Lâm Đồng',
    mergedFrom: ['Đắk Nông', 'Bình Thuận'],
    aliases: ['da lat', 'dalat', 'phan thiet'],
    center: { lat: 11.9404, lng: 108.4583 },
  },
  {
    code: 'dak-lak',
    name: 'Đắk Lắk',
    shortName: 'Đắk Lắk',
    mergedFrom: ['Phú Yên'],
    aliases: ['buon ma thuot', 'bmt'],
    center: { lat: 12.6667, lng: 108.0378 },
  },
  {
    code: 'dong-nai',
    name: 'Đồng Nai',
    shortName: 'Đồng Nai',
    mergedFrom: ['Bình Phước'],
    aliases: ['bien hoa'],
    center: { lat: 10.9574, lng: 106.8427 },
  },
  {
    code: 'tay-ninh',
    name: 'Tây Ninh',
    shortName: 'Tây Ninh',
    mergedFrom: ['Long An'],
    aliases: [],
    center: { lat: 11.3352, lng: 106.1099 },
  },
  {
    code: 'vinh-long',
    name: 'Vĩnh Long',
    shortName: 'Vĩnh Long',
    mergedFrom: ['Bến Tre', 'Trà Vinh'],
    aliases: [],
    center: { lat: 10.2537, lng: 105.9722 },
  },
  {
    code: 'dong-thap',
    name: 'Đồng Tháp',
    shortName: 'Đồng Tháp',
    mergedFrom: ['Tiền Giang'],
    aliases: [],
    center: { lat: 10.4569, lng: 105.6327 },
  },
  {
    code: 'an-giang',
    name: 'An Giang',
    shortName: 'An Giang',
    mergedFrom: ['Kiên Giang'],
    aliases: ['phu quoc', 'rach gia', 'long xuyen'],
    center: { lat: 10.3864, lng: 105.4352 },
  },
  {
    code: 'ca-mau',
    name: 'Cà Mau',
    shortName: 'Cà Mau',
    mergedFrom: ['Bạc Liêu'],
    aliases: [],
    center: { lat: 9.1768, lng: 105.1524 },
  },
];

type ProvinceSearchRecord = {
  readonly province: VietnamProvince;
  readonly normalizedName: string;
  readonly normalizedShortName: string;
  readonly normalizedMergedFrom: readonly string[];
  readonly normalizedAliases: readonly string[];
};

export function normalizeVietnameseText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[.,/_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAdminPrefix(normalized: string): string {
  return normalized.replace(/^(thanh pho|tp|tinh)\s+/, '').trim();
}

const PROVINCE_BY_CODE = new Map<string, VietnamProvince>();
const PROVINCE_BY_NORMALIZED_TEXT = new Map<string, VietnamProvince>();
const SEARCH_RECORDS: ProvinceSearchRecord[] = [];

function registerTextKey(key: string, province: VietnamProvince): void {
  const normalized = normalizeVietnameseText(key);
  if (!normalized) {
    return;
  }
  PROVINCE_BY_NORMALIZED_TEXT.set(normalized, province);
  const stripped = stripAdminPrefix(normalized);
  if (stripped && stripped !== normalized) {
    PROVINCE_BY_NORMALIZED_TEXT.set(stripped, province);
  }
}

for (const province of VIETNAM_PROVINCES_34) {
  PROVINCE_BY_CODE.set(province.code, province);
  registerTextKey(province.name, province);
  registerTextKey(province.shortName, province);
  for (const legacy of province.mergedFrom) {
    registerTextKey(legacy, province);
  }
  for (const alias of province.aliases) {
    registerTextKey(alias, province);
  }
  SEARCH_RECORDS.push({
    province,
    normalizedName: normalizeVietnameseText(province.name),
    normalizedShortName: normalizeVietnameseText(province.shortName),
    normalizedMergedFrom: province.mergedFrom.map(normalizeVietnameseText),
    normalizedAliases: province.aliases.map(normalizeVietnameseText),
  });
}

const PROVINCE_FUSE = new Fuse(SEARCH_RECORDS, {
  keys: [
    { name: 'normalizedShortName', weight: 3 },
    { name: 'normalizedName', weight: 2.5 },
    { name: 'normalizedMergedFrom', weight: 2 },
    { name: 'normalizedAliases', weight: 1.5 },
  ],
  threshold: 0.35,
  ignoreLocation: true,
  minMatchCharLength: 1,
  includeScore: true,
});

function matchPriority(record: ProvinceSearchRecord, query: string): number {
  const candidates = [
    record.normalizedShortName,
    record.normalizedName,
    ...record.normalizedMergedFrom,
    ...record.normalizedAliases,
  ];
  if (candidates.some((item) => item === query)) {
    return 0;
  }
  if (candidates.some((item) => item.startsWith(query))) {
    return 1;
  }
  if (candidates.some((item) => item.includes(query))) {
    return 2;
  }
  return 3;
}

export function searchVietnamProvinces(query: string): readonly VietnamProvince[] {
  const normalized = normalizeVietnameseText(query);
  if (!normalized) {
    return VIETNAM_PROVINCES_34;
  }
  const results = PROVINCE_FUSE.search(normalized);
  return [...results]
    .sort((a, b) => {
      const priorityDiff = matchPriority(a.item, normalized) - matchPriority(b.item, normalized);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }
      return (a.score ?? 1) - (b.score ?? 1);
    })
    .map((entry) => entry.item.province);
}

export function findVietnamProvinceByCode(code: string | null | undefined): VietnamProvince | null {
  if (!code) {
    return null;
  }
  return PROVINCE_BY_CODE.get(code) ?? null;
}

export function resolveVietnamProvinceFromText(
  rawText: string | null | undefined,
): VietnamProvince | null {
  if (!rawText) {
    return null;
  }
  const normalized = normalizeVietnameseText(rawText);
  if (!normalized) {
    return null;
  }
  const direct = PROVINCE_BY_NORMALIZED_TEXT.get(normalized);
  if (direct) {
    return direct;
  }
  const stripped = stripAdminPrefix(normalized);
  if (stripped && stripped !== normalized) {
    return PROVINCE_BY_NORMALIZED_TEXT.get(stripped) ?? null;
  }
  return null;
}

export function matchesVietnamProvince(
  labProvinceText: string,
  provinceCode: string | null | undefined,
): boolean {
  if (!provinceCode) {
    return true;
  }
  const resolved = resolveVietnamProvinceFromText(labProvinceText);
  return resolved?.code === provinceCode;
}

export function countLabsByProvince(
  labs: readonly { readonly province: string }[],
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const lab of labs) {
    const resolved = resolveVietnamProvinceFromText(lab.province);
    if (!resolved) {
      continue;
    }
    counts.set(resolved.code, (counts.get(resolved.code) ?? 0) + 1);
  }
  return counts;
}
