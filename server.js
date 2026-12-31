import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  GLOBAL_HUB_CATALOG,
  GOOGLE_TRENDS_SUPPORTED_GEOS,
  KO_SHORT_QUERY_ALIASES,
  PRIORITY_TRENDS_CCS,
  VERIFIED_GNEWS_NATIONAL_CCS,
  getEnglishCountryName,
  getLocalNewsEdition,
  resolveCountryNewsEdition,
} from './server/worldCatalog195.js';
import {
  BoundedTtlCache,
  DEEP_FRESH_TTL_MS,
  DEEP_STALE_MAX_MS,
  SNAPSHOT_FRESH_TTL_MS,
  SNAPSHOT_STALE_MAX_MS,
  coalesceInFlight,
  computeAndRecordVelocity,
  computeOrganicBuzzScore,
  getBackendName,
  getEngineTelemetry,
  getFastHttpSnapshot,
  getStoredDeepHub,
  getStoredSnapshot,
  recordCronSweepMeta,
  saveStoredDeepHub,
  saveStoredSnapshot,
} from './server/pulseStore.js';
import {
  getCollectorTelemetry,
  startBackgroundCollector,
  triggerServerlessBackgroundWarm,
} from './server/backgroundCollector.js';
import {
  buildHubTopicIntelligence,
  classifyTopicPrecision,
  cleanRawHeadline,
  clusterAndRankHubTopics,
  enrichTranslatedTopicItems,
  extractPrecisionEntities,
  isCrypticShortCode,
  isRoutineUtilityTopic,
  makeConciseTopicHeadline,
} from './server/topicAnalyzer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

let pkg = { name: 'global-topic-pulse-3d', version: '2.2.0' };
try {
  pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
} catch {
  // Fallback in Vercel serverless bundles if package.json is outside __dirname
}
const APP_VERSION = pkg.version || '2.2.0';

const RELEASE_HISTORY = [
  {
    version: '2.2.0',
    date: '2026-12-30',
    tag: 'v2.2.0',
    highlightsEn: [
      'High-Concurrency Shield: single-flight promise coalescing across snapshots, deep briefings, weather, and search; pre-serialized gzip Buffer + HTTP ETag/304 serving (<5ms CPU), bounded LRU caches, refresh stampede cooldown, and per-IP flood protection',
      '50m / 4K High-Definition Cartography: upgraded from Natural Earth 110m to 50m (239 sovereign & island geometries including Singapore, Hong Kong, Jeju, Okinawa, Maldives), 4K (4096×2048) mipmapped Earth texture, and True Infinite-Resolution 3D GPU Vector Coastlines & Borders',
      'Continuous Background Collector & Instant Client Bootstrap: non-blocking rolling shard & Top-36 deep-hub pre-warming daemon (plus Vercel waitUntil SWR & 5m cron), 0ms localStorage frame-1 render, idle EN/KO preload, and 160ms hover prefetching',
    ],
    highlightsKo: [
      '대규모 동시접속 대응 아키텍처: 스냅샷·국가 상세·날씨·검색 전 구간 Single-Flight 요청 병합, 사전 압축 gzip 버퍼 + ETag/304 즉시 응답(<5ms), 메모리 상한 LRU 캐시, 새로고침 쏠림 방지 및 IP당 폭주 보호 적용',
      '50m / 4K 초고해상도 벡터 지도 업그레이드: Natural Earth 110m → 50m(싱가포르·홍콩·제주·오키나와·몰디브 등 239개 국가·도서 정밀 윤곽), 4K(4096×2048) 밉맵 지구 텍스처 및 확대해도 선명한 3D GPU 벡터 해안선·국경선 렌더링',
      '백그라운드 상시 수집 및 0ms 즉시 로딩: 4샤드 순환 스냅샷·상위 36개국 상세 브리핑 상시 워밍 데몬(Vercel waitUntil SWR·5분 크론 연동), 클라이언트 localStorage 0ms 부트스트랩, 유휴 언어 선행 로딩 및 160ms 호버 프리페치 도입',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-30',
    tag: 'v2.1.0',
    highlightsEn: [
      'Built Precision Topic Intelligence Engine (server/topicAnalyzer.js): Unicode story clustering with multi-outlet corroboration (✓ N sources), routine lottery/boilerplate demotion, and multi-factor Impact scoring',
      'Replaced pre-translation regex matching with a Post-Translation Weighted 11-Sub-Domain Semantic Classifier & Tone Analyzer, fixing the 81% Breaking skew and substring false matches',
      'Added morphological Korean particle (Josa) stripping, multi-word English entity extraction, per-country Topic Intelligence synthesis brief & confidence meter, and interactive #entity sidebar filtering',
    ],
    highlightsKo: [
      '정밀 토픽 분석 엔진(server/topicAnalyzer.js) 구축: 유니코드·CJK 바이그램 기반 스토리 클러스터링, 다매체 교차검증(✓ N개 매체), 복권·일상 쿼리 자동 강등 및 다요인 임팩트 랭킹 도입',
      '번역 후 다국어 가중 11개 세부 도메인 시맨틱 분류기 및 톤 분석(긴급·논쟁·호재) 적용으로 81% 속보 쏠림 및 부분 문자열 오분류 해소',
      '한국어 조사 형태소 정규화·영문 복합 고유명사 추출, 국가별 정밀 토픽 요약 브리핑·신뢰도 지표 및 사이드바 #엔티티 클릭 필터링 추가',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-12-30',
    tag: 'v2.0.0',
    highlightsEn: [
      'Complete Surface-First Editorial Cartographic Redesign: removed all 3D protruding bars/cylinders and detached SVG pointer leader lines across both the 3D WebGL Globe and 2D Vector Map',
      'Live Natural Earth Territory Choropleth & Illuminated Sovereign Borders painted directly onto the calm Slate/Paper Earth surface across all 195 countries scaled by live momentum',
      'Surface-Flush Seismic/Radar Epicenter Nodes hugging sphere curvature with organic expanding ripples and direct coordinate-anchored Editorial Map Flags & Inline Micro-Tags',
    ],
    highlightsKo: [
      '지표면 통합형 에디토리얼 카토그래피 전면 리디자인: 3D 지구본·2D 벡터 지도에서 지구 밖으로 솟는 3D 막대 기둥과 지시선 연결선을 완전히 제거',
      '전 세계 195개국 실시간 모멘텀에 따라 차분한 슬레이트·페이퍼 지표면 자체에 은은한 카테고리 코로플레스 채색과 활성 국경 하이라이트를 직접 렌더링',
      '구체 곡면에 밀착해 파동하는 지진·레이더 진원지 노드와 실제 지리 좌표에 다이아몬드 앵커로 직결되는 에디토리얼 맵 플래그·인라인 마이크로 태그 도입',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-12-30',
    tag: 'v1.9.0',
    highlightsEn: [
      'Expanded pre-loaded live coverage to all 195 sovereign countries & territories (196 live hubs across 193 UN Member States + TW + HK) with 20-shard regional Google News routing to eliminate generic fallback duplicates',
      'Built Stage-2 Sharded Cron + Dual-Layer Edge KV / Upstash Redis & /tmp SWR pre-aggregation engine (/api/cron/pulse, /api/cron/status) serving warm snapshots in <100ms',
      'Added 24-bucket rolling Time-Series Momentum & Velocity (Δ%) engine with organic freshness/diversity scoring, Velocity Δ leaderboard tab, and on-map/sidebar surge badges',
    ],
    highlightsKo: [
      '사전 집계 실시간 커버리지를 전 세계 195개국·지역(UN 193개 회원국 + 대만·홍콩, 총 196개 거점)으로 전면 확대하고 20개 권역별 Google News 샤드 라우팅으로 중복 헤드라인 해소',
      '2단계 4샤드 크론 워커(/api/cron/pulse) + Upstash Redis/Vercel KV·/tmp 이중 계층 SWR 사전 집계 엔진 및 10분 주기 GitHub Actions 워밍 구축(<100ms 스냅샷 응답)',
      '24구간 롤링 시계열 급상승률(Velocity Δ%) 및 신선도·매체 다양성 기반 유기적 모멘텀 점수 도입 — 좌측 ‘급상승 Δ’ 탭, 지도 카드 및 사이드바 급상승 배지 제공',
    ],
  },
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
app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));

// Lightweight per-IP sliding-window flood guard (600 req/min on /api/)
const ipRateBuckets = new BoundedTtlCache(2500, 120_000);
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 600;

app.use('/api/', (req, res, next) => {
  res.setHeader('X-Concurrency-Shield', 'singleflight+swr');
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = ipRateBuckets.get(ip);
  if (!bucket || now - bucket.windowStart >= RATE_WINDOW_MS) {
    bucket = { windowStart: now, count: 0 };
  }
  bucket.count += 1;
  ipRateBuckets.set(ip, bucket, RATE_WINDOW_MS * 2);

  if (bucket.count > RATE_MAX_REQ) {
    res.setHeader('Retry-After', String(Math.ceil((RATE_WINDOW_MS - (now - bucket.windowStart)) / 1000)));
    return res.status(429).json({ error: 'Too many requests. Please slow down briefly.' });
  }
  return next();
});

const PLACE_CACHE_TTL_MS = 25 * 60 * 1000;
const TOPIC_CACHE_TTL_MS = 240 * 1000;
const RAW_TOPIC_CACHE_TTL_MS = 5 * 60 * 1000;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const TRANSLATION_CACHE_TTL_MS = 60 * 60 * 1000;
const WIKIMEDIA_CACHE_TTL_MS = 20 * 60 * 1000;

const placeCache = new BoundedTtlCache(800, PLACE_CACHE_TTL_MS);
const rawHubTopicCache = new BoundedTtlCache(450, RAW_TOPIC_CACHE_TTL_MS);
const hubTopicCache = new BoundedTtlCache(900, TOPIC_CACHE_TTL_MS);
const countryTrendsCache = new BoundedTtlCache(250, 15 * 60 * 1000);
const countryTrendsInFlight = new Map();
const wikimediaCountryCache = new BoundedTtlCache(250, WIKIMEDIA_CACHE_TTL_MS);
const wikimediaInFlight = new Map();
const weatherCache = new BoundedTtlCache(600, WEATHER_CACHE_TTL_MS);
const translationCache = new BoundedTtlCache(8000, TRANSLATION_CACHE_TTL_MS);
let globalMastodonCache = { ts: 0, tags: [] };
let globalBlueskyCache = { ts: 0, items: [] };
const snapshotRevalidateInFlight = new Map();
const lastManualRefreshTs = { en: 0, ko: 0 };
const MANUAL_REFRESH_COOLDOWN_MS = 25_000;
let lastUnauthCronTs = 0;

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
  return classifyTopicPrecision(text, sourceType, 'en').category;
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

async function fetchGoogleNewsRss(
  url,
  limit = 6,
  defaultSourceType = 'NEWS',
  lang = 'en',
  fallbackUrl = null
) {
  const fetchOnce = async (targetUrl) => {
    try {
      const resp = await fetch(targetUrl, {
        headers: { 'User-Agent': 'GlobalTopicPulse3D/1.9' },
        signal: AbortSignal.timeout(2200),
      });
      if (!resp.ok) return { items: [], status: resp.status };
      const xml = await resp.text();
      const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
      const results = [];
      for (const block of itemBlocks.slice(0, limit)) {
        const rawTitle = extractXmlTag(block, 'title');
        const source = extractXmlTag(block, 'source') || 'News';
        const link = extractXmlTag(block, 'link');
        const pubDate = extractXmlTag(block, 'pubDate');
        let cleanTitle =
          source && rawTitle.endsWith(` - ${source}`)
            ? rawTitle.slice(0, -` - ${source}`.length).trim()
            : rawTitle;
        if (!cleanTitle) continue;
        if (cleanTitle.length > 180) {
          const cut = cleanTitle.slice(0, 178);
          const lastSpace = cut.lastIndexOf(' ');
          cleanTitle = `${(lastSpace > 110 ? cut.slice(0, lastSpace) : cut).trim()}…`;
        }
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
      return { items: results, status: resp.status };
    } catch {
      return { items: [], status: 0 };
    }
  };

  const first = await fetchOnce(url);
  if (first.items.length > 0 || !fallbackUrl || fallbackUrl === url) {
    return first.items;
  }
  const second = await fetchOnce(fallbackUrl);
  return second.items;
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

async function fetchCountryTrends(countryCode, { summaryFast = false } = {}) {
  if (!countryCode) return [];
  const cacheKey = String(countryCode).toUpperCase();
  if (!GOOGLE_TRENDS_SUPPORTED_GEOS.has(cacheKey)) return [];

  const cached = countryTrendsCache.get(cacheKey);
  if (cached) {
    const ttl = cached.negative ? 10 * 60 * 1000 : 4 * 60 * 1000;
    if (Date.now() - cached.ts < ttl) return cached.items;
  }

  if (summaryFast && !PRIORITY_TRENDS_CCS.has(cacheKey)) {
    return [];
  }

  const existing = countryTrendsInFlight.get(cacheKey);
  if (existing) return existing;

  const task = withTrendsSlot(async () => {
    try {
      const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(cacheKey)}`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'GlobalTopicPulse3D/1.9' },
        signal: AbortSignal.timeout(2600),
      });
      if (!resp.ok) {
        countryTrendsCache.set(cacheKey, { ts: Date.now(), items: [], negative: true });
        return [];
      }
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
        const cleanNews = cleanRawHeadline(newsTitle, newsSource);
        const useCleanNewsOnly = Boolean(cleanNews && (isCrypticShortCode(keyword) || isRoutineUtilityTopic(keyword, keyword)));
        const originalTitle = useCleanNewsOnly
          ? cleanNews
          : cleanNews
            ? `${keyword} — ${cleanNews}`
            : keyword;
        items.push({
          id: `tr-${cacheKey}-${Buffer.from(keyword).toString('base64url').slice(0, 14)}`,
          title: originalTitle,
          originalTitle,
          newsHeadline: cleanNews || undefined,
          keyword,
          traffic,
          publisher: newsSource,
          url: newsUrl,
          publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString(),
          sourceType: 'TREND',
          channel: 'TRENDS',
          platform: traffic ? `Trending (${traffic})` : 'Trending',
          category: classifyTopicCategory(`${keyword} ${cleanNews}`, 'TREND'),
          tags: isCrypticShortCode(keyword) ? [] : [keyword],
        });
      }
      countryTrendsCache.set(cacheKey, {
        ts: Date.now(),
        items,
        negative: items.length === 0,
      });
      return items;
    } catch {
      countryTrendsCache.set(cacheKey, { ts: Date.now(), items: [], negative: true });
      return [];
    } finally {
      countryTrendsInFlight.delete(cacheKey);
    }
  });

  countryTrendsInFlight.set(cacheKey, task);
  return task;
}

function getActiveOptionalPlugins() {
  const plugins = [];
  if (process.env.GNEWS_API_KEY) plugins.push('GNews');
  if (process.env.YOUTUBE_API_KEY) plugins.push('YouTube');
  return plugins;
}

async function fetchOptionalGNewsPlugin(countryCode, query, limit = 4) {
  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) return [];
  try {
    const u = new URL('https://gnews.io/api/v4/search');
    u.searchParams.set('q', query || countryCode);
    u.searchParams.set('max', String(limit));
    if (/^[A-Z]{2}$/i.test(countryCode)) u.searchParams.set('country', countryCode.toLowerCase());
    u.searchParams.set('apikey', apiKey);
    const resp = await fetch(u, { signal: AbortSignal.timeout(2600) });
    if (!resp.ok) return [];
    const data = await resp.json().catch(() => null);
    return (Array.isArray(data?.articles) ? data.articles : [])
      .filter((a) => a?.title)
      .slice(0, limit)
      .map((a) => ({
        id: `gnews-${Buffer.from(a.url || a.title).toString('base64url').slice(0, 16)}`,
        title: a.title,
        originalTitle: a.title,
        publisher: a.source?.name || 'GNews',
        url: a.url || 'https://gnews.io',
        publishedAt: a.publishedAt || new Date().toISOString(),
        sourceType: 'NEWS',
        channel: 'GNEWS',
        platform: 'GNews',
        category: classifyTopicCategory(a.title, 'NEWS'),
      }));
  } catch {
    return [];
  }
}

async function fetchOptionalYouTubePlugin(countryCode, limit = 4) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey || !/^[A-Z]{2}$/i.test(countryCode || '')) return [];
  try {
    const u = new URL('https://www.googleapis.com/youtube/v3/videos');
    u.searchParams.set('part', 'snippet,statistics');
    u.searchParams.set('chart', 'mostPopular');
    u.searchParams.set('regionCode', countryCode.toUpperCase());
    u.searchParams.set('maxResults', String(limit));
    u.searchParams.set('key', apiKey);
    const resp = await fetch(u, { signal: AbortSignal.timeout(2600) });
    if (!resp.ok) return [];
    const data = await resp.json().catch(() => null);
    return (Array.isArray(data?.items) ? data.items : [])
      .filter((v) => v?.snippet?.title)
      .slice(0, limit)
      .map((v) => {
        const views = Number(v.statistics?.viewCount) || 0;
        const traffic =
          views >= 1_000_000
            ? `${(views / 1_000_000).toFixed(1)}M`
            : views >= 1_000
              ? `${Math.round(views / 1_000)}K`
              : '';
        return {
          id: `yt-${v.id}`,
          title: v.snippet.title,
          originalTitle: v.snippet.title,
          traffic,
          publisher: v.snippet.channelTitle || 'YouTube',
          url: `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`,
          publishedAt: v.snippet.publishedAt || new Date().toISOString(),
          sourceType: 'TREND',
          channel: 'YOUTUBE',
          platform: 'YouTube',
          category: classifyTopicCategory(v.snippet.title, 'CULTURE'),
        };
      });
  } catch {
    return [];
  }
}

const WIKI_SKIP_TITLES = new Set([
  'main_page',
  '-',
  '404.php',
  'xxx',
  '.xxx',
  'youtube',
  'google',
  'facebook',
  'instagram',
  'whatsapp',
  'chatgpt',
  'wikipedia',
  'pornhub',
  'xvideos',
  'xnxx',
  'xhamster',
  'onlyfans',
  'special:search',
  'cleopatra',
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
    const ua = 'GlobalTopicPulse3D/1.9 (https://github.com/MinaryHub/global-topic-pulse-3d)';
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
        if (!rawArt || rawArt.includes(':') || rawArt.startsWith('.')) continue;
        const lowerArt = rawArt.toLowerCase();
        if (WIKI_SKIP_TITLES.has(lowerArt)) continue;
        const cleanTitle = rawArt.replace(/_/g, ' ').trim();
        if (cleanTitle.length < 2 || /^\d+$/.test(cleanTitle) || /^\.?x{2,4}$/i.test(cleanTitle)) {
          continue;
        }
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

  return coalesceInFlight(`weather:${key}`, async () => {
    const again = weatherCache.get(key);
    if (again && Date.now() - again.ts < WEATHER_CACHE_TTL_MS) return again.data;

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
  });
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

  return coalesceInFlight(`place:${cacheKey}`, async () => {
    const again = placeCache.get(cacheKey);
    if (again && Date.now() - again.ts < PLACE_CACHE_TTL_MS) {
      return again.results;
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
  });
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
  if (translationCache.size > 14000) {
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

  const CHUNK_SIZE = 38;
  const chunks = [];
  for (let i = 0; i < uniquePending.length; i += CHUNK_SIZE) {
    chunks.push(uniquePending.slice(i, i + CHUNK_SIZE));
  }

  await mapWithConcurrency(chunks, 6, async (chunk) => {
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
            'User-Agent': 'GlobalTopicPulse3D/1.9',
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
  const leadNewsFirst = trends[0]?.channel === 'WIKI' && primaryNews.length > 0;
  const interleaved = (
    leadNewsFirst
      ? [
          primaryNews[0],
          trends[0],
          primaryNews[1],
          trends[1],
          snsCombined[0],
          primaryNews[2],
          trends[2],
          primaryNews[3],
          trends[3],
          snsCombined[1],
          ...primaryNews.slice(4),
          ...trends.slice(4),
          ...snsCombined.slice(2),
        ]
      : [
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
        ]
  ).filter(Boolean);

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
  const { rankedClusters, dedupedNews, dedupedTrends, dedupedSns } = clusterAndRankHubTopics({
    primaryNews,
    trends,
    snsCombined,
    meta,
    place,
  });
  const rankedRaw =
    rankedClusters.length > 0
      ? rankedClusters
      : buildRankedTop10Raw(trends, primaryNews, snsCombined);

  const keywords = extractPrecisionEntities(rankedRaw, {
    lang: edition.langHint === 'ko' ? 'ko' : 'en',
    ignoreWords: [
      place.name,
      meta.nameEn,
      meta.nameKo,
      meta.countryLabelEn,
      meta.countryLabelKo,
      meta.countryCode,
      ...(meta.snsTags || []),
    ],
    maxCount: 6,
  });

  const buzzScore = computeOrganicBuzzScore({
    primaryNews: dedupedNews,
    trends: dedupedTrends,
    snsCombined: dedupedSns,
    rankedRaw,
  });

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
    primaryNews: dedupedNews,
    trends: dedupedTrends,
    snsCombined: dedupedSns,
    rankedRaw,
    keywords,
    buzzScore,
    dominantCategory,
    hasExtra,
  };
}

const MULTI_HUB_COUNTRIES = new Set(['US']);

function filterRelevantBluesky(bskyGlobal, meta, place) {
  if (!Array.isArray(bskyGlobal) || bskyGlobal.length === 0) return [];
  const needles = [place.name, meta.nameEn, meta.countryLabelEn, ...(meta.snsTags || [])]
    .map((s) => String(s || '').trim().toLowerCase())
    .filter((s) => s.length >= 3);

  const matched = bskyGlobal.filter((item) => {
    const hay = `${item.keyword || ''} ${item.originalTitle || ''}`.toLowerCase();
    return needles.some((n) => hay.includes(n));
  });
  return matched.slice(0, 3);
}

function buildHubRssUrls(meta, place, edition) {
  const cc = String(meta.countryCode || 'US').toUpperCase();
  const localQuery = meta.nativeQuery || meta.newsQueryEn || `${place.name} news`;
  const searchNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(localQuery)}&hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`;

  const fallbackEdition = resolveCountryNewsEdition(cc, meta.langGroup || 'en-eu', 1);
  const enFallbackQuery = `${meta.countryLabelEn || place.name} news when:7d`;
  const fallbackSearchUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(enFallbackQuery)}&hl=${encodeURIComponent(fallbackEdition.hl)}&gl=${encodeURIComponent(fallbackEdition.gl)}&ceid=${encodeURIComponent(fallbackEdition.ceid)}`;

  const canUseNational = VERIFIED_GNEWS_NATIONAL_CCS.has(cc) && !edition.forceSearchQuery;
  const nationalTopUrl = canUseNational
    ? `https://news.google.com/rss?hl=${encodeURIComponent(edition.hl)}&gl=${encodeURIComponent(edition.gl)}&ceid=${encodeURIComponent(edition.ceid)}`
    : null;

  return { searchNewsUrl, fallbackSearchUrl, nationalTopUrl, canUseNational };
}

async function collectRawTopicsForHub(meta, place, includeExtra = false, opts = {}) {
  const { forceRaw = false } = opts;
  const cached = rawHubTopicCache.get(meta.id);
  if (!forceRaw && cached && Date.now() - cached.ts < RAW_TOPIC_CACHE_TTL_MS) {
    if (!includeExtra || cached.data.hasExtra) {
      return cached.data;
    }
  }
  const flightKey = `raw:${meta.id}:${includeExtra ? '1' : '0'}:${forceRaw ? 'f' : 'c'}`;
  return coalesceInFlight(flightKey, () =>
    _collectRawTopicsForHubInner(meta, place, includeExtra, opts)
  );
}

async function _collectRawTopicsForHubInner(meta, place, includeExtra = false, opts = {}) {
  const { forceRaw = false, summaryFast = false, includeWikiInSummary = false } = opts;
  const cached = rawHubTopicCache.get(meta.id);
  if (!forceRaw && cached && Date.now() - cached.ts < RAW_TOPIC_CACHE_TTL_MS) {
    if (!includeExtra || cached.data.hasExtra) {
      return cached.data;
    }
    const edition = cached.data.edition;
    const { searchNewsUrl, fallbackSearchUrl } = buildHubRssUrls(meta, place, edition);

    const [localNews, wikiItems, mastoPosts, hnPosts, bskyGlobal, gnewsItems, ytItems] =
      await Promise.all([
        fetchGoogleNewsRss(searchNewsUrl, 8, 'NEWS', 'en', fallbackSearchUrl),
        fetchWikimediaCountryTop(meta.countryCode, 6),
        fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, 5),
        fetchHackerNewsLive(meta.hnQuery || place.name, 4, 'en'),
        fetchBlueskyTrendingTopics(8),
        fetchOptionalGNewsPlugin(meta.countryCode, meta.newsQueryEn || place.name, 4),
        fetchOptionalYouTubePlugin(meta.countryCode, 4),
      ]);

    const mergedNews = interleaveUniqueItems(
      meta.isCountryLevel ? cached.data.primaryNews : [...localNews, ...gnewsItems],
      meta.isCountryLevel ? [...localNews, ...gnewsItems] : cached.data.primaryNews,
      12
    );
    const surgeCombined = interleaveUniqueItems(
      cached.data.trends,
      [...wikiItems, ...ytItems],
      12
    );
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

  const edition = getLocalNewsEdition(meta.countryCode, meta.langGroup);
  const { searchNewsUrl, fallbackSearchUrl, nationalTopUrl, canUseNational } = buildHubRssUrls(
    meta,
    place,
    edition
  );
  const useNationalPrimary =
    canUseNational && (meta.isCountryLevel || !MULTI_HUB_COUNTRIES.has(meta.countryCode));

  let primaryNews = [];
  let surgeCombined = [];
  let snsCombined = [];

  if (includeExtra) {
    const [
      nationalNews,
      localNews,
      trends,
      wikiItems,
      mastoPosts,
      hnPosts,
      bskyGlobal,
      gnewsItems,
      ytItems,
    ] = await Promise.all([
      nationalTopUrl ? fetchGoogleNewsRss(nationalTopUrl, 8, 'NEWS', 'en') : Promise.resolve([]),
      fetchGoogleNewsRss(searchNewsUrl, 8, 'NEWS', 'en', fallbackSearchUrl),
      fetchCountryTrends(meta.countryCode, { summaryFast: false }),
      fetchWikimediaCountryTop(meta.countryCode, 6),
      fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, 5),
      fetchHackerNewsLive(meta.hnQuery || place.name, 4, 'en'),
      fetchBlueskyTrendingTopics(8),
      fetchOptionalGNewsPlugin(meta.countryCode, meta.newsQueryEn || place.name, 4),
      fetchOptionalYouTubePlugin(meta.countryCode, 4),
    ]);
    primaryNews = interleaveUniqueItems(
      meta.isCountryLevel ? nationalNews : [...localNews, ...gnewsItems],
      meta.isCountryLevel ? [...localNews, ...gnewsItems] : nationalNews,
      12
    );
    surgeCombined = interleaveUniqueItems(trends, [...wikiItems, ...ytItems], 12);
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
    const primaryUrl = useNationalPrimary ? nationalTopUrl : searchNewsUrl;
    const secondaryUrl = useNationalPrimary ? searchNewsUrl : fallbackSearchUrl;
    const [initialNews, trends, wikiItems] = await Promise.all([
      fetchGoogleNewsRss(primaryUrl, 6, 'NEWS', 'en', secondaryUrl),
      fetchCountryTrends(meta.countryCode, { summaryFast }),
      includeWikiInSummary && meta.priorityTier === 1
        ? fetchWikimediaCountryTop(meta.countryCode, 3)
        : Promise.resolve([]),
    ]);
    primaryNews = initialNews;
    surgeCombined = wikiItems.length > 0 ? interleaveUniqueItems(trends, wikiItems, 10) : trends;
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
  place,
  raw,
  lang,
  firstRaw,
  fullTr,
  topTopics,
  deep,
  newsTranslated,
  trendsTranslated,
  snsTranslated,
}) {
  const { edition, primaryNews, trends, snsCombined, buzzScore } = raw;
  const scopedFirstId = String(firstRaw.id || 'rank-1').startsWith(`${meta.id}::`)
    ? String(firstRaw.id)
    : `${meta.id}::${firstRaw.id || 'rank-1'}`;

  // Post-translation precision classification + tone analysis across all translated items
  const baseTop =
    topTopics.length > 0
      ? topTopics
      : [
          {
            ...firstRaw,
            id: scopedFirstId,
            rank: 1,
            title: fullTr.translated || firstRaw.originalTitle,
            originalTitle: firstRaw.originalTitle,
            translatedTitle: fullTr.translated || firstRaw.originalTitle,
            sourceLang: normalizeSourceLangCode(fullTr.sourceLang, edition.langHint),
            isTranslated: Boolean(fullTr.isTranslated),
            platform: localizePlatform(firstRaw, lang),
          },
        ];

  const enrichedTop = enrichTranslatedTopicItems(baseTop, lang);
  const enrichedNews = newsTranslated ? enrichTranslatedTopicItems(newsTranslated, lang) : undefined;
  const enrichedTrends = trendsTranslated
    ? enrichTranslatedTopicItems(trendsTranslated, lang)
    : undefined;
  const enrichedSns = snsTranslated ? enrichTranslatedTopicItems(snsTranslated, lang) : undefined;

  const leadItem = enrichedTop[0];
  const resolvedSourceLang = normalizeSourceLangCode(
    leadItem.sourceLang || fullTr.sourceLang,
    edition.langHint
  );
  const translatedLabel = makeConciseTopicHeadline(
    leadItem.translatedTitle || leadItem.originalTitle,
    firstRaw.keyword || '',
    lang
  );
  const originalLabel = makeConciseTopicHeadline(
    leadItem.originalTitle,
    firstRaw.keyword || '',
    resolvedSourceLang === 'KO' ? 'ko' : 'en'
  );

  const { dominantCategory, intelligence } = buildHubTopicIntelligence({
    meta,
    place,
    topTopics: enrichedTop,
    news: enrichedNews || [],
    trends: enrichedTrends || [],
    sns: enrichedSns || [],
    lang,
  });

  const topTopic = {
    rank: 1,
    id: scopedFirstId,
    originalLabel: originalLabel || leadItem.originalTitle,
    translatedLabel: translatedLabel || leadItem.translatedTitle,
    originalTitle: leadItem.originalTitle,
    translatedTitle: leadItem.translatedTitle,
    sourceLang: resolvedSourceLang,
    isTranslated: Boolean(leadItem.isTranslated || fullTr.isTranslated),
    traffic: leadItem.traffic || firstRaw.traffic || undefined,
    channel: leadItem.channel || firstRaw.channel || firstRaw.sourceType,
    category: leadItem.category || dominantCategory,
    subDomain: leadItem.subDomain,
    tone: leadItem.tone,
    toneLabel: leadItem.toneLabel,
    corroborationCount: leadItem.corroborationCount ?? 1,
    crossVerified: Boolean(leadItem.crossVerified),
    impactScore: leadItem.impactScore,
    sourceType: leadItem.sourceType || firstRaw.sourceType,
    platform: localizePlatform(firstRaw, lang),
    publisher: leadItem.publisher || firstRaw.publisher,
    url: leadItem.url || firstRaw.url,
    publishedAt: leadItem.publishedAt || firstRaw.publishedAt,
  };

  const normalizedTopTopics = [
    {
      ...leadItem,
      id: scopedFirstId,
      rank: 1,
      title: topTopic.translatedTitle,
      originalTitle: topTopic.originalTitle,
      translatedTitle: topTopic.translatedTitle,
      sourceLang: topTopic.sourceLang,
      isTranslated: topTopic.isTranslated,
      platform: topTopic.platform,
    },
    ...enrichedTop.slice(1),
  ];

  const finalKeywords =
    intelligence.entities && intelligence.entities.length > 0
      ? intelligence.entities
      : raw.keywords;

  const compactPreviewTopics = normalizedTopTopics.slice(0, 3).map((item) => ({
    id: item.id,
    rank: item.rank,
    title: item.title,
    translatedTitle: item.translatedTitle,
    category: item.category,
    subDomain: item.subDomain,
    sourceType: item.sourceType,
    impactScore: item.impactScore,
    publishedAt: item.publishedAt,
  }));

  return {
    buzzScore,
    dominantCategory,
    leadHeadline: topTopic.translatedTitle,
    topTrendTitle: topTopic.translatedLabel,
    topTopic,
    keywords: finalKeywords,
    intelligence,
    counts: {
      news: primaryNews.length,
      sns: snsCombined.length,
      trends: trends.length,
      total: primaryNews.length + snsCombined.length + trends.length,
    },
    previewTopics: deep ? normalizedTopTopics.slice(0, 3) : compactPreviewTopics,
    ...(deep
      ? {
          topTopics: normalizedTopTopics,
          news: enrichedNews || normalizedTopTopics.filter((t) => t.sourceType === 'NEWS'),
          trends: enrichedTrends || normalizedTopTopics.filter((t) => t.sourceType === 'TREND'),
          sns: enrichedSns || normalizedTopTopics.filter((t) => t.sourceType === 'SNS'),
        }
      : {}),
  };
}

async function collectTopicsForHub(meta, place, lang = 'en', deep = false, forceRefresh = false) {
  const cacheKey = `${meta.id}:${lang}:${deep ? 'deep' : 'summary'}`;
  if (!forceRefresh) {
    const cached = hubTopicCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
      return cached.data;
    }
  }
  const flightKey = `topics:${cacheKey}:${forceRefresh ? 'f' : 'c'}`;
  return coalesceInFlight(flightKey, () =>
    _collectTopicsForHubInner(meta, place, lang, deep, forceRefresh)
  );
}

async function _collectTopicsForHubInner(meta, place, lang = 'en', deep = false, forceRefresh = false) {
  const cacheKey = `${meta.id}:${lang}:${deep ? 'deep' : 'summary'}`;
  if (!forceRefresh) {
    const cached = hubTopicCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const raw = await collectRawTopicsForHub(meta, place, deep, { forceRaw: forceRefresh });
  const { edition, primaryNews, trends, snsCombined, rankedRaw, dominantCategory } = raw;
  const firstRaw = rankedRaw[0] || makeFallbackFirstRaw(meta, place, lang, dominantCategory);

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

  const topIndices = topSlice.map((it) => addEntry(it.originalTitle || it.title));
  const newsIndices = newsSlice.map((it) => addEntry(it.originalTitle || it.title));
  const trendsIndices = trendsSlice.map((it) =>
    addEntry(it.originalTitle || it.title, it.channel === 'WIKI' ? 'auto' : edition.langHint)
  );
  const snsIndices = snsSlice.map((it) =>
    addEntry(it.originalTitle || it.title, it.channel === 'BLUESKY' || it.channel === 'HN' ? 'en' : 'auto')
  );

  const translated = await translateBatchCached(batchEntries, lang);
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
    place,
    raw,
    lang,
    firstRaw,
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
  'not', 'who', 'all', 'out', 'off', 'now', 'get', 'got', 'set', 'put', 'let', 'can', 'did',
  'had', 'his', 'her', 'its', 'our', 'you', 'your', 'she', 'him', 'one', 'two', 'three', 'four',
  'five', 'but', 'yet', 'via', 'per', 'here', 'make', 'made', 'take', 'took', 'look', 'looks',
  'there', 'where', 'which', 'while', 'being',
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

  const geoIgnore = new Set();
  for (const h of hubs) {
    for (const part of [h.name, h.countryName, h.countryCode]) {
      const raw = String(part || '').trim().toLowerCase();
      if (raw.length >= 2) geoIgnore.add(raw);
      for (const tok of raw.split(/[\s,.-]+/)) {
        if (tok.length >= 2) geoIgnore.add(tok);
      }
    }
  }

  const themeMap = new Map();
  for (const h of hubs) {
    const hubEntities =
      Array.isArray(h.intelligence?.entities) && h.intelligence.entities.length > 0
        ? h.intelligence.entities
        : extractPrecisionEntities(h.previewTopics || [], {
            lang,
            ignoreWords: [h.name, h.countryName, h.countryCode],
            maxCount: 6,
          });
    const extraEntities = extractPrecisionEntities(
      (h.previewTopics || []).slice(0, 3),
      {
        lang,
        ignoreWords: [h.name, h.countryName, h.countryCode],
        maxCount: 5,
      }
    );
    const combinedEnts = [...hubEntities, ...extraEntities];
    const seenInHub = new Set();

    for (const entity of combinedEnts) {
      const cleaned = String(entity || '').trim();
      const key = cleaned.toLowerCase();
      if (!cleaned || key.length < 2 || seenInHub.has(key) || geoIgnore.has(key)) continue;
      seenInHub.add(key);

      let entry = themeMap.get(key);
      if (!entry) {
        entry = {
          keyword: cleaned,
          countries: new Set(),
          hubIds: [],
          buzzWeight: 0,
          impactSum: 0,
          catTally: new Map(),
          subDomainTally: new Map(),
        };
        themeMap.set(key, entry);
      }
      entry.countries.add(h.countryCode);
      entry.hubIds.push(h.id);
      entry.buzzWeight += h.buzzScore || 50;
      entry.impactSum += h.topTopic?.impactScore || h.buzzScore || 55;
      entry.catTally.set(
        h.dominantCategory,
        (entry.catTally.get(h.dominantCategory) || 0) + 1
      );
      const sd = h.topTopic?.subDomain || h.intelligence?.dominantSubDomain;
      if (sd) {
        entry.subDomainTally.set(sd, (entry.subDomainTally.get(sd) || 0) + 1);
      }
      if (/^[A-Z]/.test(cleaned) && !/^[A-Z]/.test(entry.keyword)) {
        entry.keyword = cleaned;
      }
    }
  }

  const formatThemeEntry = (t) => {
    const topCat =
      [...t.catTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'BREAKING';
    const topSubDomain =
      [...t.subDomainTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || undefined;
    const avgImpact = t.hubIds.length > 0 ? Math.round(t.impactSum / t.hubIds.length) : 60;
    return {
      keyword: t.keyword,
      countryCount: t.countries.size,
      countryCodes: [...t.countries],
      hubIds: t.hubIds,
      leadHubId: t.hubIds[0],
      category: topCat,
      subDomain: topSubDomain,
      avgImpact,
    };
  };

  const multiCountryThemes = [...themeMap.values()]
    .filter((t) => t.countries.size >= 2)
    .sort((a, b) => b.countries.size * 115 + b.buzzWeight - (a.countries.size * 115 + a.buzzWeight))
    .slice(0, 8)
    .map(formatThemeEntry);

  const topThemes = [...multiCountryThemes];
  if (topThemes.length < 4) {
    const usedKeys = new Set(topThemes.map((t) => t.keyword.toLowerCase()));
    const singleCandidates = [...themeMap.values()]
      .filter((t) => !usedKeys.has(t.keyword.toLowerCase()))
      .sort((a, b) => b.buzzWeight - a.buzzWeight);
    for (const t of singleCandidates) {
      usedKeys.add(t.keyword.toLowerCase());
      topThemes.push(formatThemeEntry(t));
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

  const velocityLeaders = [...hubs]
    .sort((a, b) => {
      const da = a.velocity?.deltaPct ?? 0;
      const db = b.velocity?.deltaPct ?? 0;
      if (db !== da) return db - da;
      return (b.momentumScore ?? b.buzzScore) - (a.momentumScore ?? a.buzzScore);
    })
    .slice(0, 8)
    .map((h) => ({
      hubId: h.id,
      hubName: h.name,
      countryCode: h.countryCode,
      countryName: h.countryName,
      category: h.dominantCategory,
      headline: h.topTopic?.translatedLabel || h.topTrendTitle || h.leadHeadline,
      buzzScore: h.buzzScore,
      deltaPct: h.velocity?.deltaPct ?? 0,
      rankDelta: h.velocity?.rankDelta ?? 0,
      surgeState: h.velocity?.surgeState || 'STEADY',
    }));

  const collectorTelem = getCollectorTelemetry();
  const rawTelem = getEngineTelemetry(getActiveOptionalPlugins(), collectorTelem);
  const engineTelemetry = {
    backend: rawTelem.backend,
    cacheLayer: 'LIVE_BUILD',
    snapshotAgeSec: 0,
    lastCronAt: rawTelem.lastCronAt,
    lastShardSweep: rawTelem.lastShardSweep,
    historySnapshots: rawTelem.historySnapshots,
    shardCount: rawTelem.shardCount,
    preloadedCountries: totalCountries,
    freshTtlSec: rawTelem.freshTtlSec,
    swrTtlSec: rawTelem.swrTtlSec,
    optionalPlugins: rawTelem.optionalPlugins,
    collectorMode: collectorTelem.collectorMode,
    bgCyclesCompleted: collectorTelem.bgCyclesCompleted,
    deepCachedHubs: rawTelem.deepCachedHubs,
    compressedSnapKb: rawTelem.compressedSnapKb?.[lang] ?? null,
    mapResolution: rawTelem.mapResolution,
  };

  return {
    totalCountries,
    totalHubs,
    totalSignals,
    avgBuzzScore,
    categoryBreakdown,
    topThemes,
    regionalLeaders,
    velocityLeaders,
    sourceBreakdown,
    socialPulse,
    engineTelemetry,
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

async function buildFreshPulseSnapshot(lang = 'en', opts = {}) {
  const shardKey = typeof opts?.shardFilter === 'number' ? `s${opts.shardFilter}` : 'all';
  return coalesceInFlight(`snap:${lang}:${shardKey}`, () =>
    _buildFreshPulseSnapshotInner(lang, opts)
  );
}

async function _buildFreshPulseSnapshotInner(lang = 'en', { isCron = false, shardFilter = null } = {}) {
  const buildStart = Date.now();
  const hasShard = typeof shardFilter === 'number' && shardFilter >= 0 && shardFilter <= 3;

  const [rawEntries, globalMastodon, blueskyRaw] = await Promise.all([
    mapWithConcurrency(GLOBAL_HUB_CATALOG, hasShard ? 24 : 28, async (meta) => {
      const place = hubMetaToPlace(meta, lang);
      const isTargetShard = hasShard && meta.shardIndex === shardFilter;
      const raw = await collectRawTopicsForHub(meta, place, false, {
        forceRaw: isTargetShard || (isCron && !hasShard),
        summaryFast: !isTargetShard && !isCron,
        includeWikiInSummary: isTargetShard,
      });
      const firstRaw =
        raw.rankedRaw[0] || makeFallbackFirstRaw(meta, place, lang, raw.dominantCategory);
      const previewLimit = meta.priorityTier === 1 ? 3 : 2;
      const previewRaw =
        raw.rankedRaw.length > 0 ? raw.rankedRaw.slice(0, previewLimit) : [firstRaw];
      return { meta, place, raw, firstRaw, previewRaw };
    }),
    fetchGlobalMastodonTrends(),
    fetchBlueskyTrendingTopics(8),
  ]);

  // Multi-q POST batch translation covering all 196 hubs (Tier-1 Top 3, Tier-2 Top 2) & Bluesky pulse
  const batchEntries = [];
  const addEntry = (text, hintLang = 'auto') => {
    const idx = batchEntries.length;
    batchEntries.push({ text: String(text || '').trim(), hintLang });
    return idx;
  };

  const hubRefIndices = rawEntries.map((entry) => {
    const hint = entry.raw.edition.langHint;
    const previewIndices = entry.previewRaw.map((item) =>
      addEntry(item.originalTitle || item.title, hint)
    );
    return { previewIndices };
  });

  const bskyRefIndices = (blueskyRaw || []).map((b) => addEntry(b.keyword || b.title, 'en'));

  const translated = await translateBatchCached(batchEntries, lang);

  const resolvedHubs = rawEntries.map((entry, i) => {
    const { meta, place, raw, firstRaw, previewRaw } = entry;
    const { previewIndices } = hubRefIndices[i];
    const fullTr = translated[previewIndices[0]];
    const topTopics = previewRaw.map((item, k) =>
      applyTranslationToItem(item, k + 1, translated[previewIndices[k]], lang, meta.id)
    );

    const topicBundle = assembleHubTopicBundle({
      meta,
      place,
      raw,
      lang,
      firstRaw,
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

  // Compute 24-bucket rolling Time-Series Velocity (Δ%) & sort by momentum
  const { hubs, historySnapshots } = await computeAndRecordVelocity(resolvedHubs.filter(Boolean), {
    recordBucket: lang === 'en' || isCron,
    isCronRun: isCron && lang === 'en',
  });

  const arcs = buildResonanceArcs(hubs);
  const summary = buildGlobalPulseSummary(hubs, globalMastodon.tags, blueskyLocalized, lang);
  summary.engineTelemetry = {
    ...summary.engineTelemetry,
    historySnapshots,
    cacheLayer: isCron ? 'CRON_PREAGG' : 'LIVE_BUILD',
  };

  const payload = {
    version: APP_VERSION,
    lang,
    updatedAt: new Date().toISOString(),
    hubs,
    arcs,
    globalSnsTags: globalMastodon.tags,
    summary,
  };

  const durationMs = Date.now() - buildStart;
  if (hubs.length > 0) {
    await saveStoredSnapshot(lang, payload, {
      isCron,
      shard: hasShard ? `shard-${shardFilter}` : 'all',
      durationMs,
    });
  }

  return {
    payload,
    fromCache: false,
    cacheLayer: isCron ? 'CRON_PREAGG' : 'MISS',
    durationMs,
    historySnapshots,
  };
}

function triggerBackgroundRevalidate(lang) {
  if (snapshotRevalidateInFlight.has(lang)) return;
  const p = buildFreshPulseSnapshot(lang, { isCron: false, shardFilter: null })
    .catch(() => null)
    .finally(() => {
      snapshotRevalidateInFlight.delete(lang);
    });
  snapshotRevalidateInFlight.set(lang, p);
  triggerServerlessBackgroundWarm(p);
}

function sendCompressedEntry(req, res, entry, { cacheHeader, pulseCacheHeader }) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('ETag', entry.etag);
  if (pulseCacheHeader) res.setHeader('X-Pulse-Cache', pulseCacheHeader);
  if (cacheHeader) res.setHeader('Cache-Control', cacheHeader);

  const inm = String(req.headers['if-none-match'] || '').trim();
  if (inm && inm === entry.etag) {
    return res.status(304).end();
  }

  const acceptEnc = String(req.headers['accept-encoding'] || '');
  if (/\bgzip\b/i.test(acceptEnc) && entry.gzipBuffer) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(entry.gzipBuffer.length));
    return res.send(entry.gzipBuffer);
  }
  res.setHeader('Content-Length', String(entry.jsonBuffer.length));
  return res.send(entry.jsonBuffer);
}

async function buildDeepLocationPayload(meta, place, lang, forceRefresh = false) {
  const [deepTopics, weather] = await Promise.all([
    collectTopicsForHub(meta, place, lang, true, forceRefresh),
    fetchWeatherForCoords(place.position.lat, place.position.lng, lang, place.timeZone),
  ]);

  const payload = {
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
  };

  return saveStoredDeepHub(meta.id, lang, payload);
}

async function warmCatalogHubDeep(meta) {
  if (!meta) return;
  for (const targetLang of ['en', 'ko']) {
    const place = hubMetaToPlace(meta, targetLang);
    await coalesceInFlight(`deep-warm:${meta.id}:${targetLang}`, () =>
      buildDeepLocationPayload(meta, place, targetLang, false)
    ).catch(() => null);
  }
}

async function buildPulseSnapshot(lang = 'en', optsOrForce = false) {
  const opts =
    typeof optsOrForce === 'boolean'
      ? { forceRefresh: optsOrForce, isCron: false, shardFilter: null }
      : { forceRefresh: false, isCron: false, shardFilter: null, ...(optsOrForce || {}) };

  // Sub-15ms Pre-Aggregated Snapshot Fast Path (L1 Memory -> L2 Upstash Redis / /tmp) + SWR
  if (!opts.forceRefresh && !opts.isCron) {
    const stored = await getStoredSnapshot(lang);
    if (stored?.payload?.hubs?.length > 0) {
      const ageSec = Math.round(stored.ageMs / 1000);
      if (stored.ageMs < SNAPSHOT_FRESH_TTL_MS) {
        const freshPayload = {
          ...stored.payload,
          version: APP_VERSION,
          summary: stored.payload.summary
            ? {
                ...stored.payload.summary,
                engineTelemetry: {
                  ...stored.payload.summary.engineTelemetry,
                  cacheLayer: `HIT_${stored.layer}`,
                  snapshotAgeSec: ageSec,
                },
              }
            : stored.payload.summary,
        };
        return { payload: freshPayload, fromCache: true, cacheLayer: `HIT_${stored.layer}` };
      }
      if (stored.ageMs < SNAPSHOT_STALE_MAX_MS) {
        triggerBackgroundRevalidate(lang);
        const stalePayload = {
          ...stored.payload,
          version: APP_VERSION,
          summary: stored.payload.summary
            ? {
                ...stored.payload.summary,
                engineTelemetry: {
                  ...stored.payload.summary.engineTelemetry,
                  cacheLayer: `STALE_${stored.layer}`,
                  snapshotAgeSec: ageSec,
                },
              }
            : stored.payload.summary,
        };
        return {
          payload: stalePayload,
          fromCache: true,
          cacheLayer: `STALE_${stored.layer}`,
          staleRevalidating: true,
        };
      }
    }
  }

  return buildFreshPulseSnapshot(lang, {
    isCron: opts.isCron,
    shardFilter: opts.shardFilter,
  });
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

// 0. App Version & Release Changelog Metadata
app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  res.json({
    name: pkg.name || 'global-topic-pulse-3d',
    version: APP_VERSION,
    releases: RELEASE_HISTORY,
  });
});

// 1. Global Pulse Snapshot (195 countries / 196 hubs, pre-compressed gzip + ETag/304 + SWR)
app.get('/api/topics/pulse', async (req, res) => {
  const lang = normLang(req.query.lang);
  const requestedRefresh = req.query.refresh === '1';

  // Stampede protection: enforce global 25s cooldown on manual ?refresh=1 bursts
  let effectiveForceRefresh = false;
  if (requestedRefresh) {
    const now = Date.now();
    if (now - (lastManualRefreshTs[lang] || 0) >= MANUAL_REFRESH_COOLDOWN_MS) {
      lastManualRefreshTs[lang] = now;
      effectiveForceRefresh = true;
    }
  }

  const cdnCacheHeader = 'public, max-age=25, s-maxage=180, stale-while-revalidate=3600';

  if (!effectiveForceRefresh) {
    const fast = await getFastHttpSnapshot(lang, APP_VERSION);
    if (fast && fast.ageMs < SNAPSHOT_STALE_MAX_MS) {
      const isFresh = fast.ageMs < SNAPSHOT_FRESH_TTL_MS;
      if (!isFresh) {
        triggerBackgroundRevalidate(lang);
      }
      return sendCompressedEntry(req, res, fast, {
        cacheHeader: cdnCacheHeader,
        pulseCacheHeader: `${isFresh ? 'HIT' : 'STALE'}_${fast.layer}`,
      });
    }
  }

  const { payload, fromCache, cacheLayer } = await buildPulseSnapshot(lang, {
    forceRefresh: effectiveForceRefresh,
  });
  const fastAfterBuild = await getFastHttpSnapshot(lang, APP_VERSION);
  if (fastAfterBuild) {
    return sendCompressedEntry(req, res, fastAfterBuild, {
      cacheHeader: effectiveForceRefresh ? 'public, max-age=15, s-maxage=60' : cdnCacheHeader,
      pulseCacheHeader: cacheLayer || (fromCache ? 'HIT' : 'MISS'),
    });
  }

  res.setHeader('X-Pulse-Cache', cacheLayer || (fromCache ? 'HIT' : 'MISS'));
  res.setHeader('Cache-Control', 'no-store');
  return res.json(payload);
});

// 1b. Sharded Pre-Aggregation Cron Worker (Vercel Cron + GitHub Actions 5m warmer)
app.get('/api/cron/pulse', async (req, res) => {
  const cronSecret = process.env.CRON_SECRET || '';
  if (cronSecret) {
    const authHeader = String(req.headers.authorization || '');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ ok: false, error: 'Unauthorized cron trigger.' });
    }
  } else {
    const allowForce = !process.env.VERCEL && req.query.force === '1';
    if (!allowForce && Date.now() - lastUnauthCronTs < 15_000) {
      return res.status(429).json({
        ok: false,
        error: 'Cron cooldown active (15s).',
        telemetry: getEngineTelemetry(getActiveOptionalPlugins(), getCollectorTelemetry()),
      });
    }
    lastUnauthCronTs = Date.now();
  }

  const rawShard = String(req.query.shard || 'auto').toLowerCase();
  let shardFilter = null;
  let shardLabel = 'all';
  if (rawShard === 'auto') {
    shardFilter = Math.floor(Date.now() / 300_000) % 4;
    shardLabel = `shard-${shardFilter}`;
  } else if (/^[0-3]$/.test(rawShard)) {
    shardFilter = Number(rawShard);
    shardLabel = `shard-${shardFilter}`;
  }

  const rawLang = String(req.query.lang || 'both').toLowerCase();
  const langsToBuild = rawLang === 'en' ? ['en'] : rawLang === 'ko' ? ['ko'] : ['en', 'ko'];

  const startMs = Date.now();
  let lastResult = null;
  for (const targetLang of langsToBuild) {
    lastResult = await buildPulseSnapshot(targetLang, {
      forceRefresh: true,
      isCron: true,
      shardFilter,
    });
  }

  // Also pre-warm Top 3 momentum hubs' deep briefings so clicks open in <15ms
  const topMomentumIds = (lastResult?.payload?.hubs || []).slice(0, 3).map((h) => h.id);
  const topMetas = topMomentumIds
    .map((id) => GLOBAL_HUB_CATALOG.find((h) => h.id === id))
    .filter(Boolean);
  await Promise.all(topMetas.map((m) => warmCatalogHubDeep(m)));

  const durationMs = Date.now() - startMs;
  recordCronSweepMeta({ shard: shardLabel, durationMs });

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    ok: true,
    version: APP_VERSION,
    shard: shardLabel,
    langsBuilt: langsToBuild,
    deepWarmedHubs: topMetas.map((m) => m.id),
    totalCountries: lastResult?.payload?.summary?.totalCountries ?? 0,
    totalHubs: lastResult?.payload?.hubs?.length ?? 0,
    historySnapshots: lastResult?.historySnapshots ?? getEngineTelemetry().historySnapshots,
    durationMs,
    backend: getBackendName(),
    updatedAt: new Date().toISOString(),
  });
});

// 1c. Pre-Aggregation Engine & Snapshot Telemetry Status
app.get('/api/cron/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    ok: true,
    version: APP_VERSION,
    preloadedCountries: 195,
    preloadedHubs: GLOBAL_HUB_CATALOG.length,
    ...getEngineTelemetry(getActiveOptionalPlugins(), getCollectorTelemetry()),
  });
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

  const forceRefresh = req.query.refresh === '1';
  const locationCacheHeader = 'public, max-age=20, s-maxage=120, stale-while-revalidate=600';

  if (!forceRefresh) {
    const cachedDeep = await getStoredDeepHub(meta.id, lang);
    if (cachedDeep && cachedDeep.ageMs < DEEP_STALE_MAX_MS) {
      const isFresh = cachedDeep.ageMs < DEEP_FRESH_TTL_MS;
      if (!isFresh) {
        triggerServerlessBackgroundWarm(
          coalesceInFlight(`deep-reval:${meta.id}:${lang}`, () =>
            buildDeepLocationPayload(meta, place, lang, false)
          )
        );
      }
      return sendCompressedEntry(req, res, cachedDeep, {
        cacheHeader: locationCacheHeader,
        pulseCacheHeader: `${isFresh ? 'HIT' : 'STALE'}_DEEP_${cachedDeep.layer}`,
      });
    }
  }

  const builtEntry = await coalesceInFlight(
    `deep-req:${meta.id}:${lang}:${forceRefresh ? 'f' : 'c'}`,
    () => buildDeepLocationPayload(meta, place, lang, forceRefresh)
  );
  return sendCompressedEntry(req, res, builtEntry, {
    cacheHeader: forceRefresh ? 'public, max-age=10, s-maxage=30' : locationCacheHeader,
    pulseCacheHeader: forceRefresh ? 'REFRESH_DEEP' : 'MISS_DEEP',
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
    // Continuous non-blocking background collector for persistent Node hosts
    const priorityHubs = GLOBAL_HUB_CATALOG.filter((h) => h.priorityTier === 1).slice(0, 36);
    startBackgroundCollector({
      priorityHubs,
      warmSnapshotsFn: async (shardIndex) => {
        for (const targetLang of ['en', 'ko']) {
          await buildPulseSnapshot(targetLang, {
            forceRefresh: true,
            isCron: true,
            shardFilter: shardIndex,
          });
        }
      },
      warmDeepHubFn: async (meta) => {
        await warmCatalogHubDeep(meta);
      },
    });
  });
}

export default app;
