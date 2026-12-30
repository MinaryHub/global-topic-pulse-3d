import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

let pkg = { name: 'global-topic-pulse-3d', version: '1.6.0' };
try {
  pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
} catch {
  // Fallback in Vercel serverless bundles if package.json is outside __dirname
}
const APP_VERSION = pkg.version || '1.6.0';

const RELEASE_HISTORY = [
  {
    version: '1.6.0',
    date: '2026-12-30',
    tag: 'v1.6.0',
    highlightsEn: [
      'Complete editorial & cartographic design overhaul: Pretendard Variable + Plus Jakarta Sans + IBM Plex Mono typography and calibrated signal palette',
      'Spatial 3-module perimeter HUD, precision 3D needle beacons with live country hover coordinates, and 01–10 Editorial Ranked Dispatch Ledger',
    ],
    highlightsKo: [
      '전문 에디토리얼·카토그래피 디자인 전면 개편: Pretendard Variable·IBM Plex Mono 타이포그래피 및 절제된 시그널 팔레트 적용',
      '3분할 상단 페리미터 HUD, 정밀 3D 니들 비콘 및 국가 호버 좌표 텔레메트리, 우측 01–10 에디토리얼 랭킹 렛저 도입',
    ],
  },
  {
    version: '1.5.1',
    date: '2026-12-30',
    tag: 'v1.5.1',
    highlightsEn: [
      'Added direct country surface & 3D pillar click selection across both 3D Globe and 2D Vector Map',
      'Fixed previous country news lingering on country switch with synchronous reset, request cancellation, and 75+ country local news editions',
    ],
    highlightsKo: [
      '3D 지구본·2D 벡터 지도에서 국가 영역 및 3D 기둥 직접 클릭 선택 기능 추가',
      '국가 전환 시 이전 국가의 주요 뉴스가 남지 않도록 즉시 초기화·요청 취소 및 75개국 이상 현지 뉴스 에디션 적용',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-30',
    tag: 'v1.5.0',
    highlightsEn: [
      'Hidden connection arcs by default; map displays only each location’s #1 top topic',
      'Added Right Sidebar showing ranked Top 1–10 topics with Original + English / Korean translations',
    ],
    highlightsKo: [
      '국가 간 연결선 기본 숨김 처리 및 지도 위 지역별 1위 토픽 단독 표시',
      '클릭 시 우측 사이드바 1~10위 토픽 랭킹 표시 및 원어 + 영어/한국어 자동 번역 지원',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-30',
    tag: 'v1.4.0',
    highlightsEn: [
      'Removed all external Map API key dependencies — runs & deploys with zero API keys',
      'Built standalone Three.js + Natural Earth 3D WebGL Globe & 2D Vector Map with Open-Meteo search & weather',
    ],
    highlightsKo: [
      '외부 Map API 키 의존성 전면 제거 — 별도 API 키나 환경변수 없이 즉시 실행 및 배포',
      '자체 Three.js + Natural Earth 3D WebGL 지구본·2D 벡터 지도 및 Open-Meteo 도시 검색·날씨 엔진 탑재',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-29',
    tag: 'v1.3.0',
    highlightsEn: [
      'Migrated production hosting & serverless API to Vercel CDN + Serverless Functions',
      'Switched global hub resolution to Google Maps Geocoding API v4 with Edge caching',
    ],
    highlightsKo: [
      '프로덕션 호스팅 및 API 서버를 Vercel(CDN + 서버리스 함수)로 전환',
      'Google Maps Geocoding API v4 기반 글로벌 거점 해석 및 엣지 캐싱 적용',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-29',
    tag: 'v1.2.0',
    highlightsEn: [
      'Simple muted slate/light map tone isolated strictly to the map surface while trends shine in vivid category colors',
      'Fixed default 3D Globe startup (Map3DElement) with real-time 3D-projected colorful trend cards and leader lines',
    ],
    highlightsKo: [
      '지도에만 심플한 슬레이트/라이트 톤을 적용하고 트렌드 카드·배지·연결선에 선명한 카테고리 색상 적용',
      '3D 지구본(Map3DElement) 기본 실행 수정 및 실시간 3D-2D 투영 컬러 트렌드 카드 오버레이 구현',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-29',
    tag: 'v1.1.0',
    highlightsEn: [
      'Monotone 3D Globe & 2D Map styling (Obsidian & Silver tones)',
      'Removed side menus — intuitive live trend cards rendered directly on map',
      'English set as default with instant EN / KO bilingual switching',
      'Custom monochrome app icon suite, PWA manifest & store screenshots',
    ],
    highlightsKo: [
      '모노톤(흑백·실버) 3D 지구본 및 2D 지도 테마 적용',
      '사이드 메뉴 전면 제거 — 지도 위 직관적인 트렌드 카드 직접 표시',
      '영어(EN) 기본 설정 및 한·영 실시간 즉시 전환 지원',
      '전용 모노톤 앱 아이콘, 버전 관리 및 스토어 등록용 스크린샷 추가',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-29',
    tag: 'v1.0.0',
    highlightsEn: [
      'Initial 3D global real-time News, Google Trends, Mastodon & HN pulse engine',
      'World city & country search with live local weather & timezone context',
    ],
    highlightsKo: [
      '전 세계 실시간 뉴스, 급상승 트렌드, SNS 토픽 3D 지구본 엔진 초기 출시',
      '전 세계 국가·도시 실시간 검색 및 현지 날씨·시간대 연동',
    ],
  },
];

const app = express();
app.use(express.json({ limit: '16kb' }));

const PLACE_CACHE_TTL_MS = 25 * 60 * 1000;
const TOPIC_CACHE_TTL_MS = 40 * 1000;
const RAW_TOPIC_CACHE_TTL_MS = 50 * 1000;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const TRANSLATION_CACHE_TTL_MS = 60 * 60 * 1000;

const LOCAL_NEWS_EDITION_BY_CC = {
  KR: { hl: 'ko', gl: 'KR', ceid: 'KR:ko', langHint: 'ko' },
  JP: { hl: 'ja', gl: 'JP', ceid: 'JP:ja', langHint: 'ja' },
  TW: { hl: 'zh-TW', gl: 'TW', ceid: 'TW:zh-Hant', langHint: 'zh-TW' },
  CN: { hl: 'zh-HK', gl: 'HK', ceid: 'HK:zh-Hant', langHint: 'zh' },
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
  HR: { hl: 'hr', gl: 'HR', ceid: 'HR:hr', langHint: 'hr' },
  SK: { hl: 'sk', gl: 'SK', ceid: 'SK:sk', langHint: 'sk' },
  SI: { hl: 'sl', gl: 'SI', ceid: 'SI:sl', langHint: 'sl' },
  LT: { hl: 'lt', gl: 'LT', ceid: 'LT:lt', langHint: 'lt' },
  LV: { hl: 'lv', gl: 'LV', ceid: 'LV:lv', langHint: 'lv' },
  EE: { hl: 'et', gl: 'EE', ceid: 'EE:et', langHint: 'et' },
  IL: { hl: 'he', gl: 'IL', ceid: 'IL:he', langHint: 'he' },
  SA: { hl: 'ar', gl: 'SA', ceid: 'SA:ar', langHint: 'ar' },
  EG: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', langHint: 'ar' },
  QA: { hl: 'ar', gl: 'QA', ceid: 'QA:ar', langHint: 'ar' },
  KW: { hl: 'ar', gl: 'KW', ceid: 'KW:ar', langHint: 'ar' },
  JO: { hl: 'ar', gl: 'JO', ceid: 'JO:ar', langHint: 'ar' },
  MA: { hl: 'fr', gl: 'MA', ceid: 'MA:fr', langHint: 'fr' },
  NG: { hl: 'en-NG', gl: 'NG', ceid: 'NG:en', langHint: 'en' },
  KE: { hl: 'en-KE', gl: 'KE', ceid: 'KE:en', langHint: 'en' },
  GH: { hl: 'en-GH', gl: 'GH', ceid: 'GH:en', langHint: 'en' },
  PK: { hl: 'en-PK', gl: 'PK', ceid: 'PK:en', langHint: 'auto' },
  BD: { hl: 'bn', gl: 'BD', ceid: 'BD:bn', langHint: 'bn' },
  LK: { hl: 'en', gl: 'LK', ceid: 'LK:en', langHint: 'auto' },
  AR: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419', langHint: 'es' },
  CL: { hl: 'es-419', gl: 'CL', ceid: 'CL:es-419', langHint: 'es' },
  CO: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419', langHint: 'es' },
  PE: { hl: 'es-419', gl: 'PE', ceid: 'PE:es-419', langHint: 'es' },
  VE: { hl: 'es-419', gl: 'VE', ceid: 'VE:es-419', langHint: 'es' },
  UY: { hl: 'es-419', gl: 'UY', ceid: 'UY:es-419', langHint: 'es' },
  EC: { hl: 'es-419', gl: 'EC', ceid: 'EC:es-419', langHint: 'es' },
  CR: { hl: 'es-419', gl: 'CR', ceid: 'CR:es-419', langHint: 'es' },
  PA: { hl: 'es-419', gl: 'PA', ceid: 'PA:es-419', langHint: 'es' },
  CU: { hl: 'es-419', gl: 'CU', ceid: 'CU:es-419', langHint: 'es' },
  DO: { hl: 'es-419', gl: 'DO', ceid: 'DO:es-419', langHint: 'es' },
};

const enRegionNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

function getEnglishCountryName(cc, fallback = '') {
  const code = String(cc || '').trim().toUpperCase();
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

function getLocalNewsEdition(countryCode = 'US') {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (LOCAL_NEWS_EDITION_BY_CC[cc]) {
    return LOCAL_NEWS_EDITION_BY_CC[cc];
  }
  if (/^[A-Z]{2}$/.test(cc)) {
    return { hl: 'en', gl: cc, ceid: `${cc}:en`, langHint: 'auto' };
  }
  return LOCAL_NEWS_EDITION_BY_CC.US;
}

// Built-in verified WGS84 geographic metadata for 18 global hubs (100% key-free)
const GLOBAL_HUB_CATALOG = [
  {
    id: 'us-newyork',
    nameEn: 'New York',
    nameKo: '뉴욕',
    lat: 40.7128,
    lng: -74.006,
    timeZone: 'America/New_York',
    placeQuery: 'New York, NY, USA',
    nativeQuery: 'New York City news',
    newsQueryEn: 'New York City breaking trending',
    newsQueryKo: '뉴욕 미국 이슈',
    snsQueryEn: 'New York NYC (viral OR social OR trending)',
    snsQueryKo: '뉴욕 미국 (SNS OR 화제 OR 트렌드)',
    countryLabelEn: 'United States',
    countryLabelKo: '미국',
    countryCode: 'US',
    snsTags: ['nyc', 'newyork'],
    hnQuery: 'NYC OR "New York"',
    region: 'AMER_N',
  },
  {
    id: 'us-sf',
    nameEn: 'San Francisco',
    nameKo: '샌프란시스코',
    lat: 37.7749,
    lng: -122.4194,
    timeZone: 'America/Los_Angeles',
    placeQuery: 'San Francisco, CA, USA',
    nativeQuery: 'San Francisco Silicon Valley AI tech',
    newsQueryEn: 'San Francisco Silicon Valley AI tech',
    newsQueryKo: '샌프란시스코 실리콘밸리 AI',
    snsQueryEn: 'Silicon Valley AI startup trending',
    snsQueryKo: '실리콘밸리 샌프란시스코 (AI OR 화제)',
    countryLabelEn: 'United States',
    countryLabelKo: '미국',
    countryCode: 'US',
    snsTags: ['sanfrancisco', 'ai'],
    hnQuery: '"San Francisco" OR OpenAI OR AI',
    region: 'AMER_N',
  },
  {
    id: 'gb-london',
    nameEn: 'London',
    nameKo: '런던',
    lat: 51.5072,
    lng: -0.1276,
    timeZone: 'Europe/London',
    placeQuery: 'London, United Kingdom',
    nativeQuery: 'London UK news',
    newsQueryEn: 'London UK breaking trending',
    newsQueryKo: '런던 영국 이슈',
    snsQueryEn: 'London UK (viral OR trending)',
    snsQueryKo: '런던 영국 (SNS OR 화제)',
    countryLabelEn: 'United Kingdom',
    countryLabelKo: '영국',
    countryCode: 'GB',
    snsTags: ['london', 'uk'],
    hnQuery: 'London OR UK',
    region: 'EUR',
  },
  {
    id: 'kr-seoul',
    nameEn: 'Seoul',
    nameKo: '서울',
    lat: 37.5665,
    lng: 126.978,
    timeZone: 'Asia/Seoul',
    placeQuery: 'Seoul, South Korea',
    nativeQuery: '서울 속보 이슈',
    newsQueryEn: 'Seoul South Korea news tech culture',
    newsQueryKo: '서울 한국 속보 이슈',
    snsQueryEn: 'Seoul Korea (K-pop OR tech OR viral)',
    snsQueryKo: '서울 (SNS OR 커뮤니티 OR 화제 OR 트렌드)',
    countryLabelEn: 'South Korea',
    countryLabelKo: '대한민국',
    countryCode: 'KR',
    snsTags: ['seoul', 'korea'],
    hnQuery: 'Seoul OR Korea',
    region: 'APAC',
  },
  {
    id: 'jp-tokyo',
    nameEn: 'Tokyo',
    nameKo: '도쿄',
    lat: 35.6762,
    lng: 139.6503,
    timeZone: 'Asia/Tokyo',
    placeQuery: 'Tokyo, Japan',
    nativeQuery: '東京 ニュース 話題',
    newsQueryEn: 'Tokyo Japan breaking trending news',
    newsQueryKo: '도쿄 일본 이슈',
    snsQueryEn: 'Tokyo Japan (trending OR viral OR tech)',
    snsQueryKo: '도쿄 일본 (SNS OR 화제)',
    countryLabelEn: 'Japan',
    countryLabelKo: '일본',
    countryCode: 'JP',
    snsTags: ['tokyo', 'japan'],
    hnQuery: 'Tokyo OR Japan',
    region: 'APAC',
  },
  {
    id: 'fr-paris',
    nameEn: 'Paris',
    nameKo: '파리',
    lat: 48.8566,
    lng: 2.3522,
    timeZone: 'Europe/Paris',
    placeQuery: 'Paris, France',
    nativeQuery: 'Paris France actualités',
    newsQueryEn: 'Paris France breaking news trending',
    newsQueryKo: '파리 프랑스 이슈',
    snsQueryEn: 'Paris France (trending OR culture)',
    snsQueryKo: '파리 프랑스 (화제 OR 문화)',
    countryLabelEn: 'France',
    countryLabelKo: '프랑스',
    countryCode: 'FR',
    snsTags: ['paris', 'france'],
    hnQuery: 'Paris OR France',
    region: 'EUR',
  },
  {
    id: 'de-berlin',
    nameEn: 'Berlin',
    nameKo: '베를린',
    lat: 52.52,
    lng: 13.405,
    timeZone: 'Europe/Berlin',
    placeQuery: 'Berlin, Germany',
    nativeQuery: 'Berlin Deutschland Nachrichten',
    newsQueryEn: 'Berlin Germany news economy tech',
    newsQueryKo: '베를린 독일 이슈',
    snsQueryEn: 'Berlin Germany (trending OR startup)',
    snsQueryKo: '베를린 독일 (화제 OR 테크)',
    countryLabelEn: 'Germany',
    countryLabelKo: '독일',
    countryCode: 'DE',
    snsTags: ['berlin', 'germany'],
    hnQuery: 'Berlin OR Germany',
    region: 'EUR',
  },
  {
    id: 'sg-singapore',
    nameEn: 'Singapore',
    nameKo: '싱가포르',
    lat: 1.3521,
    lng: 103.8198,
    timeZone: 'Asia/Singapore',
    placeQuery: 'Singapore',
    nativeQuery: 'Singapore news finance tech',
    newsQueryEn: 'Singapore breaking finance tech news',
    newsQueryKo: '싱가포르 경제 테크',
    snsQueryEn: 'Singapore (trending OR viral)',
    snsQueryKo: '싱가포르 (화제 OR 트렌드)',
    countryLabelEn: 'Singapore',
    countryLabelKo: '싱가포르',
    countryCode: 'SG',
    snsTags: ['singapore'],
    hnQuery: 'Singapore',
    region: 'APAC',
  },
  {
    id: 'tw-taipei',
    nameEn: 'Taipei',
    nameKo: '타이베이',
    lat: 25.033,
    lng: 121.5654,
    timeZone: 'Asia/Taipei',
    placeQuery: 'Taipei, Taiwan',
    nativeQuery: '台北 台灣 新聞',
    newsQueryEn: 'Taipei Taiwan semiconductor tech news',
    newsQueryKo: '타이베이 대만 반도체 이슈',
    snsQueryEn: 'Taiwan Taipei semiconductor AI',
    snsQueryKo: '대만 타이베이 (반도체 OR 화제)',
    countryLabelEn: 'Taiwan',
    countryLabelKo: '대만',
    countryCode: 'TW',
    snsTags: ['taipei', 'taiwan'],
    hnQuery: 'Taiwan OR TSMC',
    region: 'APAC',
  },
  {
    id: 'au-sydney',
    nameEn: 'Sydney',
    nameKo: '시드니',
    lat: -33.8688,
    lng: 151.2093,
    timeZone: 'Australia/Sydney',
    placeQuery: 'Sydney, Australia',
    nativeQuery: 'Sydney Australia news',
    newsQueryEn: 'Sydney Australia breaking news',
    newsQueryKo: '시드니 호주 이슈',
    snsQueryEn: 'Sydney Australia (trending OR viral)',
    snsQueryKo: '시드니 호주 (화제 OR SNS)',
    countryLabelEn: 'Australia',
    countryLabelKo: '호주',
    countryCode: 'AU',
    snsTags: ['sydney', 'australia'],
    hnQuery: 'Sydney OR Australia',
    region: 'APAC',
  },
  {
    id: 'in-mumbai',
    nameEn: 'Mumbai',
    nameKo: '뭄바이',
    lat: 19.076,
    lng: 72.8777,
    timeZone: 'Asia/Kolkata',
    placeQuery: 'Mumbai, India',
    nativeQuery: 'Mumbai India news',
    newsQueryEn: 'Mumbai India breaking market tech',
    newsQueryKo: '뭄바이 인도 경제 이슈',
    snsQueryEn: 'Mumbai India (trending OR viral)',
    snsQueryKo: '뭄바이 인도 (화제 OR 트렌드)',
    countryLabelEn: 'India',
    countryLabelKo: '인도',
    countryCode: 'IN',
    snsTags: ['mumbai', 'india'],
    hnQuery: 'India OR Mumbai',
    region: 'APAC',
  },
  {
    id: 'ca-toronto',
    nameEn: 'Toronto',
    nameKo: '토론토',
    lat: 43.6532,
    lng: -79.3832,
    timeZone: 'America/Toronto',
    placeQuery: 'Toronto, Canada',
    nativeQuery: 'Toronto Canada news',
    newsQueryEn: 'Toronto Canada breaking news',
    newsQueryKo: '토론토 캐나다 이슈',
    snsQueryEn: 'Toronto Canada trending',
    snsQueryKo: '토론토 캐나다 화제',
    countryLabelEn: 'Canada',
    countryLabelKo: '캐나다',
    countryCode: 'CA',
    snsTags: ['toronto', 'canada'],
    hnQuery: 'Toronto OR Canada',
    region: 'AMER_N',
  },
  {
    id: 'br-saopaulo',
    nameEn: 'São Paulo',
    nameKo: '상파울루',
    lat: -23.5505,
    lng: -46.6333,
    timeZone: 'America/Sao_Paulo',
    placeQuery: 'Sao Paulo, Brazil',
    nativeQuery: 'São Paulo Brasil notícias',
    newsQueryEn: 'Sao Paulo Brazil news economy',
    newsQueryKo: '상파울루 브라질 이슈',
    snsQueryEn: 'Brazil Sao Paulo trending',
    snsQueryKo: '브라질 상파울루 화제',
    countryLabelEn: 'Brazil',
    countryLabelKo: '브라질',
    countryCode: 'BR',
    snsTags: ['brazil', 'saopaulo'],
    hnQuery: 'Brazil',
    region: 'AMER_S',
  },
  {
    id: 'mx-mexicocity',
    nameEn: 'Mexico City',
    nameKo: '멕시코시티',
    lat: 19.4326,
    lng: -99.1332,
    timeZone: 'America/Mexico_City',
    placeQuery: 'Mexico City, Mexico',
    nativeQuery: 'Ciudad de México noticias',
    newsQueryEn: 'Mexico City breaking news',
    newsQueryKo: '멕시코시티 멕시코 이슈',
    snsQueryEn: 'Mexico City trending culture',
    snsQueryKo: '멕시코시티 화제',
    countryLabelEn: 'Mexico',
    countryLabelKo: '멕시코',
    countryCode: 'MX',
    snsTags: ['mexico', 'cdmx'],
    hnQuery: 'Mexico',
    region: 'AMER_S',
  },
  {
    id: 'es-madrid',
    nameEn: 'Madrid',
    nameKo: '마드리드',
    lat: 40.4168,
    lng: -3.7038,
    timeZone: 'Europe/Madrid',
    placeQuery: 'Madrid, Spain',
    nativeQuery: 'Madrid España noticias',
    newsQueryEn: 'Madrid Spain breaking news',
    newsQueryKo: '마드리드 스페인 이슈',
    snsQueryEn: 'Madrid Spain trending',
    snsQueryKo: '마드리드 스페인 화제',
    countryLabelEn: 'Spain',
    countryLabelKo: '스페인',
    countryCode: 'ES',
    snsTags: ['madrid', 'spain'],
    hnQuery: 'Madrid OR Spain',
    region: 'EUR',
  },
  {
    id: 'ae-dubai',
    nameEn: 'Dubai',
    nameKo: '두바이',
    lat: 25.2048,
    lng: 55.2708,
    timeZone: 'Asia/Dubai',
    placeQuery: 'Dubai, United Arab Emirates',
    nativeQuery: 'دبي الإمارات أخبار',
    newsQueryEn: 'Dubai UAE business tech news',
    newsQueryKo: '두바이 UAE 경제 이슈',
    snsQueryEn: 'Dubai UAE trending',
    snsQueryKo: '두바이 화제 트렌드',
    countryLabelEn: 'UAE',
    countryLabelKo: '아랍에미리트',
    countryCode: 'AE',
    snsTags: ['dubai', 'uae'],
    hnQuery: 'Dubai OR UAE',
    region: 'MEA',
  },
  {
    id: 'tr-istanbul',
    nameEn: 'Istanbul',
    nameKo: '이스탄불',
    lat: 41.0082,
    lng: 28.9784,
    timeZone: 'Europe/Istanbul',
    placeQuery: 'Istanbul, Turkiye',
    nativeQuery: 'İstanbul Türkiye haber',
    newsQueryEn: 'Istanbul Turkey news',
    newsQueryKo: '이스탄불 튀르키예 이슈',
    snsQueryEn: 'Istanbul Turkiye trending',
    snsQueryKo: '이스탄불 튀르키예 화제',
    countryLabelEn: 'Turkiye',
    countryLabelKo: '튀르키예',
    countryCode: 'TR',
    snsTags: ['istanbul', 'turkiye'],
    hnQuery: 'Istanbul OR Turkey',
    region: 'MEA',
  },
  {
    id: 'za-johannesburg',
    nameEn: 'Johannesburg',
    nameKo: '요하네스버그',
    lat: -26.2041,
    lng: 28.0473,
    timeZone: 'Africa/Johannesburg',
    placeQuery: 'Johannesburg, South Africa',
    nativeQuery: 'Johannesburg South Africa news',
    newsQueryEn: 'Johannesburg South Africa breaking news',
    newsQueryKo: '요하네스버그 남아공 이슈',
    snsQueryEn: 'South Africa Johannesburg trending',
    snsQueryKo: '남아공 요하네스버그 화제',
    countryLabelEn: 'South Africa',
    countryLabelKo: '남아프리카공화국',
    countryCode: 'ZA',
    snsTags: ['southafrica', 'johannesburg'],
    hnQuery: '"South Africa"',
    region: 'MEA',
  },
];

const KO_SHORT_QUERY_ALIASES = {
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
  대한민국: 'Seoul',
  미국: 'New York',
  일본: 'Tokyo',
  오사카: 'Osaka',
  교토: 'Kyoto',
  후쿠오카: 'Fukuoka',
  중국: 'Beijing',
  베이징: 'Beijing',
  상하이: 'Shanghai',
  홍콩: 'Hong Kong',
  대만: 'Taipei',
  영국: 'London',
  런던: 'London',
  프랑스: 'Paris',
  파리: 'Paris',
  독일: 'Berlin',
  스페인: 'Madrid',
  이탈리아: 'Rome',
  로마: 'Rome',
  호주: 'Sydney',
  캐나다: 'Toronto',
  인도: 'Mumbai',
  브라질: 'Sao Paulo',
  멕시코: 'Mexico City',
  싱가포르: 'Singapore',
  두바이: 'Dubai',
  뉴욕: 'New York',
};

const placeCache = new Map();
const rawHubTopicCache = new Map();
const hubTopicCache = new Map();
const countryTrendsCache = new Map();
const weatherCache = new Map();
const translationCache = new Map();
let globalMastodonCache = { ts: 0, tags: [] };
const globalPulseSnapshots = new Map(); // keyed by lang ('en' | 'ko')

function normLang(raw) {
  return raw === 'ko' ? 'ko' : 'en';
}

function decodeEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .trim();
}

function stripHtml(html = '') {
  return decodeEntities(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeEntities(m[1]) : '';
}

function classifyTopicCategory(text = '', sourceType = 'NEWS') {
  const t = text.toLowerCase();
  if (
    /ai|반도체|테크|기술|스타트업|인공지능|칩|로봇|우주|사이버|tech|chip|openai|gemini|software|crypto|quantum|data|cloud|apple|google|nvidia/i.test(
      t
    )
  ) {
    return 'TECH';
  }
  if (
    /경제|증시|금리|환율|무역|관세|투자|부동산|시장|주가|은행|economy|market|stock|trade|tariff|inflation|finance|bank|fed|gdp/i.test(
      t
    )
  ) {
    return 'ECONOMY';
  }
  if (
    /문화|영화|음악|스포츠|축구|야구|올림픽|콘서트|공연|축제|여행|게임|k-pop|sport|football|music|film|festival|award|fashion|nba|nfl/i.test(
      t
    )
  ) {
    return 'CULTURE';
  }
  if (sourceType === 'SNS' || /sns|바이럴|화제|커뮤니티|밈|트렌드|해시태그|viral|trending|meme|social/i.test(t)) {
    return 'SNS';
  }
  return 'BREAKING';
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'before',
  'about', 'amid', 'says', 'new', 'news', 'what', 'when', 'where', 'how', 'why', 'more',
  'will', 'have', 'has', 'are', 'was', 'were', 'been', 'their', 'they', 'them', 'than',
  'city', 'york', 'south', 'korea', 'united', 'states', 'kingdom', 'africa', 'arab',
  'live', 'today', 'year', '2026', 'report', 'update', 'breaking', 'first', 'could',
  'in', 'of', 'to', 'on', 'at', 'by', 'vs', 'is', 'it', 'as', 'or', 'an', 'be', 'up', 'no',
  'de', 'la', 'el', 'en', 'del', 'los', 'las', 'un', 'una', 'por', 'con', 'para', 'que',
  'da', 'do', 'dos', 'das', 'em', 'du', 'des', 'le', 'les', 'et', 'sur', 'aux', 'der', 'die', 'das', 'und',
  '한국', '대한민국', '서울', '부산', '일본', '도쿄', '미국', '뉴욕', '영국', '런던', '프랑스', '파리',
  '독일', '베를린', '관련', '대한', '통해', '위해', '이번', '오늘', '내일', '기자', '뉴스', '속보',
  '보도', '발표', '현지', '세계', '글로벌', '최근', '이후', '논란', '이슈', '화제', '종합', '단독',
]);

function extractKeywords(items, ignoreWords = []) {
  const ignore = new Set([
    ...STOPWORDS,
    ...ignoreWords.flatMap((w) => String(w).toLowerCase().split(/\s+/)),
  ]);
  const counts = new Map();
  for (const item of items) {
    const raw = `${item.keyword || ''} ${item.title || ''} ${(item.tags || []).join(' ')}`;
    const tokens = raw.match(/[가-힣A-Za-z0-9]{2,18}/g) || [];
    for (const tok of tokens) {
      const key = tok.toLowerCase();
      const isKoreanOrUpper = /[가-힣]/.test(tok) || /^[A-Z0-9]{2,}$/.test(tok);
      if ((!isKoreanOrUpper && tok.length < 3) || /^\d+$/.test(tok) || ignore.has(key)) continue;
      const weight = item.sourceType === 'TREND' ? 3.4 : item.sourceType === 'SNS' ? 2.1 : 1.5;
      const prev = counts.get(key);
      counts.set(key, {
        label: prev ? prev.label : tok,
        score: (prev?.score || 0) + weight,
      });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.label);
}

function makeShortTrendLabel(leadHeadline = '', keywords = [], trendKeyword = '') {
  if (trendKeyword && trendKeyword.length <= 26) {
    return trendKeyword;
  }
  const cleaned = leadHeadline
    .replace(/^\[[^\]]+\]\s*/, '')
    .replace(/[“”"']/g, '')
    .split(/\s[-–—|·]\s/)[0]
    .trim();
  if (cleaned.length <= 32) return cleaned;
  const words = cleaned.split(/\s+/);
  if (words.length >= 3) {
    let acc = '';
    for (const w of words) {
      if ((acc + ' ' + w).trim().length > 30) break;
      acc = (acc + ' ' + w).trim();
    }
    if (acc.length >= 10) return `${acc}…`;
  }
  return keywords[0] ? `#${keywords[0]}` : `${cleaned.slice(0, 28)}…`;
}

async function fetchGoogleNewsRss(url, limit = 6, defaultSourceType = 'NEWS', lang = 'en') {
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.1' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const results = [];
    for (const block of itemBlocks.slice(0, limit)) {
      const rawTitle = extractXmlTag(block, 'title');
      const source = extractXmlTag(block, 'source') || 'News';
      const link = extractXmlTag(block, 'link');
      const pubDate = extractXmlTag(block, 'pubDate');
      const cleanTitle =
        source && rawTitle.endsWith(` - ${source}`)
          ? rawTitle.slice(0, -` - ${source}`.length).trim()
          : rawTitle;
      if (!cleanTitle) continue;
      const ts = pubDate ? Date.parse(pubDate) : Date.now();
      results.push({
        id: `gn-${Buffer.from(link || cleanTitle).toString('base64url').slice(0, 18)}`,
        title: cleanTitle,
        publisher: source,
        url: link,
        publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString(),
        sourceType: defaultSourceType,
        platform:
          defaultSourceType === 'SNS'
            ? lang === 'ko'
              ? 'SNS 화제'
              : 'Social Buzz'
            : lang === 'ko'
              ? '실시간 뉴스'
              : 'Live News',
        category: classifyTopicCategory(cleanTitle, defaultSourceType),
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchCountryTrends(countryCode) {
  if (!countryCode) return [];
  const cacheKey = String(countryCode).toUpperCase();
  const cached = countryTrendsCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 90 * 1000) return cached.items;

  try {
    const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(cacheKey)}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.5' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const items = [];
    for (const block of blocks.slice(0, 10)) {
      const keyword = extractXmlTag(block, 'title');
      const traffic = extractXmlTag(block, 'ht:approx_traffic') || '';
      const newsTitle = extractXmlTag(block, 'ht:news_item_title');
      const newsUrl = extractXmlTag(block, 'ht:news_item_url') || extractXmlTag(block, 'link');
      const newsSource = extractXmlTag(block, 'ht:news_item_source') || 'Trends';
      const pubDate = extractXmlTag(block, 'pubDate');
      if (!keyword) continue;
      const ts = pubDate ? Date.parse(pubDate) : Date.now();
      const originalTitle = newsTitle ? `${keyword} — ${newsTitle}` : keyword;
      items.push({
        id: `tr-${cacheKey}-${Buffer.from(keyword).toString('base64url').slice(0, 14)}`,
        title: originalTitle,
        originalTitle,
        keyword,
        traffic,
        publisher: newsSource,
        url: newsUrl,
        publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString(),
        sourceType: 'TREND',
        platform: traffic ? `Trending (${traffic})` : 'Trending',
        category: classifyTopicCategory(`${keyword} ${newsTitle}`, 'TREND'),
        tags: [keyword],
      });
    }
    countryTrendsCache.set(cacheKey, { ts: Date.now(), items });
    return items;
  } catch {
    return [];
  }
}

async function fetchMastodonTagPosts(tag, limit = 4) {
  const cleanTag = String(tag || '').replace(/[^A-Za-z0-9가-힣_]/g, '').toLowerCase();
  if (!cleanTag) return [];
  try {
    const url = `https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(cleanTag)}?limit=${limit}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.1' },
      signal: AbortSignal.timeout(4200),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!Array.isArray(data)) return [];
    return data
      .map((post) => {
        const text = stripHtml(post.content || '');
        if (!text || text.length < 12) return null;
        const tags = Array.isArray(post.tags) ? post.tags.slice(0, 4).map((t) => t.name) : [cleanTag];
        const engagement =
          (Number(post.reblogs_count) || 0) +
          (Number(post.favourites_count) || 0) +
          (Number(post.replies_count) || 0);
        return {
          id: `masto-${post.id}`,
          title: text.length > 140 ? `${text.slice(0, 138)}…` : text,
          publisher: `@${post.account?.acct || 'social'}`,
          url: post.url || `https://mastodon.social/tags/${cleanTag}`,
          publishedAt: post.created_at || new Date().toISOString(),
          sourceType: 'SNS',
          platform: 'Mastodon',
          category: 'SNS',
          engagement,
          tags,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchHackerNewsLive(query, limit = 3, lang = 'en') {
  if (!query) return [];
  try {
    const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.1' },
      signal: AbortSignal.timeout(4000),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data?.hits || [])
      .filter((h) => h?.title)
      .map((h) => ({
        id: `hn-${h.objectID}`,
        title: h.title,
        publisher:
          lang === 'ko'
            ? `HN @${h.author || 'community'} · 댓글 ${h.num_comments || 0}`
            : `HN @${h.author || 'community'} · ${h.num_comments || 0} comments`,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        publishedAt: h.created_at || new Date().toISOString(),
        sourceType: 'SNS',
        platform: 'Hacker News',
        category: classifyTopicCategory(h.title, 'SNS'),
        engagement: (Number(h.points) || 0) + (Number(h.num_comments) || 0),
      }));
  } catch {
    return [];
  }
}

async function fetchGlobalMastodonTrends() {
  if (Date.now() - globalMastodonCache.ts < 90 * 1000 && globalMastodonCache.tags.length > 0) {
    return globalMastodonCache;
  }
  try {
    const resp = await fetch('https://mastodon.social/api/v1/trends/tags?limit=10', {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.1' },
      signal: AbortSignal.timeout(4200),
    });
    if (!resp.ok) return globalMastodonCache;
    const rawTags = await resp.json();
    const tags = Array.isArray(rawTags)
      ? rawTags.map((t) => {
          const uses = Array.isArray(t.history)
            ? t.history.slice(0, 2).reduce((sum, h) => sum + (Number(h.uses) || 0), 0)
            : 0;
          return { name: t.name, url: t.url, uses };
        })
      : [];
    globalMastodonCache = { ts: Date.now(), tags };
    return globalMastodonCache;
  } catch {
    return globalMastodonCache;
  }
}

function buildOsmMapUri(lat, lng) {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(4)}&mlon=${lng.toFixed(4)}#map=11/${lat.toFixed(4)}/${lng.toFixed(4)}`;
}

function hubMetaToPlace(meta, lang = 'en') {
  const name = lang === 'ko' ? meta.nameKo : meta.nameEn;
  const countryName = lang === 'ko' ? meta.countryLabelKo : meta.countryLabelEn;
  return {
    placeId: meta.id,
    name,
    formattedAddress: `${name}, ${countryName}`,
    position: { lat: meta.lat, lng: meta.lng },
    viewport: null,
    mapUri: buildOsmMapUri(meta.lat, meta.lng),
    countryCode: meta.countryCode,
    countryName,
    timeZone: meta.timeZone,
  };
}

function mapWmoWeatherCode(code, lang = 'en') {
  const c = Number(code);
  const ko = lang === 'ko';
  if (c === 0) return ko ? '맑음' : 'Clear';
  if (c === 1 || c === 2) return ko ? '구름 조금' : 'Partly cloudy';
  if (c === 3) return ko ? '흐림' : 'Overcast';
  if (c === 45 || c === 48) return ko ? '안개' : 'Fog';
  if (c >= 51 && c <= 57) return ko ? '이슬비' : 'Drizzle';
  if (c >= 61 && c <= 67) return ko ? '비' : 'Rain';
  if (c >= 71 && c <= 77) return ko ? '눈' : 'Snow';
  if (c >= 80 && c <= 82) return ko ? '소나기' : 'Showers';
  if (c >= 85 && c <= 86) return ko ? '눈보라' : 'Snow showers';
  if (c >= 95 && c <= 99) return ko ? '뇌우' : 'Thunderstorm';
  return ko ? '보통' : 'Fair';
}

async function fetchWeatherForCoords(lat, lng, lang = 'en', fallbackTz = null) {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}:${lang}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS) return cached.data;

  try {
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    u.searchParams.set('latitude', String(lat));
    u.searchParams.set('longitude', String(lng));
    u.searchParams.set('current', 'temperature_2m,weather_code,is_day');
    u.searchParams.set('timezone', 'auto');
    const resp = await fetch(u, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) {
      return { timeZoneId: fallbackTz || null, conditionText: '', temperatureC: null, isDaytime: true };
    }
    const raw = await resp.json();
    const cur = raw?.current || {};
    const data = {
      timeZoneId: raw?.timezone || fallbackTz || null,
      conditionText:
        typeof cur.weather_code === 'number' ? mapWmoWeatherCode(cur.weather_code, lang) : '',
      temperatureC:
        typeof cur.temperature_2m === 'number'
          ? Math.round(cur.temperature_2m * 10) / 10
          : null,
      isDaytime: cur.is_day !== 0,
    };
    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return { timeZoneId: fallbackTz || null, conditionText: '', temperatureC: null, isDaytime: true };
  }
}

async function queryOpenMeteoSearch(name, lang, count = 7) {
  try {
    const u = new URL('https://geocoding-api.open-meteo.com/v1/search');
    u.searchParams.set('name', name);
    u.searchParams.set('count', String(count));
    u.searchParams.set('language', lang);
    u.searchParams.set('format', 'json');
    const resp = await fetch(u, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return [];
    const data = await resp.json().catch(() => ({}));
    return Array.isArray(data?.results) ? data.results : [];
  } catch {
    return [];
  }
}

async function searchOpenLocations(rawInput, lang = 'en') {
  const input = String(rawInput || '').trim();
  if (!input) return [];

  const cacheKey = `search:${input.toLowerCase()}:${lang}`;
  const cached = placeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PLACE_CACHE_TTL_MS) {
    return cached.results;
  }

  const lower = input.toLowerCase();
  const predictions = [];
  const seenCoords = new Set();

  const pushUnique = (pred) => {
    const coordKey = `${pred.position.lat.toFixed(1)},${pred.position.lng.toFixed(1)}`;
    if (seenCoords.has(coordKey)) return;
    seenCoords.add(coordKey);
    predictions.push(pred);
  };

  // 1. Instant built-in global hub matches
  for (const meta of GLOBAL_HUB_CATALOG) {
    const fields = [meta.nameEn, meta.nameKo, meta.countryLabelEn, meta.countryLabelKo, meta.countryCode];
    if (fields.some((f) => f && f.toLowerCase().includes(lower))) {
      const mainText = lang === 'ko' ? meta.nameKo : meta.nameEn;
      const countryName = lang === 'ko' ? meta.countryLabelKo : meta.countryLabelEn;
      pushUnique({
        placeId: meta.id,
        mainText,
        secondaryText: countryName,
        fullText: `${mainText}, ${countryName}`,
        position: { lat: meta.lat, lng: meta.lng },
        countryCode: meta.countryCode,
        countryName,
        timeZone: meta.timeZone,
      });
    }
  }

  // 2. Worldwide key-free Open-Meteo Geocoding API (with 2-char Korean alias fallback)
  const effectiveQuery = KO_SHORT_QUERY_ALIASES[input] || input;
  let remote = await queryOpenMeteoSearch(effectiveQuery, lang, 7);
  if (remote.length === 0 && effectiveQuery !== input) {
    remote = await queryOpenMeteoSearch(input, lang, 7);
  }
  if (remote.length === 0 && lang === 'ko') {
    remote = await queryOpenMeteoSearch(effectiveQuery, 'en', 7);
  }

  for (const r of remote) {
    if (typeof r?.latitude !== 'number' || typeof r?.longitude !== 'number') continue;
    const mainText = r.name || effectiveQuery;
    const countryName = r.country || '';
    const secondaryParts = [r.admin1 && r.admin1 !== mainText ? r.admin1 : '', countryName].filter(Boolean);
    pushUnique({
      placeId: `geo-${r.id}`,
      mainText,
      secondaryText: secondaryParts.join(', '),
      fullText: [mainText, countryName].filter(Boolean).join(', '),
      position: { lat: r.latitude, lng: r.longitude },
      countryCode: String(r.country_code || 'US').toUpperCase(),
      countryName,
      timeZone: r.timezone || '',
    });
    if (predictions.length >= 8) break;
  }

  placeCache.set(cacheKey, { ts: Date.now(), results: predictions });
  return predictions;
}

async function resolveOpenPlaceById(placeId, lang = 'en') {
  const numId = String(placeId || '').replace(/^geo-/, '');
  if (!/^\d{1,16}$/.test(numId)) {
    return { error: 'Invalid location identifier.', status: 400 };
  }

  const cacheKey = `geo-id:${numId}:${lang}`;
  const cached = placeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PLACE_CACHE_TTL_MS) {
    return { place: cached.place };
  }

  try {
    const u = new URL('https://geocoding-api.open-meteo.com/v1/get');
    u.searchParams.set('id', numId);
    u.searchParams.set('language', lang);
    const resp = await fetch(u, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) {
      return { error: `Location lookup error (${resp.status})`, status: resp.status };
    }
    const r = await resp.json().catch(() => ({}));
    if (typeof r?.latitude !== 'number' || typeof r?.longitude !== 'number') {
      return { error: 'Selected place not found.', status: 404 };
    }
    const name = r.name || `Location ${numId}`;
    const countryName = r.country || '';
    const place = {
      placeId: `geo-${r.id}`,
      name,
      formattedAddress: [name, r.admin1, countryName].filter(Boolean).join(', '),
      position: { lat: r.latitude, lng: r.longitude },
      viewport: null,
      mapUri: buildOsmMapUri(r.latitude, r.longitude),
      countryCode: String(r.country_code || 'US').toUpperCase(),
      countryName,
      timeZone: r.timezone || null,
    };
    placeCache.set(cacheKey, { ts: Date.now(), place });
    return { place };
  } catch {
    return { error: 'Failed to reach Open-Meteo Geocoding API.', status: 502 };
  }
}

function normalizeCompareText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function normalizeSourceLangCode(rawCode = '', fallback = 'en') {
  const clean = String(rawCode || fallback || 'en')
    .trim()
    .toLowerCase();
  if (!clean || clean === 'auto') {
    const fb = String(fallback || 'en').toLowerCase();
    return fb === 'auto' ? 'EN' : fb.split('-')[0].toUpperCase();
  }
  if (clean.startsWith('zh')) return 'ZH';
  return clean.split('-')[0].toUpperCase();
}

async function translateTextCached(text, targetLang = 'en', hintLang = 'auto') {
  const input = String(text || '').trim();
  const tl = targetLang === 'ko' ? 'ko' : 'en';
  if (!input) {
    return { translated: '', sourceLang: normalizeSourceLangCode(hintLang, tl), isTranslated: false };
  }

  // Fast-path when already clearly in target language (avoids unnecessary network round-trip)
  if (tl === 'ko' && /[가-힣]/.test(input) && !/[ぁ-んァ-ヶ\u4e00-\u9fff]/.test(input)) {
    return { translated: input, sourceLang: 'KO', isTranslated: false };
  }
  if (
    tl === 'en' &&
    hintLang === 'en' &&
    /^[\x00-\x7F\u2010-\u2027\u2018-\u201F—–…·]+$/.test(input)
  ) {
    return { translated: input, sourceLang: 'EN', isTranslated: false };
  }

  const cacheKey = `${tl}:${input}`;
  const cached = translationCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TRANSLATION_CACHE_TTL_MS) {
    return cached.value;
  }

  try {
    const u = new URL('https://translate.googleapis.com/translate_a/single');
    u.searchParams.set('client', 'gtx');
    u.searchParams.set('sl', 'auto');
    u.searchParams.set('tl', tl);
    u.searchParams.set('dt', 't');
    u.searchParams.set('q', input);

    const resp = await fetch(u, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.5' },
      signal: AbortSignal.timeout(3800),
    });
    if (!resp.ok) {
      return {
        translated: input,
        sourceLang: normalizeSourceLangCode(hintLang, tl),
        isTranslated: false,
      };
    }

    const data = await resp.json().catch(() => null);
    const translated =
      Array.isArray(data?.[0])
        ? data[0]
            .map((seg) => (Array.isArray(seg) ? seg[0] || '' : ''))
            .join('')
            .trim() || input
        : input;

    const detectedRaw = typeof data?.[2] === 'string' ? data[2] : hintLang;
    const sourceLang = normalizeSourceLangCode(detectedRaw, hintLang === 'auto' ? tl : hintLang);
    const isSameLang = sourceLang.toLowerCase() === tl;
    const isTranslated =
      !isSameLang &&
      normalizeCompareText(translated) !== normalizeCompareText(input) &&
      translated.length > 0;

    const value = { translated, sourceLang, isTranslated };
    if (translationCache.size > 3000) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(cacheKey, { ts: Date.now(), value });
    return value;
  } catch {
    return {
      translated: input,
      sourceLang: normalizeSourceLangCode(hintLang, tl),
      isTranslated: false,
    };
  }
}

function localizePlatform(item, lang = 'en') {
  if (item.sourceType === 'TREND') {
    const t = item.traffic || (lang === 'ko' ? '급상승' : 'Surging');
    return lang === 'ko' ? `급상승 (${t})` : `Trending (${t})`;
  }
  if (item.sourceType === 'SNS') {
    if (item.platform === 'Mastodon' || item.platform === 'Hacker News') return item.platform;
    return lang === 'ko' ? 'SNS 화제' : 'Social Buzz';
  }
  return lang === 'ko' ? '실시간 뉴스' : 'Live News';
}

function buildRankedTop10Raw(trends, primaryNews, snsCombined) {
  const interleaved = [
    trends[0],
    primaryNews[0],
    trends[1],
    primaryNews[1],
    snsCombined[0],
    trends[2],
    primaryNews[2],
    trends[3],
    primaryNews[3],
    snsCombined[1],
    ...trends.slice(4),
    ...primaryNews.slice(4),
    ...snsCombined.slice(2),
  ].filter(Boolean);

  const ranked = [];
  const seenKeys = new Set();

  for (const item of interleaved) {
    const orig = String(item.originalTitle || item.title || '').trim();
    if (!orig) continue;
    const dedupeKey = normalizeCompareText(item.keyword || orig).slice(0, 32);
    if (!dedupeKey || seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    ranked.push({
      ...item,
      originalTitle: orig,
    });
    if (ranked.length >= 10) break;
  }

  return ranked;
}

async function collectRawTopicsForHub(meta, place) {
  const cached = rawHubTopicCache.get(meta.id);
  if (cached && Date.now() - cached.ts < RAW_TOPIC_CACHE_TTL_MS) {
    return cached.data;
  }

  const edition = getLocalNewsEdition(meta.countryCode);
  const localQuery = meta.nativeQuery || meta.newsQueryEn || place.name;
  const searchNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(localQuery)}&hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;
  const nationalTopUrl = `https://news.google.com/rss?hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;

  const [initialNews, trends, mastoPosts, hnPosts] = await Promise.all([
    fetchGoogleNewsRss(meta.isCountryLevel ? nationalTopUrl : searchNewsUrl, 12, 'NEWS', 'en'),
    fetchCountryTrends(meta.countryCode),
    fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, 5),
    fetchHackerNewsLive(meta.hnQuery || place.name, 4, 'en'),
  ]);

  let primaryNews = initialNews;
  if (meta.isCountryLevel && primaryNews.length === 0) {
    primaryNews = await fetchGoogleNewsRss(searchNewsUrl, 12, 'NEWS', 'en');
  } else if (!meta.isCountryLevel && meta.region === 'CUSTOM' && primaryNews.length < 3) {
    const nationalFallback = await fetchGoogleNewsRss(nationalTopUrl, 10, 'NEWS', 'en');
    const seen = new Set(primaryNews.map((n) => normalizeCompareText(n.title)));
    for (const item of nationalFallback) {
      const k = normalizeCompareText(item.title);
      if (k && !seen.has(k)) {
        seen.add(k);
        primaryNews.push(item);
      }
      if (primaryNews.length >= 12) break;
    }
  }

  const snsCombined = [...mastoPosts, ...hnPosts].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );

  const rankedRaw = buildRankedTop10Raw(trends, primaryNews, snsCombined);

  const keywords = extractKeywords(
    [...trends, ...primaryNews, ...snsCombined],
    [place.name, meta.countryLabelEn, meta.countryLabelKo, ...(meta.snsTags || [])]
  );

  const recentCount = rankedRaw.filter(
    (item) => Date.now() - Date.parse(item.publishedAt) < 12 * 3600 * 1000
  ).length;
  const maxTraffic = trends.reduce((acc, t) => {
    const num = parseInt(String(t.traffic || '').replace(/[^0-9]/g, ''), 10) || 0;
    return Math.max(acc, num);
  }, 0);
  const trafficBonus = maxTraffic >= 100000 ? 22 : maxTraffic >= 20000 ? 15 : maxTraffic >= 5000 ? 9 : 4;
  const buzzScore = Math.min(
    99,
    Math.max(
      45,
      Math.round(38 + primaryNews.length * 2.2 + snsCombined.length * 2.8 + recentCount * 2.2 + trafficBonus)
    )
  );

  const catTally = {};
  for (const item of rankedRaw.slice(0, 6)) {
    catTally[item.category] = (catTally[item.category] || 0) + 1;
  }
  const dominantCategory =
    rankedRaw[0]?.category ||
    Object.entries(catTally).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    'BREAKING';

  const data = {
    edition,
    primaryNews,
    trends,
    snsCombined,
    rankedRaw,
    keywords,
    buzzScore,
    dominantCategory,
  };
  rawHubTopicCache.set(meta.id, { ts: Date.now(), data });
  return data;
}

async function formatRankedTopicItem(item, rank, lang, langHint, hubId) {
  const originalTitle = String(item.originalTitle || item.title || '').trim();
  const tr = await translateTextCached(originalTitle, lang, langHint);
  const rawId = String(item.id || `rank-${rank}`);
  return {
    ...item,
    id: rawId.startsWith(`${hubId}::`) ? rawId : `${hubId}::${rawId}`,
    rank,
    title: tr.translated,
    originalTitle,
    translatedTitle: tr.translated,
    sourceLang: tr.sourceLang,
    isTranslated: tr.isTranslated,
    platform: localizePlatform(item, lang),
  };
}

async function collectTopicsForHub(meta, place, lang = 'en', deep = false) {
  const cacheKey = `${meta.id}:${lang}:${deep ? 'deep' : 'summary'}`;
  const cached = hubTopicCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
    return cached.data;
  }

  const raw = await collectRawTopicsForHub(meta, place);
  const { edition, primaryNews, trends, snsCombined, rankedRaw, keywords, buzzScore, dominantCategory } = raw;

  const firstRaw = rankedRaw[0] || {
    id: `${meta.id}-fallback-1`,
    title: lang === 'ko' ? `${place.name} 실시간 트렌드` : `Live updates in ${place.name}`,
    originalTitle: `${place.name} live updates`,
    publisher: 'PULSE 3D',
    url: place.mapUri || 'https://github.com/MinaryHub/global-topic-pulse-3d',
    publishedAt: new Date().toISOString(),
    sourceType: 'NEWS',
    platform: 'Live News',
    category: dominantCategory,
  };

  const origShort = makeShortTrendLabel(firstRaw.originalTitle, keywords, firstRaw.keyword || '');
  const [shortTr, fullTr] = await Promise.all([
    translateTextCached(origShort, lang, edition.langHint),
    origShort === firstRaw.originalTitle
      ? translateTextCached(origShort, lang, edition.langHint)
      : translateTextCached(firstRaw.originalTitle, lang, edition.langHint),
  ]);

  const scopedFirstId = String(firstRaw.id || 'rank-1').startsWith(`${meta.id}::`)
    ? String(firstRaw.id)
    : `${meta.id}::${firstRaw.id || 'rank-1'}`;

  const topTopic = {
    rank: 1,
    id: scopedFirstId,
    originalLabel: origShort,
    translatedLabel: makeShortTrendLabel(shortTr.translated, [], ''),
    originalTitle: firstRaw.originalTitle,
    translatedTitle: fullTr.translated,
    sourceLang: normalizeSourceLangCode(
      fullTr.sourceLang || shortTr.sourceLang,
      edition.langHint
    ),
    isTranslated: Boolean(shortTr.isTranslated || fullTr.isTranslated),
    category: firstRaw.category || dominantCategory,
    sourceType: firstRaw.sourceType,
    platform: localizePlatform(firstRaw, lang),
    publisher: firstRaw.publisher,
    url: firstRaw.url,
    publishedAt: firstRaw.publishedAt,
  };

  const firstItem = {
    ...firstRaw,
    id: scopedFirstId,
    rank: 1,
    title: topTopic.translatedTitle,
    originalTitle: topTopic.originalTitle,
    translatedTitle: topTopic.translatedTitle,
    sourceLang: topTopic.sourceLang,
    isTranslated: topTopic.isTranslated,
    platform: topTopic.platform,
  };

  let topTopics = [firstItem];
  if (deep && rankedRaw.length > 1) {
    const restTranslated = await mapWithConcurrency(
      rankedRaw.slice(1, 10),
      6,
      (item, i) => formatRankedTopicItem(item, i + 2, lang, edition.langHint, meta.id)
    );
    topTopics = [firstItem, ...restTranslated];
  }

  const result = {
    buzzScore,
    dominantCategory: topTopic.category || dominantCategory,
    leadHeadline: topTopic.translatedTitle,
    topTrendTitle: topTopic.translatedLabel,
    topTopic,
    topTopics,
    keywords,
    counts: {
      news: primaryNews.length,
      sns: snsCombined.length,
      trends: trends.length,
      total: primaryNews.length + snsCombined.length + trends.length,
    },
    previewTopics: topTopics.slice(0, 5),
    ...(deep
      ? {
          news: topTopics.filter((t) => t.sourceType === 'NEWS'),
          sns: topTopics.filter((t) => t.sourceType === 'SNS'),
          trends: topTopics.filter((t) => t.sourceType === 'TREND'),
        }
      : {}),
  };

  hubTopicCache.set(cacheKey, { ts: Date.now(), data: result });
  return result;
}

function buildResonanceArcs(hubs) {
  const arcs = [];
  const seenPairs = new Set();
  for (let i = 0; i < hubs.length; i++) {
    for (let j = i + 1; j < hubs.length; j++) {
      const a = hubs[i];
      const b = hubs[j];
      const setA = new Set((a.keywords || []).map((k) => k.toLowerCase()));
      const shared = (b.keywords || []).find((k) => setA.has(k.toLowerCase()));
      const highBuzzSameCategory =
        !shared &&
        a.dominantCategory === b.dominantCategory &&
        a.buzzScore >= 80 &&
        b.buzzScore >= 80 &&
        a.region !== b.region;

      if (shared || highBuzzSameCategory) {
        const pairKey = `${a.id}::${b.id}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        arcs.push({
          id: pairKey,
          fromId: a.id,
          toId: b.id,
          fromName: a.name,
          toName: b.name,
          from: a.position,
          to: b.position,
          topic: shared ? `#${shared}` : a.dominantCategory,
          category: a.dominantCategory,
        });
      }
      if (arcs.length >= 14) return arcs;
    }
  }
  return arcs;
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

// 0. App Version & Release Changelog Metadata
app.get('/api/version', (_req, res) => {
  res.json({
    name: pkg.name || 'global-topic-pulse-3d',
    version: APP_VERSION,
    releases: RELEASE_HISTORY,
  });
});

// 1. Global Pulse Snapshot (English default, bilingual EN/KO via ?lang=en|ko)
app.get('/api/topics/pulse', async (req, res) => {
  const lang = normLang(req.query.lang);
  const forceRefresh = req.query.refresh === '1';

  const existingSnap = globalPulseSnapshots.get(lang);
  if (!forceRefresh && existingSnap?.payload && Date.now() - existingSnap.ts < TOPIC_CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
    return res.json(existingSnap.payload);
  }

  const [resolvedHubs, globalMastodon] = await Promise.all([
    mapWithConcurrency(GLOBAL_HUB_CATALOG, 6, async (meta) => {
      const place = hubMetaToPlace(meta, lang);
      const topicBundle = await collectTopicsForHub(meta, place, lang, false);
      return {
        id: meta.id,
        placeId: place.placeId,
        name: place.name,
        countryName: place.countryName,
        countryCode: place.countryCode,
        formattedAddress: place.formattedAddress,
        mapUri: place.mapUri,
        position: place.position,
        viewport: place.viewport,
        region: meta.region,
        ...topicBundle,
      };
    }),
    fetchGlobalMastodonTrends(),
  ]);

  const hubs = resolvedHubs
    .filter(Boolean)
    .sort((a, b) => b.buzzScore - a.buzzScore)
    .map((h, idx) => ({ ...h, rank: idx + 1 }));

  const arcs = buildResonanceArcs(hubs);

  const payload = {
    version: APP_VERSION,
    lang,
    updatedAt: new Date().toISOString(),
    hubs,
    arcs,
    globalSnsTags: globalMastodon.tags,
  };

  if (hubs.length > 0) {
    globalPulseSnapshots.set(lang, { ts: Date.now(), payload });
    if (!forceRefresh) {
      res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
    }
  }

  return res.json(payload);
});

// 2. Deep Real-Time Briefing for Selected Map Marker or Custom Searched Location (Stateless)
app.get('/api/topics/location', async (req, res) => {
  const lang = normLang(req.query.lang);
  const hubId = typeof req.query.hubId === 'string' ? req.query.hubId.trim() : '';
  const placeId = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';

  const rawLat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  const rawLng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
  const rawName = typeof req.query.name === 'string' ? req.query.name.trim() : '';
  const inferredCountryCc = placeId.startsWith('country-')
    ? placeId.slice('country-'.length).trim().toUpperCase()
    : '';
  const rawCc =
    (typeof req.query.cc === 'string' ? req.query.cc.trim().toUpperCase() : '') ||
    (/^[A-Z]{2}$/.test(inferredCountryCc) ? inferredCountryCc : '');
  const rawCountry = typeof req.query.country === 'string' ? req.query.country.trim() : '';
  const rawTz = typeof req.query.tz === 'string' ? req.query.tz.trim() : '';

  let meta =
    GLOBAL_HUB_CATALOG.find((h) => h.id === hubId || (placeId && h.id === placeId)) || null;
  let place = null;

  if (meta) {
    place = hubMetaToPlace(meta, lang);
  } else if (Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180) {
    const cc = /^[A-Z]{2}$/.test(rawCc) ? rawCc : 'US';
    let localizedCountry = rawCountry || cc;
    try {
      const dn = new Intl.DisplayNames([lang === 'ko' ? 'ko' : 'en'], { type: 'region' });
      const loc = dn.of(cc);
      if (loc && loc !== cc) localizedCountry = loc;
    } catch {
      // Keep fallback
    }
    const isCountryPid = placeId.startsWith('country-');
    const safeName = isCountryPid
      ? localizedCountry
      : rawName || `${rawLat.toFixed(2)}, ${rawLng.toFixed(2)}`;
    const countryName = isCountryPid ? localizedCountry : rawCountry || localizedCountry;
    const safePlaceId = placeId || `custom-${rawLat.toFixed(3)}_${rawLng.toFixed(3)}`;
    place = {
      placeId: safePlaceId,
      name: safeName,
      formattedAddress:
        countryName && normalizeCompareText(safeName) !== normalizeCompareText(countryName)
          ? `${safeName}, ${countryName}`
          : safeName,
      position: { lat: rawLat, lng: rawLng },
      viewport: null,
      mapUri: buildOsmMapUri(rawLat, rawLng),
      countryCode: cc,
      countryName,
      timeZone: rawTz || null,
    };
  } else if (placeId && placeId.startsWith('geo-')) {
    const resolved = await resolveOpenPlaceById(placeId, lang);
    if (!resolved.place) {
      return res.status(resolved.status || 404).json({ error: resolved.error || 'Location not found.' });
    }
    place = resolved.place;
  } else {
    return res.status(400).json({ error: 'hubId, placeId, or lat/lng query parameters are required.' });
  }

  if (!meta) {
    const cc = (place.countryCode || 'US').toUpperCase();
    const countryNameEn = getEnglishCountryName(cc, place.countryName || cc);
    const isCountryLevel =
      place.placeId.startsWith('country-') ||
      normalizeCompareText(place.name) === normalizeCompareText(place.countryName) ||
      normalizeCompareText(place.name) === normalizeCompareText(countryNameEn);

    let nameEn = place.name;
    if (place.placeId.startsWith('geo-') && cc !== 'KR' && /[가-힣]/.test(place.name)) {
      const enResolved = await resolveOpenPlaceById(place.placeId, 'en');
      if (enResolved?.place?.name) {
        nameEn = enResolved.place.name;
      }
    }

    const queryTarget = isCountryLevel
      ? cc === 'KR'
        ? place.name || countryNameEn
        : countryNameEn
      : cc === 'KR'
        ? place.name
        : /[가-힣]/.test(nameEn)
          ? countryNameEn
          : nameEn;

    const cleanTag =
      queryTarget.replace(/[^A-Za-z0-9가-힣_]/g, '').toLowerCase() || cc.toLowerCase();
    const nativeQuery =
      cc === 'KR'
        ? `${place.name} 뉴스`.trim()
        : `${queryTarget}${!isCountryLevel && countryNameEn && queryTarget.toLowerCase() !== countryNameEn.toLowerCase() ? ` ${countryNameEn}` : ''} news`.trim();

    meta = {
      id: `custom-${cc.toLowerCase()}-${place.placeId}`,
      isCountryLevel,
      placeQuery: place.formattedAddress || place.name,
      nativeQuery,
      newsQueryEn: nativeQuery,
      newsQueryKo: `${place.name} ${place.countryName || ''}`.trim(),
      snsQueryEn: `${queryTarget} (viral OR trending OR social)`,
      snsQueryKo: `${place.name} (SNS OR 화제 OR 트렌드)`,
      countryLabelEn: countryNameEn,
      countryLabelKo: place.countryName || countryNameEn,
      countryCode: cc,
      snsTags: [cleanTag],
      hnQuery: queryTarget,
      region: 'CUSTOM',
    };
  }

  const [deepTopics, weather] = await Promise.all([
    collectTopicsForHub(meta, place, lang, true),
    fetchWeatherForCoords(place.position.lat, place.position.lng, lang, place.timeZone),
  ]);

  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  return res.json({
    id: meta.id,
    placeId: place.placeId,
    name: place.name,
    countryName:
      place.countryName || (lang === 'ko' ? meta.countryLabelKo : meta.countryLabelEn),
    countryCode: place.countryCode || meta.countryCode,
    formattedAddress: place.formattedAddress,
    mapUri: place.mapUri,
    position: place.position,
    viewport: place.viewport,
    region: meta.region,
    weather,
    ...deepTopics,
  });
});

// 3. Key-Free Worldwide City & Country Search (Catalog + Open-Meteo Geocoding API)
app.post('/api/places/autocomplete', async (req, res) => {
  const lang = normLang(req.body?.lang);
  const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (input.length < 2 || input.length > 200) {
    return res.status(400).json({ error: 'Query must be between 2 and 200 characters.' });
  }

  try {
    const predictions = await searchOpenLocations(input, lang);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');
    return res.json({ predictions });
  } catch {
    return res.status(502).json({ error: 'Failed to reach location search service.' });
  }
});

// 4. Key-Free Geocoding Endpoint (Open-Meteo Geocoding API)
app.get('/api/geocode', async (req, res) => {
  const lang = normLang(req.query?.lang);
  const address = typeof req.query?.address === 'string' ? req.query.address.trim() : '';
  if (!address || address.length > 300) {
    return res.status(400).json({ error: 'address (1-300 chars) required.' });
  }

  try {
    const results = await searchOpenLocations(address, lang);
    return res.json({ results });
  } catch {
    return res.status(502).json({ error: 'Failed to reach location search service.' });
  }
});

const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.use((req, res, next) =>
  req.method !== 'GET' || req.path.startsWith('/api/')
    ? next()
    : res.sendFile(path.join(distDir, 'index.html'), (err) => err && next())
);

const portArg = process.argv.find((a) => a.startsWith('--port='))?.split('=')[1];
const port = Number(process.env.PORT || portArg) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
if (!process.env.VERCEL) {
  app.listen(port, host, () => {
    console.log(`Listening on http://localhost:${port}`);
  });
}

export default app;
