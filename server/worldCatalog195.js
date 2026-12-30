// 195-Country / 196-Hub Global Catalog & Sharded Regional News Edition Routing
// Covers all 193 UN Member States + Taiwan (TW) + Hong Kong (HK), with 2 flagship hubs in US (NYC & SF).

const enRegionNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

const koRegionNames = (() => {
  try {
    return new Intl.DisplayNames(['ko'], { type: 'region' });
  } catch {
    return null;
  }
})();

const COUNTRY_KO_OVERRIDES = {
  US: '미국',
  GB: '영국',
  KR: '대한민국',
  KP: '북한',
  TR: '튀르키예',
  AE: '아랍에미리트',
  ZA: '남아프리카공화국',
  CZ: '체코',
  TW: '대만',
  HK: '홍콩',
  DO: '도미니카공화국',
  CD: '콩고민주공화국',
  CG: '콩고공화국',
  CF: '중앙아프리카공화국',
  CI: '코트디부아르',
  SZ: '에스와티니',
  MK: '북마케도니아',
  BA: '보스니아 헤르체고비나',
  TT: '트리니다드 토바고',
  AG: '앤티가 바부다',
  KN: '세인트키츠 네비스',
  LC: '세인트루시아',
  VC: '세인트빈센트 그레나딘',
  ST: '상투메 프린시페',
  PG: '파푸아뉴기니',
  SB: '솔로몬 제도',
  MH: '마셜 제도',
  FM: '미크로네시아',
  TL: '동티모르',
  CV: '카보베르데',
  GW: '기니비사우',
  GQ: '적도 기니',
  SS: '남수단',
  SL: '시에라리온',
  BF: '부르키나파소',
  SM: '산마리노',
};

const COUNTRY_EN_OVERRIDES = {
  US: 'United States',
  GB: 'United Kingdom',
  KR: 'South Korea',
  KP: 'North Korea',
  TR: 'Turkiye',
  AE: 'UAE',
  CZ: 'Czechia',
  CD: 'DR Congo',
  CG: 'Republic of the Congo',
  CI: "Cote d'Ivoire",
  DO: 'Dominican Republic',
  FM: 'Micronesia',
  SZ: 'Eswatini',
  MK: 'North Macedonia',
  TL: 'Timor-Leste',
  CV: 'Cape Verde',
};

export function getEnglishCountryName(cc, fallback = '') {
  const code = String(cc || '').trim().toUpperCase();
  if (COUNTRY_EN_OVERRIDES[code]) return COUNTRY_EN_OVERRIDES[code];
  if (/^[A-Z]{2}$/.test(code) && enRegionNames) {
    try {
      const name = enRegionNames.of(code);
      if (name && name !== code) return name;
    } catch {
      // Fallback below
    }
  }
  return fallback || code;
}

export function getKoreanCountryName(cc, fallback = '') {
  const code = String(cc || '').trim().toUpperCase();
  if (COUNTRY_KO_OVERRIDES[code]) return COUNTRY_KO_OVERRIDES[code];
  if (/^[A-Z]{2}$/.test(code) && koRegionNames) {
    try {
      const name = koRegionNames.of(code);
      if (name && name !== code) return name;
    } catch {
      // Fallback below
    }
  }
  return fallback || getEnglishCountryName(code, code);
}

// Only countries whose news.google.com/rss?gl=CC serves a genuine localized national front page.
// All other countries MUST use regional-sharded rss/search queries so they never fall back to generic US news.
export const VERIFIED_GNEWS_NATIONAL_CCS = new Set([
  'US', 'GB', 'CA', 'AU', 'NZ', 'IE', 'SG', 'IN', 'PK', 'PH',
  'ZA', 'NG', 'KE', 'GH', 'ET', 'TZ',
  'KR', 'JP', 'TW', 'HK', 'CN',
  'FR', 'DE', 'AT', 'CH', 'BE', 'NL', 'ES', 'MX', 'AR', 'CO', 'CL', 'PE', 'VE', 'CU', 'BR', 'PT', 'IT',
  'PL', 'CZ', 'SK', 'HU', 'RO', 'BG', 'GR', 'TR', 'RU', 'UA', 'SE', 'NO', 'DK', 'FI', 'LT', 'LV', 'EE', 'RS', 'SI',
  'IL', 'SA', 'AE', 'EG', 'LB', 'MA',
  'TH', 'VN', 'ID', 'MY', 'BD',
]);

// Verified Google Trends daily RSS supported geo codes (non-supported codes return HTTP 400 immediately)
export const GOOGLE_TRENDS_SUPPORTED_GEOS = new Set([
  'US', 'GB', 'KR', 'JP', 'FR', 'DE', 'CA', 'AU', 'IN', 'BR',
  'MX', 'ES', 'IT', 'NL', 'SE', 'NO', 'DK', 'FI', 'CH', 'AT',
  'BE', 'IE', 'PT', 'PL', 'CZ', 'HU', 'RO', 'GR', 'TR', 'RU',
  'UA', 'SG', 'TW', 'HK', 'TH', 'VN', 'ID', 'PH', 'MY', 'NZ',
  'AR', 'CL', 'CO', 'PE', 'SA', 'EG', 'IL', 'ZA', 'NG', 'KE',
]);

// Top 24 priority Trends geos fetched synchronously on cold boot; remaining supported geos enrich during Cron & drilldown
export const PRIORITY_TRENDS_CCS = new Set([
  'US', 'GB', 'KR', 'JP', 'FR', 'DE', 'CA', 'AU', 'IN', 'BR',
  'MX', 'ES', 'IT', 'NL', 'SE', 'PL', 'TR', 'SG', 'TW', 'TH',
  'VN', 'ID', 'AR', 'ZA',
]);

export const LOCAL_NEWS_EDITION_BY_CC = {
  KR: { hl: 'ko', gl: 'KR', ceid: 'KR:ko', langHint: 'ko' },
  JP: { hl: 'ja', gl: 'JP', ceid: 'JP:ja', langHint: 'ja' },
  TW: { hl: 'zh-TW', gl: 'TW', ceid: 'TW:zh-Hant', langHint: 'zh-TW' },
  CN: { hl: 'zh-CN', gl: 'CN', ceid: 'CN:zh-Hans', langHint: 'zh' },
  HK: { hl: 'zh-HK', gl: 'HK', ceid: 'HK:zh-Hant', langHint: 'zh' },
  FR: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', langHint: 'fr' },
  DE: { hl: 'de', gl: 'DE', ceid: 'DE:de', langHint: 'de' },
  ES: { hl: 'es', gl: 'ES', ceid: 'ES:es', langHint: 'es' },
  MX: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', langHint: 'es' },
  BR: { hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419', langHint: 'pt' },
  IT: { hl: 'it', gl: 'IT', ceid: 'IT:it', langHint: 'it' },
  TR: { hl: 'tr', gl: 'TR', ceid: 'TR:tr', langHint: 'tr' },
  AE: { hl: 'ar', gl: 'AE', ceid: 'AE:ar', langHint: 'ar' },
  IN: { hl: 'en-IN', gl: 'IN', ceid: 'IN:en', langHint: 'auto' },
  GB: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', langHint: 'en' },
  AU: { hl: 'en-AU', gl: 'AU', ceid: 'AU:en', langHint: 'en' },
  CA: { hl: 'en-CA', gl: 'CA', ceid: 'CA:en', langHint: 'en' },
  SG: { hl: 'en-SG', gl: 'SG', ceid: 'SG:en', langHint: 'en' },
  ZA: { hl: 'en-ZA', gl: 'ZA', ceid: 'ZA:en', langHint: 'en' },
  US: { hl: 'en-US', gl: 'US', ceid: 'US:en', langHint: 'en' },
  TH: { hl: 'th', gl: 'TH', ceid: 'TH:th', langHint: 'th' },
  VN: { hl: 'vi', gl: 'VN', ceid: 'VN:vi', langHint: 'vi' },
  ID: { hl: 'id', gl: 'ID', ceid: 'ID:id', langHint: 'id' },
  PH: { hl: 'en-PH', gl: 'PH', ceid: 'PH:en', langHint: 'en' },
  MY: { hl: 'ms', gl: 'MY', ceid: 'MY:ms', langHint: 'ms' },
  NZ: { hl: 'en-NZ', gl: 'NZ', ceid: 'NZ:en', langHint: 'en' },
  KZ: { hl: 'ru', gl: 'RU', ceid: 'RU:ru', langHint: 'ru', forceSearchQuery: true },
  RU: { hl: 'ru', gl: 'RU', ceid: 'RU:ru', langHint: 'ru' },
  UA: { hl: 'uk', gl: 'UA', ceid: 'UA:uk', langHint: 'uk' },
  PL: { hl: 'pl', gl: 'PL', ceid: 'PL:pl', langHint: 'pl' },
  NL: { hl: 'nl', gl: 'NL', ceid: 'NL:nl', langHint: 'nl' },
  BE: { hl: 'fr', gl: 'BE', ceid: 'BE:fr', langHint: 'fr' },
  CH: { hl: 'de', gl: 'CH', ceid: 'CH:de', langHint: 'de' },
  AT: { hl: 'de', gl: 'AT', ceid: 'AT:de', langHint: 'de' },
  SE: { hl: 'sv', gl: 'SE', ceid: 'SE:sv', langHint: 'sv' },
  NO: { hl: 'no', gl: 'NO', ceid: 'NO:no', langHint: 'no' },
  DK: { hl: 'da', gl: 'DK', ceid: 'DK:da', langHint: 'da' },
  FI: { hl: 'fi', gl: 'FI', ceid: 'FI:fi', langHint: 'fi' },
  IE: { hl: 'en-IE', gl: 'IE', ceid: 'IE:en', langHint: 'en' },
  PT: { hl: 'pt-PT', gl: 'PT', ceid: 'PT:pt-150', langHint: 'pt' },
  GR: { hl: 'el', gl: 'GR', ceid: 'GR:el', langHint: 'el' },
  CZ: { hl: 'cs', gl: 'CZ', ceid: 'CZ:cs', langHint: 'cs' },
  HU: { hl: 'hu', gl: 'HU', ceid: 'HU:hu', langHint: 'hu' },
  RO: { hl: 'ro', gl: 'RO', ceid: 'RO:ro', langHint: 'ro' },
  BG: { hl: 'bg', gl: 'BG', ceid: 'BG:bg', langHint: 'bg' },
  RS: { hl: 'sr', gl: 'RS', ceid: 'RS:sr', langHint: 'sr' },
  HR: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', langHint: 'en', forceSearchQuery: true },
  SK: { hl: 'sk', gl: 'SK', ceid: 'SK:sk', langHint: 'sk' },
  SI: { hl: 'sl', gl: 'SI', ceid: 'SI:sl', langHint: 'sl' },
  LT: { hl: 'lt', gl: 'LT', ceid: 'LT:lt', langHint: 'lt' },
  LV: { hl: 'lv', gl: 'LV', ceid: 'LV:lv', langHint: 'lv' },
  EE: { hl: 'et', gl: 'EE', ceid: 'EE:et', langHint: 'et' },
  IL: { hl: 'he', gl: 'IL', ceid: 'IL:he', langHint: 'he' },
  SA: { hl: 'ar', gl: 'SA', ceid: 'SA:ar', langHint: 'ar' },
  EG: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', langHint: 'ar' },
  LB: { hl: 'ar', gl: 'LB', ceid: 'LB:ar', langHint: 'ar' },
  QA: { hl: 'ar', gl: 'AE', ceid: 'AE:ar', langHint: 'ar', forceSearchQuery: true },
  KW: { hl: 'ar', gl: 'SA', ceid: 'SA:ar', langHint: 'ar', forceSearchQuery: true },
  JO: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', langHint: 'ar', forceSearchQuery: true },
  MA: { hl: 'fr', gl: 'MA', ceid: 'MA:fr', langHint: 'fr' },
  NG: { hl: 'en-NG', gl: 'NG', ceid: 'NG:en', langHint: 'en' },
  KE: { hl: 'en-KE', gl: 'KE', ceid: 'KE:en', langHint: 'en' },
  GH: { hl: 'en-GH', gl: 'GH', ceid: 'GH:en', langHint: 'en' },
  PK: { hl: 'en-PK', gl: 'PK', ceid: 'PK:en', langHint: 'auto' },
  BD: { hl: 'bn', gl: 'BD', ceid: 'BD:bn', langHint: 'bn' },
  LK: { hl: 'en-IN', gl: 'IN', ceid: 'IN:en', langHint: 'en', forceSearchQuery: true },
  AR: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', langHint: 'es' },
  CL: { hl: 'es-419', gl: 'CL', ceid: 'CL:es-419', langHint: 'es' },
  CO: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', langHint: 'es' },
  PE: { hl: 'es-419', gl: 'PE', ceid: 'PE:es-419', langHint: 'es' },
  VE: { hl: 'es-419', gl: 'VE', ceid: 'VE:es-419', langHint: 'es' },
  UY: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', langHint: 'es', forceSearchQuery: true },
  EC: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', langHint: 'es', forceSearchQuery: true },
  CR: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', langHint: 'es', forceSearchQuery: true },
  PA: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', langHint: 'es', forceSearchQuery: true },
  CU: { hl: 'es-419', gl: 'CU', ceid: 'CU:es-419', langHint: 'es' },
  DO: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', langHint: 'es', forceSearchQuery: true },
  UZ: { hl: 'ru', gl: 'RU', ceid: 'RU:ru', langHint: 'ru', forceSearchQuery: true },
  NP: { hl: 'en-IN', gl: 'IN', ceid: 'IN:en', langHint: 'en', forceSearchQuery: true },
  DZ: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', langHint: 'fr', forceSearchQuery: true },
  ET: { hl: 'en-ET', gl: 'ET', ceid: 'ET:en', langHint: 'en' },
  TZ: { hl: 'en-TZ', gl: 'TZ', ceid: 'TZ:en', langHint: 'en' },
};

const REGIONAL_SEARCH_SHARDS = {
  fr: [
    { hl: 'fr', gl: 'FR', ceid: 'FR:fr', langHint: 'fr', forceSearchQuery: true },
    { hl: 'fr', gl: 'BE', ceid: 'BE:fr', langHint: 'fr', forceSearchQuery: true },
  ],
  es: [
    { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419', langHint: 'es', forceSearchQuery: true },
    { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', langHint: 'es', forceSearchQuery: true },
    { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', langHint: 'es', forceSearchQuery: true },
    { hl: 'es-419', gl: 'CL', ceid: 'CL:es-419', langHint: 'es', forceSearchQuery: true },
  ],
  pt: [
    { hl: 'pt-PT', gl: 'PT', ceid: 'PT:pt-150', langHint: 'pt', forceSearchQuery: true },
    { hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419', langHint: 'pt', forceSearchQuery: true },
  ],
  ar: [
    { hl: 'ar', gl: 'AE', ceid: 'AE:ar', langHint: 'ar', forceSearchQuery: true },
    { hl: 'ar', gl: 'SA', ceid: 'SA:ar', langHint: 'ar', forceSearchQuery: true },
    { hl: 'ar', gl: 'EG', ceid: 'EG:ar', langHint: 'ar', forceSearchQuery: true },
  ],
  ru: [
    { hl: 'ru', gl: 'RU', ceid: 'RU:ru', langHint: 'ru', forceSearchQuery: true },
    { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', langHint: 'en', forceSearchQuery: true },
  ],
  'en-af': [
    { hl: 'en-ZA', gl: 'ZA', ceid: 'ZA:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-KE', gl: 'KE', ceid: 'KE:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-NG', gl: 'NG', ceid: 'NG:en', langHint: 'en', forceSearchQuery: true },
  ],
  'en-as': [
    { hl: 'en-SG', gl: 'SG', ceid: 'SG:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-IN', gl: 'IN', ceid: 'IN:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-PH', gl: 'PH', ceid: 'PH:en', langHint: 'en', forceSearchQuery: true },
  ],
  'en-oc': [
    { hl: 'en-AU', gl: 'AU', ceid: 'AU:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-NZ', gl: 'NZ', ceid: 'NZ:en', langHint: 'en', forceSearchQuery: true },
  ],
  'en-eu': [
    { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-IE', gl: 'IE', ceid: 'IE:en', langHint: 'en', forceSearchQuery: true },
  ],
  'en-am': [
    { hl: 'en-CA', gl: 'CA', ceid: 'CA:en', langHint: 'en', forceSearchQuery: true },
    { hl: 'en-US', gl: 'US', ceid: 'US:en', langHint: 'en', forceSearchQuery: true },
  ],
};

function ccHash(cc = 'US') {
  const s = String(cc || 'US');
  return ((s.charCodeAt(0) || 0) * 31 + (s.charCodeAt(1) || 0)) % 97;
}

export function resolveCountryNewsEdition(cc = 'US', langGroup = 'en-eu', shardSalt = 0) {
  const code = String(cc || '').trim().toUpperCase();
  if (LOCAL_NEWS_EDITION_BY_CC[code]) {
    return LOCAL_NEWS_EDITION_BY_CC[code];
  }
  const pool = REGIONAL_SEARCH_SHARDS[langGroup] || REGIONAL_SEARCH_SHARDS['en-eu'];
  const idx = (ccHash(code) + shardSalt) % pool.length;
  return pool[idx];
}

export function getLocalNewsEdition(countryCode = 'US', langGroup = null) {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (LOCAL_NEWS_EDITION_BY_CC[cc]) {
    return LOCAL_NEWS_EDITION_BY_CC[cc];
  }
  if (langGroup && REGIONAL_SEARCH_SHARDS[langGroup]) {
    return resolveCountryNewsEdition(cc, langGroup, 0);
  }
  const meta = HUB_BY_CC.get(cc);
  if (meta?.langGroup) {
    return resolveCountryNewsEdition(cc, meta.langGroup, 0);
  }
  return resolveCountryNewsEdition(cc, 'en-eu', 0);
}

const REGION_TO_SHARD = {
  APAC: 0,
  EUR: 1,
  AMER_N: 2,
  AMER_S: 2,
  MEA: 3,
};

// Tier-1 Flagship 73 Hubs (preserving every existing hub ID & tuned query from v1.8.0)
const TIER1_HUBS = [
  {
    id: 'us-newyork', nameEn: 'New York', nameKo: '뉴욕', lat: 40.7128, lng: -74.006, timeZone: 'America/New_York',
    placeQuery: 'New York, NY, USA', nativeQuery: 'New York City news', newsQueryEn: 'New York City breaking trending',
    newsQueryKo: '뉴욕 미국 이슈', snsQueryEn: 'New York NYC (viral OR social OR trending)', snsQueryKo: '뉴욕 미국 (SNS OR 화제 OR 트렌드)',
    countryLabelEn: 'United States', countryLabelKo: '미국', countryCode: 'US', snsTags: ['nyc', 'newyork'], hnQuery: 'NYC OR "New York"', region: 'AMER_N',
  },
  {
    id: 'us-sf', nameEn: 'San Francisco', nameKo: '샌프란시스코', lat: 37.7749, lng: -122.4194, timeZone: 'America/Los_Angeles',
    placeQuery: 'San Francisco, CA, USA', nativeQuery: 'San Francisco Silicon Valley AI tech', newsQueryEn: 'San Francisco Silicon Valley AI tech',
    newsQueryKo: '샌프란시스코 실리콘밸리 AI', snsQueryEn: 'Silicon Valley AI startup trending', snsQueryKo: '실리콘밸리 샌프란시스코 (AI OR 화제)',
    countryLabelEn: 'United States', countryLabelKo: '미국', countryCode: 'US', snsTags: ['sanfrancisco', 'ai'], hnQuery: '"San Francisco" OR OpenAI OR AI', region: 'AMER_N',
  },
  {
    id: 'gb-london', nameEn: 'London', nameKo: '런던', lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London',
    placeQuery: 'London, United Kingdom', nativeQuery: 'London UK news', newsQueryEn: 'London UK breaking trending',
    newsQueryKo: '런던 영국 이슈', snsQueryEn: 'London UK (viral OR trending)', snsQueryKo: '런던 영국 (SNS OR 화제)',
    countryLabelEn: 'United Kingdom', countryLabelKo: '영국', countryCode: 'GB', snsTags: ['london', 'uk'], hnQuery: 'London OR UK', region: 'EUR',
  },
  {
    id: 'kr-seoul', nameEn: 'Seoul', nameKo: '서울', lat: 37.5665, lng: 126.978, timeZone: 'Asia/Seoul',
    placeQuery: 'Seoul, South Korea', nativeQuery: '서울 속보 이슈', newsQueryEn: 'Seoul South Korea news tech culture',
    newsQueryKo: '서울 한국 속보 이슈', snsQueryEn: 'Seoul Korea (K-pop OR tech OR viral)', snsQueryKo: '서울 (SNS OR 커뮤니티 OR 화제 OR 트렌드)',
    countryLabelEn: 'South Korea', countryLabelKo: '대한민국', countryCode: 'KR', snsTags: ['seoul', 'korea'], hnQuery: 'Seoul OR Korea', region: 'APAC',
  },
  {
    id: 'jp-tokyo', nameEn: 'Tokyo', nameKo: '도쿄', lat: 35.6762, lng: 139.6503, timeZone: 'Asia/Tokyo',
    placeQuery: 'Tokyo, Japan', nativeQuery: '東京 ニュース 話題', newsQueryEn: 'Tokyo Japan breaking trending news',
    newsQueryKo: '도쿄 일본 이슈', snsQueryEn: 'Tokyo Japan (trending OR viral OR tech)', snsQueryKo: '도쿄 일본 (SNS OR 화제)',
    countryLabelEn: 'Japan', countryLabelKo: '일본', countryCode: 'JP', snsTags: ['tokyo', 'japan'], hnQuery: 'Tokyo OR Japan', region: 'APAC',
  },
  {
    id: 'fr-paris', nameEn: 'Paris', nameKo: '파리', lat: 48.8566, lng: 2.3522, timeZone: 'Europe/Paris',
    placeQuery: 'Paris, France', nativeQuery: 'Paris France actualités', newsQueryEn: 'Paris France breaking news trending',
    newsQueryKo: '파리 프랑스 이슈', snsQueryEn: 'Paris France (trending OR culture)', snsQueryKo: '파리 프랑스 (화제 OR 문화)',
    countryLabelEn: 'France', countryLabelKo: '프랑스', countryCode: 'FR', snsTags: ['paris', 'france'], hnQuery: 'Paris OR France', region: 'EUR',
  },
  {
    id: 'de-berlin', nameEn: 'Berlin', nameKo: '베를린', lat: 52.52, lng: 13.405, timeZone: 'Europe/Berlin',
    placeQuery: 'Berlin, Germany', nativeQuery: 'Berlin Deutschland Nachrichten', newsQueryEn: 'Berlin Germany news economy tech',
    newsQueryKo: '베를린 독일 이슈', snsQueryEn: 'Berlin Germany (trending OR startup)', snsQueryKo: '베를린 독일 (화제 OR 테크)',
    countryLabelEn: 'Germany', countryLabelKo: '독일', countryCode: 'DE', snsTags: ['berlin', 'germany'], hnQuery: 'Berlin OR Germany', region: 'EUR',
  },
  {
    id: 'sg-singapore', nameEn: 'Singapore', nameKo: '싱가포르', lat: 1.3521, lng: 103.8198, timeZone: 'Asia/Singapore',
    placeQuery: 'Singapore', nativeQuery: 'Singapore news finance tech', newsQueryEn: 'Singapore breaking finance tech news',
    newsQueryKo: '싱가포르 경제 테크', snsQueryEn: 'Singapore (trending OR viral)', snsQueryKo: '싱가포르 (화제 OR 트렌드)',
    countryLabelEn: 'Singapore', countryLabelKo: '싱가포르', countryCode: 'SG', snsTags: ['singapore'], hnQuery: 'Singapore', region: 'APAC',
  },
  {
    id: 'tw-taipei', nameEn: 'Taipei', nameKo: '타이베이', lat: 25.033, lng: 121.5654, timeZone: 'Asia/Taipei',
    placeQuery: 'Taipei, Taiwan', nativeQuery: '台北 台灣 新聞', newsQueryEn: 'Taipei Taiwan semiconductor tech news',
    newsQueryKo: '타이베이 대만 반도체 이슈', snsQueryEn: 'Taiwan Taipei semiconductor AI', snsQueryKo: '대만 타이베이 (반도체 OR 화제)',
    countryLabelEn: 'Taiwan', countryLabelKo: '대만', countryCode: 'TW', snsTags: ['taipei', 'taiwan'], hnQuery: 'Taiwan OR TSMC', region: 'APAC',
  },
  {
    id: 'au-sydney', nameEn: 'Sydney', nameKo: '시드니', lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney',
    placeQuery: 'Sydney, Australia', nativeQuery: 'Sydney Australia news', newsQueryEn: 'Sydney Australia breaking news',
    newsQueryKo: '시드니 호주 이슈', snsQueryEn: 'Sydney Australia (trending OR viral)', snsQueryKo: '시드니 호주 (화제 OR SNS)',
    countryLabelEn: 'Australia', countryLabelKo: '호주', countryCode: 'AU', snsTags: ['sydney', 'australia'], hnQuery: 'Sydney OR Australia', region: 'APAC',
  },
  {
    id: 'in-mumbai', nameEn: 'Mumbai', nameKo: '뭄바이', lat: 19.076, lng: 72.8777, timeZone: 'Asia/Kolkata',
    placeQuery: 'Mumbai, India', nativeQuery: 'Mumbai India news', newsQueryEn: 'Mumbai India breaking market tech',
    newsQueryKo: '뭄바이 인도 경제 이슈', snsQueryEn: 'Mumbai India (trending OR viral)', snsQueryKo: '뭄바이 인도 (화제 OR 트렌드)',
    countryLabelEn: 'India', countryLabelKo: '인도', countryCode: 'IN', snsTags: ['mumbai', 'india'], hnQuery: 'India OR Mumbai', region: 'APAC',
  },
  {
    id: 'ca-toronto', nameEn: 'Toronto', nameKo: '토론토', lat: 43.6532, lng: -79.3832, timeZone: 'America/Toronto',
    placeQuery: 'Toronto, Canada', nativeQuery: 'Toronto Canada news', newsQueryEn: 'Toronto Canada breaking news',
    newsQueryKo: '토론토 캐나다 이슈', snsQueryEn: 'Toronto Canada trending', snsQueryKo: '토론토 캐나다 화제',
    countryLabelEn: 'Canada', countryLabelKo: '캐나다', countryCode: 'CA', snsTags: ['toronto', 'canada'], hnQuery: 'Toronto OR Canada', region: 'AMER_N',
  },
  {
    id: 'br-saopaulo', nameEn: 'São Paulo', nameKo: '상파울루', lat: -23.5505, lng: -46.6333, timeZone: 'America/Sao_Paulo',
    placeQuery: 'Sao Paulo, Brazil', nativeQuery: 'São Paulo Brasil notícias', newsQueryEn: 'Sao Paulo Brazil news economy',
    newsQueryKo: '상파울루 브라질 이슈', snsQueryEn: 'Brazil Sao Paulo trending', snsQueryKo: '브라질 상파울루 화제',
    countryLabelEn: 'Brazil', countryLabelKo: '브라질', countryCode: 'BR', snsTags: ['brazil', 'saopaulo'], hnQuery: 'Brazil', region: 'AMER_S',
  },
  {
    id: 'mx-mexicocity', nameEn: 'Mexico City', nameKo: '멕시코시티', lat: 19.4326, lng: -99.1332, timeZone: 'America/Mexico_City',
    placeQuery: 'Mexico City, Mexico', nativeQuery: 'Ciudad de México noticias', newsQueryEn: 'Mexico City breaking news',
    newsQueryKo: '멕시코시티 멕시코 이슈', snsQueryEn: 'Mexico City trending culture', snsQueryKo: '멕시코시티 화제',
    countryLabelEn: 'Mexico', countryLabelKo: '멕시코', countryCode: 'MX', snsTags: ['mexico', 'cdmx'], hnQuery: 'Mexico', region: 'AMER_S',
  },
  {
    id: 'es-madrid', nameEn: 'Madrid', nameKo: '마드리드', lat: 40.4168, lng: -3.7038, timeZone: 'Europe/Madrid',
    placeQuery: 'Madrid, Spain', nativeQuery: 'Madrid España noticias', newsQueryEn: 'Madrid Spain breaking news',
    newsQueryKo: '마드리드 스페인 이슈', snsQueryEn: 'Madrid Spain trending', snsQueryKo: '마드리드 스페인 화제',
    countryLabelEn: 'Spain', countryLabelKo: '스페인', countryCode: 'ES', snsTags: ['madrid', 'spain'], hnQuery: 'Madrid OR Spain', region: 'EUR',
  },
  {
    id: 'ae-dubai', nameEn: 'Dubai', nameKo: '두바이', lat: 25.2048, lng: 55.2708, timeZone: 'Asia/Dubai',
    placeQuery: 'Dubai, United Arab Emirates', nativeQuery: 'دبي الإمارات أخبار', newsQueryEn: 'Dubai UAE business tech news',
    newsQueryKo: '두바이 UAE 경제 이슈', snsQueryEn: 'Dubai UAE trending', snsQueryKo: '두바이 화제 트렌드',
    countryLabelEn: 'UAE', countryLabelKo: '아랍에미리트', countryCode: 'AE', snsTags: ['dubai', 'uae'], hnQuery: 'Dubai OR UAE', region: 'MEA',
  },
  {
    id: 'tr-istanbul', nameEn: 'Istanbul', nameKo: '이스탄불', lat: 41.0082, lng: 28.9784, timeZone: 'Europe/Istanbul',
    placeQuery: 'Istanbul, Turkiye', nativeQuery: 'İstanbul Türkiye haber', newsQueryEn: 'Istanbul Turkey news',
    newsQueryKo: '이스탄불 튀르키예 이슈', snsQueryEn: 'Istanbul Turkiye trending', snsQueryKo: '이스탄불 튀르키예 화제',
    countryLabelEn: 'Turkiye', countryLabelKo: '튀르키예', countryCode: 'TR', snsTags: ['istanbul', 'turkiye'], hnQuery: 'Istanbul OR Turkey', region: 'MEA',
  },
  {
    id: 'za-johannesburg', nameEn: 'Johannesburg', nameKo: '요하네스버그', lat: -26.2041, lng: 28.0473, timeZone: 'Africa/Johannesburg',
    placeQuery: 'Johannesburg, South Africa', nativeQuery: 'Johannesburg South Africa news', newsQueryEn: 'Johannesburg South Africa breaking news',
    newsQueryKo: '요하네스버그 남아공 이슈', snsQueryEn: 'South Africa Johannesburg trending', snsQueryKo: '남아공 요하네스버그 화제',
    countryLabelEn: 'South Africa', countryLabelKo: '남아프리카공화국', countryCode: 'ZA', snsTags: ['southafrica', 'johannesburg'], hnQuery: '"South Africa"', region: 'MEA',
  },
  {
    id: 'cn-beijing', nameEn: 'Beijing', nameKo: '베이징', lat: 39.9042, lng: 116.4074, timeZone: 'Asia/Shanghai',
    placeQuery: 'Beijing, China', nativeQuery: '北京 中国 新闻', newsQueryEn: 'Beijing China news economy tech',
    newsQueryKo: '베이징 중국 이슈', snsQueryEn: 'China Beijing tech economy trending', snsQueryKo: '중국 베이징 화제',
    countryLabelEn: 'China', countryLabelKo: '중국', countryCode: 'CN', snsTags: ['china', 'beijing'], hnQuery: 'China OR Beijing', region: 'APAC',
  },
  {
    id: 'hk-hongkong', nameEn: 'Hong Kong', nameKo: '홍콩', lat: 22.3193, lng: 114.1694, timeZone: 'Asia/Hong_Kong',
    placeQuery: 'Hong Kong', nativeQuery: '香港 新聞', newsQueryEn: 'Hong Kong breaking finance news',
    newsQueryKo: '홍콩 이슈', snsQueryEn: 'Hong Kong trending', snsQueryKo: '홍콩 화제',
    countryLabelEn: 'Hong Kong', countryLabelKo: '홍콩', countryCode: 'HK', snsTags: ['hongkong'], hnQuery: '"Hong Kong"', region: 'APAC',
  },
  {
    id: 'th-bangkok', nameEn: 'Bangkok', nameKo: '방콕', lat: 13.7563, lng: 100.5018, timeZone: 'Asia/Bangkok',
    placeQuery: 'Bangkok, Thailand', nativeQuery: 'ข่าว กรุงเทพ ไทย', newsQueryEn: 'Bangkok Thailand news',
    newsQueryKo: '방콕 태국 이슈', snsQueryEn: 'Bangkok Thailand trending', snsQueryKo: '방콕 태국 화제',
    countryLabelEn: 'Thailand', countryLabelKo: '태국', countryCode: 'TH', snsTags: ['thailand', 'bangkok'], hnQuery: 'Thailand OR Bangkok', region: 'APAC',
  },
  {
    id: 'vn-hanoi', nameEn: 'Hanoi', nameKo: '하노이', lat: 21.0278, lng: 105.8342, timeZone: 'Asia/Bangkok',
    placeQuery: 'Hanoi, Vietnam', nativeQuery: 'tin tức Hà Nội Việt Nam', newsQueryEn: 'Hanoi Vietnam news economy',
    newsQueryKo: '하노이 베트남 이슈', snsQueryEn: 'Vietnam Hanoi trending', snsQueryKo: '베트남 하노이 화제',
    countryLabelEn: 'Vietnam', countryLabelKo: '베트남', countryCode: 'VN', snsTags: ['vietnam', 'hanoi'], hnQuery: 'Vietnam', region: 'APAC',
  },
  {
    id: 'id-jakarta', nameEn: 'Jakarta', nameKo: '자카르타', lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta',
    placeQuery: 'Jakarta, Indonesia', nativeQuery: 'berita Jakarta Indonesia', newsQueryEn: 'Jakarta Indonesia news',
    newsQueryKo: '자카르타 인도네시아 이슈', snsQueryEn: 'Indonesia Jakarta trending', snsQueryKo: '인도네시아 자카르타 화제',
    countryLabelEn: 'Indonesia', countryLabelKo: '인도네시아', countryCode: 'ID', snsTags: ['indonesia', 'jakarta'], hnQuery: 'Indonesia', region: 'APAC',
  },
  {
    id: 'ph-manila', nameEn: 'Manila', nameKo: '마닐라', lat: 14.5995, lng: 120.9842, timeZone: 'Asia/Manila',
    placeQuery: 'Manila, Philippines', nativeQuery: 'Manila Philippines news', newsQueryEn: 'Manila Philippines breaking news',
    newsQueryKo: '마닐라 필리핀 이슈', snsQueryEn: 'Philippines Manila trending', snsQueryKo: '필리핀 마닐라 화제',
    countryLabelEn: 'Philippines', countryLabelKo: '필리핀', countryCode: 'PH', snsTags: ['philippines', 'manila'], hnQuery: 'Philippines', region: 'APAC',
  },
  {
    id: 'my-kualalumpur', nameEn: 'Kuala Lumpur', nameKo: '쿠알라룸푸르', lat: 3.139, lng: 101.6869, timeZone: 'Asia/Kuala_Lumpur',
    placeQuery: 'Kuala Lumpur, Malaysia', nativeQuery: 'berita Kuala Lumpur Malaysia', newsQueryEn: 'Kuala Lumpur Malaysia news',
    newsQueryKo: '쿠알라룸푸르 말레이시아 이슈', snsQueryEn: 'Malaysia Kuala Lumpur trending', snsQueryKo: '말레이시아 화제',
    countryLabelEn: 'Malaysia', countryLabelKo: '말레이시아', countryCode: 'MY', snsTags: ['malaysia'], hnQuery: 'Malaysia', region: 'APAC',
  },
  {
    id: 'pk-karachi', nameEn: 'Karachi', nameKo: '카라치', lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi',
    placeQuery: 'Karachi, Pakistan', nativeQuery: 'Karachi Pakistan news', newsQueryEn: 'Karachi Pakistan breaking news',
    newsQueryKo: '카라치 파키스탄 이슈', snsQueryEn: 'Pakistan Karachi trending', snsQueryKo: '파키스탄 화제',
    countryLabelEn: 'Pakistan', countryLabelKo: '파키스탄', countryCode: 'PK', snsTags: ['pakistan', 'karachi'], hnQuery: 'Pakistan', region: 'APAC',
  },
  {
    id: 'kz-almaty', nameEn: 'Almaty', nameKo: '알마티', lat: 43.222, lng: 76.8512, timeZone: 'Asia/Almaty',
    placeQuery: 'Almaty, Kazakhstan', nativeQuery: 'Казахстан OR Алматы when:7d', newsQueryEn: 'Almaty Kazakhstan news',
    newsQueryKo: '알마티 카자흐스탄 이슈', snsQueryEn: 'Kazakhstan Almaty trending', snsQueryKo: '카자흐스탄 화제',
    countryLabelEn: 'Kazakhstan', countryLabelKo: '카자흐스탄', countryCode: 'KZ', snsTags: ['kazakhstan', 'almaty'], hnQuery: 'Kazakhstan', region: 'APAC', langGroup: 'ru',
  },
  {
    id: 'nz-auckland', nameEn: 'Auckland', nameKo: '오클랜드', lat: -36.8485, lng: 174.7633, timeZone: 'Pacific/Auckland',
    placeQuery: 'Auckland, New Zealand', nativeQuery: 'Auckland New Zealand news', newsQueryEn: 'Auckland New Zealand breaking news',
    newsQueryKo: '오클랜드 뉴질랜드 이슈', snsQueryEn: 'New Zealand Auckland trending', snsQueryKo: '뉴질랜드 화제',
    countryLabelEn: 'New Zealand', countryLabelKo: '뉴질랜드', countryCode: 'NZ', snsTags: ['newzealand', 'auckland'], hnQuery: '"New Zealand"', region: 'APAC',
  },
  {
    id: 'it-rome', nameEn: 'Rome', nameKo: '로마', lat: 41.9028, lng: 12.4964, timeZone: 'Europe/Rome',
    placeQuery: 'Rome, Italy', nativeQuery: 'Roma Italia notizie', newsQueryEn: 'Rome Italy breaking news',
    newsQueryKo: '로마 이탈리아 이슈', snsQueryEn: 'Italy Rome trending', snsQueryKo: '이탈리아 로마 화제',
    countryLabelEn: 'Italy', countryLabelKo: '이탈리아', countryCode: 'IT', snsTags: ['italy', 'rome'], hnQuery: 'Italy OR Rome', region: 'EUR',
  },
  {
    id: 'nl-amsterdam', nameEn: 'Amsterdam', nameKo: '암스테르담', lat: 52.3676, lng: 4.9041, timeZone: 'Europe/Amsterdam',
    placeQuery: 'Amsterdam, Netherlands', nativeQuery: 'Amsterdam Nederland nieuws', newsQueryEn: 'Amsterdam Netherlands news tech',
    newsQueryKo: '암스테르담 네덜란드 이슈', snsQueryEn: 'Amsterdam Netherlands trending', snsQueryKo: '네덜란드 암스테르담 화제',
    countryLabelEn: 'Netherlands', countryLabelKo: '네덜란드', countryCode: 'NL', snsTags: ['amsterdam', 'netherlands'], hnQuery: 'Amsterdam OR Netherlands', region: 'EUR',
  },
  {
    id: 'ch-zurich', nameEn: 'Zurich', nameKo: '취리히', lat: 47.3769, lng: 8.5417, timeZone: 'Europe/Zurich',
    placeQuery: 'Zurich, Switzerland', nativeQuery: 'Zürich Schweiz Nachrichten', newsQueryEn: 'Zurich Switzerland finance tech news',
    newsQueryKo: '취리히 스위스 이슈', snsQueryEn: 'Zurich Switzerland trending', snsQueryKo: '스위스 취리히 화제',
    countryLabelEn: 'Switzerland', countryLabelKo: '스위스', countryCode: 'CH', snsTags: ['switzerland', 'zurich'], hnQuery: 'Switzerland OR Zurich', region: 'EUR',
  },
  {
    id: 'se-stockholm', nameEn: 'Stockholm', nameKo: '스톡홀름', lat: 59.3293, lng: 18.0686, timeZone: 'Europe/Stockholm',
    placeQuery: 'Stockholm, Sweden', nativeQuery: 'Stockholm Sverige nyheter', newsQueryEn: 'Stockholm Sweden news tech',
    newsQueryKo: '스톡홀름 스웨덴 이슈', snsQueryEn: 'Stockholm Sweden trending', snsQueryKo: '스웨덴 스톡홀름 화제',
    countryLabelEn: 'Sweden', countryLabelKo: '스웨덴', countryCode: 'SE', snsTags: ['sweden', 'stockholm'], hnQuery: 'Sweden OR Stockholm', region: 'EUR',
  },
  {
    id: 'no-oslo', nameEn: 'Oslo', nameKo: '오슬로', lat: 59.9139, lng: 10.7522, timeZone: 'Europe/Oslo',
    placeQuery: 'Oslo, Norway', nativeQuery: 'Oslo Norge nyheter', newsQueryEn: 'Oslo Norway news',
    newsQueryKo: '오슬로 노르웨이 이슈', snsQueryEn: 'Oslo Norway trending', snsQueryKo: '노르웨이 오슬로 화제',
    countryLabelEn: 'Norway', countryLabelKo: '노르웨이', countryCode: 'NO', snsTags: ['norway', 'oslo'], hnQuery: 'Norway OR Oslo', region: 'EUR',
  },
  {
    id: 'pl-warsaw', nameEn: 'Warsaw', nameKo: '바르샤바', lat: 52.2297, lng: 21.0122, timeZone: 'Europe/Warsaw',
    placeQuery: 'Warsaw, Poland', nativeQuery: 'Warszawa Polska wiadomości', newsQueryEn: 'Warsaw Poland news',
    newsQueryKo: '바르샤바 폴란드 이슈', snsQueryEn: 'Poland Warsaw trending', snsQueryKo: '폴란드 바르샤바 화제',
    countryLabelEn: 'Poland', countryLabelKo: '폴란드', countryCode: 'PL', snsTags: ['poland', 'warsaw'], hnQuery: 'Poland OR Warsaw', region: 'EUR',
  },
  {
    id: 'ua-kyiv', nameEn: 'Kyiv', nameKo: '키이우', lat: 50.4501, lng: 30.5234, timeZone: 'Europe/Kyiv',
    placeQuery: 'Kyiv, Ukraine', nativeQuery: 'Київ Україна новини', newsQueryEn: 'Kyiv Ukraine breaking news',
    newsQueryKo: '키이우 우크라이나 이슈', snsQueryEn: 'Ukraine Kyiv trending', snsQueryKo: '우크라이나 키이우 화제',
    countryLabelEn: 'Ukraine', countryLabelKo: '우크라이나', countryCode: 'UA', snsTags: ['ukraine', 'kyiv'], hnQuery: 'Ukraine OR Kyiv', region: 'EUR',
  },
  {
    id: 'pt-lisbon', nameEn: 'Lisbon', nameKo: '리스본', lat: 38.7223, lng: -9.1393, timeZone: 'Europe/Lisbon',
    placeQuery: 'Lisbon, Portugal', nativeQuery: 'Lisboa Portugal notícias', newsQueryEn: 'Lisbon Portugal news',
    newsQueryKo: '리스본 포르투갈 이슈', snsQueryEn: 'Portugal Lisbon trending', snsQueryKo: '포르투갈 리스본 화제',
    countryLabelEn: 'Portugal', countryLabelKo: '포르투갈', countryCode: 'PT', snsTags: ['portugal', 'lisbon'], hnQuery: 'Portugal OR Lisbon', region: 'EUR',
  },
  {
    id: 'gr-athens', nameEn: 'Athens', nameKo: '아테네', lat: 37.9838, lng: 23.7275, timeZone: 'Europe/Athens',
    placeQuery: 'Athens, Greece', nativeQuery: 'Αθήνα Ελλάδα ειδήσεις', newsQueryEn: 'Athens Greece news',
    newsQueryKo: '아테네 그리스 이슈', snsQueryEn: 'Greece Athens trending', snsQueryKo: '그리스 아테네 화제',
    countryLabelEn: 'Greece', countryLabelKo: '그리스', countryCode: 'GR', snsTags: ['greece', 'athens'], hnQuery: 'Greece OR Athens', region: 'EUR',
  },
  {
    id: 'ie-dublin', nameEn: 'Dublin', nameKo: '더블린', lat: 53.3498, lng: -6.2603, timeZone: 'Europe/Dublin',
    placeQuery: 'Dublin, Ireland', nativeQuery: 'Dublin Ireland news', newsQueryEn: 'Dublin Ireland news tech',
    newsQueryKo: '더블린 아일랜드 이슈', snsQueryEn: 'Ireland Dublin trending', snsQueryKo: '아일랜드 더블린 화제',
    countryLabelEn: 'Ireland', countryLabelKo: '아일랜드', countryCode: 'IE', snsTags: ['ireland', 'dublin'], hnQuery: 'Ireland OR Dublin', region: 'EUR',
  },
  {
    id: 'ru-moscow', nameEn: 'Moscow', nameKo: '모스크바', lat: 55.7558, lng: 37.6173, timeZone: 'Europe/Moscow',
    placeQuery: 'Moscow, Russia', nativeQuery: 'Москва Россия новости', newsQueryEn: 'Moscow Russia news',
    newsQueryKo: '모스크바 러시아 이슈', snsQueryEn: 'Moscow Russia trending', snsQueryKo: '러시아 모스크바 화제',
    countryLabelEn: 'Russia', countryLabelKo: '러시아', countryCode: 'RU', snsTags: ['russia', 'moscow'], hnQuery: 'Russia OR Moscow', region: 'EUR',
  },
  {
    id: 'ar-buenosaires', nameEn: 'Buenos Aires', nameKo: '부에노스아이레스', lat: -34.6037, lng: -58.3816, timeZone: 'America/Argentina/Buenos_Aires',
    placeQuery: 'Buenos Aires, Argentina', nativeQuery: 'Buenos Aires Argentina noticias', newsQueryEn: 'Buenos Aires Argentina news economy',
    newsQueryKo: '부에노스아이레스 아르헨티나 이슈', snsQueryEn: 'Argentina Buenos Aires trending', snsQueryKo: '아르헨티나 화제',
    countryLabelEn: 'Argentina', countryLabelKo: '아르헨티나', countryCode: 'AR', snsTags: ['argentina', 'buenosaires'], hnQuery: 'Argentina', region: 'AMER_S',
  },
  {
    id: 'cl-santiago', nameEn: 'Santiago', nameKo: '산티아고', lat: -33.4489, lng: -70.6693, timeZone: 'America/Santiago',
    placeQuery: 'Santiago, Chile', nativeQuery: 'Santiago Chile noticias', newsQueryEn: 'Santiago Chile news',
    newsQueryKo: '산티아고 칠레 이슈', snsQueryEn: 'Chile Santiago trending', snsQueryKo: '칠레 산티아고 화제',
    countryLabelEn: 'Chile', countryLabelKo: '칠레', countryCode: 'CL', snsTags: ['chile', 'santiago'], hnQuery: 'Chile', region: 'AMER_S',
  },
  {
    id: 'co-bogota', nameEn: 'Bogotá', nameKo: '보고타', lat: 4.711, lng: -74.0721, timeZone: 'America/Bogota',
    placeQuery: 'Bogota, Colombia', nativeQuery: 'Bogotá Colombia noticias', newsQueryEn: 'Bogota Colombia news',
    newsQueryKo: '보고타 콜롬비아 이슈', snsQueryEn: 'Colombia Bogota trending', snsQueryKo: '콜롬비아 보고타 화제',
    countryLabelEn: 'Colombia', countryLabelKo: '콜롬비아', countryCode: 'CO', snsTags: ['colombia', 'bogota'], hnQuery: 'Colombia', region: 'AMER_S',
  },
  {
    id: 'pe-lima', nameEn: 'Lima', nameKo: '리마', lat: -12.0464, lng: -77.0428, timeZone: 'America/Lima',
    placeQuery: 'Lima, Peru', nativeQuery: 'Lima Perú noticias', newsQueryEn: 'Lima Peru news',
    newsQueryKo: '리마 페루 이슈', snsQueryEn: 'Peru Lima trending', snsQueryKo: '페루 리마 화제',
    countryLabelEn: 'Peru', countryLabelKo: '페루', countryCode: 'PE', snsTags: ['peru', 'lima'], hnQuery: 'Peru', region: 'AMER_S',
  },
  {
    id: 'sa-riyadh', nameEn: 'Riyadh', nameKo: '리야드', lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh',
    placeQuery: 'Riyadh, Saudi Arabia', nativeQuery: 'الرياض السعودية أخبار', newsQueryEn: 'Riyadh Saudi Arabia news economy',
    newsQueryKo: '리야드 사우디아라비아 이슈', snsQueryEn: 'Saudi Arabia Riyadh trending', snsQueryKo: '사우디아라비아 리야드 화제',
    countryLabelEn: 'Saudi Arabia', countryLabelKo: '사우디아라비아', countryCode: 'SA', snsTags: ['saudiarabia', 'riyadh'], hnQuery: '"Saudi Arabia"', region: 'MEA',
  },
  {
    id: 'il-telaviv', nameEn: 'Tel Aviv', nameKo: '텔아비브', lat: 32.0853, lng: 34.7818, timeZone: 'Asia/Jerusalem',
    placeQuery: 'Tel Aviv, Israel', nativeQuery: 'תל אביב ישראל חדשות', newsQueryEn: 'Tel Aviv Israel tech news',
    newsQueryKo: '텔아비브 이스라엘 이슈', snsQueryEn: 'Tel Aviv Israel trending', snsQueryKo: '이스라엘 텔아비브 화제',
    countryLabelEn: 'Israel', countryLabelKo: '이스라엘', countryCode: 'IL', snsTags: ['israel', 'telaviv'], hnQuery: 'Israel OR "Tel Aviv"', region: 'MEA',
  },
  {
    id: 'qa-doha', nameEn: 'Doha', nameKo: '도하', lat: 25.2854, lng: 51.531, timeZone: 'Asia/Qatar',
    placeQuery: 'Doha, Qatar', nativeQuery: 'قطر OR الدوحة when:7d', newsQueryEn: 'Doha Qatar news',
    newsQueryKo: '도하 카타르 이슈', snsQueryEn: 'Qatar Doha trending', snsQueryKo: '카타르 도하 화제',
    countryLabelEn: 'Qatar', countryLabelKo: '카타르', countryCode: 'QA', snsTags: ['qatar', 'doha'], hnQuery: 'Qatar', region: 'MEA', langGroup: 'ar',
  },
  {
    id: 'eg-cairo', nameEn: 'Cairo', nameKo: '카이로', lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo',
    placeQuery: 'Cairo, Egypt', nativeQuery: 'القاهرة مصر أخبار', newsQueryEn: 'Cairo Egypt news',
    newsQueryKo: '카이로 이집트 이슈', snsQueryEn: 'Egypt Cairo trending', snsQueryKo: '이집트 카이로 화제',
    countryLabelEn: 'Egypt', countryLabelKo: '이집트', countryCode: 'EG', snsTags: ['egypt', 'cairo'], hnQuery: 'Egypt', region: 'MEA',
  },
  {
    id: 'ng-lagos', nameEn: 'Lagos', nameKo: '라고스', lat: 6.5244, lng: 3.3792, timeZone: 'Africa/Lagos',
    placeQuery: 'Lagos, Nigeria', nativeQuery: 'Lagos Nigeria news', newsQueryEn: 'Lagos Nigeria breaking news',
    newsQueryKo: '라고스 나이지리아 이슈', snsQueryEn: 'Nigeria Lagos trending', snsQueryKo: '나이지리아 라고스 화제',
    countryLabelEn: 'Nigeria', countryLabelKo: '나이지리아', countryCode: 'NG', snsTags: ['nigeria', 'lagos'], hnQuery: 'Nigeria', region: 'MEA',
  },
  {
    id: 'ke-nairobi', nameEn: 'Nairobi', nameKo: '나이로비', lat: -1.2921, lng: 36.8219, timeZone: 'Africa/Nairobi',
    placeQuery: 'Nairobi, Kenya', nativeQuery: 'Nairobi Kenya news', newsQueryEn: 'Nairobi Kenya breaking news',
    newsQueryKo: '나이로비 케냐 이슈', snsQueryEn: 'Kenya Nairobi trending', snsQueryKo: '케냐 나이로비 화제',
    countryLabelEn: 'Kenya', countryLabelKo: '케냐', countryCode: 'KE', snsTags: ['kenya', 'nairobi'], hnQuery: 'Kenya', region: 'MEA',
  },
  {
    id: 'ma-casablanca', nameEn: 'Casablanca', nameKo: '카사블랑카', lat: 33.5731, lng: -7.5898, timeZone: 'Africa/Casablanca',
    placeQuery: 'Casablanca, Morocco', nativeQuery: 'Casablanca Maroc actualités', newsQueryEn: 'Casablanca Morocco news',
    newsQueryKo: '카사블랑카 모로코 이슈', snsQueryEn: 'Morocco Casablanca trending', snsQueryKo: '모로코 카사블랑카 화제',
    countryLabelEn: 'Morocco', countryLabelKo: '모로코', countryCode: 'MA', snsTags: ['morocco', 'casablanca'], hnQuery: 'Morocco', region: 'MEA',
  },
  {
    id: 'bd-dhaka', nameEn: 'Dhaka', nameKo: '다카', lat: 23.8103, lng: 90.4125, timeZone: 'Asia/Dhaka',
    placeQuery: 'Dhaka, Bangladesh', nativeQuery: 'ঢাকা বাংলাদেশ সংবাদ', newsQueryEn: 'Dhaka Bangladesh news',
    newsQueryKo: '다카 방글라데시 이슈', snsQueryEn: 'Bangladesh Dhaka trending', snsQueryKo: '방글라데시 화제',
    countryLabelEn: 'Bangladesh', countryLabelKo: '방글라데시', countryCode: 'BD', snsTags: ['bangladesh', 'dhaka'], hnQuery: 'Bangladesh', region: 'APAC',
  },
  {
    id: 'lk-colombo', nameEn: 'Colombo', nameKo: '콜롬보', lat: 6.9271, lng: 79.8612, timeZone: 'Asia/Colombo',
    placeQuery: 'Colombo, Sri Lanka', nativeQuery: '"Sri Lanka" OR Colombo when:7d', newsQueryEn: 'Colombo Sri Lanka news',
    newsQueryKo: '콜롬보 스리랑카 이슈', snsQueryEn: 'Sri Lanka Colombo trending', snsQueryKo: '스리랑카 화제',
    countryLabelEn: 'Sri Lanka', countryLabelKo: '스리랑카', countryCode: 'LK', snsTags: ['srilanka', 'colombo'], hnQuery: '"Sri Lanka"', region: 'APAC', langGroup: 'en-as',
  },
  {
    id: 'uz-tashkent', nameEn: 'Tashkent', nameKo: '타슈켄트', lat: 41.2995, lng: 69.2401, timeZone: 'Asia/Tashkent',
    placeQuery: 'Tashkent, Uzbekistan', nativeQuery: 'Узбекистан OR Ташкент when:7d', newsQueryEn: 'Tashkent Uzbekistan news',
    newsQueryKo: '타슈켄트 우즈베키스탄 이슈', snsQueryEn: 'Uzbekistan Tashkent trending', snsQueryKo: '우즈베키스탄 화제',
    countryLabelEn: 'Uzbekistan', countryLabelKo: '우즈베키스탄', countryCode: 'UZ', snsTags: ['uzbekistan', 'tashkent'], hnQuery: 'Uzbekistan', region: 'APAC', langGroup: 'ru',
  },
  {
    id: 'np-kathmandu', nameEn: 'Kathmandu', nameKo: '카트만두', lat: 27.7172, lng: 85.324, timeZone: 'Asia/Kathmandu',
    placeQuery: 'Kathmandu, Nepal', nativeQuery: 'Nepal OR Kathmandu when:7d', newsQueryEn: 'Kathmandu Nepal news',
    newsQueryKo: '카트만두 네팔 이슈', snsQueryEn: 'Nepal Kathmandu trending', snsQueryKo: '네팔 화제',
    countryLabelEn: 'Nepal', countryLabelKo: '네팔', countryCode: 'NP', snsTags: ['nepal', 'kathmandu'], hnQuery: 'Nepal', region: 'APAC', langGroup: 'en-as',
  },
  {
    id: 'at-vienna', nameEn: 'Vienna', nameKo: '빈', lat: 48.2082, lng: 16.3738, timeZone: 'Europe/Vienna',
    placeQuery: 'Vienna, Austria', nativeQuery: 'Wien Österreich Nachrichten', newsQueryEn: 'Vienna Austria news',
    newsQueryKo: '빈 오스트리아 이슈', snsQueryEn: 'Austria Vienna trending', snsQueryKo: '오스트리아 빈 화제',
    countryLabelEn: 'Austria', countryLabelKo: '오스트리아', countryCode: 'AT', snsTags: ['austria', 'vienna'], hnQuery: 'Austria OR Vienna', region: 'EUR',
  },
  {
    id: 'be-brussels', nameEn: 'Brussels', nameKo: '브뤼셀', lat: 50.8503, lng: 4.3517, timeZone: 'Europe/Brussels',
    placeQuery: 'Brussels, Belgium', nativeQuery: 'Bruxelles Belgique actualités', newsQueryEn: 'Brussels Belgium EU news',
    newsQueryKo: '브뤼셀 벨기에 이슈', snsQueryEn: 'Belgium Brussels EU trending', snsQueryKo: '벨기에 브뤼셀 화제',
    countryLabelEn: 'Belgium', countryLabelKo: '벨기에', countryCode: 'BE', snsTags: ['belgium', 'brussels'], hnQuery: 'Belgium OR Brussels', region: 'EUR',
  },
  {
    id: 'dk-copenhagen', nameEn: 'Copenhagen', nameKo: '코펜하겐', lat: 55.6761, lng: 12.5683, timeZone: 'Europe/Copenhagen',
    placeQuery: 'Copenhagen, Denmark', nativeQuery: 'København Danmark nyheder', newsQueryEn: 'Copenhagen Denmark news',
    newsQueryKo: '코펜하겐 덴마크 이슈', snsQueryEn: 'Denmark Copenhagen trending', snsQueryKo: '덴마크 화제',
    countryLabelEn: 'Denmark', countryLabelKo: '덴마크', countryCode: 'DK', snsTags: ['denmark', 'copenhagen'], hnQuery: 'Denmark OR Copenhagen', region: 'EUR',
  },
  {
    id: 'fi-helsinki', nameEn: 'Helsinki', nameKo: '헬싱키', lat: 60.1699, lng: 24.9384, timeZone: 'Europe/Helsinki',
    placeQuery: 'Helsinki, Finland', nativeQuery: 'Helsinki Suomi uutiset', newsQueryEn: 'Helsinki Finland news',
    newsQueryKo: '헬싱키 핀란드 이슈', snsQueryEn: 'Finland Helsinki trending', snsQueryKo: '핀란드 화제',
    countryLabelEn: 'Finland', countryLabelKo: '핀란드', countryCode: 'FI', snsTags: ['finland', 'helsinki'], hnQuery: 'Finland OR Helsinki', region: 'EUR',
  },
  {
    id: 'cz-prague', nameEn: 'Prague', nameKo: '프라하', lat: 50.0755, lng: 14.4378, timeZone: 'Europe/Prague',
    placeQuery: 'Prague, Czechia', nativeQuery: 'Praha Česko zprávy', newsQueryEn: 'Prague Czechia news',
    newsQueryKo: '프라하 체코 이슈', snsQueryEn: 'Czechia Prague trending', snsQueryKo: '체코 프라하 화제',
    countryLabelEn: 'Czechia', countryLabelKo: '체코', countryCode: 'CZ', snsTags: ['czechia', 'prague'], hnQuery: 'Czechia OR Prague', region: 'EUR',
  },
  {
    id: 'ro-bucharest', nameEn: 'Bucharest', nameKo: '부쿠레슈티', lat: 44.4268, lng: 26.1025, timeZone: 'Europe/Bucharest',
    placeQuery: 'Bucharest, Romania', nativeQuery: 'București România știri', newsQueryEn: 'Bucharest Romania news',
    newsQueryKo: '부쿠레슈티 루마니아 이슈', snsQueryEn: 'Romania Bucharest trending', snsQueryKo: '루마니아 화제',
    countryLabelEn: 'Romania', countryLabelKo: '루마니아', countryCode: 'RO', snsTags: ['romania', 'bucharest'], hnQuery: 'Romania', region: 'EUR',
  },
  {
    id: 'hu-budapest', nameEn: 'Budapest', nameKo: '부다페스트', lat: 47.4979, lng: 19.0402, timeZone: 'Europe/Budapest',
    placeQuery: 'Budapest, Hungary', nativeQuery: 'Budapest Magyarország hírek', newsQueryEn: 'Budapest Hungary news',
    newsQueryKo: '부다페스트 헝가리 이슈', snsQueryEn: 'Hungary Budapest trending', snsQueryKo: '헝가리 부다페스트 화제',
    countryLabelEn: 'Hungary', countryLabelKo: '헝가리', countryCode: 'HU', snsTags: ['hungary', 'budapest'], hnQuery: 'Hungary OR Budapest', region: 'EUR',
  },
  {
    id: 'rs-belgrade', nameEn: 'Belgrade', nameKo: '베오그라드', lat: 44.7866, lng: 20.4489, timeZone: 'Europe/Belgrade',
    placeQuery: 'Belgrade, Serbia', nativeQuery: 'Београд Србија вести', newsQueryEn: 'Belgrade Serbia news',
    newsQueryKo: '베오그라드 세르비아 이슈', snsQueryEn: 'Serbia Belgrade trending', snsQueryKo: '세르비아 화제',
    countryLabelEn: 'Serbia', countryLabelKo: '세르비아', countryCode: 'RS', snsTags: ['serbia', 'belgrade'], hnQuery: 'Serbia', region: 'EUR',
  },
  {
    id: 've-caracas', nameEn: 'Caracas', nameKo: '카라카스', lat: 10.4806, lng: -66.9036, timeZone: 'America/Caracas',
    placeQuery: 'Caracas, Venezuela', nativeQuery: 'Caracas Venezuela noticias', newsQueryEn: 'Caracas Venezuela news',
    newsQueryKo: '카라카스 베네수엘라 이슈', snsQueryEn: 'Venezuela Caracas trending', snsQueryKo: '베네수엘라 화제',
    countryLabelEn: 'Venezuela', countryLabelKo: '베네수엘라', countryCode: 'VE', snsTags: ['venezuela', 'caracas'], hnQuery: 'Venezuela', region: 'AMER_S',
  },
  {
    id: 'ec-quito', nameEn: 'Quito', nameKo: '키토', lat: -0.1807, lng: -78.4678, timeZone: 'America/Guayaquil',
    placeQuery: 'Quito, Ecuador', nativeQuery: 'Ecuador OR Quito when:7d', newsQueryEn: 'Quito Ecuador news',
    newsQueryKo: '키토 에콰도르 이슈', snsQueryEn: 'Ecuador Quito trending', snsQueryKo: '에콰도르 화제',
    countryLabelEn: 'Ecuador', countryLabelKo: '에콰도르', countryCode: 'EC', snsTags: ['ecuador', 'quito'], hnQuery: 'Ecuador', region: 'AMER_S', langGroup: 'es',
  },
  {
    id: 'uy-montevideo', nameEn: 'Montevideo', nameKo: '몬테비데오', lat: -34.9011, lng: -56.1645, timeZone: 'America/Montevideo',
    placeQuery: 'Montevideo, Uruguay', nativeQuery: 'Uruguay OR Montevideo when:7d', newsQueryEn: 'Montevideo Uruguay news',
    newsQueryKo: '몬테비데오 우루과이 이슈', snsQueryEn: 'Uruguay Montevideo trending', snsQueryKo: '우루과이 화제',
    countryLabelEn: 'Uruguay', countryLabelKo: '우루과이', countryCode: 'UY', snsTags: ['uruguay', 'montevideo'], hnQuery: 'Uruguay', region: 'AMER_S', langGroup: 'es',
  },
  {
    id: 'cr-sanjose', nameEn: 'San José', nameKo: '산호세', lat: 9.9281, lng: -84.0907, timeZone: 'America/Costa_Rica',
    placeQuery: 'San Jose, Costa Rica', nativeQuery: '"Costa Rica" OR "San José" when:7d', newsQueryEn: 'San Jose Costa Rica news',
    newsQueryKo: '산호세 코스타리카 이슈', snsQueryEn: 'Costa Rica trending', snsQueryKo: '코스타리카 화제',
    countryLabelEn: 'Costa Rica', countryLabelKo: '코스타리카', countryCode: 'CR', snsTags: ['costarica'], hnQuery: '"Costa Rica"', region: 'AMER_S', langGroup: 'es',
  },
  {
    id: 'do-santodomingo', nameEn: 'Santo Domingo', nameKo: '산토도밍고', lat: 18.4861, lng: -69.9312, timeZone: 'America/Santo_Domingo',
    placeQuery: 'Santo Domingo, Dominican Republic', nativeQuery: '"República Dominicana" OR "Santo Domingo" when:7d', newsQueryEn: 'Santo Domingo Dominican Republic news',
    newsQueryKo: '산토도밍고 도미니카공화국 이슈', snsQueryEn: 'Dominican Republic trending', snsQueryKo: '도미니카공화국 화제',
    countryLabelEn: 'Dominican Republic', countryLabelKo: '도미니카공화국', countryCode: 'DO', snsTags: ['dominicanrepublic'], hnQuery: '"Dominican Republic"', region: 'AMER_S', langGroup: 'es',
  },
  {
    id: 'kw-kuwait', nameEn: 'Kuwait City', nameKo: '쿠웨이트시티', lat: 29.3759, lng: 47.9774, timeZone: 'Asia/Kuwait',
    placeQuery: 'Kuwait City, Kuwait', nativeQuery: 'الكويت when:7d', newsQueryEn: 'Kuwait City news',
    newsQueryKo: '쿠웨이트 이슈', snsQueryEn: 'Kuwait trending', snsQueryKo: '쿠웨이트 화제',
    countryLabelEn: 'Kuwait', countryLabelKo: '쿠웨이트', countryCode: 'KW', snsTags: ['kuwait'], hnQuery: 'Kuwait', region: 'MEA', langGroup: 'ar',
  },
  {
    id: 'jo-amman', nameEn: 'Amman', nameKo: '암만', lat: 31.9454, lng: 35.9284, timeZone: 'Asia/Amman',
    placeQuery: 'Amman, Jordan', nativeQuery: 'الأردن OR عمان when:7d', newsQueryEn: 'Amman Jordan news',
    newsQueryKo: '암만 요르단 이슈', snsQueryEn: 'Jordan Amman trending', snsQueryKo: '요르단 화제',
    countryLabelEn: 'Jordan', countryLabelKo: '요르단', countryCode: 'JO', snsTags: ['jordan', 'amman'], hnQuery: 'Jordan', region: 'MEA', langGroup: 'ar',
  },
  {
    id: 'dz-algiers', nameEn: 'Algiers', nameKo: '알제', lat: 36.7538, lng: 3.0588, timeZone: 'Africa/Algiers',
    placeQuery: 'Algiers, Algeria', nativeQuery: 'Algérie OR Alger when:7d', newsQueryEn: 'Algiers Algeria news',
    newsQueryKo: '알제 알제리 이슈', snsQueryEn: 'Algeria Algiers trending', snsQueryKo: '알제리 화제',
    countryLabelEn: 'Algeria', countryLabelKo: '알제리', countryCode: 'DZ', snsTags: ['algeria', 'algiers'], hnQuery: 'Algeria', region: 'MEA', langGroup: 'fr',
  },
  {
    id: 'gh-accra', nameEn: 'Accra', nameKo: '아크라', lat: 5.6037, lng: -0.187, timeZone: 'Africa/Accra',
    placeQuery: 'Accra, Ghana', nativeQuery: 'Accra Ghana news', newsQueryEn: 'Accra Ghana news',
    newsQueryKo: '아크라 가나 이슈', snsQueryEn: 'Ghana Accra trending', snsQueryKo: '가나 화제',
    countryLabelEn: 'Ghana', countryLabelKo: '가나', countryCode: 'GH', snsTags: ['ghana', 'accra'], hnQuery: 'Ghana', region: 'MEA',
  },
  {
    id: 'et-addisababa', nameEn: 'Addis Ababa', nameKo: '아디스아바바', lat: 9.032, lng: 38.7469, timeZone: 'Africa/Addis_Ababa',
    placeQuery: 'Addis Ababa, Ethiopia', nativeQuery: 'Addis Ababa Ethiopia news', newsQueryEn: 'Addis Ababa Ethiopia news',
    newsQueryKo: '아디스아바바 에티오피아 이슈', snsQueryEn: 'Ethiopia Addis Ababa trending', snsQueryKo: '에티오피아 화제',
    countryLabelEn: 'Ethiopia', countryLabelKo: '에티오피아', countryCode: 'ET', snsTags: ['ethiopia'], hnQuery: 'Ethiopia', region: 'MEA',
  },
  {
    id: 'tz-daressalaam', nameEn: 'Dar es Salaam', nameKo: '다르에스살람', lat: -6.7924, lng: 39.2083, timeZone: 'Africa/Dar_es_Salaam',
    placeQuery: 'Dar es Salaam, Tanzania', nativeQuery: 'Dar es Salaam Tanzania news', newsQueryEn: 'Dar es Salaam Tanzania news',
    newsQueryKo: '다르에스살람 탄자니아 이슈', snsQueryEn: 'Tanzania trending', snsQueryKo: '탄자니아 화제',
    countryLabelEn: 'Tanzania', countryLabelKo: '탄자니아', countryCode: 'TZ', snsTags: ['tanzania'], hnQuery: 'Tanzania', region: 'MEA',
  },
];

// Remaining 123 UN Member States (Tier 2): [cc, cityEn, cityKo, lat, lng, region, langGroup, timeZone, nativeQueryOverride?]
const TIER2_COMPACT = [
  // APAC (+25 → 45 APAC)
  ['AF', 'Kabul', '카불', 34.5553, 69.2075, 'APAC', 'en-as', 'Asia/Kabul'],
  ['BT', 'Thimphu', '팀부', 27.4728, 89.639, 'APAC', 'en-as', 'Asia/Thimphu'],
  ['BN', 'Bandar Seri Begawan', '반다르스리브가완', 4.9031, 114.9398, 'APAC', 'en-as', 'Asia/Brunei'],
  ['KH', 'Phnom Penh', '프놈펜', 11.5564, 104.9282, 'APAC', 'en-as', 'Asia/Phnom_Penh'],
  ['FJ', 'Suva', '수바', -18.1416, 178.4419, 'APAC', 'en-oc', 'Pacific/Fiji'],
  ['KI', 'Tarawa', '타라와', 1.3291, 172.979, 'APAC', 'en-oc', 'Pacific/Tarawa'],
  ['KP', 'Pyongyang', '평양', 39.0392, 125.7625, 'APAC', 'en-as', 'Asia/Pyongyang', '"North Korea" OR Pyongyang when:7d'],
  ['KG', 'Bishkek', '비슈케크', 42.8746, 74.5698, 'APAC', 'ru', 'Asia/Bishkek', 'Кыргызстан OR Бишкек when:7d'],
  ['LA', 'Vientiane', '비엔티안', 17.9757, 102.6331, 'APAC', 'en-as', 'Asia/Vientiane'],
  ['MV', 'Malé', '말레', 4.1755, 73.5093, 'APAC', 'en-as', 'Indian/Maldives'],
  ['MH', 'Majuro', '마주로', 7.0897, 171.3803, 'APAC', 'en-oc', 'Pacific/Majuro'],
  ['FM', 'Palikir', '팔리키르', 6.9248, 158.161, 'APAC', 'en-oc', 'Pacific/Pohnpei'],
  ['MN', 'Ulaanbaatar', '울란바토르', 47.8864, 106.9057, 'APAC', 'en-as', 'Asia/Ulaanbaatar'],
  ['MM', 'Yangon', '양곤', 16.8661, 96.1951, 'APAC', 'en-as', 'Asia/Yangon'],
  ['NR', 'Yaren', '야렌', -0.5477, 166.9209, 'APAC', 'en-oc', 'Pacific/Nauru'],
  ['PW', 'Ngerulmud', '응게룰무드', 7.5004, 134.6243, 'APAC', 'en-oc', 'Pacific/Palau'],
  ['PG', 'Port Moresby', '포트모르즈비', -9.4438, 147.1803, 'APAC', 'en-oc', 'Pacific/Port_Moresby'],
  ['WS', 'Apia', '아피아', -13.8507, -171.7514, 'APAC', 'en-oc', 'Pacific/Apia'],
  ['SB', 'Honiara', '호니아라', -9.4456, 159.9729, 'APAC', 'en-oc', 'Pacific/Guadalcanal'],
  ['TJ', 'Dushanbe', '두샨베', 38.5598, 68.787, 'APAC', 'ru', 'Asia/Dushanbe', 'Таджикистан OR Душанбе when:7d'],
  ['TL', 'Dili', '딜리', -8.5569, 125.5603, 'APAC', 'en-oc', 'Asia/Dili'],
  ['TO', "Nuku'alofa", '누쿠알로파', -21.1393, -175.2049, 'APAC', 'en-oc', 'Pacific/Tongatapu'],
  ['TM', 'Ashgabat', '아시가바트', 37.9601, 58.3261, 'APAC', 'ru', 'Asia/Ashgabat', 'Туркменистан OR Ашхабад when:7d'],
  ['TV', 'Funafuti', '푸나푸티', -8.5211, 179.1962, 'APAC', 'en-oc', 'Pacific/Funafuti'],
  ['VU', 'Port Vila', '포트빌라', -17.7333, 168.3273, 'APAC', 'en-oc', 'Pacific/Efate'],

  // EUR (+24 → 47 EUR)
  ['AL', 'Tirana', '티라나', 41.3275, 19.8187, 'EUR', 'en-eu', 'Europe/Tirane'],
  ['AD', 'Andorra la Vella', '안도라라베야', 42.5063, 1.5218, 'EUR', 'es', 'Europe/Andorra', 'Andorra when:7d'],
  ['AM', 'Yerevan', '예레반', 40.1792, 44.4991, 'EUR', 'en-eu', 'Asia/Yerevan'],
  ['AZ', 'Baku', '바쿠', 40.4093, 49.8671, 'EUR', 'en-eu', 'Asia/Baku'],
  ['BY', 'Minsk', '민스크', 53.9006, 27.559, 'EUR', 'ru', 'Europe/Minsk', 'Беларусь OR Минск when:7d'],
  ['BA', 'Sarajevo', '사라예보', 43.8563, 18.4131, 'EUR', 'en-eu', 'Europe/Sarajevo'],
  ['BG', 'Sofia', '소피아', 42.6977, 23.3219, 'EUR', 'en-eu', 'Europe/Sofia'],
  ['HR', 'Zagreb', '자그레브', 45.815, 15.9819, 'EUR', 'en-eu', 'Europe/Zagreb'],
  ['CY', 'Nicosia', '니코시아', 35.1856, 33.3823, 'EUR', 'en-eu', 'Asia/Nicosia'],
  ['EE', 'Tallinn', '탈린', 59.437, 24.7536, 'EUR', 'en-eu', 'Europe/Tallinn'],
  ['GE', 'Tbilisi', '트빌리시', 41.7151, 44.8271, 'EUR', 'en-eu', 'Asia/Tbilisi'],
  ['IS', 'Reykjavik', '레이캬비크', 64.1466, -21.9426, 'EUR', 'en-eu', 'Atlantic/Reykjavik'],
  ['LV', 'Riga', '리가', 56.9496, 24.1052, 'EUR', 'en-eu', 'Europe/Riga'],
  ['LI', 'Vaduz', '파두츠', 47.141, 9.5209, 'EUR', 'en-eu', 'Europe/Vaduz'],
  ['LT', 'Vilnius', '빌뉴스', 54.6872, 25.2797, 'EUR', 'en-eu', 'Europe/Vilnius'],
  ['LU', 'Luxembourg', '룩셈부르크', 49.6116, 6.1319, 'EUR', 'fr', 'Europe/Luxembourg', 'Luxembourg actualités when:7d'],
  ['MT', 'Valletta', '발레타', 35.8989, 14.5146, 'EUR', 'en-eu', 'Europe/Malta'],
  ['MD', 'Chișinău', '키시너우', 47.0105, 28.8638, 'EUR', 'en-eu', 'Europe/Chisinau'],
  ['MC', 'Monaco', '모나코', 43.7384, 7.4246, 'EUR', 'fr', 'Europe/Monaco', 'Monaco actualités when:7d'],
  ['ME', 'Podgorica', '포드고리차', 42.4304, 19.2594, 'EUR', 'en-eu', 'Europe/Podgorica'],
  ['MK', 'Skopje', '스코페', 41.9973, 21.428, 'EUR', 'en-eu', 'Europe/Skopje'],
  ['SM', 'San Marino', '산마리노', 43.9424, 12.4578, 'EUR', 'en-eu', 'Europe/San_Marino'],
  ['SK', 'Bratislava', '브라티슬라바', 48.1486, 17.1077, 'EUR', 'en-eu', 'Europe/Bratislava'],
  ['SI', 'Ljubljana', '류블랴나', 46.0569, 14.5058, 'EUR', 'en-eu', 'Europe/Ljubljana'],

  // AMER_S / Caribbean (+22 → 35 Americas countries, 36 hubs)
  ['PA', 'Panama City', '파나마시티', 8.9824, -79.5199, 'AMER_S', 'es', 'America/Panama', 'Panamá OR "Ciudad de Panamá" when:7d'],
  ['CU', 'Havana', '아바나', 23.1136, -82.3666, 'AMER_S', 'es', 'America/Havana', 'Cuba OR Habana noticias'],
  ['AG', "St. John's", '세인트존스', 17.1274, -61.8468, 'AMER_S', 'en-am', 'America/Antigua'],
  ['BS', 'Nassau', '나소', 25.0443, -77.3504, 'AMER_S', 'en-am', 'America/Nassau'],
  ['BB', 'Bridgetown', '브리지타운', 13.0969, -59.6145, 'AMER_S', 'en-am', 'America/Barbados'],
  ['BZ', 'Belize City', '벨리즈시티', 17.5046, -88.1962, 'AMER_S', 'en-am', 'America/Belize'],
  ['BO', 'La Paz', '라파스', -16.4897, -68.1193, 'AMER_S', 'es', 'America/La_Paz', 'Bolivia OR "La Paz" when:7d'],
  ['DM', 'Roseau', '로조', 15.3092, -61.3794, 'AMER_S', 'en-am', 'America/Dominica'],
  ['SV', 'San Salvador', '산살바도르', 13.6929, -89.2182, 'AMER_S', 'es', 'America/El_Salvador', '"El Salvador" OR "San Salvador" when:7d'],
  ['GD', "St. George's", '세인트조지스', 12.0561, -61.7486, 'AMER_S', 'en-am', 'America/Grenada'],
  ['GT', 'Guatemala City', '과테말라시티', 14.6349, -90.5069, 'AMER_S', 'es', 'America/Guatemala', 'Guatemala when:7d'],
  ['GY', 'Georgetown', '조지타운', 6.8013, -58.1551, 'AMER_S', 'en-am', 'America/Guyana'],
  ['HT', 'Port-au-Prince', '포르토프랭스', 18.5944, -72.3074, 'AMER_S', 'fr', 'America/Port-au-Prince', 'Haïti OR "Port-au-Prince" when:7d'],
  ['HN', 'Tegucigalpa', '테구시갈파', 14.0723, -87.1921, 'AMER_S', 'es', 'America/Tegucigalpa', 'Honduras OR Tegucigalpa when:7d'],
  ['JM', 'Kingston', '킹스턴', 17.9712, -76.7936, 'AMER_S', 'en-am', 'America/Jamaica'],
  ['NI', 'Managua', '마나과', 12.1149, -86.2362, 'AMER_S', 'es', 'America/Managua', 'Nicaragua OR Managua when:7d'],
  ['PY', 'Asunción', '아순시온', -25.2637, -57.5759, 'AMER_S', 'es', 'America/Asuncion', 'Paraguay OR Asunción when:7d'],
  ['KN', 'Basseterre', '바스테르', 17.3026, -62.7177, 'AMER_S', 'en-am', 'America/St_Kitts'],
  ['LC', 'Castries', '캐스트리스', 14.0101, -60.9875, 'AMER_S', 'en-am', 'America/St_Lucia'],
  ['VC', 'Kingstown', '킹스타운', 13.1587, -61.2248, 'AMER_S', 'en-am', 'America/St_Vincent'],
  ['SR', 'Paramaribo', '파라마리보', 5.852, -55.2038, 'AMER_S', 'en-am', 'America/Paramaribo'],
  ['TT', 'Port of Spain', '포트오브스페인', 10.6596, -61.5086, 'AMER_S', 'en-am', 'America/Port_of_Spain'],

  // MEA (+52 → 68 MEA)
  ['AO', 'Luanda', '루안다', -8.839, 13.2894, 'MEA', 'pt', 'Africa/Luanda', 'Angola OR Luanda when:7d'],
  ['BH', 'Manama', '마나마', 26.2285, 50.586, 'MEA', 'ar', 'Asia/Bahrain', 'البحرين OR المنامة when:7d'],
  ['BJ', 'Cotonou', '코토누', 6.3703, 2.3912, 'MEA', 'fr', 'Africa/Porto-Novo', 'Bénin OR Cotonou when:7d'],
  ['BW', 'Gaborone', '가보로네', -24.6282, 25.9231, 'MEA', 'en-af', 'Africa/Gaborone'],
  ['BF', 'Ouagadougou', '와가두구', 12.3714, -1.5197, 'MEA', 'fr', 'Africa/Ouagadougou', '"Burkina Faso" OR Ouagadougou when:7d'],
  ['BI', 'Gitega', '기테가', -3.4271, 29.9246, 'MEA', 'fr', 'Africa/Bujumbura', 'Burundi OR Bujumbura when:7d'],
  ['CV', 'Praia', '프라이아', 14.933, -23.5133, 'MEA', 'pt', 'Atlantic/Cape_Verde', '"Cabo Verde" OR Praia when:7d'],
  ['CM', 'Yaoundé', '야운데', 3.848, 11.5021, 'MEA', 'fr', 'Africa/Douala', 'Cameroun OR Yaoundé when:7d'],
  ['CF', 'Bangui', '방기', 4.3947, 18.5582, 'MEA', 'fr', 'Africa/Bangui', 'Centrafrique OR Bangui when:7d'],
  ['TD', "N'Djamena", '은자메나', 12.1348, 15.0557, 'MEA', 'fr', 'Africa/Ndjamena', 'Tchad OR Ndjamena when:7d'],
  ['KM', 'Moroni', '모로니', -11.7172, 43.2473, 'MEA', 'fr', 'Indian/Comoro', 'Comores OR Moroni when:7d'],
  ['CG', 'Brazzaville', '브라자빌', -4.2634, 15.2429, 'MEA', 'fr', 'Africa/Brazzaville', 'Congo Brazzaville when:7d'],
  ['CD', 'Kinshasa', '킨샤사', -4.4419, 15.2663, 'MEA', 'fr', 'Africa/Kinshasa', 'RDC OR Kinshasa when:7d'],
  ['CI', 'Abidjan', '아비장', 5.36, -4.0083, 'MEA', 'fr', 'Africa/Abidjan', '"Côte d\'Ivoire" OR Abidjan when:7d'],
  ['DJ', 'Djibouti', '지부티', 11.8251, 42.5903, 'MEA', 'fr', 'Africa/Djibouti', 'Djibouti actualités when:7d'],
  ['GQ', 'Malabo', '말라보', 3.7504, 8.7371, 'MEA', 'es', 'Africa/Malabo', '"Guinea Ecuatorial" OR Malabo when:7d'],
  ['ER', 'Asmara', '아스마라', 15.3229, 38.9251, 'MEA', 'en-af', 'Africa/Asmara'],
  ['SZ', 'Mbabane', '음바바네', -26.3054, 31.1367, 'MEA', 'en-af', 'Africa/Mbabane'],
  ['GA', 'Libreville', '리브르빌', 0.4162, 9.4673, 'MEA', 'fr', 'Africa/Libreville', 'Gabon OR Libreville when:7d'],
  ['GM', 'Banjul', '반줄', 13.4549, -16.579, 'MEA', 'en-af', 'Africa/Banjul'],
  ['GN', 'Conakry', '코나크리', 9.6412, -13.5784, 'MEA', 'fr', 'Africa/Conakry', 'Guinée OR Conakry when:7d'],
  ['GW', 'Bissau', '비사우', 11.8817, -15.6178, 'MEA', 'pt', 'Africa/Bissau', '"Guiné-Bissau" OR Bissau when:7d'],
  ['IR', 'Tehran', '테헤란', 35.6892, 51.389, 'MEA', 'en-as', 'Asia/Tehran', 'Iran OR Tehran when:7d'],
  ['IQ', 'Baghdad', '바그다드', 33.3152, 44.3661, 'MEA', 'ar', 'Asia/Baghdad', 'العراق OR بغداد when:7d'],
  ['LB', 'Beirut', '베이루트', 33.8938, 35.5018, 'MEA', 'ar', 'Asia/Beirut', 'لبنان OR بيروت أخبار'],
  ['LS', 'Maseru', '마세루', -29.3151, 27.4869, 'MEA', 'en-af', 'Africa/Maseru'],
  ['LR', 'Monrovia', '몬로비아', 6.3156, -10.8074, 'MEA', 'en-af', 'Africa/Monrovia'],
  ['LY', 'Tripoli', '트리폴리', 32.8872, 13.1913, 'MEA', 'ar', 'Africa/Tripoli', 'ليبيا OR طرابلس when:7d'],
  ['MG', 'Antananarivo', '안타나나리보', -18.8792, 47.5079, 'MEA', 'fr', 'Indian/Antananarivo', 'Madagascar OR Antananarivo when:7d'],
  ['MW', 'Lilongwe', '릴롱궤', -13.9626, 33.7741, 'MEA', 'en-af', 'Africa/Blantyre'],
  ['ML', 'Bamako', '바마코', 12.6392, -8.0029, 'MEA', 'fr', 'Africa/Bamako', 'Mali OR Bamako when:7d'],
  ['MR', 'Nouakchott', '누악쇼트', 18.0735, -15.9582, 'MEA', 'fr', 'Africa/Nouakchott', 'Mauritanie OR Nouakchott when:7d'],
  ['MU', 'Port Louis', '포트루이스', -20.1609, 57.5012, 'MEA', 'en-af', 'Indian/Mauritius'],
  ['MZ', 'Maputo', '마푸투', -25.9692, 32.5732, 'MEA', 'pt', 'Africa/Maputo', 'Moçambique OR Maputo when:7d'],
  ['NA', 'Windhoek', '빈트후크', -22.5609, 17.0658, 'MEA', 'en-af', 'Africa/Windhoek'],
  ['NE', 'Niamey', '니아메', 13.5116, 2.1254, 'MEA', 'fr', 'Africa/Niamey', 'Niger OR Niamey when:7d'],
  ['OM', 'Muscat', '무스카트', 23.588, 58.3829, 'MEA', 'ar', 'Asia/Muscat', 'عمان OR مسقط when:7d'],
  ['RW', 'Kigali', '키갈리', -1.9441, 30.0619, 'MEA', 'en-af', 'Africa/Kigali'],
  ['ST', 'São Tomé', '상투메', 0.3365, 6.7273, 'MEA', 'pt', 'Africa/Sao_Tome', '"São Tomé" when:7d'],
  ['SN', 'Dakar', '다카르', 14.7167, -17.4677, 'MEA', 'fr', 'Africa/Dakar', 'Sénégal OR Dakar when:7d'],
  ['SC', 'Victoria', '빅토리아', -4.6191, 55.4513, 'MEA', 'en-af', 'Indian/Mahe'],
  ['SL', 'Freetown', '프리타운', 8.4657, -13.2317, 'MEA', 'en-af', 'Africa/Freetown'],
  ['SO', 'Mogadishu', '모가디슈', 2.0469, 45.3182, 'MEA', 'en-af', 'Africa/Mogadishu'],
  ['SS', 'Juba', '주바', 4.8594, 31.5713, 'MEA', 'en-af', 'Africa/Juba'],
  ['SD', 'Khartoum', '하르툼', 15.5007, 32.5599, 'MEA', 'ar', 'Africa/Khartoum', 'السودان OR الخرطوم when:7d'],
  ['SY', 'Damascus', '다마스쿠스', 33.5138, 36.2765, 'MEA', 'ar', 'Asia/Damascus', 'سوريا OR دمشق when:7d'],
  ['TG', 'Lomé', '로메', 6.1319, 1.2228, 'MEA', 'fr', 'Africa/Lome', 'Togo OR Lomé when:7d'],
  ['TN', 'Tunis', '튀니스', 36.8065, 10.1815, 'MEA', 'fr', 'Africa/Tunis', 'Tunisie OR Tunis when:7d'],
  ['UG', 'Kampala', '캄팔라', 0.3476, 32.5825, 'MEA', 'en-af', 'Africa/Kampala'],
  ['YE', "Sana'a", '사나', 15.3694, 44.191, 'MEA', 'ar', 'Asia/Aden', 'اليمن OR صنعاء when:7d'],
  ['ZM', 'Lusaka', '루사카', -15.3875, 28.3228, 'MEA', 'en-af', 'Africa/Lusaka'],
  ['ZW', 'Harare', '하라레', -17.8252, 31.0335, 'MEA', 'en-af', 'Africa/Harare'],
];

function slugifyId(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toLowerCase();
}

function expandTier2Entry(row) {
  const [cc, cityEn, cityKo, lat, lng, region, langGroup, timeZone, nativeOverride] = row;
  const countryLabelEn = getEnglishCountryName(cc, cc);
  const countryLabelKo = getKoreanCountryName(cc, countryLabelEn);
  const citySlug = slugifyId(cityEn) || cc.toLowerCase();
  const countryTag = slugifyId(countryLabelEn) || cc.toLowerCase();
  const qCountry = countryLabelEn.includes(' ') ? `"${countryLabelEn}"` : countryLabelEn;
  const qCity = cityEn.includes(' ') ? `"${cityEn}"` : cityEn;
  const defaultQuery =
    cityEn.toLowerCase() === countryLabelEn.toLowerCase()
      ? `${qCountry} when:7d`
      : `${qCountry} OR ${qCity} when:7d`;

  return {
    id: `${cc.toLowerCase()}-${citySlug}`,
    nameEn: cityEn,
    nameKo: cityKo,
    lat,
    lng,
    timeZone,
    placeQuery: `${cityEn}, ${countryLabelEn}`,
    nativeQuery: nativeOverride || defaultQuery,
    newsQueryEn: `${cityEn} ${countryLabelEn} news`,
    newsQueryKo: `${cityKo} ${countryLabelKo} 이슈`,
    snsQueryEn: `${countryLabelEn} ${cityEn} trending`,
    snsQueryKo: `${countryLabelKo} 화제`,
    countryLabelEn,
    countryLabelKo,
    countryCode: cc,
    snsTags: [countryTag, citySlug].filter((v, i, arr) => v && arr.indexOf(v) === i),
    hnQuery: qCountry,
    region,
    langGroup,
    priorityTier: 2,
    shardIndex: REGION_TO_SHARD[region] ?? 0,
  };
}

export const GLOBAL_HUB_CATALOG = [
  ...TIER1_HUBS.map((h) => ({
    ...h,
    langGroup: h.langGroup || (h.region === 'APAC' ? 'en-as' : h.region === 'EUR' ? 'en-eu' : h.region === 'MEA' ? 'en-af' : 'en-am'),
    priorityTier: 1,
    shardIndex: REGION_TO_SHARD[h.region] ?? 0,
  })),
  ...TIER2_COMPACT.map(expandTier2Entry),
];

const HUB_BY_CC = new Map();
for (const h of GLOBAL_HUB_CATALOG) {
  if (!HUB_BY_CC.has(h.countryCode)) {
    HUB_BY_CC.set(h.countryCode, h);
  }
}

// Load-time invariant: guarantee exact 195 unique countries/territories & 196 hubs
const uniqueCountryCount = new Set(GLOBAL_HUB_CATALOG.map((h) => h.countryCode)).size;
if (GLOBAL_HUB_CATALOG.length !== 196 || uniqueCountryCount !== 195) {
  throw new Error(
    `GLOBAL_HUB_CATALOG invariant violated: hubs=${GLOBAL_HUB_CATALOG.length}, uniqueCountries=${uniqueCountryCount} (expected 196 hubs / 195 unique countries)`
  );
}

// Auto-populated Korean short search aliases across all 195 countries + major Korean cities
const BASE_KO_ALIASES = {
  서울: 'Seoul',
  부산: 'Busan',
  인천: 'Incheon',
  대구: 'Daegu',
  대전: 'Daejeon',
  광주: 'Gwangju',
  울산: 'Ulsan',
  세종: 'Sejong',
  제주: 'Jeju',
  수원: 'Suwon',
  안양: 'Anyang',
  성남: 'Seongnam',
  고양: 'Goyang',
  용인: 'Yongin',
  한국: 'Seoul',
  오사카: 'Osaka',
  교토: 'Kyoto',
  후쿠오카: 'Fukuoka',
  상하이: 'Shanghai',
  사우디: 'Riyadh',
  남아공: 'Johannesburg',
};

export const KO_SHORT_QUERY_ALIASES = { ...BASE_KO_ALIASES };
for (const h of GLOBAL_HUB_CATALOG) {
  if (h.countryLabelKo && !KO_SHORT_QUERY_ALIASES[h.countryLabelKo]) {
    KO_SHORT_QUERY_ALIASES[h.countryLabelKo] = h.nameEn;
  }
  if (h.nameKo && !KO_SHORT_QUERY_ALIASES[h.nameKo]) {
    KO_SHORT_QUERY_ALIASES[h.nameKo] = h.nameEn;
  }
}
