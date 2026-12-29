import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(__dirname, '.env'));
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

const app = express();
app.use(express.json({ limit: '16kb' }));

const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;
const PLACE_CACHE_TTL_MS = 25 * 60 * 1000; // 25 minutes (compliant with GMP caching terms)
const TOPIC_CACHE_TTL_MS = 40 * 1000; // 40 seconds live refresh cache
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Catalog contains ONLY search queries and feed edition metadata — NO hardcoded coordinates or addresses.
// Every location's coordinates, name, address, and Place ID are resolved live from Google Maps Platform APIs.
const GLOBAL_HUB_CATALOG = [
  {
    id: 'kr-seoul',
    placeQuery: 'Seoul, South Korea',
    newsQueryKo: '서울 한국 이슈',
    newsQueryLocal: '서울 속보 트렌드',
    snsNewsQuery: '서울 (SNS OR 커뮤니티 OR 화제 OR 트렌드)',
    countryLabelKo: '대한민국',
    countryCode: 'KR',
    hl: 'ko',
    gl: 'KR',
    ceid: 'KR:ko',
    snsTags: ['seoul', 'korea'],
    hnQuery: 'Korea OR Seoul',
    region: 'APAC',
  },
  {
    id: 'kr-busan',
    placeQuery: 'Busan, South Korea',
    newsQueryKo: '부산 이슈',
    newsQueryLocal: '부산 뉴스 화제',
    snsNewsQuery: '부산 (SNS OR 화제 OR 축제 OR 핫플)',
    countryLabelKo: '대한민국',
    countryCode: 'KR',
    hl: 'ko',
    gl: 'KR',
    ceid: 'KR:ko',
    snsTags: ['busan', 'southkorea'],
    hnQuery: 'Busan OR Korea',
    region: 'APAC',
  },
  {
    id: 'jp-tokyo',
    placeQuery: 'Tokyo, Japan',
    newsQueryKo: '도쿄 일본',
    newsQueryLocal: '東京 話題 ニュース',
    snsNewsQuery: '도쿄 일본 (SNS OR 화제 OR 트렌드)',
    countryLabelKo: '일본',
    countryCode: 'JP',
    hl: 'ja',
    gl: 'JP',
    ceid: 'JP:ja',
    snsTags: ['tokyo', 'japan'],
    hnQuery: 'Tokyo OR Japan',
    region: 'APAC',
  },
  {
    id: 'tw-taipei',
    placeQuery: 'Taipei, Taiwan',
    newsQueryKo: '타이베이 대만',
    newsQueryLocal: '台北 台灣 熱門',
    snsNewsQuery: '대만 타이베이 (반도체 OR 화제 OR SNS)',
    countryLabelKo: '대만',
    countryCode: 'TW',
    hl: 'zh-TW',
    gl: 'TW',
    ceid: 'TW:zh-Hant',
    snsTags: ['taipei', 'taiwan'],
    hnQuery: 'Taiwan OR Taipei OR TSMC',
    region: 'APAC',
  },
  {
    id: 'sg-singapore',
    placeQuery: 'Singapore',
    newsQueryKo: '싱가포르',
    newsQueryLocal: 'Singapore breaking trending',
    snsNewsQuery: 'Singapore (viral OR social OR trending)',
    countryLabelKo: '싱가포르',
    countryCode: 'SG',
    hl: 'en-SG',
    gl: 'SG',
    ceid: 'SG:en',
    snsTags: ['singapore'],
    hnQuery: 'Singapore',
    region: 'APAC',
  },
  {
    id: 'th-bangkok',
    placeQuery: 'Bangkok, Thailand',
    newsQueryKo: '방콕 태국',
    newsQueryLocal: 'Bangkok Thailand news',
    snsNewsQuery: '태국 방콕 (여행 OR 화제 OR SNS)',
    countryLabelKo: '태국',
    countryCode: 'TH',
    hl: 'en',
    gl: 'TH',
    ceid: 'TH:en',
    snsTags: ['bangkok', 'thailand'],
    hnQuery: 'Bangkok OR Thailand',
    region: 'APAC',
  },
  {
    id: 'in-mumbai',
    placeQuery: 'Mumbai, India',
    newsQueryKo: '뭄바이 인도',
    newsQueryLocal: 'Mumbai India trending news',
    snsNewsQuery: 'Mumbai India (viral OR trending)',
    countryLabelKo: '인도',
    countryCode: 'IN',
    hl: 'en-IN',
    gl: 'IN',
    ceid: 'IN:en',
    snsTags: ['mumbai', 'india'],
    hnQuery: 'India OR Mumbai',
    region: 'APAC',
  },
  {
    id: 'au-sydney',
    placeQuery: 'Sydney, Australia',
    newsQueryKo: '시드니 호주',
    newsQueryLocal: 'Sydney Australia breaking',
    snsNewsQuery: 'Sydney Australia (viral OR social)',
    countryLabelKo: '오스트레일리아',
    countryCode: 'AU',
    hl: 'en-AU',
    gl: 'AU',
    ceid: 'AU:en',
    snsTags: ['sydney', 'australia'],
    hnQuery: 'Australia OR Sydney',
    region: 'APAC',
  },
  {
    id: 'us-newyork',
    placeQuery: 'New York, NY, USA',
    newsQueryKo: '뉴욕 미국',
    newsQueryLocal: 'New York City breaking trending',
    snsNewsQuery: 'New York NYC (viral OR social media OR trending)',
    countryLabelKo: '미국',
    countryCode: 'US',
    hl: 'en-US',
    gl: 'US',
    ceid: 'US:en',
    snsTags: ['nyc', 'newyork'],
    hnQuery: 'NYC OR "New York"',
    region: 'AMER_N',
  },
  {
    id: 'us-sf',
    placeQuery: 'San Francisco, CA, USA',
    newsQueryKo: '샌프란시스코 실리콘밸리 AI',
    newsQueryLocal: 'San Francisco Silicon Valley AI tech',
    snsNewsQuery: 'San Francisco Silicon Valley (AI OR startup OR viral)',
    countryLabelKo: '미국',
    countryCode: 'US',
    hl: 'en-US',
    gl: 'US',
    ceid: 'US:en',
    snsTags: ['sanfrancisco', 'ai'],
    hnQuery: '"San Francisco" OR OpenAI OR Silicon',
    region: 'AMER_N',
  },
  {
    id: 'ca-toronto',
    placeQuery: 'Toronto, Canada',
    newsQueryKo: '토론토 캐나다',
    newsQueryLocal: 'Toronto Canada news trending',
    snsNewsQuery: 'Toronto Canada (trending OR viral)',
    countryLabelKo: '캐나다',
    countryCode: 'CA',
    hl: 'en-CA',
    gl: 'CA',
    ceid: 'CA:en',
    snsTags: ['toronto', 'canada'],
    hnQuery: 'Toronto OR Canada',
    region: 'AMER_N',
  },
  {
    id: 'mx-mexicocity',
    placeQuery: 'Mexico City, Mexico',
    newsQueryKo: '멕시코시티 멕시코',
    newsQueryLocal: 'Ciudad de Mexico noticias tendencia',
    snsNewsQuery: 'Ciudad de Mexico (tendencia OR redes)',
    countryLabelKo: '멕시코',
    countryCode: 'MX',
    hl: 'es-419',
    gl: 'MX',
    ceid: 'MX:es-419',
    snsTags: ['mexico', 'cdmx'],
    hnQuery: 'Mexico',
    region: 'AMER_S',
  },
  {
    id: 'br-saopaulo',
    placeQuery: 'Sao Paulo, Brazil',
    newsQueryKo: '상파울루 브라질',
    newsQueryLocal: 'Sao Paulo Brasil noticias',
    snsNewsQuery: 'Sao Paulo Brasil (viral OR redes sociais)',
    countryLabelKo: '브라질',
    countryCode: 'BR',
    hl: 'pt-BR',
    gl: 'BR',
    ceid: 'BR:pt-419',
    snsTags: ['brazil', 'saopaulo'],
    hnQuery: 'Brazil',
    region: 'AMER_S',
  },
  {
    id: 'gb-london',
    placeQuery: 'London, United Kingdom',
    newsQueryKo: '런던 영국',
    newsQueryLocal: 'London UK breaking trending',
    snsNewsQuery: 'London UK (viral OR social media OR trending)',
    countryLabelKo: '영국',
    countryCode: 'GB',
    hl: 'en-GB',
    gl: 'GB',
    ceid: 'GB:en',
    snsTags: ['london', 'uk'],
    hnQuery: 'London OR UK',
    region: 'EUR',
  },
  {
    id: 'fr-paris',
    placeQuery: 'Paris, France',
    newsQueryKo: '파리 프랑스',
    newsQueryLocal: 'Paris France actualites tendances',
    snsNewsQuery: 'Paris France (tendance OR reseaux sociaux)',
    countryLabelKo: '프랑스',
    countryCode: 'FR',
    hl: 'fr',
    gl: 'FR',
    ceid: 'FR:fr',
    snsTags: ['paris', 'france'],
    hnQuery: 'Paris OR France',
    region: 'EUR',
  },
  {
    id: 'de-berlin',
    placeQuery: 'Berlin, Germany',
    newsQueryKo: '베를린 독일',
    newsQueryLocal: 'Berlin Deutschland Nachrichten',
    snsNewsQuery: 'Berlin Germany (trending OR social)',
    countryLabelKo: '독일',
    countryCode: 'DE',
    hl: 'de',
    gl: 'DE',
    ceid: 'DE:de',
    snsTags: ['berlin', 'germany'],
    hnQuery: 'Berlin OR Germany',
    region: 'EUR',
  },
  {
    id: 'es-madrid',
    placeQuery: 'Madrid, Spain',
    newsQueryKo: '마드리드 스페인',
    newsQueryLocal: 'Madrid Espana noticias tendencia',
    snsNewsQuery: 'Madrid Spain (viral OR tendencia)',
    countryLabelKo: '스페인',
    countryCode: 'ES',
    hl: 'es',
    gl: 'ES',
    ceid: 'ES:es',
    snsTags: ['madrid', 'spain'],
    hnQuery: 'Spain OR Madrid',
    region: 'EUR',
  },
  {
    id: 'tr-istanbul',
    placeQuery: 'Istanbul, Turkiye',
    newsQueryKo: '이스탄불 튀르키예',
    newsQueryLocal: 'Istanbul Turkiye gundem haber',
    snsNewsQuery: '이스탄불 튀르키예 (화제 OR 뉴스)',
    countryLabelKo: '튀르키예',
    countryCode: 'TR',
    hl: 'tr',
    gl: 'TR',
    ceid: 'TR:tr',
    snsTags: ['istanbul', 'turkiye'],
    hnQuery: 'Istanbul OR Turkey',
    region: 'MEA',
  },
  {
    id: 'ae-dubai',
    placeQuery: 'Dubai, United Arab Emirates',
    newsQueryKo: '두바이 아랍에미리트',
    newsQueryLocal: 'Dubai UAE news trending',
    snsNewsQuery: 'Dubai UAE (viral OR trending)',
    countryLabelKo: '아랍에미리트',
    countryCode: 'AE',
    hl: 'en',
    gl: 'AE',
    ceid: 'AE:en',
    snsTags: ['dubai', 'uae'],
    hnQuery: 'Dubai OR UAE',
    region: 'MEA',
  },
  {
    id: 'za-johannesburg',
    placeQuery: 'Johannesburg, South Africa',
    newsQueryKo: '요하네스버그 남아프리카공화국',
    newsQueryLocal: 'Johannesburg South Africa breaking',
    snsNewsQuery: 'South Africa Johannesburg (trending OR social)',
    countryLabelKo: '남아프리카공화국',
    countryCode: 'ZA',
    hl: 'en-ZA',
    gl: 'ZA',
    ceid: 'ZA:en',
    snsTags: ['southafrica', 'johannesburg'],
    hnQuery: '"South Africa"',
    region: 'MEA',
  },
];

// Caches and safety latches (halt on 429/403/400 without automatic retries)
const placeCache = new Map();
const latchedPlaceErrors = new Map();
const hubTopicCache = new Map();
const countryTrendsCache = new Map();
const weatherCache = new Map();
let globalMastodonCache = { ts: 0, tags: [], statuses: [] };
let globalPulseSnapshot = { ts: 0, payload: null };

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
    /ai|반도체|테크|기술|스타트업|인공지능|칩|로봇|우주|사이버|tech|chip|openai|gemini|software|crypto|quantum|data|cloud/i.test(
      t
    )
  ) {
    return 'TECH';
  }
  if (
    /경제|증시|금리|환율|무역|관세|투자|부동산|시장|주가|은행|economy|market|stock|trade|tariff|inflation|finance|bank/i.test(
      t
    )
  ) {
    return 'ECONOMY';
  }
  if (
    /문화|영화|음악|스포츠|축구|야구|올림픽|콘서트|공연|축제|여행|게임|k-pop|sport|football|music|film|festival|award|fashion/i.test(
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
  '한국', '대한민국', '서울', '부산', '일본', '도쿄', '미국', '뉴욕', '영국', '런던', '프랑스', '파리',
  '독일', '베를린', '관련', '대한', '통해', '위해', '이번', '오늘', '내일', '기자', '뉴스', '속보',
  '보도', '발표', '현지', '세계', '글로벌', '최근', '이후', '논란', '이슈', '화제', '종합', '단독',
]);

function extractKeywords(items, ignoreWords = []) {
  const ignore = new Set([...STOPWORDS, ...ignoreWords.map((w) => String(w).toLowerCase())]);
  const counts = new Map();
  for (const item of items) {
    const raw = `${item.title || ''} ${(item.tags || []).join(' ')}`;
    const tokens = raw.match(/[가-힣A-Za-z0-9#]{2,18}/g) || [];
    for (const tok of tokens) {
      const clean = tok.replace(/^#/, '');
      const key = clean.toLowerCase();
      if (clean.length < 2 || /^\d+$/.test(clean) || ignore.has(key)) continue;
      const weight = item.sourceType === 'TREND' ? 3 : item.sourceType === 'SNS' ? 2 : 1.5;
      const prev = counts.get(key);
      counts.set(key, {
        label: prev ? prev.label : clean,
        score: (prev?.score || 0) + weight,
      });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 7)
    .map((x) => x.label);
}

async function fetchGoogleNewsRss(url, limit = 6, defaultSourceType = 'NEWS') {
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const itemBlocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const results = [];
    for (const block of itemBlocks.slice(0, limit)) {
      const rawTitle = extractXmlTag(block, 'title');
      const source = extractXmlTag(block, 'source') || 'Google News';
      const link = extractXmlTag(block, 'link');
      const pubDate = extractXmlTag(block, 'pubDate');
      const cleanTitle = source && rawTitle.endsWith(` - ${source}`)
        ? rawTitle.slice(0, -(` - ${source}`).length).trim()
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
        platform: defaultSourceType === 'SNS' ? 'SNS 화제·미디어' : '실시간 뉴스',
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
  const cached = countryTrendsCache.get(countryCode);
  if (cached && Date.now() - cached.ts < 90 * 1000) return cached.items;

  try {
    const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(countryCode)}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const items = [];
    for (const block of blocks.slice(0, 6)) {
      const keyword = extractXmlTag(block, 'title');
      const traffic = extractXmlTag(block, 'ht:approx_traffic') || '급상승';
      const newsTitle = extractXmlTag(block, 'ht:news_item_title');
      const newsUrl = extractXmlTag(block, 'ht:news_item_url') || extractXmlTag(block, 'link');
      const newsSource = extractXmlTag(block, 'ht:news_item_source') || 'Google Trends';
      const pubDate = extractXmlTag(block, 'pubDate');
      if (!keyword) continue;
      const ts = pubDate ? Date.parse(pubDate) : Date.now();
      items.push({
        id: `tr-${countryCode}-${Buffer.from(keyword).toString('base64url').slice(0, 14)}`,
        title: newsTitle ? `[${keyword}] ${newsTitle}` : keyword,
        keyword,
        traffic,
        publisher: newsSource,
        url: newsUrl,
        publishedAt: Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString(),
        sourceType: 'TREND',
        platform: `급상승 트렌드 (${traffic})`,
        category: classifyTopicCategory(`${keyword} ${newsTitle}`, 'TREND'),
        tags: [keyword],
      });
    }
    countryTrendsCache.set(countryCode, { ts: Date.now(), items });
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
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.0' },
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
        const engagement = (Number(post.reblogs_count) || 0) + (Number(post.favourites_count) || 0) + (Number(post.replies_count) || 0);
        return {
          id: `masto-${post.id}`,
          title: text.length > 140 ? `${text.slice(0, 138)}…` : text,
          publisher: `@${post.account?.acct || 'social'} · Mastodon`,
          url: post.url || `https://mastodon.social/tags/${cleanTag}`,
          publishedAt: post.created_at || new Date().toISOString(),
          sourceType: 'SNS',
          platform: 'Mastodon 실시간 SNS',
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

async function fetchHackerNewsLive(query, limit = 3) {
  if (!query) return [];
  try {
    const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${limit}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.0' },
      signal: AbortSignal.timeout(4000),
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data?.hits || [])
      .filter((h) => h?.title)
      .map((h) => ({
        id: `hn-${h.objectID}`,
        title: h.title,
        publisher: `HN @${h.author || 'community'} · 댓글 ${h.num_comments || 0}`,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        publishedAt: h.created_at || new Date().toISOString(),
        sourceType: 'SNS',
        platform: 'Hacker News 커뮤니티',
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
    const resp = await fetch('https://mastodon.social/api/v1/trends/tags?limit=12', {
      headers: { 'User-Agent': 'GlobalTopicPulse3D/1.0' },
      signal: AbortSignal.timeout(4200),
    });
    if (!resp.ok) return globalMastodonCache;
    const rawTags = await resp.json();
    const tags = Array.isArray(rawTags)
      ? rawTags.map((t) => {
          const uses = Array.isArray(t.history)
            ? t.history.slice(0, 2).reduce((sum, h) => sum + (Number(h.uses) || 0), 0)
            : 0;
          return {
            name: t.name,
            url: t.url,
            uses,
          };
        })
      : [];
    globalMastodonCache = { ts: Date.now(), tags, statuses: [] };
    return globalMastodonCache;
  } catch {
    return globalMastodonCache;
  }
}

// Resolve a location strictly through Google Maps Places API (New) with server key & halt-on-error latch
async function resolveLocationViaGmp(queryKey, textQuery, forceRetry = false) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return { error: '서버에 GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.', status: 500 };
  }

  if (forceRetry) {
    latchedPlaceErrors.delete(queryKey);
  } else if (latchedPlaceErrors.has(queryKey)) {
    return latchedPlaceErrors.get(queryKey);
  }

  const cached = placeCache.get(queryKey);
  if (cached && Date.now() - cached.ts < PLACE_CACHE_TTL_MS) {
    return { place: cached.place };
  }

  try {
    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.viewport,places.googleMapsUri,places.addressComponents',
      },
      body: JSON.stringify({
        textQuery,
        pageSize: 1,
        languageCode: 'ko',
      }),
      signal: AbortSignal.timeout(6000),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errObj = {
        error: data?.error?.message || `Google Maps Places API 오류 (${resp.status})`,
        status: resp.status,
      };
      if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
        latchedPlaceErrors.set(queryKey, errObj);
      }
      return errObj;
    }

    const p = data?.places?.[0];
    if (!p?.location) {
      return { error: `'${textQuery}' 위치 좌표를 Google Maps API에서 찾을 수 없습니다.`, status: 404 };
    }

    const countryComp = (p.addressComponents || []).find((c) =>
      Array.isArray(c.types) && c.types.includes('country')
    );

    const resolved = {
      placeId: p.id,
      name: p.displayName?.text || textQuery,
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
      googleMapsUri: p.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textQuery)}&query_place_id=${encodeURIComponent(p.id)}`,
      countryCode: countryComp?.shortText || '',
      countryName: countryComp?.longText || '',
    };

    placeCache.set(queryKey, { ts: Date.now(), place: resolved });
    return { place: resolved };
  } catch {
    return { error: 'Google Maps Places API 서버 연결에 실패했습니다.', status: 502 };
  }
}

async function resolvePlaceByIdViaGmp(placeId, sessionToken, forceRetry = false) {
  const cleanId = String(placeId || '').replace(/^places\//, '');
  if (!PLACE_ID_RE.test(cleanId)) {
    return { error: '유효하지 않은 Place ID입니다.', status: 400 };
  }

  const cacheKey = `id:${cleanId}`;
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
    return { error: '서버에 GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.', status: 500 };
  }

  try {
    const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(cleanId)}`);
    u.searchParams.set('languageCode', 'ko');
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
        error: p?.error?.message || `Google Maps Place Details 오류 (${resp.status})`,
        status: resp.status,
      };
      if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
        latchedPlaceErrors.set(cacheKey, errObj);
      }
      return errObj;
    }

    if (!p?.location) {
      return { error: '선택한 장소의 좌표 정보가 없습니다.', status: 404 };
    }

    const countryComp = (p.addressComponents || []).find((c) =>
      Array.isArray(c.types) && c.types.includes('country')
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
    return { error: 'Google Maps Place Details 요청에 실패했습니다.', status: 502 };
  }
}

async function fetchWeatherForCoords(lat, lng) {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS) return cached.data;

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;

  try {
    const u = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    u.searchParams.set('location.latitude', String(lat));
    u.searchParams.set('location.longitude', String(lng));
    u.searchParams.set('languageCode', 'ko');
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
        typeof raw?.temperature?.degrees === 'number' ? Math.round(raw.temperature.degrees * 10) / 10 : null,
      isDaytime: Boolean(raw?.isDaytime),
    };
    weatherCache.set(key, { ts: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

async function collectTopicsForHub(meta, place, deep = false) {
  const cacheKey = `${meta.id}:${deep ? 'deep' : 'summary'}`;
  const cached = hubTopicCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TOPIC_CACHE_TTL_MS) {
    return cached.data;
  }

  const newsKoUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(meta.newsQueryKo)}&hl=ko&gl=KR&ceid=KR:ko`;
  const newsLocalUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(meta.newsQueryLocal)}&hl=${encodeURIComponent(meta.hl)}&gl=${encodeURIComponent(meta.gl)}&ceid=${encodeURIComponent(meta.ceid)}`;
  const snsNewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(meta.snsNewsQuery)}&hl=ko&gl=KR&ceid=KR:ko`;

  const [newsKo, newsLocal, trends, mastoPrimary, hnPosts, snsNews] = await Promise.all([
    fetchGoogleNewsRss(newsKoUrl, deep ? 8 : 4, 'NEWS'),
    meta.hl === 'ko' ? Promise.resolve([]) : fetchGoogleNewsRss(newsLocalUrl, deep ? 6 : 3, 'NEWS'),
    fetchCountryTrends(meta.countryCode),
    fetchMastodonTagPosts(meta.snsTags?.[0] || place.name, deep ? 6 : 3),
    fetchHackerNewsLive(meta.hnQuery || place.name, deep ? 4 : 2),
    fetchGoogleNewsRss(snsNewsUrl, deep ? 5 : 2, 'SNS'),
  ]);

  const snsCombined = [...mastoPrimary, ...hnPosts, ...snsNews].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
  );
  const newsCombined = [...newsKo, ...newsLocal];
  const allTopics = [...newsKo.slice(0, 3), ...trends.slice(0, 2), ...snsCombined.slice(0, 3), ...newsLocal.slice(0, 2)];

  const keywords = extractKeywords(
    [...trends, ...newsKo, ...snsCombined, ...newsLocal],
    [place.name, meta.countryLabelKo, ...(meta.snsTags || [])]
  );

  // Compute dynamic real-time buzz score (35..99) based on fresh stories, trend volume, and SNS posts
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
      42,
      Math.round(36 + newsCombined.length * 3.2 + snsCombined.length * 3.6 + recentCount * 2.4 + trafficBonus)
    )
  );

  // Determine dominant topic category
  const catTally = {};
  for (const item of allTopics) {
    catTally[item.category] = (catTally[item.category] || 0) + 1;
  }
  const dominantCategory =
    Object.entries(catTally).sort((a, b) => b[1] - a[1])[0]?.[0] || 'BREAKING';

  const leadHeadline =
    newsKo[0]?.title || trends[0]?.title || snsCombined[0]?.title || newsLocal[0]?.title || `${place.name} 실시간 토픽 수집 중`;

  const result = {
    buzzScore,
    dominantCategory,
    leadHeadline,
    keywords,
    counts: {
      news: newsCombined.length,
      sns: snsCombined.length,
      trends: trends.length,
      total: newsCombined.length + snsCombined.length + trends.length,
    },
    previewTopics: allTopics.slice(0, 6),
    ...(deep
      ? {
          newsKo,
          newsLocal,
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
        a.buzzScore >= 78 &&
        b.buzzScore >= 78 &&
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
      if (arcs.length >= 16) return arcs;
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

// 1. Global Pulse Snapshot (resolves 20 world hubs via GMP + real-time News/SNS/Trends)
app.get('/api/topics/pulse', async (req, res) => {
  const forceRefresh = req.query.refresh === '1';
  const retryMaps = req.query.retryMaps === '1';

  if (
    !forceRefresh &&
    !retryMaps &&
    globalPulseSnapshot.payload &&
    Date.now() - globalPulseSnapshot.ts < TOPIC_CACHE_TTL_MS
  ) {
    return res.json(globalPulseSnapshot.payload);
  }

  let firstMapsError = null;

  const [resolvedHubs, globalMastodon] = await Promise.all([
    mapWithConcurrency(GLOBAL_HUB_CATALOG, 3, async (meta) => {
      const gmp = await resolveLocationViaGmp(meta.id, meta.placeQuery, retryMaps);
      if (!gmp.place) {
        if (!firstMapsError && gmp.error) firstMapsError = gmp.error;
        return null;
      }
      const topicBundle = await collectTopicsForHub(meta, gmp.place, false);
      return {
        id: meta.id,
        placeId: gmp.place.placeId,
        name: gmp.place.name,
        countryName: gmp.place.countryName || meta.countryLabelKo,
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

  const hubs = resolvedHubs.filter(Boolean).sort((a, b) => b.buzzScore - a.buzzScore);
  const arcs = buildResonanceArcs(hubs);

  const tickerItems = hubs
    .flatMap((h) =>
      (h.previewTopics || []).slice(0, 2).map((t) => ({
        id: `${h.id}-${t.id}`,
        hubId: h.id,
        cityName: h.name,
        countryName: h.countryName,
        title: t.title,
        sourceType: t.sourceType,
        platform: t.platform,
        publishedAt: t.publishedAt,
        url: t.url,
      }))
    )
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 24);

  const payload = {
    updatedAt: new Date().toISOString(),
    hubs,
    arcs,
    globalSnsTags: globalMastodon.tags,
    ticker: tickerItems,
    mapsError: firstMapsError,
  };

  if (hubs.length > 0) {
    globalPulseSnapshot = { ts: Date.now(), payload };
  }

  return res.status(hubs.length === 0 && firstMapsError ? 502 : 200).json(payload);
});

// 2. Deep Real-Time Briefing for a Catalog Hub OR Any User-Searched World City/Country (by GMP placeId)
app.get('/api/topics/location', async (req, res) => {
  const hubId = typeof req.query.hubId === 'string' ? req.query.hubId.trim() : '';
  const placeId = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
  const sessionToken = typeof req.query.sessionToken === 'string' ? req.query.sessionToken.trim() : '';
  const retryMaps = req.query.retryMaps === '1';

  let meta = GLOBAL_HUB_CATALOG.find((h) => h.id === hubId) || null;
  let place = null;

  if (meta) {
    const gmp = await resolveLocationViaGmp(meta.id, meta.placeQuery, retryMaps);
    if (!gmp.place) {
      return res.status(gmp.status || 502).json({ error: gmp.error || '위치 조회 실패' });
    }
    place = gmp.place;
  } else if (placeId) {
    const gmp = await resolvePlaceByIdViaGmp(placeId, sessionToken, retryMaps);
    if (!gmp.place) {
      return res.status(gmp.status || 502).json({ error: gmp.error || '장소 상세 조회 실패' });
    }
    place = gmp.place;
    const cc = (place.countryCode || 'US').toUpperCase();
    const cleanTag = place.name.replace(/\s+/g, '').toLowerCase();
    meta = {
      id: `custom-${place.placeId}`,
      placeQuery: place.formattedAddress || place.name,
      newsQueryKo: `${place.name} ${place.countryName || ''}`.trim(),
      newsQueryLocal: `${place.name} ${place.countryName || ''} news`.trim(),
      snsNewsQuery: `${place.name} (SNS OR 화제 OR viral OR trending)`,
      countryLabelKo: place.countryName || cc,
      countryCode: cc,
      hl: cc === 'KR' ? 'ko' : 'en',
      gl: cc,
      ceid: cc === 'KR' ? 'KR:ko' : 'US:en',
      snsTags: [cleanTag],
      hnQuery: place.name,
      region: 'CUSTOM',
    };
  } else {
    return res.status(400).json({ error: 'hubId 또는 placeId 파라미터가 필요합니다.' });
  }

  const [deepTopics, weather] = await Promise.all([
    collectTopicsForHub(meta, place, true),
    fetchWeatherForCoords(place.position.lat, place.position.lng),
  ]);

  return res.json({
    id: meta.id,
    placeId: place.placeId,
    name: place.name,
    countryName: place.countryName || meta.countryLabelKo,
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

// 3. Narrow Fixed-Purpose Google Maps Places Autocomplete Proxy (Cities, Regions & Countries)
app.post('/api/places/autocomplete', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '서버에 GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.' });
  }

  const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
  if (input.length < 2 || input.length > 200) {
    return res.status(400).json({ error: '검색어는 2~200자 사이로 입력해 주세요.' });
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
        languageCode: 'ko',
        includedPrimaryTypes: ['locality', 'administrative_area_level_1', 'country'],
        ...(sessionToken ? { sessionToken } : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res
        .status(resp.status)
        .json({ error: data?.error?.message || `장소 자동완성 오류 (${resp.status})` });
    }
    return res.json(data);
  } catch {
    return res.status(502).json({ error: 'Google Maps 장소 자동완성 서버에 연결할 수 없습니다.' });
  }
});

// 4. Narrow Fixed-Purpose Google Maps Geocoding v4 Proxy
app.get('/api/geocode', async (req, res) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '서버에 GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.' });
  }

  const address = typeof req.query?.address === 'string' ? req.query.address.trim() : '';
  if (!address || address.length > 300) {
    return res.status(400).json({ error: 'address (1~300자)가 필요합니다.' });
  }

  try {
    const u = new URL('https://geocode.googleapis.com/v4/geocode/address');
    u.searchParams.set('address.addressLines', address);
    u.searchParams.set('languageCode', 'ko');
    const resp = await fetch(u, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.location,results.viewport',
      },
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({ error: data?.error?.message || `지오코딩 오류 (${resp.status})` });
    }
    return res.json(data);
  } catch {
    return res.status(502).json({ error: 'Google Maps Geocoding API 연결에 실패했습니다.' });
  }
});

// Serve production Vite build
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
app.listen(port, host, () => {
  console.log(`Listening on http://localhost:${port}`);
});
