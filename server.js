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

let pkg = { name: 'global-topic-pulse-3d', version: '1.3.0' };
try {
  pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
} catch {
  // Fallback in Vercel serverless bundles if package.json is outside __dirname
}
const APP_VERSION = pkg.version || '1.3.0';

const RELEASE_HISTORY = [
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
      'World city & country search backed by Google Maps Platform APIs',
    ],
    highlightsKo: [
      '전 세계 실시간 뉴스, 급상승 트렌드, SNS 토픽 3D 지구본 엔진 초기 출시',
      'Google Maps 기반 전 세계 국가·도시 실시간 검색 및 날씨 연동',
    ],
  },
];

const app = express();
app.use(express.json({ limit: '16kb' }));

const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;
const PLACE_CACHE_TTL_MS = 25 * 60 * 1000;
const TOPIC_CACHE_TTL_MS = 40 * 1000;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

// Catalog contains ONLY search queries and edition metadata — ZERO hardcoded coordinates.
const GLOBAL_HUB_CATALOG = [
  {
    id: 'us-newyork',
    placeQuery: 'New York, NY, USA',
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
    placeQuery: 'San Francisco, CA, USA',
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
    placeQuery: 'London, United Kingdom',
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
    placeQuery: 'Seoul, South Korea',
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
    placeQuery: 'Tokyo, Japan',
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
    placeQuery: 'Paris, France',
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
    placeQuery: 'Berlin, Germany',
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
    placeQuery: 'Singapore',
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
    placeQuery: 'Taipei, Taiwan',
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
    placeQuery: 'Sydney, Australia',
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
    placeQuery: 'Mumbai, India',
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
    placeQuery: 'Toronto, Canada',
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
    placeQuery: 'Sao Paulo, Brazil',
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
    placeQuery: 'Mexico City, Mexico',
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
    placeQuery: 'Madrid, Spain',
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
    placeQuery: 'Dubai, United Arab Emirates',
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
    placeQuery: 'Istanbul, Turkiye',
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
    placeQuery: 'Johannesburg, South Africa',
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

const placeCache = new Map();
const latchedPlaceErrors = new Map();
const hubTopicCache = new Map();
const countryTrendsCache = new Map();
const weatherCache = new Map();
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

async function fetchCountryTrends(countryCode, lang = 'en') {
  if (!countryCode) return [];
  const cacheKey = `${countryCode}:${lang}`;
  const cached = countryTrendsCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 90 * 1000) return cached.items;

  try {
    const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(countryCode)}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.1' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const items = [];
    for (const block of blocks.slice(0, 6)) {
      const keyword = extractXmlTag(block, 'title');
      const traffic = extractXmlTag(block, 'ht:approx_traffic') || (lang === 'ko' ? '급상승' : 'Surging');
      const newsTitle = extractXmlTag(block, 'ht:news_item_title');
      const newsUrl = extractXmlTag(block, 'ht:news_item_url') || extractXmlTag(block, 'link');
      const newsSource = extractXmlTag(block, 'ht:news_item_source') || 'Trends';
      const pubDate = extractXmlTag(block, 'pubDate');
      if (!keyword) continue;
      const ts = pubDate ? Date.parse(pubDate) : Date.now();
      items.push({
        id: `tr-${countryCode}-${Buffer.from(keyword).toString('base64url').slice(0, 14)}`,
        title: newsTitle ? `${keyword} — ${newsTitle}` : keyword,
        keyword,
        traffic,
        publisher: newsSource,
        url: newsUrl,
        publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString(),
        sourceType: 'TREND',
        platform: lang === 'ko' ? `급상승 (${traffic})` : `Trending (${traffic})`,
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

function formatQuotaError(lang = 'en') {
  return lang === 'ko'
    ? '무료 Starter Tier Maps 데모 키의 일일 장소 조회 한도에 도달했습니다(24시간마다 초기화). 한도 제한 없이 사용하려면 프로젝트를 업그레이드해 주세요.'
    : 'Daily Starter Tier Maps Demo Key lookup limit reached (resets every 24h). Upgrade the project to lift daily demo limits.';
}

async function resolveLocationViaGmp(queryKey, textQuery, lang = 'en', forceRetry = false) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return {
      error:
        lang === 'ko'
          ? '서버에 GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.'
          : 'Missing GOOGLE_MAPS_API_KEY on server.',
      status: 500,
    };
  }

  const cacheKey = `${queryKey}:${lang}`;
  if (forceRetry) {
    latchedPlaceErrors.delete(cacheKey);
  } else if (latchedPlaceErrors.has(cacheKey)) {
    return latchedPlaceErrors.get(cacheKey);
  }

  const cached = placeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PLACE_CACHE_TTL_MS) {
    return { place: cached.place };
  }

  try {
    const u = new URL('https://geocode.googleapis.com/v4/geocode/address');
    u.searchParams.set('address.addressLines', textQuery);
    u.searchParams.set('languageCode', lang);

    const resp = await fetch(u, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'results.placeId,results.formattedAddress,results.location,results.viewport,results.addressComponents',
      },
      signal: AbortSignal.timeout(6000),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errObj = {
        error:
          resp.status === 429
            ? formatQuotaError(lang)
            : data?.error?.message || `Google Maps Geocoding API error (${resp.status})`,
        status: resp.status,
      };
      if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
        latchedPlaceErrors.set(cacheKey, errObj);
      }
      return errObj;
    }

    const r = data?.results?.[0];
    if (!r?.location) {
      return { error: `Location not found for '${textQuery}'.`, status: 404 };
    }

    const comps = Array.isArray(r.addressComponents) ? r.addressComponents : [];
    const findComp = (type) => comps.find((c) => Array.isArray(c.types) && c.types.includes(type));
    const cityComp =
      findComp('locality') ||
      findComp('postal_town') ||
      findComp('administrative_area_level_1') ||
      findComp('country');
    const countryComp = findComp('country');

    const name = cityComp?.longText || r.formattedAddress?.split(',')[0]?.trim() || textQuery;

    const resolved = {
      placeId: r.placeId,
      name,
      formattedAddress: r.formattedAddress || '',
      position: {
        lat: r.location.latitude,
        lng: r.location.longitude,
      },
      viewport: r.viewport
        ? {
            south: r.viewport.low?.latitude ?? r.location.latitude - 0.15,
            west: r.viewport.low?.longitude ?? r.location.longitude - 0.15,
            north: r.viewport.high?.latitude ?? r.location.latitude + 0.15,
            east: r.viewport.high?.longitude ?? r.location.longitude + 0.15,
          }
        : null,
      googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textQuery)}&query_place_id=${encodeURIComponent(r.placeId)}`,
      countryCode: countryComp?.shortText || '',
      countryName: countryComp?.longText || '',
    };

    placeCache.set(cacheKey, { ts: Date.now(), place: resolved });
    return { place: resolved };
  } catch {
    return { error: 'Failed to reach Google Maps Geocoding API.', status: 502 };
  }
}

async function resolvePlaceByIdViaGmp(placeId, sessionToken, lang = 'en', forceRetry = false) {
  const cleanId = String(placeId || '').replace(/^places\//, '');
  if (!PLACE_ID_RE.test(cleanId)) {
    return { error: 'Invalid Place ID.', status: 400 };
  }

  const cacheKey = `id:${cleanId}:${lang}`;
  if (forceRetry) {
    latchedPlaceErrors.delete(cacheKey);
  } else if (latchedPlaceErrors.has(cacheKey)) {
    return latchedPlaceErrors.get(cacheKey);
  }

  const cached = placeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PLACE_CACHE_TTL_MS) {
    return { place: cached.place };
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return { error: 'Missing GOOGLE_MAPS_API_KEY on server.', status: 500 };
  }

  try {
    const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(cleanId)}`);
    u.searchParams.set('languageCode', lang);
    if (typeof sessionToken === 'string' && sessionToken.length > 0 && sessionToken.length <= 128) {
      u.searchParams.set('sessionToken', sessionToken);
    }

    const resp = await fetch(u, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'id,displayName,formattedAddress,location,viewport,googleMapsUri,addressComponents',
      },
      signal: AbortSignal.timeout(6000),
    });
    const p = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errObj = {
        error:
          resp.status === 429
            ? formatQuotaError(lang)
            : p?.error?.message || `Google Maps Place Details error (${resp.status})`,
        status: resp.status,
      };
      if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
        latchedPlaceErrors.set(cacheKey, errObj);
      }
      return errObj;
    }

    if (!p?.location) {
      return { error: 'Selected place has no coordinates.', status: 404 };
    }

    const countryComp = (p.addressComponents || []).find(
      (c) => Array.isArray(c.types) && c.types.includes('country')
    );

    const resolved = {
      placeId: p.id,
      name: p.displayName?.text || cleanId,
      formattedAddress: p.formattedAddress || '',
      position: {
        lat: p.location.latitude,
        lng: p.location.longitude,
      },
      viewport: p.viewport
        ? {
            south: p.viewport.low?.latitude ?? p.location.latitude - 0.15,
            west: p.viewport.low?.longitude ?? p.location.longitude - 0.15,
            north: p.viewport.high?.latitude ?? p.location.latitude + 0.15,
            east: p.viewport.high?.longitude ?? p.location.longitude + 0.15,
          }
        : null,
      googleMapsUri: p.googleMapsUri || '',
      countryCode: countryComp?.shortText || 'US',
      countryName: countryComp?.longText || '',
    };

    placeCache.set(cacheKey, { ts: Date.now(), place: resolved });
    return { place: resolved };
  } catch {
    return { error: 'Failed to fetch Place Details from Google Maps.', status: 502 };
  }
}

async function fetchWeatherForCoords(lat, lng, lang = 'en') {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}:${lang}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS) return cached.data;

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;

  try {
    const u = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    u.searchParams.set('location.latitude', String(lat));
    u.searchParams.set('location.longitude', String(lng));
    u.searchParams.set('languageCode', lang);
    const resp = await fetch(u, {
      headers: { 'X-Goog-Api-Key': apiKey },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return null;
    const raw = await resp.json();
    const data = {
      timeZoneId: raw?.timeZone?.id || null,
      conditionText: raw?.weatherCondition?.description?.text || '',
      temperatureC:
        typeof raw?.temperature?.degrees === 'number'
          ? Math.round(raw.temperature.degrees * 10) / 10
          : null,
      isDaytime: Boolean(raw?.isDaytime),
    };
    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

async function collectTopicsForHub(meta, place, lang = 'en', deep = false) {
  const cacheKey = `${meta.id}:${lang}:${deep ? 'deep' : 'summary'}`;
  const cached = hubTopicCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
    return cached.data;
  }

  const newsEdition =
    lang === 'ko' ? 'hl=ko&gl=KR&ceid=KR:ko' : 'hl=en-US&gl=US&ceid=US:en';
  const primaryNewsQuery = lang === 'ko' ? meta.newsQueryKo : meta.newsQueryEn;
  const snsNewsQuery = lang === 'ko' ? meta.snsQueryKo : meta.snsQueryEn;

  const primaryNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(primaryNewsQuery)}&${newsEdition}`;
  const snsNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(snsNewsQuery)}&${newsEdition}`;

  const [primaryNews, trends, mastoPosts, hnPosts, snsNews] = await Promise.all([
    fetchGoogleNewsRss(primaryNewsUrl, deep ? 8 : 4, 'NEWS', lang),
    fetchCountryTrends(meta.countryCode, lang),
    fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, deep ? 6 : 3),
    fetchHackerNewsLive(meta.hnQuery || place.name, deep ? 4 : 2, lang),
    fetchGoogleNewsRss(snsNewsUrl, deep ? 5 : 2, 'SNS', lang),
  ]);

  const snsCombined = [...mastoPosts, ...hnPosts, ...snsNews].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
  const allTopics = [...primaryNews.slice(0, 3), ...trends.slice(0, 2), ...snsCombined.slice(0, 3)];

  const keywords = extractKeywords(
    [...trends, ...primaryNews, ...snsCombined],
    [place.name, meta.countryLabelEn, meta.countryLabelKo, ...(meta.snsTags || [])]
  );

  const recentCount = allTopics.filter(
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
      Math.round(38 + primaryNews.length * 3.4 + snsCombined.length * 3.6 + recentCount * 2.4 + trafficBonus)
    )
  );

  const catTally = {};
  for (const item of allTopics) {
    catTally[item.category] = (catTally[item.category] || 0) + 1;
  }
  const dominantCategory =
    Object.entries(catTally).sort((a, b) => b[1] - a[1])[0]?.[0] || 'BREAKING';

  const leadHeadline =
    primaryNews[0]?.title ||
    trends[0]?.title ||
    snsCombined[0]?.title ||
    (lang === 'ko' ? `${place.name} 실시간 트렌드` : `Live updates in ${place.name}`);

  const topTrendTitle = makeShortTrendLabel(leadHeadline, keywords, trends[0]?.keyword || '');

  const result = {
    buzzScore,
    dominantCategory,
    leadHeadline,
    topTrendTitle,
    keywords,
    counts: {
      news: primaryNews.length,
      sns: snsCombined.length,
      trends: trends.length,
      total: primaryNews.length + snsCombined.length + trends.length,
    },
    previewTopics: allTopics.slice(0, 5),
    ...(deep
      ? {
          news: primaryNews,
          sns: snsCombined,
          trends,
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
  const retryMaps = req.query.retryMaps === '1';

  const existingSnap = globalPulseSnapshots.get(lang);
  if (
    !forceRefresh &&
    !retryMaps &&
    existingSnap?.payload &&
    Date.now() - existingSnap.ts < TOPIC_CACHE_TTL_MS
  ) {
    res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
    return res.json(existingSnap.payload);
  }

  let firstMapsError = null;

  const [resolvedHubs, globalMastodon] = await Promise.all([
    mapWithConcurrency(GLOBAL_HUB_CATALOG, 6, async (meta) => {
      const gmp = await resolveLocationViaGmp(meta.id, meta.placeQuery, lang, retryMaps);
      if (!gmp.place) {
        if (!firstMapsError && gmp.error) firstMapsError = gmp.error;
        return null;
      }
      const topicBundle = await collectTopicsForHub(meta, gmp.place, lang, false);
      return {
        id: meta.id,
        placeId: gmp.place.placeId,
        name: gmp.place.name,
        countryName:
          gmp.place.countryName || (lang === 'ko' ? meta.countryLabelKo : meta.countryLabelEn),
        countryCode: gmp.place.countryCode || meta.countryCode,
        formattedAddress: gmp.place.formattedAddress,
        googleMapsUri: gmp.place.googleMapsUri,
        position: gmp.place.position,
        viewport: gmp.place.viewport,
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
    mapsError: hubs.length === 0 ? firstMapsError : null,
  };

  if (hubs.length > 0) {
    globalPulseSnapshots.set(lang, { ts: Date.now(), payload });
    if (!forceRefresh && !retryMaps) {
      res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
    }
  }

  return res.status(hubs.length === 0 && firstMapsError ? 502 : 200).json(payload);
});

// 2. Deep Real-Time Briefing for Selected Map Marker or Custom Searched Location
app.get('/api/topics/location', async (req, res) => {
  const lang = normLang(req.query.lang);
  const hubId = typeof req.query.hubId === 'string' ? req.query.hubId.trim() : '';
  const placeId = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
  const sessionToken = typeof req.query.sessionToken === 'string' ? req.query.sessionToken.trim() : '';
  const retryMaps = req.query.retryMaps === '1';

  let meta = GLOBAL_HUB_CATALOG.find((h) => h.id === hubId) || null;
  let place = null;

  if (meta) {
    const gmp = await resolveLocationViaGmp(meta.id, meta.placeQuery, lang, retryMaps);
    if (!gmp.place) {
      return res.status(gmp.status || 502).json({ error: gmp.error || 'Failed to resolve location.' });
    }
    place = gmp.place;
  } else if (placeId) {
    const gmp = await resolvePlaceByIdViaGmp(placeId, sessionToken, lang, retryMaps);
    if (!gmp.place) {
      return res.status(gmp.status || 502).json({ error: gmp.error || 'Failed to resolve Place ID.' });
    }
    place = gmp.place;
    const cc = (place.countryCode || 'US').toUpperCase();
    const cleanTag = place.name.replace(/\s+/g, '').toLowerCase();
    meta = {
      id: `custom-${place.placeId}`,
      placeQuery: place.formattedAddress || place.name,
      newsQueryEn: `${place.name} ${place.countryName || ''} news`.trim(),
      newsQueryKo: `${place.name} ${place.countryName || ''}`.trim(),
      snsQueryEn: `${place.name} (viral OR trending OR social)`,
      snsQueryKo: `${place.name} (SNS OR 화제 OR 트렌드)`,
      countryLabelEn: place.countryName || cc,
      countryLabelKo: place.countryName || cc,
      countryCode: cc,
      snsTags: [cleanTag],
      hnQuery: place.name,
      region: 'CUSTOM',
    };
  } else {
    return res.status(400).json({ error: 'hubId or placeId query parameter is required.' });
  }

  const [deepTopics, weather] = await Promise.all([
    collectTopicsForHub(meta, place, lang, true),
    fetchWeatherForCoords(place.position.lat, place.position.lng, lang),
  ]);

  if (!retryMaps) {
    res.setHeader('Cache-Control', 'public, s-maxage=45, stale-while-revalidate=180');
  }

  return res.json({
    id: meta.id,
    placeId: place.placeId,
    name: place.name,
    countryName:
      place.countryName || (lang === 'ko' ? meta.countryLabelKo : meta.countryLabelEn),
    countryCode: place.countryCode || meta.countryCode,
    formattedAddress: place.formattedAddress,
    googleMapsUri: place.googleMapsUri,
    position: place.position,
    viewport: place.viewport,
    region: meta.region,
    weather,
    ...deepTopics,
  });
});

// 3. Google Maps Places Autocomplete Proxy (Bilingual EN/KO)
app.post('/api/places/autocomplete', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GOOGLE_MAPS_API_KEY on server.' });
  }

  const lang = normLang(req.body?.lang);
  const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (input.length < 2 || input.length > 200) {
    return res.status(400).json({ error: 'Query must be between 2 and 200 characters.' });
  }

  const sessionToken =
    typeof req.body?.sessionToken === 'string' && req.body.sessionToken.length <= 128
      ? req.body.sessionToken
      : undefined;

  try {
    const resp = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({
        input,
        languageCode: lang,
        includedPrimaryTypes: ['locality', 'administrative_area_level_1', 'country'],
        ...(sessionToken ? { sessionToken } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error:
          resp.status === 429
            ? formatQuotaError(lang)
            : data?.error?.message || `Autocomplete error (${resp.status})`,
      });
    }
    return res.json(data);
  } catch {
    return res.status(502).json({ error: 'Failed to reach Google Maps Autocomplete API.' });
  }
});

// 4. Google Maps Geocoding v4 Proxy
app.get('/api/geocode', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GOOGLE_MAPS_API_KEY on server.' });
  }

  const lang = normLang(req.query?.lang);
  const address = typeof req.query?.address === 'string' ? req.query.address.trim() : '';
  if (!address || address.length > 300) {
    return res.status(400).json({ error: 'address (1-300 chars) required.' });
  }

  try {
    const u = new URL('https://geocode.googleapis.com/v4/geocode/address');
    u.searchParams.set('address.addressLines', address);
    u.searchParams.set('languageCode', lang);
    const resp = await fetch(u, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.location,results.viewport',
      },
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({ error: data?.error?.message || `Geocoding error (${resp.status})` });
    }
    return res.json(data);
  } catch {
    return res.status(502).json({ error: 'Failed to reach Google Maps Geocoding API.' });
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
