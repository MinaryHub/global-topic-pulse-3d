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

let pkg = { name: 'global-topic-pulse-3d', version: '1.8.0' };
try {
  pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
} catch {
  // Fallback in Vercel serverless bundles if package.json is outside __dirname
}
const APP_VERSION = pkg.version || '1.8.0';

const RELEASE_HISTORY = [
  {
    version: '1.8.0',
    date: '2026-12-30',
    tag: 'v1.8.0',
    highlightsEn: [
      'Expanded real-time intelligence to 73 hubs across 72 countries/territories with 6 zero-key sources (Google News National/Local, Google Trends, Wikimedia Readership Surge, Bluesky, Mastodon, Hacker News) and multi-q batch translation',
      'Introduced 3-tier spatial topic hierarchy (Spotlight cards, Compact topic capsules, Beacons), hover Top 1–3 instant preview, Cross-Border Theme resonance arcs, and 4-channel Right Sidebar',
    ],
    highlightsKo: [
      '전 세계 72개국·지역 73개 거점 및 6대 무인증 실시간 수집 엔진(현지 헤드라인·로컬 뉴스·구글 급상승·위키미디어 국가별 조회 급증·블루스카이·마스토돈·해커뉴스)과 멀티 배치 번역 파이프라인 구축',
      '3단계 계층형 지도 토픽 시각화(스포트라이트 카드·컴팩트 캡슐·비콘), 호버 Top 1–3 즉시 미리보기, 다국가 공통 테마 공명 연결선, 우측 4채널 브리핑 탭 도입',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-12-30',
    tag: 'v1.7.0',
    highlightsEn: [
      'Expanded real-time global coverage from 18 hubs to 50 hubs across 49 countries/territories with zoom-adaptive cartographic decluttering',
      'Added live bilingual Global Trend Summary panel featuring category share spectrum, clickable cross-border converging themes, and 5-continent #1 regional leaders',
    ],
    highlightsKo: [
      '실시간 글로벌 커버리지를 18개 거점에서 49개국·지역 50개 핵심 거점으로 대폭 확대하고 줌 연동 카토그래피 디클러터링 적용',
      '전체 글로벌 트렌드 요약 브리핑 패널 추가 — 카테고리 비중 스펙트럼, 국가 간 공통 핵심 테마 클릭 순환, 5대륙별 1위 헤드라인 한영 요약 제공',
    ],
  },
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
const TOPIC_CACHE_TTL_MS = 60 * 1000;
const RAW_TOPIC_CACHE_TTL_MS = 75 * 1000;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const TRANSLATION_CACHE_TTL_MS = 60 * 60 * 1000;

const LOCAL_NEWS_EDITION_BY_CC = {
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
  KZ: { hl: 'ru', gl: 'KZ', ceid: 'KZ:ru', langHint: 'ru' },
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
  UZ: { hl: 'ru', gl: 'UZ', ceid: 'UZ:ru', langHint: 'ru' },
  NP: { hl: 'en', gl: 'NP', ceid: 'NP:en', langHint: 'en' },
  DZ: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', langHint: 'fr', forceSearchQuery: true },
  ET: { hl: 'en-ET', gl: 'ET', ceid: 'ET:en', langHint: 'en' },
  TZ: { hl: 'en-TZ', gl: 'TZ', ceid: 'TZ:en', langHint: 'en' },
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
  // --- Expanded APAC Hubs (10 new countries/territories) ---
  {
    id: 'cn-beijing',
    nameEn: 'Beijing',
    nameKo: '베이징',
    lat: 39.9042,
    lng: 116.4074,
    timeZone: 'Asia/Shanghai',
    placeQuery: 'Beijing, China',
    nativeQuery: '北京 中国 新闻',
    newsQueryEn: 'Beijing China news economy tech',
    newsQueryKo: '베이징 중국 이슈',
    snsQueryEn: 'China Beijing tech economy trending',
    snsQueryKo: '중국 베이징 화제',
    countryLabelEn: 'China',
    countryLabelKo: '중국',
    countryCode: 'CN',
    snsTags: ['china', 'beijing'],
    hnQuery: 'China OR Beijing',
    region: 'APAC',
  },
  {
    id: 'hk-hongkong',
    nameEn: 'Hong Kong',
    nameKo: '홍콩',
    lat: 22.3193,
    lng: 114.1694,
    timeZone: 'Asia/Hong_Kong',
    placeQuery: 'Hong Kong',
    nativeQuery: '香港 新聞',
    newsQueryEn: 'Hong Kong breaking finance news',
    newsQueryKo: '홍콩 이슈',
    snsQueryEn: 'Hong Kong trending',
    snsQueryKo: '홍콩 화제',
    countryLabelEn: 'Hong Kong',
    countryLabelKo: '홍콩',
    countryCode: 'HK',
    snsTags: ['hongkong'],
    hnQuery: '"Hong Kong"',
    region: 'APAC',
  },
  {
    id: 'th-bangkok',
    nameEn: 'Bangkok',
    nameKo: '방콕',
    lat: 13.7563,
    lng: 100.5018,
    timeZone: 'Asia/Bangkok',
    placeQuery: 'Bangkok, Thailand',
    nativeQuery: 'ข่าว กรุงเทพ ไทย',
    newsQueryEn: 'Bangkok Thailand news',
    newsQueryKo: '방콕 태국 이슈',
    snsQueryEn: 'Bangkok Thailand trending',
    snsQueryKo: '방콕 태국 화제',
    countryLabelEn: 'Thailand',
    countryLabelKo: '태국',
    countryCode: 'TH',
    snsTags: ['thailand', 'bangkok'],
    hnQuery: 'Thailand OR Bangkok',
    region: 'APAC',
  },
  {
    id: 'vn-hanoi',
    nameEn: 'Hanoi',
    nameKo: '하노이',
    lat: 21.0278,
    lng: 105.8342,
    timeZone: 'Asia/Bangkok',
    placeQuery: 'Hanoi, Vietnam',
    nativeQuery: 'tin tức Hà Nội Việt Nam',
    newsQueryEn: 'Hanoi Vietnam news economy',
    newsQueryKo: '하노이 베트남 이슈',
    snsQueryEn: 'Vietnam Hanoi trending',
    snsQueryKo: '베트남 하노이 화제',
    countryLabelEn: 'Vietnam',
    countryLabelKo: '베트남',
    countryCode: 'VN',
    snsTags: ['vietnam', 'hanoi'],
    hnQuery: 'Vietnam',
    region: 'APAC',
  },
  {
    id: 'id-jakarta',
    nameEn: 'Jakarta',
    nameKo: '자카르타',
    lat: -6.2088,
    lng: 106.8456,
    timeZone: 'Asia/Jakarta',
    placeQuery: 'Jakarta, Indonesia',
    nativeQuery: 'berita Jakarta Indonesia',
    newsQueryEn: 'Jakarta Indonesia news',
    newsQueryKo: '자카르타 인도네시아 이슈',
    snsQueryEn: 'Indonesia Jakarta trending',
    snsQueryKo: '인도네시아 자카르타 화제',
    countryLabelEn: 'Indonesia',
    countryLabelKo: '인도네시아',
    countryCode: 'ID',
    snsTags: ['indonesia', 'jakarta'],
    hnQuery: 'Indonesia',
    region: 'APAC',
  },
  {
    id: 'ph-manila',
    nameEn: 'Manila',
    nameKo: '마닐라',
    lat: 14.5995,
    lng: 120.9842,
    timeZone: 'Asia/Manila',
    placeQuery: 'Manila, Philippines',
    nativeQuery: 'Manila Philippines news',
    newsQueryEn: 'Manila Philippines breaking news',
    newsQueryKo: '마닐라 필리핀 이슈',
    snsQueryEn: 'Philippines Manila trending',
    snsQueryKo: '필리핀 마닐라 화제',
    countryLabelEn: 'Philippines',
    countryLabelKo: '필리핀',
    countryCode: 'PH',
    snsTags: ['philippines', 'manila'],
    hnQuery: 'Philippines',
    region: 'APAC',
  },
  {
    id: 'my-kualalumpur',
    nameEn: 'Kuala Lumpur',
    nameKo: '쿠알라룸푸르',
    lat: 3.139,
    lng: 101.6869,
    timeZone: 'Asia/Kuala_Lumpur',
    placeQuery: 'Kuala Lumpur, Malaysia',
    nativeQuery: 'berita Kuala Lumpur Malaysia',
    newsQueryEn: 'Kuala Lumpur Malaysia news',
    newsQueryKo: '쿠알라룸푸르 말레이시아 이슈',
    snsQueryEn: 'Malaysia Kuala Lumpur trending',
    snsQueryKo: '말레이시아 화제',
    countryLabelEn: 'Malaysia',
    countryLabelKo: '말레이시아',
    countryCode: 'MY',
    snsTags: ['malaysia'],
    hnQuery: 'Malaysia',
    region: 'APAC',
  },
  {
    id: 'pk-karachi',
    nameEn: 'Karachi',
    nameKo: '카라치',
    lat: 24.8607,
    lng: 67.0011,
    timeZone: 'Asia/Karachi',
    placeQuery: 'Karachi, Pakistan',
    nativeQuery: 'Karachi Pakistan news',
    newsQueryEn: 'Karachi Pakistan breaking news',
    newsQueryKo: '카라치 파키스탄 이슈',
    snsQueryEn: 'Pakistan Karachi trending',
    snsQueryKo: '파키스탄 화제',
    countryLabelEn: 'Pakistan',
    countryLabelKo: '파키스탄',
    countryCode: 'PK',
    snsTags: ['pakistan', 'karachi'],
    hnQuery: 'Pakistan',
    region: 'APAC',
  },
  {
    id: 'kz-almaty',
    nameEn: 'Almaty',
    nameKo: '알마티',
    lat: 43.222,
    lng: 76.8512,
    timeZone: 'Asia/Almaty',
    placeQuery: 'Almaty, Kazakhstan',
    nativeQuery: 'Алматы Казахстан новости',
    newsQueryEn: 'Almaty Kazakhstan news',
    newsQueryKo: '알마티 카자흐스탄 이슈',
    snsQueryEn: 'Kazakhstan Almaty trending',
    snsQueryKo: '카자흐스탄 화제',
    countryLabelEn: 'Kazakhstan',
    countryLabelKo: '카자흐스탄',
    countryCode: 'KZ',
    snsTags: ['kazakhstan', 'almaty'],
    hnQuery: 'Kazakhstan',
    region: 'APAC',
  },
  {
    id: 'nz-auckland',
    nameEn: 'Auckland',
    nameKo: '오클랜드',
    lat: -36.8485,
    lng: 174.7633,
    timeZone: 'Pacific/Auckland',
    placeQuery: 'Auckland, New Zealand',
    nativeQuery: 'Auckland New Zealand news',
    newsQueryEn: 'Auckland New Zealand breaking news',
    newsQueryKo: '오클랜드 뉴질랜드 이슈',
    snsQueryEn: 'New Zealand Auckland trending',
    snsQueryKo: '뉴질랜드 화제',
    countryLabelEn: 'New Zealand',
    countryLabelKo: '뉴질랜드',
    countryCode: 'NZ',
    snsTags: ['newzealand', 'auckland'],
    hnQuery: '"New Zealand"',
    region: 'APAC',
  },
  // --- Expanded Europe Hubs (11 new countries) ---
  {
    id: 'it-rome',
    nameEn: 'Rome',
    nameKo: '로마',
    lat: 41.9028,
    lng: 12.4964,
    timeZone: 'Europe/Rome',
    placeQuery: 'Rome, Italy',
    nativeQuery: 'Roma Italia notizie',
    newsQueryEn: 'Rome Italy breaking news',
    newsQueryKo: '로마 이탈리아 이슈',
    snsQueryEn: 'Italy Rome trending',
    snsQueryKo: '이탈리아 로마 화제',
    countryLabelEn: 'Italy',
    countryLabelKo: '이탈리아',
    countryCode: 'IT',
    snsTags: ['italy', 'rome'],
    hnQuery: 'Italy OR Rome',
    region: 'EUR',
  },
  {
    id: 'nl-amsterdam',
    nameEn: 'Amsterdam',
    nameKo: '암스테르담',
    lat: 52.3676,
    lng: 4.9041,
    timeZone: 'Europe/Amsterdam',
    placeQuery: 'Amsterdam, Netherlands',
    nativeQuery: 'Amsterdam Nederland nieuws',
    newsQueryEn: 'Amsterdam Netherlands news tech',
    newsQueryKo: '암스테르담 네덜란드 이슈',
    snsQueryEn: 'Amsterdam Netherlands trending',
    snsQueryKo: '네덜란드 암스테르담 화제',
    countryLabelEn: 'Netherlands',
    countryLabelKo: '네덜란드',
    countryCode: 'NL',
    snsTags: ['amsterdam', 'netherlands'],
    hnQuery: 'Amsterdam OR Netherlands',
    region: 'EUR',
  },
  {
    id: 'ch-zurich',
    nameEn: 'Zurich',
    nameKo: '취리히',
    lat: 47.3769,
    lng: 8.5417,
    timeZone: 'Europe/Zurich',
    placeQuery: 'Zurich, Switzerland',
    nativeQuery: 'Zürich Schweiz Nachrichten',
    newsQueryEn: 'Zurich Switzerland finance tech news',
    newsQueryKo: '취리히 스위스 이슈',
    snsQueryEn: 'Zurich Switzerland trending',
    snsQueryKo: '스위스 취리히 화제',
    countryLabelEn: 'Switzerland',
    countryLabelKo: '스위스',
    countryCode: 'CH',
    snsTags: ['switzerland', 'zurich'],
    hnQuery: 'Switzerland OR Zurich',
    region: 'EUR',
  },
  {
    id: 'se-stockholm',
    nameEn: 'Stockholm',
    nameKo: '스톡홀름',
    lat: 59.3293,
    lng: 18.0686,
    timeZone: 'Europe/Stockholm',
    placeQuery: 'Stockholm, Sweden',
    nativeQuery: 'Stockholm Sverige nyheter',
    newsQueryEn: 'Stockholm Sweden news tech',
    newsQueryKo: '스톡홀름 스웨덴 이슈',
    snsQueryEn: 'Stockholm Sweden trending',
    snsQueryKo: '스웨덴 스톡홀름 화제',
    countryLabelEn: 'Sweden',
    countryLabelKo: '스웨덴',
    countryCode: 'SE',
    snsTags: ['sweden', 'stockholm'],
    hnQuery: 'Sweden OR Stockholm',
    region: 'EUR',
  },
  {
    id: 'no-oslo',
    nameEn: 'Oslo',
    nameKo: '오슬로',
    lat: 59.9139,
    lng: 10.7522,
    timeZone: 'Europe/Oslo',
    placeQuery: 'Oslo, Norway',
    nativeQuery: 'Oslo Norge nyheter',
    newsQueryEn: 'Oslo Norway news',
    newsQueryKo: '오슬로 노르웨이 이슈',
    snsQueryEn: 'Oslo Norway trending',
    snsQueryKo: '노르웨이 오슬로 화제',
    countryLabelEn: 'Norway',
    countryLabelKo: '노르웨이',
    countryCode: 'NO',
    snsTags: ['norway', 'oslo'],
    hnQuery: 'Norway OR Oslo',
    region: 'EUR',
  },
  {
    id: 'pl-warsaw',
    nameEn: 'Warsaw',
    nameKo: '바르샤바',
    lat: 52.2297,
    lng: 21.0122,
    timeZone: 'Europe/Warsaw',
    placeQuery: 'Warsaw, Poland',
    nativeQuery: 'Warszawa Polska wiadomości',
    newsQueryEn: 'Warsaw Poland news',
    newsQueryKo: '바르샤바 폴란드 이슈',
    snsQueryEn: 'Poland Warsaw trending',
    snsQueryKo: '폴란드 바르샤바 화제',
    countryLabelEn: 'Poland',
    countryLabelKo: '폴란드',
    countryCode: 'PL',
    snsTags: ['poland', 'warsaw'],
    hnQuery: 'Poland OR Warsaw',
    region: 'EUR',
  },
  {
    id: 'ua-kyiv',
    nameEn: 'Kyiv',
    nameKo: '키이우',
    lat: 50.4501,
    lng: 30.5234,
    timeZone: 'Europe/Kyiv',
    placeQuery: 'Kyiv, Ukraine',
    nativeQuery: 'Київ Україна новини',
    newsQueryEn: 'Kyiv Ukraine breaking news',
    newsQueryKo: '키이우 우크라이나 이슈',
    snsQueryEn: 'Ukraine Kyiv trending',
    snsQueryKo: '우크라이나 키이우 화제',
    countryLabelEn: 'Ukraine',
    countryLabelKo: '우크라이나',
    countryCode: 'UA',
    snsTags: ['ukraine', 'kyiv'],
    hnQuery: 'Ukraine OR Kyiv',
    region: 'EUR',
  },
  {
    id: 'pt-lisbon',
    nameEn: 'Lisbon',
    nameKo: '리스본',
    lat: 38.7223,
    lng: -9.1393,
    timeZone: 'Europe/Lisbon',
    placeQuery: 'Lisbon, Portugal',
    nativeQuery: 'Lisboa Portugal notícias',
    newsQueryEn: 'Lisbon Portugal news',
    newsQueryKo: '리스본 포르투갈 이슈',
    snsQueryEn: 'Portugal Lisbon trending',
    snsQueryKo: '포르투갈 리스본 화제',
    countryLabelEn: 'Portugal',
    countryLabelKo: '포르투갈',
    countryCode: 'PT',
    snsTags: ['portugal', 'lisbon'],
    hnQuery: 'Portugal OR Lisbon',
    region: 'EUR',
  },
  {
    id: 'gr-athens',
    nameEn: 'Athens',
    nameKo: '아테네',
    lat: 37.9838,
    lng: 23.7275,
    timeZone: 'Europe/Athens',
    placeQuery: 'Athens, Greece',
    nativeQuery: 'Αθήνα Ελλάδα ειδήσεις',
    newsQueryEn: 'Athens Greece news',
    newsQueryKo: '아테네 그리스 이슈',
    snsQueryEn: 'Greece Athens trending',
    snsQueryKo: '그리스 아테네 화제',
    countryLabelEn: 'Greece',
    countryLabelKo: '그리스',
    countryCode: 'GR',
    snsTags: ['greece', 'athens'],
    hnQuery: 'Greece OR Athens',
    region: 'EUR',
  },
  {
    id: 'ie-dublin',
    nameEn: 'Dublin',
    nameKo: '더블린',
    lat: 53.3498,
    lng: -6.2603,
    timeZone: 'Europe/Dublin',
    placeQuery: 'Dublin, Ireland',
    nativeQuery: 'Dublin Ireland news',
    newsQueryEn: 'Dublin Ireland news tech',
    newsQueryKo: '더블린 아일랜드 이슈',
    snsQueryEn: 'Ireland Dublin trending',
    snsQueryKo: '아일랜드 더블린 화제',
    countryLabelEn: 'Ireland',
    countryLabelKo: '아일랜드',
    countryCode: 'IE',
    snsTags: ['ireland', 'dublin'],
    hnQuery: 'Ireland OR Dublin',
    region: 'EUR',
  },
  {
    id: 'ru-moscow',
    nameEn: 'Moscow',
    nameKo: '모스크바',
    lat: 55.7558,
    lng: 37.6173,
    timeZone: 'Europe/Moscow',
    placeQuery: 'Moscow, Russia',
    nativeQuery: 'Москва Россия новости',
    newsQueryEn: 'Moscow Russia news',
    newsQueryKo: '모스크바 러시아 이슈',
    snsQueryEn: 'Moscow Russia trending',
    snsQueryKo: '러시아 모스크바 화제',
    countryLabelEn: 'Russia',
    countryLabelKo: '러시아',
    countryCode: 'RU',
    snsTags: ['russia', 'moscow'],
    hnQuery: 'Russia OR Moscow',
    region: 'EUR',
  },
  // --- Expanded Latin America Hubs (4 new countries) ---
  {
    id: 'ar-buenosaires',
    nameEn: 'Buenos Aires',
    nameKo: '부에노스아이레스',
    lat: -34.6037,
    lng: -58.3816,
    timeZone: 'America/Argentina/Buenos_Aires',
    placeQuery: 'Buenos Aires, Argentina',
    nativeQuery: 'Buenos Aires Argentina noticias',
    newsQueryEn: 'Buenos Aires Argentina news economy',
    newsQueryKo: '부에노스아이레스 아르헨티나 이슈',
    snsQueryEn: 'Argentina Buenos Aires trending',
    snsQueryKo: '아르헨티나 화제',
    countryLabelEn: 'Argentina',
    countryLabelKo: '아르헨티나',
    countryCode: 'AR',
    snsTags: ['argentina', 'buenosaires'],
    hnQuery: 'Argentina',
    region: 'AMER_S',
  },
  {
    id: 'cl-santiago',
    nameEn: 'Santiago',
    nameKo: '산티아고',
    lat: -33.4489,
    lng: -70.6693,
    timeZone: 'America/Santiago',
    placeQuery: 'Santiago, Chile',
    nativeQuery: 'Santiago Chile noticias',
    newsQueryEn: 'Santiago Chile news',
    newsQueryKo: '산티아고 칠레 이슈',
    snsQueryEn: 'Chile Santiago trending',
    snsQueryKo: '칠레 산티아고 화제',
    countryLabelEn: 'Chile',
    countryLabelKo: '칠레',
    countryCode: 'CL',
    snsTags: ['chile', 'santiago'],
    hnQuery: 'Chile',
    region: 'AMER_S',
  },
  {
    id: 'co-bogota',
    nameEn: 'Bogotá',
    nameKo: '보고타',
    lat: 4.711,
    lng: -74.0721,
    timeZone: 'America/Bogota',
    placeQuery: 'Bogota, Colombia',
    nativeQuery: 'Bogotá Colombia noticias',
    newsQueryEn: 'Bogota Colombia news',
    newsQueryKo: '보고타 콜롬비아 이슈',
    snsQueryEn: 'Colombia Bogota trending',
    snsQueryKo: '콜롬비아 보고타 화제',
    countryLabelEn: 'Colombia',
    countryLabelKo: '콜롬비아',
    countryCode: 'CO',
    snsTags: ['colombia', 'bogota'],
    hnQuery: 'Colombia',
    region: 'AMER_S',
  },
  {
    id: 'pe-lima',
    nameEn: 'Lima',
    nameKo: '리마',
    lat: -12.0464,
    lng: -77.0428,
    timeZone: 'America/Lima',
    placeQuery: 'Lima, Peru',
    nativeQuery: 'Lima Perú noticias',
    newsQueryEn: 'Lima Peru news',
    newsQueryKo: '리마 페루 이슈',
    snsQueryEn: 'Peru Lima trending',
    snsQueryKo: '페루 리마 화제',
    countryLabelEn: 'Peru',
    countryLabelKo: '페루',
    countryCode: 'PE',
    snsTags: ['peru', 'lima'],
    hnQuery: 'Peru',
    region: 'AMER_S',
  },
  // --- Expanded Middle East & Africa Hubs (7 new countries) ---
  {
    id: 'sa-riyadh',
    nameEn: 'Riyadh',
    nameKo: '리야드',
    lat: 24.7136,
    lng: 46.6753,
    timeZone: 'Asia/Riyadh',
    placeQuery: 'Riyadh, Saudi Arabia',
    nativeQuery: 'الرياض السعودية أخبار',
    newsQueryEn: 'Riyadh Saudi Arabia news economy',
    newsQueryKo: '리야드 사우디아라비아 이슈',
    snsQueryEn: 'Saudi Arabia Riyadh trending',
    snsQueryKo: '사우디아라비아 리야드 화제',
    countryLabelEn: 'Saudi Arabia',
    countryLabelKo: '사우디아라비아',
    countryCode: 'SA',
    snsTags: ['saudiarabia', 'riyadh'],
    hnQuery: '"Saudi Arabia"',
    region: 'MEA',
  },
  {
    id: 'il-telaviv',
    nameEn: 'Tel Aviv',
    nameKo: '텔아비브',
    lat: 32.0853,
    lng: 34.7818,
    timeZone: 'Asia/Jerusalem',
    placeQuery: 'Tel Aviv, Israel',
    nativeQuery: 'תל אביב ישראל חדשות',
    newsQueryEn: 'Tel Aviv Israel tech news',
    newsQueryKo: '텔아비브 이스라엘 이슈',
    snsQueryEn: 'Tel Aviv Israel trending',
    snsQueryKo: '이스라엘 텔아비브 화제',
    countryLabelEn: 'Israel',
    countryLabelKo: '이스라엘',
    countryCode: 'IL',
    snsTags: ['israel', 'telaviv'],
    hnQuery: 'Israel OR "Tel Aviv"',
    region: 'MEA',
  },
  {
    id: 'qa-doha',
    nameEn: 'Doha',
    nameKo: '도하',
    lat: 25.2854,
    lng: 51.531,
    timeZone: 'Asia/Qatar',
    placeQuery: 'Doha, Qatar',
    nativeQuery: 'الدوحة قطر أخبار',
    newsQueryEn: 'Doha Qatar news',
    newsQueryKo: '도하 카타르 이슈',
    snsQueryEn: 'Qatar Doha trending',
    snsQueryKo: '카타르 도하 화제',
    countryLabelEn: 'Qatar',
    countryLabelKo: '카타르',
    countryCode: 'QA',
    snsTags: ['qatar', 'doha'],
    hnQuery: 'Qatar',
    region: 'MEA',
  },
  {
    id: 'eg-cairo',
    nameEn: 'Cairo',
    nameKo: '카이로',
    lat: 30.0444,
    lng: 31.2357,
    timeZone: 'Africa/Cairo',
    placeQuery: 'Cairo, Egypt',
    nativeQuery: 'القاهرة مصر أخبار',
    newsQueryEn: 'Cairo Egypt news',
    newsQueryKo: '카이로 이집트 이슈',
    snsQueryEn: 'Egypt Cairo trending',
    snsQueryKo: '이집트 카이로 화제',
    countryLabelEn: 'Egypt',
    countryLabelKo: '이집트',
    countryCode: 'EG',
    snsTags: ['egypt', 'cairo'],
    hnQuery: 'Egypt',
    region: 'MEA',
  },
  {
    id: 'ng-lagos',
    nameEn: 'Lagos',
    nameKo: '라고스',
    lat: 6.5244,
    lng: 3.3792,
    timeZone: 'Africa/Lagos',
    placeQuery: 'Lagos, Nigeria',
    nativeQuery: 'Lagos Nigeria news',
    newsQueryEn: 'Lagos Nigeria breaking news',
    newsQueryKo: '라고스 나이지리아 이슈',
    snsQueryEn: 'Nigeria Lagos trending',
    snsQueryKo: '나이지리아 라고스 화제',
    countryLabelEn: 'Nigeria',
    countryLabelKo: '나이지리아',
    countryCode: 'NG',
    snsTags: ['nigeria', 'lagos'],
    hnQuery: 'Nigeria',
    region: 'MEA',
  },
  {
    id: 'ke-nairobi',
    nameEn: 'Nairobi',
    nameKo: '나이로비',
    lat: -1.2921,
    lng: 36.8219,
    timeZone: 'Africa/Nairobi',
    placeQuery: 'Nairobi, Kenya',
    nativeQuery: 'Nairobi Kenya news',
    newsQueryEn: 'Nairobi Kenya breaking news',
    newsQueryKo: '나이로비 케냐 이슈',
    snsQueryEn: 'Kenya Nairobi trending',
    snsQueryKo: '케냐 나이로비 화제',
    countryLabelEn: 'Kenya',
    countryLabelKo: '케냐',
    countryCode: 'KE',
    snsTags: ['kenya', 'nairobi'],
    hnQuery: 'Kenya',
    region: 'MEA',
  },
  {
    id: 'ma-casablanca',
    nameEn: 'Casablanca',
    nameKo: '카사블랑카',
    lat: 33.5731,
    lng: -7.5898,
    timeZone: 'Africa/Casablanca',
    placeQuery: 'Casablanca, Morocco',
    nativeQuery: 'Casablanca Maroc actualités',
    newsQueryEn: 'Casablanca Morocco news',
    newsQueryKo: '카사블랑카 모로코 이슈',
    snsQueryEn: 'Morocco Casablanca trending',
    snsQueryKo: '모로코 카사블랑카 화제',
    countryLabelEn: 'Morocco',
    countryLabelKo: '모로코',
    countryCode: 'MA',
    snsTags: ['morocco', 'casablanca'],
    hnQuery: 'Morocco',
    region: 'MEA',
  },
  // --- v1.8.0 Expanded APAC Hubs (+4 countries) ---
  {
    id: 'bd-dhaka',
    nameEn: 'Dhaka',
    nameKo: '다카',
    lat: 23.8103,
    lng: 90.4125,
    timeZone: 'Asia/Dhaka',
    placeQuery: 'Dhaka, Bangladesh',
    nativeQuery: 'ঢাকা বাংলাদেশ সংবাদ',
    newsQueryEn: 'Dhaka Bangladesh news',
    newsQueryKo: '다카 방글라데시 이슈',
    snsQueryEn: 'Bangladesh Dhaka trending',
    snsQueryKo: '방글라데시 화제',
    countryLabelEn: 'Bangladesh',
    countryLabelKo: '방글라데시',
    countryCode: 'BD',
    snsTags: ['bangladesh', 'dhaka'],
    hnQuery: 'Bangladesh',
    region: 'APAC',
  },
  {
    id: 'lk-colombo',
    nameEn: 'Colombo',
    nameKo: '콜롬보',
    lat: 6.9271,
    lng: 79.8612,
    timeZone: 'Asia/Colombo',
    placeQuery: 'Colombo, Sri Lanka',
    nativeQuery: 'Colombo Sri Lanka news',
    newsQueryEn: 'Colombo Sri Lanka news',
    newsQueryKo: '콜롬보 스리랑카 이슈',
    snsQueryEn: 'Sri Lanka Colombo trending',
    snsQueryKo: '스리랑카 화제',
    countryLabelEn: 'Sri Lanka',
    countryLabelKo: '스리랑카',
    countryCode: 'LK',
    snsTags: ['srilanka', 'colombo'],
    hnQuery: '"Sri Lanka"',
    region: 'APAC',
  },
  {
    id: 'uz-tashkent',
    nameEn: 'Tashkent',
    nameKo: '타슈켄트',
    lat: 41.2995,
    lng: 69.2401,
    timeZone: 'Asia/Tashkent',
    placeQuery: 'Tashkent, Uzbekistan',
    nativeQuery: 'Ташкент Узбекистан новости',
    newsQueryEn: 'Tashkent Uzbekistan news',
    newsQueryKo: '타슈켄트 우즈베키스탄 이슈',
    snsQueryEn: 'Uzbekistan Tashkent trending',
    snsQueryKo: '우즈베키스탄 화제',
    countryLabelEn: 'Uzbekistan',
    countryLabelKo: '우즈베키스탄',
    countryCode: 'UZ',
    snsTags: ['uzbekistan', 'tashkent'],
    hnQuery: 'Uzbekistan',
    region: 'APAC',
  },
  {
    id: 'np-kathmandu',
    nameEn: 'Kathmandu',
    nameKo: '카트만두',
    lat: 27.7172,
    lng: 85.324,
    timeZone: 'Asia/Kathmandu',
    placeQuery: 'Kathmandu, Nepal',
    nativeQuery: 'Kathmandu Nepal news',
    newsQueryEn: 'Kathmandu Nepal news',
    newsQueryKo: '카트만두 네팔 이슈',
    snsQueryEn: 'Nepal Kathmandu trending',
    snsQueryKo: '네팔 화제',
    countryLabelEn: 'Nepal',
    countryLabelKo: '네팔',
    countryCode: 'NP',
    snsTags: ['nepal', 'kathmandu'],
    hnQuery: 'Nepal',
    region: 'APAC',
  },
  // --- v1.8.0 Expanded Europe Hubs (+8 countries) ---
  {
    id: 'at-vienna',
    nameEn: 'Vienna',
    nameKo: '빈',
    lat: 48.2082,
    lng: 16.3738,
    timeZone: 'Europe/Vienna',
    placeQuery: 'Vienna, Austria',
    nativeQuery: 'Wien Österreich Nachrichten',
    newsQueryEn: 'Vienna Austria news',
    newsQueryKo: '빈 오스트리아 이슈',
    snsQueryEn: 'Austria Vienna trending',
    snsQueryKo: '오스트리아 빈 화제',
    countryLabelEn: 'Austria',
    countryLabelKo: '오스트리아',
    countryCode: 'AT',
    snsTags: ['austria', 'vienna'],
    hnQuery: 'Austria OR Vienna',
    region: 'EUR',
  },
  {
    id: 'be-brussels',
    nameEn: 'Brussels',
    nameKo: '브뤼셀',
    lat: 50.8503,
    lng: 4.3517,
    timeZone: 'Europe/Brussels',
    placeQuery: 'Brussels, Belgium',
    nativeQuery: 'Bruxelles Belgique actualités',
    newsQueryEn: 'Brussels Belgium EU news',
    newsQueryKo: '브뤼셀 벨기에 이슈',
    snsQueryEn: 'Belgium Brussels EU trending',
    snsQueryKo: '벨기에 브뤼셀 화제',
    countryLabelEn: 'Belgium',
    countryLabelKo: '벨기에',
    countryCode: 'BE',
    snsTags: ['belgium', 'brussels'],
    hnQuery: 'Belgium OR Brussels',
    region: 'EUR',
  },
  {
    id: 'dk-copenhagen',
    nameEn: 'Copenhagen',
    nameKo: '코펜하겐',
    lat: 55.6761,
    lng: 12.5683,
    timeZone: 'Europe/Copenhagen',
    placeQuery: 'Copenhagen, Denmark',
    nativeQuery: 'København Danmark nyheder',
    newsQueryEn: 'Copenhagen Denmark news',
    newsQueryKo: '코펜하겐 덴마크 이슈',
    snsQueryEn: 'Denmark Copenhagen trending',
    snsQueryKo: '덴마크 화제',
    countryLabelEn: 'Denmark',
    countryLabelKo: '덴마크',
    countryCode: 'DK',
    snsTags: ['denmark', 'copenhagen'],
    hnQuery: 'Denmark OR Copenhagen',
    region: 'EUR',
  },
  {
    id: 'fi-helsinki',
    nameEn: 'Helsinki',
    nameKo: '헬싱키',
    lat: 60.1699,
    lng: 24.9384,
    timeZone: 'Europe/Helsinki',
    placeQuery: 'Helsinki, Finland',
    nativeQuery: 'Helsinki Suomi uutiset',
    newsQueryEn: 'Helsinki Finland news',
    newsQueryKo: '헬싱키 핀란드 이슈',
    snsQueryEn: 'Finland Helsinki trending',
    snsQueryKo: '핀란드 화제',
    countryLabelEn: 'Finland',
    countryLabelKo: '핀란드',
    countryCode: 'FI',
    snsTags: ['finland', 'helsinki'],
    hnQuery: 'Finland OR Helsinki',
    region: 'EUR',
  },
  {
    id: 'cz-prague',
    nameEn: 'Prague',
    nameKo: '프라하',
    lat: 50.0755,
    lng: 14.4378,
    timeZone: 'Europe/Prague',
    placeQuery: 'Prague, Czechia',
    nativeQuery: 'Praha Česko zprávy',
    newsQueryEn: 'Prague Czechia news',
    newsQueryKo: '프라하 체코 이슈',
    snsQueryEn: 'Czechia Prague trending',
    snsQueryKo: '체코 프라하 화제',
    countryLabelEn: 'Czechia',
    countryLabelKo: '체코',
    countryCode: 'CZ',
    snsTags: ['czechia', 'prague'],
    hnQuery: 'Czechia OR Prague',
    region: 'EUR',
  },
  {
    id: 'ro-bucharest',
    nameEn: 'Bucharest',
    nameKo: '부쿠레슈티',
    lat: 44.4268,
    lng: 26.1025,
    timeZone: 'Europe/Bucharest',
    placeQuery: 'Bucharest, Romania',
    nativeQuery: 'București România știri',
    newsQueryEn: 'Bucharest Romania news',
    newsQueryKo: '부쿠레슈티 루마니아 이슈',
    snsQueryEn: 'Romania Bucharest trending',
    snsQueryKo: '루마니아 화제',
    countryLabelEn: 'Romania',
    countryLabelKo: '루마니아',
    countryCode: 'RO',
    snsTags: ['romania', 'bucharest'],
    hnQuery: 'Romania',
    region: 'EUR',
  },
  {
    id: 'hu-budapest',
    nameEn: 'Budapest',
    nameKo: '부다페스트',
    lat: 47.4979,
    lng: 19.0402,
    timeZone: 'Europe/Budapest',
    placeQuery: 'Budapest, Hungary',
    nativeQuery: 'Budapest Magyarország hírek',
    newsQueryEn: 'Budapest Hungary news',
    newsQueryKo: '부다페스트 헝가리 이슈',
    snsQueryEn: 'Hungary Budapest trending',
    snsQueryKo: '헝가리 부다페스트 화제',
    countryLabelEn: 'Hungary',
    countryLabelKo: '헝가리',
    countryCode: 'HU',
    snsTags: ['hungary', 'budapest'],
    hnQuery: 'Hungary OR Budapest',
    region: 'EUR',
  },
  {
    id: 'rs-belgrade',
    nameEn: 'Belgrade',
    nameKo: '베오그라드',
    lat: 44.7866,
    lng: 20.4489,
    timeZone: 'Europe/Belgrade',
    placeQuery: 'Belgrade, Serbia',
    nativeQuery: 'Београд Србија вести',
    newsQueryEn: 'Belgrade Serbia news',
    newsQueryKo: '베오그라드 세르비아 이슈',
    snsQueryEn: 'Serbia Belgrade trending',
    snsQueryKo: '세르비아 화제',
    countryLabelEn: 'Serbia',
    countryLabelKo: '세르비아',
    countryCode: 'RS',
    snsTags: ['serbia', 'belgrade'],
    hnQuery: 'Serbia',
    region: 'EUR',
  },
  // --- v1.8.0 Expanded Latin America Hubs (+5 countries) ---
  {
    id: 've-caracas',
    nameEn: 'Caracas',
    nameKo: '카라카스',
    lat: 10.4806,
    lng: -66.9036,
    timeZone: 'America/Caracas',
    placeQuery: 'Caracas, Venezuela',
    nativeQuery: 'Caracas Venezuela noticias',
    newsQueryEn: 'Caracas Venezuela news',
    newsQueryKo: '카라카스 베네수엘라 이슈',
    snsQueryEn: 'Venezuela Caracas trending',
    snsQueryKo: '베네수엘라 화제',
    countryLabelEn: 'Venezuela',
    countryLabelKo: '베네수엘라',
    countryCode: 'VE',
    snsTags: ['venezuela', 'caracas'],
    hnQuery: 'Venezuela',
    region: 'AMER_S',
  },
  {
    id: 'ec-quito',
    nameEn: 'Quito',
    nameKo: '키토',
    lat: -0.1807,
    lng: -78.4678,
    timeZone: 'America/Guayaquil',
    placeQuery: 'Quito, Ecuador',
    nativeQuery: 'Quito Ecuador noticias',
    newsQueryEn: 'Quito Ecuador news',
    newsQueryKo: '키토 에콰도르 이슈',
    snsQueryEn: 'Ecuador Quito trending',
    snsQueryKo: '에콰도르 화제',
    countryLabelEn: 'Ecuador',
    countryLabelKo: '에콰도르',
    countryCode: 'EC',
    snsTags: ['ecuador', 'quito'],
    hnQuery: 'Ecuador',
    region: 'AMER_S',
  },
  {
    id: 'uy-montevideo',
    nameEn: 'Montevideo',
    nameKo: '몬테비데오',
    lat: -34.9011,
    lng: -56.1645,
    timeZone: 'America/Montevideo',
    placeQuery: 'Montevideo, Uruguay',
    nativeQuery: 'Montevideo Uruguay noticias',
    newsQueryEn: 'Montevideo Uruguay news',
    newsQueryKo: '몬테비데오 우루과이 이슈',
    snsQueryEn: 'Uruguay Montevideo trending',
    snsQueryKo: '우루과이 화제',
    countryLabelEn: 'Uruguay',
    countryLabelKo: '우루과이',
    countryCode: 'UY',
    snsTags: ['uruguay', 'montevideo'],
    hnQuery: 'Uruguay',
    region: 'AMER_S',
  },
  {
    id: 'cr-sanjose',
    nameEn: 'San José',
    nameKo: '산호세',
    lat: 9.9281,
    lng: -84.0907,
    timeZone: 'America/Costa_Rica',
    placeQuery: 'San Jose, Costa Rica',
    nativeQuery: 'San José Costa Rica noticias',
    newsQueryEn: 'San Jose Costa Rica news',
    newsQueryKo: '산호세 코스타리카 이슈',
    snsQueryEn: 'Costa Rica trending',
    snsQueryKo: '코스타리카 화제',
    countryLabelEn: 'Costa Rica',
    countryLabelKo: '코스타리카',
    countryCode: 'CR',
    snsTags: ['costarica'],
    hnQuery: '"Costa Rica"',
    region: 'AMER_S',
  },
  {
    id: 'do-santodomingo',
    nameEn: 'Santo Domingo',
    nameKo: '산토도밍고',
    lat: 18.4861,
    lng: -69.9312,
    timeZone: 'America/Santo_Domingo',
    placeQuery: 'Santo Domingo, Dominican Republic',
    nativeQuery: 'Santo Domingo República Dominicana noticias',
    newsQueryEn: 'Santo Domingo Dominican Republic news',
    newsQueryKo: '산토도밍고 도미니카공화국 이슈',
    snsQueryEn: 'Dominican Republic trending',
    snsQueryKo: '도미니카공화국 화제',
    countryLabelEn: 'Dominican Rep.',
    countryLabelKo: '도미니카공화국',
    countryCode: 'DO',
    snsTags: ['dominicanrepublic'],
    hnQuery: '"Dominican Republic"',
    region: 'AMER_S',
  },
  // --- v1.8.0 Expanded Middle East & Africa Hubs (+6 countries) ---
  {
    id: 'kw-kuwait',
    nameEn: 'Kuwait City',
    nameKo: '쿠웨이트시티',
    lat: 29.3759,
    lng: 47.9774,
    timeZone: 'Asia/Kuwait',
    placeQuery: 'Kuwait City, Kuwait',
    nativeQuery: 'الكويت أخبار',
    newsQueryEn: 'Kuwait City news',
    newsQueryKo: '쿠웨이트 이슈',
    snsQueryEn: 'Kuwait trending',
    snsQueryKo: '쿠웨이트 화제',
    countryLabelEn: 'Kuwait',
    countryLabelKo: '쿠웨이트',
    countryCode: 'KW',
    snsTags: ['kuwait'],
    hnQuery: 'Kuwait',
    region: 'MEA',
  },
  {
    id: 'jo-amman',
    nameEn: 'Amman',
    nameKo: '암만',
    lat: 31.9454,
    lng: 35.9284,
    timeZone: 'Asia/Amman',
    placeQuery: 'Amman, Jordan',
    nativeQuery: 'عمان الأردن أخبار',
    newsQueryEn: 'Amman Jordan news',
    newsQueryKo: '암만 요르단 이슈',
    snsQueryEn: 'Jordan Amman trending',
    snsQueryKo: '요르단 화제',
    countryLabelEn: 'Jordan',
    countryLabelKo: '요르단',
    countryCode: 'JO',
    snsTags: ['jordan', 'amman'],
    hnQuery: 'Jordan',
    region: 'MEA',
  },
  {
    id: 'dz-algiers',
    nameEn: 'Algiers',
    nameKo: '알제',
    lat: 36.7538,
    lng: 3.0588,
    timeZone: 'Africa/Algiers',
    placeQuery: 'Algiers, Algeria',
    nativeQuery: 'Alger Algérie actualités',
    newsQueryEn: 'Algiers Algeria news',
    newsQueryKo: '알제 알제리 이슈',
    snsQueryEn: 'Algeria Algiers trending',
    snsQueryKo: '알제리 화제',
    countryLabelEn: 'Algeria',
    countryLabelKo: '알제리',
    countryCode: 'DZ',
    snsTags: ['algeria', 'algiers'],
    hnQuery: 'Algeria',
    region: 'MEA',
  },
  {
    id: 'gh-accra',
    nameEn: 'Accra',
    nameKo: '아크라',
    lat: 5.6037,
    lng: -0.187,
    timeZone: 'Africa/Accra',
    placeQuery: 'Accra, Ghana',
    nativeQuery: 'Accra Ghana news',
    newsQueryEn: 'Accra Ghana news',
    newsQueryKo: '아크라 가나 이슈',
    snsQueryEn: 'Ghana Accra trending',
    snsQueryKo: '가나 화제',
    countryLabelEn: 'Ghana',
    countryLabelKo: '가나',
    countryCode: 'GH',
    snsTags: ['ghana', 'accra'],
    hnQuery: 'Ghana',
    region: 'MEA',
  },
  {
    id: 'et-addisababa',
    nameEn: 'Addis Ababa',
    nameKo: '아디스아바바',
    lat: 9.032,
    lng: 38.7469,
    timeZone: 'Africa/Addis_Ababa',
    placeQuery: 'Addis Ababa, Ethiopia',
    nativeQuery: 'Addis Ababa Ethiopia news',
    newsQueryEn: 'Addis Ababa Ethiopia news',
    newsQueryKo: '아디스아바바 에티오피아 이슈',
    snsQueryEn: 'Ethiopia Addis Ababa trending',
    snsQueryKo: '에티오피아 화제',
    countryLabelEn: 'Ethiopia',
    countryLabelKo: '에티오피아',
    countryCode: 'ET',
    snsTags: ['ethiopia'],
    hnQuery: 'Ethiopia',
    region: 'MEA',
  },
  {
    id: 'tz-daressalaam',
    nameEn: 'Dar es Salaam',
    nameKo: '다르에스살람',
    lat: -6.7924,
    lng: 39.2083,
    timeZone: 'Africa/Dar_es_Salaam',
    placeQuery: 'Dar es Salaam, Tanzania',
    nativeQuery: 'Dar es Salaam Tanzania news',
    newsQueryEn: 'Dar es Salaam Tanzania news',
    newsQueryKo: '다르에스살람 탄자니아 이슈',
    snsQueryEn: 'Tanzania trending',
    snsQueryKo: '탄자니아 화제',
    countryLabelEn: 'Tanzania',
    countryLabelKo: '탄자니아',
    countryCode: 'TZ',
    snsTags: ['tanzania'],
    hnQuery: 'Tanzania',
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
  태국: 'Bangkok',
  방콕: 'Bangkok',
  베트남: 'Hanoi',
  하노이: 'Hanoi',
  인도네시아: 'Jakarta',
  자카르타: 'Jakarta',
  필리핀: 'Manila',
  말레이시아: 'Kuala Lumpur',
  러시아: 'Moscow',
  모스크바: 'Moscow',
  우크라이나: 'Kyiv',
  폴란드: 'Warsaw',
  스웨덴: 'Stockholm',
  노르웨이: 'Oslo',
  네덜란드: 'Amsterdam',
  스위스: 'Zurich',
  이집트: 'Cairo',
  사우디: 'Riyadh',
  아르헨티나: 'Buenos Aires',
  칠레: 'Santiago',
  콜롬비아: 'Bogota',
  페루: 'Lima',
  나이지리아: 'Lagos',
  케냐: 'Nairobi',
  뉴질랜드: 'Auckland',
  방글라데시: 'Dhaka',
  스리랑카: 'Colombo',
  우즈베키스탄: 'Tashkent',
  네팔: 'Kathmandu',
  오스트리아: 'Vienna',
  벨기에: 'Brussels',
  덴마크: 'Copenhagen',
  핀란드: 'Helsinki',
  체코: 'Prague',
  루마니아: 'Bucharest',
  헝가리: 'Budapest',
  세르비아: 'Belgrade',
  베네수엘라: 'Caracas',
  에콰도르: 'Quito',
  우루과이: 'Montevideo',
  코스타리카: 'San Jose',
  쿠웨이트: 'Kuwait City',
  요르단: 'Amman',
  알제리: 'Algiers',
  가나: 'Accra',
  에티오피아: 'Addis Ababa',
  탄자니아: 'Dar es Salaam',
};

const placeCache = new Map();
const rawHubTopicCache = new Map();
const hubTopicCache = new Map();
const countryTrendsCache = new Map();
const countryTrendsInFlight = new Map();
const wikimediaCountryCache = new Map();
const wikimediaInFlight = new Map();
const WIKIMEDIA_CACHE_TTL_MS = 20 * 60 * 1000;
const weatherCache = new Map();
const translationCache = new Map();
let globalMastodonCache = { ts: 0, tags: [] };
let globalBlueskyCache = { ts: 0, items: [] };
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
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(2400),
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
        channel: 'NEWS',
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

let trendsActiveCount = 0;
const trendsWaitQueue = [];
const MAX_CONCURRENT_TRENDS = 8;

async function withTrendsSlot(fn) {
  if (trendsActiveCount >= MAX_CONCURRENT_TRENDS) {
    await new Promise((resolve) => trendsWaitQueue.push(resolve));
  }
  trendsActiveCount += 1;
  try {
    return await fn();
  } finally {
    trendsActiveCount -= 1;
    const next = trendsWaitQueue.shift();
    if (next) next();
  }
}

async function fetchCountryTrends(countryCode) {
  if (!countryCode) return [];
  const cacheKey = String(countryCode).toUpperCase();
  const cached = countryTrendsCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 90 * 1000) return cached.items;

  const existing = countryTrendsInFlight.get(cacheKey);
  if (existing) return existing;

  const task = withTrendsSlot(async () => {
    try {
      const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(cacheKey)}`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
        signal: AbortSignal.timeout(2800),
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
          channel: 'TRENDS',
          platform: traffic ? `Trending (${traffic})` : 'Trending',
          category: classifyTopicCategory(`${keyword} ${newsTitle}`, 'TREND'),
          tags: [keyword],
        });
      }
      if (items.length > 0) {
        countryTrendsCache.set(cacheKey, { ts: Date.now(), items });
      }
      return items;
    } catch {
      return [];
    } finally {
      countryTrendsInFlight.delete(cacheKey);
    }
  });

  countryTrendsInFlight.set(cacheKey, task);
  return task;
}

const WIKI_SKIP_TITLES = new Set([
  'main_page',
  '-',
  '404.php',
  '위키백과',
  '메인페이지',
  '위키백과:대문',
  'メインページ',
  '首页',
  'página_principal',
  'pagina_principale',
  'заглавная_страница',
  'الصفحة_الرئيسية',
  'accueil_principal',
  'hauptseite',
  'hoofdpagina',
  'strona_główna',
  'huvudsida',
  'forside',
  'etusivu',
  'ana_sayfa',
  'trang_chính',
  'หน้าหลัก',
  'halaman_utama',
  'laman_utama',
  'wikipédia:accueil_principal',
]);

async function fetchWikimediaCountryTop(countryCode, limit = 6) {
  if (!countryCode) return [];
  const cc = String(countryCode).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return [];

  const cached = wikimediaCountryCache.get(cc);
  if (cached && Date.now() - cached.ts < WIKIMEDIA_CACHE_TTL_MS) {
    return cached.items.slice(0, limit);
  }
  const existing = wikimediaInFlight.get(cc);
  if (existing) {
    const res = await existing;
    return res.slice(0, limit);
  }

  const task = (async () => {
    const ua = 'GlobalTopicPulse3D/1.8 (https://github.com/MinaryHub/global-topic-pulse-3d)';
    const offsetsMs = [32 * 3600 * 1000, 56 * 3600 * 1000];
    try {
      let json = null;
      for (const offset of offsetsMs) {
        const dt = new Date(Date.now() - offset);
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const d = String(dt.getUTCDate()).padStart(2, '0');
        const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/${encodeURIComponent(cc)}/all-access/${y}/${m}/${d}`;
        const resp = await fetch(url, {
          headers: { 'User-Agent': ua },
          signal: AbortSignal.timeout(2800),
        });
        if (resp.ok) {
          json = await resp.json().catch(() => null);
          break;
        }
        if (resp.status !== 404) break;
      }

      const rawArticles = Array.isArray(json?.items?.[0]?.articles) ? json.items[0].articles : [];
      const items = [];
      const seen = new Set();
      for (const a of rawArticles) {
        const project = String(a?.project || '').trim();
        if (!project.endsWith('.wikipedia')) continue;
        const rawArt = String(a?.article || '').trim();
        if (!rawArt || rawArt.includes(':')) continue;
        const lowerArt = rawArt.toLowerCase();
        if (WIKI_SKIP_TITLES.has(lowerArt)) continue;
        const cleanTitle = rawArt.replace(/_/g, ' ').trim();
        if (cleanTitle.length < 2 || /^\d+$/.test(cleanTitle)) continue;
        const dedupeKey = normalizeCompareText(cleanTitle);
        if (!dedupeKey || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        const views = Number(a?.views_ceil) || 0;
        const traffic =
          views >= 1_000_000
            ? `${(views / 1_000_000).toFixed(1)}M`
            : views >= 1_000
              ? `${Math.round(views / 1_000)}K`
              : String(views);

        items.push({
          id: `wk-${cc}-${Buffer.from(rawArt).toString('base64url').slice(0, 14)}`,
          title: cleanTitle,
          originalTitle: cleanTitle,
          keyword: cleanTitle,
          traffic,
          publisher: `${project}.org`,
          url: `https://${project}.org/wiki/${encodeURIComponent(rawArt)}`,
          publishedAt: new Date().toISOString(),
          sourceType: 'TREND',
          channel: 'WIKI',
          platform: 'Wikipedia',
          category: classifyTopicCategory(cleanTitle, 'TREND'),
          tags: [cleanTitle],
        });
        if (items.length >= 10) break;
      }

      wikimediaCountryCache.set(cc, { ts: Date.now(), items });
      return items;
    } catch {
      wikimediaCountryCache.set(cc, { ts: Date.now(), items: [] });
      return [];
    } finally {
      wikimediaInFlight.delete(cc);
    }
  })();

  wikimediaInFlight.set(cc, task);
  const res = await task;
  return res.slice(0, limit);
}

async function fetchBlueskyTrendingTopics(limit = 10) {
  if (Date.now() - globalBlueskyCache.ts < 90 * 1000 && globalBlueskyCache.items.length > 0) {
    return globalBlueskyCache.items.slice(0, limit);
  }
  try {
    const url = `https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrendingTopics?limit=${limit}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(2800),
    });
    if (!resp.ok) return globalBlueskyCache.items.slice(0, limit);
    const data = await resp.json().catch(() => null);
    const topics = Array.isArray(data?.topics) ? data.topics : [];
    const items = topics
      .map((t, idx) => {
        const name = String(t?.displayName || t?.topic || '').trim();
        if (!name) return null;
        const desc = String(t?.description || '').trim();
        const originalTitle = desc ? `${name} — ${desc}` : name;
        const rawLink = String(t?.link || '').trim();
        const urlResolved = rawLink.startsWith('http')
          ? rawLink
          : `https://bsky.app${rawLink.startsWith('/') ? rawLink : ''}`;
        return {
          id: `bsky-${idx}-${Buffer.from(name).toString('base64url').slice(0, 12)}`,
          title: originalTitle,
          originalTitle,
          keyword: name,
          publisher: 'Bluesky Pulse',
          url: urlResolved,
          publishedAt: new Date().toISOString(),
          sourceType: 'SNS',
          channel: 'BLUESKY',
          platform: 'Bluesky',
          category: classifyTopicCategory(`${name} ${desc}`, 'SNS'),
          tags: [name],
        };
      })
      .filter(Boolean);
    globalBlueskyCache = { ts: Date.now(), items };
    return items.slice(0, limit);
  } catch {
    return globalBlueskyCache.items.slice(0, limit);
  }
}

async function fetchMastodonTagPosts(tag, limit = 4) {
  const cleanTag = String(tag || '').replace(/[^A-Za-z0-9가-힣_]/g, '').toLowerCase();
  if (!cleanTag) return [];
  try {
    const url = `https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(cleanTag)}?limit=${limit}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(3400),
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
          channel: 'MASTODON',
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
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(3400),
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
        channel: 'HN',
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
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(2800),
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

function isAlreadyTargetLang(input, tl, hintLang = 'auto') {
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
  return null;
}

function storeTranslationCache(cacheKey, value) {
  if (translationCache.size > 6000) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey) translationCache.delete(oldestKey);
  }
  translationCache.set(cacheKey, { ts: Date.now(), value });
}

function buildTranslationValue(input, translatedRaw, detectedRaw, tl, hintLang = 'auto') {
  const translated = String(translatedRaw || '').trim() || input;
  const sourceLang = normalizeSourceLangCode(detectedRaw, hintLang === 'auto' ? tl : hintLang);
  const isSameLang = sourceLang.toLowerCase() === tl;
  const isTranslated =
    !isSameLang &&
    normalizeCompareText(translated) !== normalizeCompareText(input) &&
    translated.length > 0;
  return { translated, sourceLang, isTranslated };
}

async function translateTextCached(text, targetLang = 'en', hintLang = 'auto') {
  const input = String(text || '').trim();
  const tl = targetLang === 'ko' ? 'ko' : 'en';
  if (!input) {
    return { translated: '', sourceLang: normalizeSourceLangCode(hintLang, tl), isTranslated: false };
  }

  const fast = isAlreadyTargetLang(input, tl, hintLang);
  if (fast) return fast;

  const cacheKey = `${tl}:${input}`;
  const cached = translationCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TRANSLATION_CACHE_TTL_MS) {
    return cached.value;
  }

  // Primary: clients5 multi-q endpoint (avoids translate.googleapis.com 429 limits)
  try {
    const body = new URLSearchParams();
    body.append('q', input);
    const resp = await fetch(
      `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(tl)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'GlobalTopicPulse3D/1.8',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(3400),
      }
    );
    if (resp.ok) {
      const data = await resp.json().catch(() => null);
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0];
        const translatedRaw = Array.isArray(first) ? first[0] : typeof first === 'string' ? first : '';
        const detectedRaw = Array.isArray(first) && typeof first[1] === 'string' ? first[1] : hintLang;
        if (translatedRaw) {
          const value = buildTranslationValue(input, translatedRaw, detectedRaw, tl, hintLang);
          storeTranslationCache(cacheKey, value);
          return value;
        }
      }
    }
  } catch {
    // Fallback to gtx below
  }

  // Fallback: translate.googleapis.com gtx endpoint
  try {
    const u = new URL('https://translate.googleapis.com/translate_a/single');
    u.searchParams.set('client', 'gtx');
    u.searchParams.set('sl', 'auto');
    u.searchParams.set('tl', tl);
    u.searchParams.set('dt', 't');
    u.searchParams.set('q', input);

    const resp = await fetch(u, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.8' },
      signal: AbortSignal.timeout(3400),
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
    const value = buildTranslationValue(input, translated, detectedRaw, tl, hintLang);
    storeTranslationCache(cacheKey, value);
    return value;
  } catch {
    return {
      translated: input,
      sourceLang: normalizeSourceLangCode(hintLang, tl),
      isTranslated: false,
    };
  }
}

async function translateBatchCached(entries, targetLang = 'en') {
  const tl = targetLang === 'ko' ? 'ko' : 'en';
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const results = new Array(entries.length);
  const uncachedByText = new Map();

  for (let i = 0; i < entries.length; i++) {
    const rawText = String(entries[i]?.text || '').trim();
    const hintLang = entries[i]?.hintLang || 'auto';
    if (!rawText) {
      results[i] = {
        translated: '',
        sourceLang: normalizeSourceLangCode(hintLang, tl),
        isTranslated: false,
      };
      continue;
    }

    const fast = isAlreadyTargetLang(rawText, tl, hintLang);
    if (fast) {
      results[i] = fast;
      continue;
    }

    const cacheKey = `${tl}:${rawText}`;
    const cached = translationCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < TRANSLATION_CACHE_TTL_MS) {
      results[i] = cached.value;
      continue;
    }

    let bucket = uncachedByText.get(rawText);
    if (!bucket) {
      bucket = { text: rawText, hintLang, indices: [] };
      uncachedByText.set(rawText, bucket);
    }
    bucket.indices.push(i);
  }

  const uniquePending = [...uncachedByText.values()];
  if (uniquePending.length === 0) return results;

  const CHUNK_SIZE = 24;
  const chunks = [];
  for (let i = 0; i < uniquePending.length; i += CHUNK_SIZE) {
    chunks.push(uniquePending.slice(i, i + CHUNK_SIZE));
  }

  await mapWithConcurrency(chunks, 4, async (chunk) => {
    let batchOk = false;
    try {
      const body = new URLSearchParams();
      for (const item of chunk) {
        body.append('q', item.text);
      }
      const resp = await fetch(
        `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${encodeURIComponent(tl)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            'User-Agent': 'GlobalTopicPulse3D/1.8',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(4000),
        }
      );
      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (Array.isArray(data) && data.length === chunk.length) {
          batchOk = true;
          for (let j = 0; j < chunk.length; j++) {
            const item = chunk[j];
            const el = data[j];
            const translatedRaw = Array.isArray(el) ? el[0] : typeof el === 'string' ? el : item.text;
            const detectedRaw =
              Array.isArray(el) && typeof el[1] === 'string' ? el[1] : item.hintLang;
            const value = buildTranslationValue(
              item.text,
              translatedRaw,
              detectedRaw,
              tl,
              item.hintLang
            );
            storeTranslationCache(`${tl}:${item.text}`, value);
            for (const idx of item.indices) {
              results[idx] = value;
            }
          }
        }
      }
    } catch {
      batchOk = false;
    }

    if (!batchOk) {
      await mapWithConcurrency(chunk, 4, async (item) => {
        const value = await translateTextCached(item.text, tl, item.hintLang);
        for (const idx of item.indices) {
          results[idx] = value;
        }
      });
    }
  });

  // Safety guard so no slot is ever undefined
  for (let i = 0; i < entries.length; i++) {
    if (!results[i]) {
      const txt = String(entries[i]?.text || '').trim();
      results[i] = {
        translated: txt,
        sourceLang: normalizeSourceLangCode(entries[i]?.hintLang || 'auto', tl),
        isTranslated: false,
      };
    }
  }

  return results;
}

function localizePlatform(item, lang = 'en') {
  if (item.channel === 'WIKI') {
    const t = item.traffic ? ` (${item.traffic})` : '';
    return lang === 'ko' ? `위키 급상승${t}` : `Wiki Surge${t}`;
  }
  if (item.channel === 'BLUESKY' || item.platform === 'Bluesky') {
    return 'Bluesky';
  }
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

function interleaveUniqueItems(listA = [], listB = [], maxLen = 12) {
  const out = [];
  const seen = new Set();
  const max = Math.max(listA.length, listB.length);
  for (let i = 0; i < max; i++) {
    for (const item of [listA[i], listB[i]]) {
      if (!item) continue;
      const key = normalizeCompareText(item.keyword || item.originalTitle || item.title).slice(0, 32);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= maxLen) return out;
    }
  }
  return out;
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

function computeRawHubBundle(meta, place, edition, primaryNews, trends, snsCombined, hasExtra) {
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

  return {
    edition,
    primaryNews,
    trends,
    snsCombined,
    rankedRaw,
    keywords,
    buzzScore,
    dominantCategory,
    hasExtra,
  };
}

const MULTI_HUB_COUNTRIES = new Set(['US']);

function filterRelevantBluesky(bskyGlobal, meta, place, existingCount) {
  if (!Array.isArray(bskyGlobal) || bskyGlobal.length === 0) return [];
  const needles = [place.name, meta.nameEn, meta.countryLabelEn, ...(meta.snsTags || [])]
    .map((s) => String(s || '').trim().toLowerCase())
    .filter((s) => s.length >= 3);

  const matched = bskyGlobal.filter((item) => {
    const hay = `${item.keyword || ''} ${item.originalTitle || ''}`.toLowerCase();
    return needles.some((n) => hay.includes(n));
  });
  if (matched.length > 0) return matched.slice(0, 3);
  if (existingCount < 3) return bskyGlobal.slice(0, 2);
  return [];
}

async function collectRawTopicsForHub(meta, place, includeExtra = false) {
  const cached = rawHubTopicCache.get(meta.id);
  if (cached && Date.now() - cached.ts < RAW_TOPIC_CACHE_TTL_MS) {
    if (!includeExtra || cached.data.hasExtra) {
      return cached.data;
    }
    const edition = cached.data.edition;
    const localQuery = meta.nativeQuery || meta.newsQueryEn || place.name;
    const searchNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(localQuery)}&hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;

    const [localNews, wikiItems, mastoPosts, hnPosts, bskyGlobal] = await Promise.all([
      fetchGoogleNewsRss(searchNewsUrl, 8, 'NEWS', 'en'),
      fetchWikimediaCountryTop(meta.countryCode, 6),
      fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, 5),
      fetchHackerNewsLive(meta.hnQuery || place.name, 4, 'en'),
      fetchBlueskyTrendingTopics(8),
    ]);

    const mergedNews = interleaveUniqueItems(
      meta.isCountryLevel ? cached.data.primaryNews : localNews,
      meta.isCountryLevel ? localNews : cached.data.primaryNews,
      12
    );
    const surgeCombined = interleaveUniqueItems(cached.data.trends, wikiItems, 12);
    const bskyMatched = filterRelevantBluesky(
      bskyGlobal,
      meta,
      place,
      mastoPosts.length + hnPosts.length
    );
    const snsCombined = [...mastoPosts, ...hnPosts, ...bskyMatched].sort(
      (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
    );
    const upgraded = computeRawHubBundle(
      meta,
      place,
      edition,
      mergedNews,
      surgeCombined,
      snsCombined,
      true
    );
    rawHubTopicCache.set(meta.id, { ts: Date.now(), data: upgraded });
    return upgraded;
  }

  const edition = getLocalNewsEdition(meta.countryCode);
  const localQuery = meta.nativeQuery || meta.newsQueryEn || place.name;
  const searchNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(localQuery)}&hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;
  const nationalTopUrl = `https://news.google.com/rss?hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;
  const useNationalPrimary =
    meta.isCountryLevel || (!MULTI_HUB_COUNTRIES.has(meta.countryCode) && !edition.forceSearchQuery);

  let primaryNews = [];
  let surgeCombined = [];
  let snsCombined = [];

  if (includeExtra) {
    const [nationalNews, localNews, trends, wikiItems, mastoPosts, hnPosts, bskyGlobal] =
      await Promise.all([
        edition.forceSearchQuery ? Promise.resolve([]) : fetchGoogleNewsRss(nationalTopUrl, 8, 'NEWS', 'en'),
        fetchGoogleNewsRss(searchNewsUrl, 8, 'NEWS', 'en'),
        fetchCountryTrends(meta.countryCode),
        fetchWikimediaCountryTop(meta.countryCode, 6),
        fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, 5),
        fetchHackerNewsLive(meta.hnQuery || place.name, 4, 'en'),
        fetchBlueskyTrendingTopics(8),
      ]);
    primaryNews = interleaveUniqueItems(
      meta.isCountryLevel ? nationalNews : localNews,
      meta.isCountryLevel ? localNews : nationalNews,
      12
    );
    surgeCombined = interleaveUniqueItems(trends, wikiItems, 12);
    const bskyMatched = filterRelevantBluesky(
      bskyGlobal,
      meta,
      place,
      mastoPosts.length + hnPosts.length
    );
    snsCombined = [...mastoPosts, ...hnPosts, ...bskyMatched].sort(
      (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
    );
  } else {
    const [initialNews, trends] = await Promise.all([
      fetchGoogleNewsRss(useNationalPrimary ? nationalTopUrl : searchNewsUrl, 8, 'NEWS', 'en'),
      fetchCountryTrends(meta.countryCode),
    ]);
    primaryNews = initialNews;
    if (primaryNews.length === 0 && trends.length === 0) {
      primaryNews = await fetchGoogleNewsRss(
        useNationalPrimary ? searchNewsUrl : nationalTopUrl,
        8,
        'NEWS',
        'en'
      );
    }
    surgeCombined = trends;
  }

  const data = computeRawHubBundle(
    meta,
    place,
    edition,
    primaryNews,
    surgeCombined,
    snsCombined,
    includeExtra
  );
  rawHubTopicCache.set(meta.id, { ts: Date.now(), data });
  return data;
}

function makeFallbackFirstRaw(meta, place, lang, dominantCategory) {
  return {
    id: `${meta.id}-fallback-1`,
    title: lang === 'ko' ? `${place.name} 실시간 트렌드` : `Live updates in ${place.name}`,
    originalTitle: `${place.name} live updates`,
    publisher: 'PULSE 3D',
    url: place.mapUri || 'https://github.com/MinaryHub/global-topic-pulse-3d',
    publishedAt: new Date().toISOString(),
    sourceType: 'NEWS',
    channel: 'NEWS',
    platform: 'Live News',
    category: dominantCategory,
  };
}

function applyTranslationToItem(item, rank, tr, lang, hubId) {
  const originalTitle = String(item.originalTitle || item.title || '').trim();
  const rawId = String(item.id || `rank-${rank}`);
  return {
    ...item,
    id: rawId.startsWith(`${hubId}::`) ? rawId : `${hubId}::${rawId}`,
    rank,
    title: tr.translated || originalTitle,
    originalTitle,
    translatedTitle: tr.translated || originalTitle,
    sourceLang: tr.sourceLang,
    isTranslated: tr.isTranslated,
    platform: localizePlatform(item, lang),
  };
}

function assembleHubTopicBundle({
  meta,
  raw,
  lang,
  firstRaw,
  origShort,
  shortTr,
  fullTr,
  topTopics,
  deep,
  newsTranslated,
  trendsTranslated,
  snsTranslated,
}) {
  const { edition, primaryNews, trends, snsCombined, keywords, buzzScore, dominantCategory } = raw;
  const scopedFirstId = String(firstRaw.id || 'rank-1').startsWith(`${meta.id}::`)
    ? String(firstRaw.id)
    : `${meta.id}::${firstRaw.id || 'rank-1'}`;

  const topTopic = {
    rank: 1,
    id: scopedFirstId,
    originalLabel: origShort,
    translatedLabel: makeShortTrendLabel(shortTr.translated || origShort, [], ''),
    originalTitle: firstRaw.originalTitle,
    translatedTitle: fullTr.translated || firstRaw.originalTitle,
    sourceLang: normalizeSourceLangCode(
      fullTr.sourceLang || shortTr.sourceLang,
      edition.langHint
    ),
    isTranslated: Boolean(shortTr.isTranslated || fullTr.isTranslated),
    traffic: firstRaw.traffic || undefined,
    channel: firstRaw.channel || firstRaw.sourceType,
    category: firstRaw.category || dominantCategory,
    sourceType: firstRaw.sourceType,
    platform: localizePlatform(firstRaw, lang),
    publisher: firstRaw.publisher,
    url: firstRaw.url,
    publishedAt: firstRaw.publishedAt,
  };

  const normalizedTopTopics =
    topTopics.length > 0
      ? [
          {
            ...topTopics[0],
            id: scopedFirstId,
            rank: 1,
            title: topTopic.translatedTitle,
            originalTitle: topTopic.originalTitle,
            translatedTitle: topTopic.translatedTitle,
            sourceLang: topTopic.sourceLang,
            isTranslated: topTopic.isTranslated,
            platform: topTopic.platform,
          },
          ...topTopics.slice(1),
        ]
      : [
          {
            ...firstRaw,
            id: scopedFirstId,
            rank: 1,
            title: topTopic.translatedTitle,
            originalTitle: topTopic.originalTitle,
            translatedTitle: topTopic.translatedTitle,
            sourceLang: topTopic.sourceLang,
            isTranslated: topTopic.isTranslated,
            platform: topTopic.platform,
          },
        ];

  return {
    buzzScore,
    dominantCategory: topTopic.category || dominantCategory,
    leadHeadline: topTopic.translatedTitle,
    topTrendTitle: topTopic.translatedLabel,
    topTopic,
    topTopics: normalizedTopTopics,
    keywords,
    counts: {
      news: primaryNews.length,
      sns: snsCombined.length,
      trends: trends.length,
      total: primaryNews.length + snsCombined.length + trends.length,
    },
    previewTopics: normalizedTopTopics.slice(0, 3),
    ...(deep
      ? {
          news: newsTranslated || normalizedTopTopics.filter((t) => t.sourceType === 'NEWS'),
          trends: trendsTranslated || normalizedTopTopics.filter((t) => t.sourceType === 'TREND'),
          sns: snsTranslated || normalizedTopTopics.filter((t) => t.sourceType === 'SNS'),
        }
      : {}),
  };
}

async function collectTopicsForHub(meta, place, lang = 'en', deep = false) {
  const cacheKey = `${meta.id}:${lang}:${deep ? 'deep' : 'summary'}`;
  const cached = hubTopicCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
    return cached.data;
  }

  const raw = await collectRawTopicsForHub(meta, place, deep);
  const { edition, primaryNews, trends, snsCombined, rankedRaw, keywords, dominantCategory } = raw;
  const firstRaw = rankedRaw[0] || makeFallbackFirstRaw(meta, place, lang, dominantCategory);
  const origShort = makeShortTrendLabel(firstRaw.originalTitle, keywords, firstRaw.keyword || '');

  const topSlice = rankedRaw.length > 0 ? rankedRaw.slice(0, deep ? 10 : 3) : [firstRaw];
  const newsSlice = deep ? primaryNews.slice(0, 10) : [];
  const trendsSlice = deep ? trends.slice(0, 10) : [];
  const snsSlice = deep ? snsCombined.slice(0, 10) : [];

  const batchEntries = [];
  const addEntry = (text, hintLang = edition.langHint) => {
    const idx = batchEntries.length;
    batchEntries.push({ text: String(text || '').trim(), hintLang });
    return idx;
  };

  const shortIdx = addEntry(origShort);
  const topIndices = topSlice.map((it) => addEntry(it.originalTitle || it.title));
  const newsIndices = newsSlice.map((it) => addEntry(it.originalTitle || it.title));
  const trendsIndices = trendsSlice.map((it) =>
    addEntry(it.originalTitle || it.title, it.channel === 'WIKI' ? 'auto' : edition.langHint)
  );
  const snsIndices = snsSlice.map((it) =>
    addEntry(it.originalTitle || it.title, it.channel === 'BLUESKY' || it.channel === 'HN' ? 'en' : 'auto')
  );

  const translated = await translateBatchCached(batchEntries, lang);
  const shortTr = translated[shortIdx];
  const fullTr = translated[topIndices[0]];
  const topTopics = topSlice.map((it, i) =>
    applyTranslationToItem(it, i + 1, translated[topIndices[i]], lang, meta.id)
  );
  const newsTranslated = deep
    ? newsSlice.map((it, i) =>
        applyTranslationToItem(it, i + 1, translated[newsIndices[i]], lang, meta.id)
      )
    : undefined;
  const trendsTranslated = deep
    ? trendsSlice.map((it, i) =>
        applyTranslationToItem(it, i + 1, translated[trendsIndices[i]], lang, meta.id)
      )
    : undefined;
  const snsTranslated = deep
    ? snsSlice.map((it, i) =>
        applyTranslationToItem(it, i + 1, translated[snsIndices[i]], lang, meta.id)
      )
    : undefined;

  const result = assembleHubTopicBundle({
    meta,
    raw,
    lang,
    firstRaw,
    origShort,
    shortTr,
    fullTr,
    topTopics,
    deep,
    newsTranslated,
    trendsTranslated,
    snsTranslated,
  });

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
        a.buzzScore >= 82 &&
        b.buzzScore >= 82 &&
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
      if (arcs.length >= 24) return arcs;
    }
  }
  return arcs;
}

const SUMMARY_EXTRA_STOPWORDS = new Set([
  'video', 'watch', 'times', 'post', 'daily', 'press', 'media', 'world', 'global',
  'state', 'national', 'international', 'official', 'latest', 'people', 'million',
  'billion', 'percent', 'month', 'week', 'days', 'hours', 'night', 'morning',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'against', 'under', 'between', 'through', 'during', 'without', 'within', 'around', 'across',
  'good', 'great', 'best', 'major', 'early', 'late', 'next', 'last', 'many', 'other',
  'every', 'still', 'just', 'also', 'back', 'down', 'says', 'said', 'told', 'calls', 'called',
  '2025', '2026', '2027', 'http', 'https', 'www', 'com', 'org', 'net',
  '속보', '단독', '종합', '포토', '영상', '뉴스', '오늘', '내일', '어제', '시간',
  '한국', '미국', '일본', '중국', '영국', '프랑스', '독일', '세계', '글로벌', '대한',
  '미국의', '한국의', '중국의', '일본의', '영국의', '있습니다', '했습니다', '됩니다', '밝혔다', '전했다',
  '있다', '했다', '한다', '위해', '통해', '에서', '으로', '까지', '부터', '대해',
  '하는', '되는', '있는', '없는', '것으로', '가운데', '관련', '예정', '오전', '오후',
  '좋은', '새로운', '많은', '크게', '함께', '최근', '지난', '다음', '이상', '이하',
  '통한', '따른', '위한', '공격에', '맞서',
  '가장', '모든', '다른', '다시', '현재', '올해', '내년', '지속', '공개', '발표',
]);

const SUMMARY_CAT_LABELS = {
  en: {
    BREAKING: 'Breaking',
    ECONOMY: 'Markets',
    TECH: 'Tech & AI',
    SNS: 'Social',
    CULTURE: 'Culture',
  },
  ko: {
    BREAKING: '속보',
    ECONOMY: '경제',
    TECH: '테크·AI',
    SNS: 'SNS',
    CULTURE: '문화',
  },
};

function buildGlobalPulseSummary(hubs, globalSnsTags = [], blueskyItems = [], lang = 'en') {
  const uniqueCountries = new Set(hubs.map((h) => h.countryCode).filter(Boolean));
  const totalCountries = uniqueCountries.size;
  const totalHubs = hubs.length;
  const totalSignals = hubs.reduce((sum, h) => sum + (h.counts?.total || 0), 0);
  const totalNewsCount = hubs.reduce((sum, h) => sum + (h.counts?.news || 0), 0);
  const totalTrendsCount = hubs.reduce((sum, h) => sum + (h.counts?.trends || 0), 0);
  const avgBuzzScore =
    totalHubs > 0
      ? Math.round(hubs.reduce((sum, h) => sum + (h.buzzScore || 0), 0) / totalHubs)
      : 0;

  const allCats = ['BREAKING', 'ECONOMY', 'TECH', 'SNS', 'CULTURE'];
  const catCounts = new Map(allCats.map((c) => [c, 0]));
  for (const h of hubs) {
    const c = catCounts.has(h.dominantCategory) ? h.dominantCategory : 'BREAKING';
    catCounts.set(c, (catCounts.get(c) || 0) + 1);
  }
  const categoryBreakdown = allCats
    .map((category) => {
      const count = catCounts.get(category) || 0;
      const sharePct = totalHubs > 0 ? Math.round((count / totalHubs) * 100) : 0;
      return { category, count, sharePct };
    })
    .sort((a, b) => b.count - a.count);

  const geoIgnore = new Set([...STOPWORDS, ...SUMMARY_EXTRA_STOPWORDS]);
  for (const h of hubs) {
    for (const part of [h.name, h.countryName, h.countryCode]) {
      for (const tok of String(part || '').toLowerCase().split(/[\s,.-]+/)) {
        if (tok.length >= 2) geoIgnore.add(tok);
      }
    }
  }

  const themeMap = new Map();
  for (const h of hubs) {
    const previewJoined = (h.previewTopics || [])
      .slice(0, 3)
      .map((p) => p.translatedTitle || p.title || '')
      .join(' ');
    const text = `${h.topTopic?.translatedLabel || ''} ${previewJoined} ${(h.keywords || []).slice(0, 4).join(' ')}`;
    const rawTokens = text.match(/[가-힣]{2,12}|[A-Za-z][A-Za-z0-9'-]{2,17}/g) || [];
    const seenInHub = new Set();
    for (const rawTok of rawTokens) {
      const cleaned = rawTok.replace(/^['-]+|['-]+$/g, '');
      const key = cleaned.toLowerCase();
      if (!cleaned || key.length < (/[가-힣]/.test(cleaned) ? 2 : 3)) continue;
      if (/^\d+$/.test(key) || geoIgnore.has(key) || seenInHub.has(key)) continue;
      seenInHub.add(key);

      let entry = themeMap.get(key);
      if (!entry) {
        entry = {
          keyword: cleaned,
          countries: new Set(),
          hubIds: [],
          buzzWeight: 0,
          catTally: new Map(),
        };
        themeMap.set(key, entry);
      }
      entry.countries.add(h.countryCode);
      entry.hubIds.push(h.id);
      entry.buzzWeight += h.buzzScore || 50;
      entry.catTally.set(
        h.dominantCategory,
        (entry.catTally.get(h.dominantCategory) || 0) + 1
      );
      if (/^[A-Z]/.test(cleaned) && !/^[A-Z]/.test(entry.keyword)) {
        entry.keyword = cleaned;
      }
    }
  }

  const multiCountryThemes = [...themeMap.values()]
    .filter((t) => t.countries.size >= 2)
    .sort((a, b) => b.countries.size * 100 + b.buzzWeight - (a.countries.size * 100 + a.buzzWeight))
    .slice(0, 8)
    .map((t) => {
      const topCat =
        [...t.catTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'BREAKING';
      return {
        keyword: t.keyword,
        countryCount: t.countries.size,
        countryCodes: [...t.countries],
        hubIds: t.hubIds,
        leadHubId: t.hubIds[0],
        category: topCat,
      };
    });

  const topThemes = [...multiCountryThemes];
  if (topThemes.length < 4) {
    const usedKeys = new Set(topThemes.map((t) => t.keyword.toLowerCase()));
    const singleCandidates = [...themeMap.values()]
      .filter((t) => !usedKeys.has(t.keyword.toLowerCase()))
      .sort((a, b) => b.buzzWeight - a.buzzWeight);
    for (const t of singleCandidates) {
      usedKeys.add(t.keyword.toLowerCase());
      const topCat =
        [...t.catTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'BREAKING';
      topThemes.push({
        keyword: t.keyword,
        countryCount: t.countries.size,
        countryCodes: [...t.countries],
        hubIds: t.hubIds,
        leadHubId: t.hubIds[0],
        category: topCat,
      });
      if (topThemes.length >= 8) break;
    }
  }

  const macroRegions = ['APAC', 'EUR', 'AMER_N', 'AMER_S', 'MEA'];
  const regionalLeaders = macroRegions
    .map((region) => {
      const inRegion = hubs.filter((h) => h.region === region);
      if (inRegion.length === 0) return null;
      const lead = inRegion[0];
      return {
        region,
        hubCount: inRegion.length,
        hubId: lead.id,
        hubName: lead.name,
        countryCode: lead.countryCode,
        countryName: lead.countryName,
        category: lead.dominantCategory,
        headline: lead.topTopic?.translatedLabel || lead.topTrendTitle || lead.leadHeadline,
        buzzScore: lead.buzzScore,
      };
    })
    .filter(Boolean);

  const isKo = lang === 'ko';
  const sourceBreakdown = [
    {
      id: 'GOOGLE_NEWS',
      label: isKo ? '국가·도시 헤드라인 뉴스' : 'National & Local News',
      count: totalNewsCount,
      unit: isKo ? '건' : 'items',
      color: '#2B95FF',
    },
    {
      id: 'GOOGLE_TRENDS',
      label: isKo ? '구글 급상승 검색어' : 'Google Search Surge',
      count: totalTrendsCount,
      unit: isKo ? '건' : 'surges',
      color: '#FF5A36',
    },
    {
      id: 'WIKIMEDIA',
      label: isKo ? '위키미디어 국가별 조회 급증' : 'Wikipedia Readership',
      count: Math.max(totalCountries, 60),
      unit: isKo ? '개국 연동' : 'countries',
      color: '#19B885',
    },
    {
      id: 'BLUESKY',
      label: isKo ? '블루스카이 실시간 이슈' : 'Bluesky Social Pulse',
      count: Array.isArray(blueskyItems) ? blueskyItems.length : 0,
      unit: isKo ? '토픽' : 'topics',
      color: '#EB4770',
    },
    {
      id: 'MASTODON',
      label: isKo ? '마스토돈 글로벌 해시태그' : 'Mastodon Hashtags',
      count: Array.isArray(globalSnsTags) ? globalSnsTags.length : 0,
      unit: isKo ? '태그' : 'tags',
      color: '#E5A91A',
    },
    {
      id: 'HACKER_NEWS',
      label: isKo ? '해커뉴스 글로벌 커뮤니티' : 'Hacker News Tech',
      count: totalHubs,
      unit: isKo ? '거점 연동' : 'hubs',
      color: '#F27A24',
    },
  ];

  const socialPulse = [
    ...(Array.isArray(blueskyItems) ? blueskyItems.slice(0, 4) : []).map((b) => ({
      label: b.translatedLabel || b.keyword || b.title,
      platform: 'Bluesky',
      url: b.url,
      meta: 'Live',
    })),
    ...(Array.isArray(globalSnsTags) ? globalSnsTags.slice(0, 3) : []).map((t) => ({
      label: `#${t.name}`,
      platform: 'Mastodon',
      url: t.url || `https://mastodon.social/tags/${encodeURIComponent(t.name)}`,
      meta: t.uses ? `${t.uses}` : undefined,
    })),
  ].slice(0, 6);

  const catLabels = SUMMARY_CAT_LABELS[lang] || SUMMARY_CAT_LABELS.en;
  const topCat1 = categoryBreakdown[0];
  const topCat2 = categoryBreakdown[1];
  const themeNames = topThemes.slice(0, 3).map((t) => t.keyword);
  const topCities = hubs.slice(0, 3).map((h) => h.name);

  let digest;
  if (lang === 'ko') {
    const catPhrase =
      topCat2 && topCat2.count > 0
        ? `${catLabels[topCat1.category]}(${topCat1.sharePct}%)·${catLabels[topCat2.category]}(${topCat2.sharePct}%)`
        : `${catLabels[topCat1?.category || 'BREAKING']}(${topCat1?.sharePct || 0}%)`;
    const themePhrase =
      themeNames.length > 0
        ? `${themeNames.map((w) => `‘${w}’`).join(', ')} 키워드가 여러 국가에서 동시 부상하고 있습니다.`
        : '각 권역별 속보와 급상승 이슈가 실시간으로 집계되고 있습니다.';
    const cityPhrase =
      topCities.length > 0 ? `현재 ${topCities.join('·')}의 트래픽 지수가 가장 높습니다.` : '';
    digest = `전 세계 ${totalCountries}개국에서 ${catPhrase} 이슈가 주도하며 ${themePhrase} ${cityPhrase}`.trim();
  } else {
    const catPhrase =
      topCat2 && topCat2.count > 0
        ? `${catLabels[topCat1.category]} (${topCat1.sharePct}%) and ${catLabels[topCat2.category]} (${topCat2.sharePct}%)`
        : `${catLabels[topCat1?.category || 'BREAKING']} (${topCat1?.sharePct || 0}%)`;
    const themePhrase =
      themeNames.length > 0
        ? `Cross-border attention converges around ${themeNames.join(', ')}.`
        : 'Live headlines and surging searches are active across all regions.';
    const cityPhrase =
      topCities.length > 0 ? `Peak velocity in ${topCities.join(', ')}.` : '';
    digest = `Across ${totalCountries} countries, ${catPhrase} lead global momentum. ${themePhrase} ${cityPhrase}`.trim();
  }

  return {
    totalCountries,
    totalHubs,
    totalSignals,
    avgBuzzScore,
    categoryBreakdown,
    topThemes,
    regionalLeaders,
    sourceBreakdown,
    socialPulse,
    digest,
  };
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

async function buildPulseSnapshot(lang = 'en', forceRefresh = false) {
  const existingSnap = globalPulseSnapshots.get(lang);
  if (!forceRefresh && existingSnap?.payload && Date.now() - existingSnap.ts < TOPIC_CACHE_TTL_MS) {
    return { payload: existingSnap.payload, fromCache: true };
  }

  const [rawEntries, globalMastodon, blueskyRaw] = await Promise.all([
    mapWithConcurrency(GLOBAL_HUB_CATALOG, 18, async (meta) => {
      const place = hubMetaToPlace(meta, lang);
      const raw = await collectRawTopicsForHub(meta, place, false);
      const firstRaw =
        raw.rankedRaw[0] || makeFallbackFirstRaw(meta, place, lang, raw.dominantCategory);
      const origShort = makeShortTrendLabel(
        firstRaw.originalTitle,
        raw.keywords,
        firstRaw.keyword || ''
      );
      const previewRaw = raw.rankedRaw.length > 0 ? raw.rankedRaw.slice(0, 3) : [firstRaw];
      return { meta, place, raw, firstRaw, origShort, previewRaw };
    }),
    fetchGlobalMastodonTrends(),
    fetchBlueskyTrendingTopics(8),
  ]);

  // Single multi-q POST translation wave covering all 73 hubs (short label + Top 3 preview titles) & Bluesky pulse
  const batchEntries = [];
  const addEntry = (text, hintLang = 'auto') => {
    const idx = batchEntries.length;
    batchEntries.push({ text: String(text || '').trim(), hintLang });
    return idx;
  };

  const hubRefIndices = rawEntries.map((entry) => {
    const hint = entry.raw.edition.langHint;
    const shortIdx = addEntry(entry.origShort, hint);
    const previewIndices = entry.previewRaw.map((item) =>
      addEntry(item.originalTitle || item.title, hint)
    );
    return { shortIdx, previewIndices };
  });

  const bskyRefIndices = (blueskyRaw || []).map((b) => addEntry(b.keyword || b.title, 'en'));

  const translated = await translateBatchCached(batchEntries, lang);

  const resolvedHubs = rawEntries.map((entry, i) => {
    const { meta, place, raw, firstRaw, origShort, previewRaw } = entry;
    const { shortIdx, previewIndices } = hubRefIndices[i];
    const shortTr = translated[shortIdx];
    const fullTr = translated[previewIndices[0]];
    const topTopics = previewRaw.map((item, k) =>
      applyTranslationToItem(item, k + 1, translated[previewIndices[k]], lang, meta.id)
    );

    const topicBundle = assembleHubTopicBundle({
      meta,
      raw,
      lang,
      firstRaw,
      origShort,
      shortTr,
      fullTr,
      topTopics,
      deep: false,
    });

    hubTopicCache.set(`${meta.id}:${lang}:summary`, { ts: Date.now(), data: topicBundle });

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
  });

  const blueskyLocalized = (blueskyRaw || []).map((b, i) => ({
    ...b,
    translatedLabel: translated[bskyRefIndices[i]]?.translated || b.keyword || b.title,
  }));

  const hubs = resolvedHubs
    .filter(Boolean)
    .sort((a, b) => b.buzzScore - a.buzzScore)
    .map((h, idx) => ({ ...h, rank: idx + 1 }));

  const arcs = buildResonanceArcs(hubs);
  const summary = buildGlobalPulseSummary(hubs, globalMastodon.tags, blueskyLocalized, lang);

  const payload = {
    version: APP_VERSION,
    lang,
    updatedAt: new Date().toISOString(),
    hubs,
    arcs,
    globalSnsTags: globalMastodon.tags,
    summary,
  };

  if (hubs.length > 0) {
    globalPulseSnapshots.set(lang, { ts: Date.now(), payload });
  }

  return { payload, fromCache: false };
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

  const { payload, fromCache } = await buildPulseSnapshot(lang, forceRefresh);
  if ((fromCache || !forceRefresh) && payload.hubs.length > 0) {
    res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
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
