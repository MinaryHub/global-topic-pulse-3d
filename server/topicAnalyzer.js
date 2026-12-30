// Precision Multi-Signal Topic Intelligence Engine (v2.1.0)
// Zero-dependency semantic clustering, post-translation 11-sub-domain weighted classification,
// morphological Korean particle stripping, multi-word entity extraction, and per-hub brief synthesis.

const ROUTINE_UTILITY_PATTERNS = [
  /\b(xsmn|xsmb|xsmt|xo\s*so|xổ\s*số|vietlott|loteria|lotería|lotto|powerball|mega\s*millions|euromillions|quiniela|togel|toto\s*4d|kerala\s*lottery|lottery\s*results?|draw\s*results?|lucky\s*draw)\b/i,
  /(복권\s*결과|로또\s*당첨|연금복권|สลากกินแบ่ง|สลากออมสิน|ผลสลาก|หวย|ลอตเตอรี่)/i,
  /\b(wordle|connections\s*hint|strands\s*hint|nyt\s*mini|spelling\s*bee\s*hints?|daily\s*horoscope|zodiac\s*forecast)\b/i,
  /(오늘의\s*운세|띠별\s*운세|별자리\s*운세)/i,
  /^(question|ordinance|circular|notification|gazette)\s*no\.?\s*\d+/i,
  /^(질문|공고|고시)\s*\d+호?/i,
];

const LOTTERY_CLUSTER_PATTERN =
  /\b(xsmn|xsmb|xsmt|xo\s*so|xổ\s*số|vietlott|loteria|lotería|lotto|powerball|mega\s*millions|euromillions|quiniela|togel|toto\s*4d|lottery)\b|(복권|로또|สลากกินแบ่ง|สลากออมสิน|ผลสลาก|หวย)/i;

export function isRoutineUtilityTopic(text = '', keyword = '') {
  const combined = `${keyword || ''} ${text || ''}`.trim();
  if (!combined) return false;
  return ROUTINE_UTILITY_PATTERNS.some((re) => re.test(combined));
}

export function isCrypticShortCode(keyword = '') {
  const k = String(keyword || '').trim();
  if (!k) return false;
  if (isRoutineUtilityTopic(k, k)) return true;
  if (/^[a-z0-9]{2,6}$/.test(k)) return true;
  if (/^[a-z0-9]{1,3}(\s+[a-z0-9]{1,3}){1,2}$/.test(k)) return true;
  return false;
}

export function cleanRawHeadline(rawTitle = '', publisher = '') {
  let s = String(rawTitle || '').trim();
  if (!s) return '';
  if (publisher && s.endsWith(` - ${publisher}`)) {
    s = s.slice(0, -` - ${publisher}`.length).trim();
  }
  s = s
    .replace(/^\[[^\]]{1,16}\]\s*/g, '')
    .replace(/^(BREAKING|LIVE|WATCH|EXCLUSIVE|UPDATE|PHOTOS?|VIDEO|속보|단독|종합|포토|영상)\s*[:\-–—|]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

function parseTrafficNumber(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return 0;
  const m = s.match(/([0-9]+(?:\.[0-9]+)?)\s*([KMB])?/);
  if (!m) return 0;
  const base = parseFloat(m[1]) || 0;
  const mult = m[2] === 'B' ? 1_000_000_000 : m[2] === 'M' ? 1_000_000 : m[2] === 'K' ? 1_000 : 1;
  return Math.round(base * mult);
}

const BASIC_CLUSTER_STOPS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'before',
  'about', 'amid', 'says', 'said', 'new', 'news', 'live', 'today', 'update', 'report',
  'will', 'have', 'has', 'are', 'was', 'were', 'been', 'not', 'who', 'what', 'when', 'where',
  'how', 'why', 'more', 'all', 'out', 'off', 'now', 'its', 'his', 'her', 'our', 'you', 'your',
  'de', 'la', 'el', 'en', 'del', 'los', 'las', 'por', 'con', 'para', 'que', 'du', 'des', 'le',
  'les', 'et', 'sur', 'der', 'die', 'das', 'und', 'von', 'mit', 'da', 'do', 'dos', 'das', 'em',
  '오늘', '내일', '어제', '뉴스', '속보', '단독', '종합', '관련', '대한', '통해', '위해', '기자',
]);

function normalizeFingerprint(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

export function buildStorySignature(item) {
  const title = cleanRawHeadline(item?.originalTitle || item?.title || '', item?.publisher || '');
  const keyword = String(item?.keyword || '').trim();
  const combined = `${keyword} ${title}`.toLowerCase();
  const tokens = new Set();

  const words = combined.match(/[\p{L}\p{N}]{2,24}/gu) || [];
  for (const w of words) {
    if (BASIC_CLUSTER_STOPS.has(w) || /^\d+$/.test(w)) continue;
    tokens.add(w);
  }

  // Character bigrams for non-spaced CJK / Kana / Thai scripts
  const nonSpacedRuns = combined.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{2,}/gu) || [];
  for (const run of nonSpacedRuns) {
    for (let i = 0; i < run.length - 1; i++) {
      tokens.add(run.slice(i, i + 2));
    }
  }

  const fp = normalizeFingerprint(title).slice(0, 38);
  const kwFp = normalizeFingerprint(keyword);
  const isLottery = LOTTERY_CLUSTER_PATTERN.test(combined);
  const isUtility = isRoutineUtilityTopic(title, keyword);

  return { tokens, fp, kwFp, titleLower: title.toLowerCase(), isLottery, isUtility };
}

export function computeStorySimilarity(sigA, sigB) {
  if (sigA.isLottery && sigB.isLottery) return 0.92;
  if (sigA.fp && sigB.fp && sigA.fp === sigB.fp) return 1.0;
  if (sigA.kwFp && sigA.kwFp.length >= 4 && sigB.fp.includes(sigA.kwFp)) return 0.78;
  if (sigB.kwFp && sigB.kwFp.length >= 4 && sigA.fp.includes(sigB.kwFp)) return 0.78;

  if (sigA.tokens.size === 0 || sigB.tokens.size === 0) return 0;
  let inter = 0;
  const [smaller, larger] = sigA.tokens.size <= sigB.tokens.size ? [sigA.tokens, sigB.tokens] : [sigB.tokens, sigA.tokens];
  for (const tok of smaller) {
    if (larger.has(tok)) inter += 1;
  }
  if (inter === 0) return 0;
  const union = sigA.tokens.size + sigB.tokens.size - inter;
  const jaccard = inter / Math.max(1, union);
  const overlapCoeff = inter / Math.max(1, smaller.size);
  return Math.max(jaccard, overlapCoeff * 0.68);
}

function scoreClusterItemForLead(item) {
  const title = cleanRawHeadline(item.originalTitle || item.title || '', item.publisher || '');
  const len = title.length;
  let score = 0;
  if (item.sourceType === 'NEWS') score += 32;
  else if (item.channel === 'TRENDS') score += item.newsHeadline ? 28 : 14;
  else if (item.sourceType === 'SNS') score += 16;
  else score += 10;

  if (len >= 22 && len <= 150) score += 18;
  else if (len >= 12) score += 8;
  if (item.keyword && isCrypticShortCode(item.keyword) && !item.newsHeadline) score -= 22;
  if (isRoutineUtilityTopic(title, item.keyword)) score -= 18;
  return score;
}

export function clusterAndRankHubTopics({
  primaryNews = [],
  trends = [],
  snsCombined = [],
  meta = null,
  place = null,
}) {
  const now = Date.now();
  const localNeedles = [place?.name, meta?.nameEn, meta?.nameKo, meta?.countryLabelEn, meta?.countryLabelKo]
    .map((s) => String(s || '').trim().toLowerCase())
    .filter((s) => s.length >= 2);

  const rawPool = [...primaryNews, ...trends, ...snsCombined]
    .filter((it) => it && String(it.originalTitle || it.title || '').trim().length > 0)
    .map((it) => {
      const cleanedOrig = cleanRawHeadline(it.originalTitle || it.title || '', it.publisher || '');
      return {
        ...it,
        originalTitle: cleanedOrig || String(it.originalTitle || it.title || '').trim(),
      };
    });

  const clusters = [];

  for (const item of rawPool) {
    const sig = buildStorySignature(item);
    let matchedCluster = null;
    let bestSim = 0;

    for (const c of clusters) {
      const sim = computeStorySimilarity(sig, c.sig);
      if (sim >= 0.40 && sim > bestSim) {
        bestSim = sim;
        matchedCluster = c;
      }
    }

    if (matchedCluster) {
      matchedCluster.items.push(item);
      for (const tok of sig.tokens) {
        if (matchedCluster.sig.tokens.size < 48) {
          matchedCluster.sig.tokens.add(tok);
        }
      }
    } else {
      clusters.push({
        sig,
        items: [item],
      });
    }
  }

  const scoredClusters = clusters.map((cluster) => {
    const sortedMembers = [...cluster.items].sort(
      (a, b) => scoreClusterItemForLead(b) - scoreClusterItemForLead(a)
    );
    const lead = sortedMembers[0];

    const pubNames = [];
    const seenPubs = new Set();
    const channelSet = new Set();
    const sourceTypeSet = new Set();
    let bestTraffic = lead.traffic || '';
    let bestTrafficNum = parseTrafficNumber(bestTraffic);
    let bestKeyword = lead.keyword || '';
    let freshestMs = Date.parse(lead.publishedAt || '') || now - 10 * 3600_000;

    for (const m of sortedMembers) {
      const pub = String(m.publisher || m.platform || '').trim();
      const pubKey = pub.toLowerCase();
      if (pub && !seenPubs.has(pubKey)) {
        seenPubs.add(pubKey);
        pubNames.push(pub);
      }
      if (m.channel) channelSet.add(m.channel);
      if (m.sourceType) sourceTypeSet.add(m.sourceType);

      const tNum = parseTrafficNumber(m.traffic);
      if (tNum > bestTrafficNum) {
        bestTrafficNum = tNum;
        bestTraffic = m.traffic || '';
      }
      if (!bestKeyword && m.keyword && !isCrypticShortCode(m.keyword)) {
        bestKeyword = m.keyword;
      }
      const pMs = Date.parse(m.publishedAt || '');
      if (Number.isFinite(pMs) && m.channel !== 'WIKI' && pMs > freshestMs) {
        freshestMs = pMs;
      }
    }

    const corroborationCount = Math.max(1, pubNames.length);
    const corroboratedBy = pubNames.slice(1, 4);
    const crossVerified = sourceTypeSet.size >= 2 || corroborationCount >= 2;

    const ageHours =
      lead.channel === 'WIKI'
        ? 11
        : Math.max(0.08, (now - freshestMs) / 3600_000);
    const freshnessPts = 30 * Math.exp(-ageHours / 8.5);
    const corroborationPts = Math.min(16, (corroborationCount - 1) * 6.5) + (crossVerified ? 6 : 0);
    const trafficPts =
      bestTrafficNum > 0
        ? Math.min(lead.channel === 'WIKI' ? 9 : 16, Math.log10(bestTrafficNum + 10) * 3.1)
        : 0;

    const titleLen = lead.originalTitle.length;
    const hasDigitsOrProper = /\d|[A-Z][a-z]{2,}/.test(lead.originalTitle);
    const titleLower = lead.originalTitle.toLowerCase();
    const matchesLocalContext = localNeedles.some((n) => titleLower.includes(n));
    const specificityPts =
      (titleLen >= 22 && titleLen <= 150 ? 9 : titleLen >= 12 ? 5 : 2) +
      (hasDigitsOrProper ? 4 : 0) +
      (matchesLocalContext ? 4 : 0);

    const channelBase =
      lead.sourceType === 'NEWS'
        ? 14
        : lead.channel === 'TRENDS'
          ? 12
          : lead.channel === 'WIKI'
            ? 7
            : 9;

    const isUtility = cluster.sig.isUtility || isRoutineUtilityTopic(lead.originalTitle, bestKeyword);
    const utilityPenalty = isUtility ? -36 : 0;

    const impactScore = Math.max(
      12,
      Math.min(
        99,
        Math.round(
          freshnessPts +
            corroborationPts +
            trafficPts +
            specificityPts +
            channelBase +
            utilityPenalty
        )
      )
    );

    return {
      ...lead,
      traffic: bestTraffic || undefined,
      keyword: bestKeyword || lead.keyword || undefined,
      corroborationCount,
      corroboratedBy,
      channels: [...channelSet],
      crossVerified,
      impactScore,
      isUtility,
    };
  });

  scoredClusters.sort((a, b) => {
    if (a.isUtility !== b.isUtility) return a.isUtility ? 1 : -1;
    if (b.impactScore !== a.impactScore) return b.impactScore - a.impactScore;
    return Date.parse(b.publishedAt || '') - Date.parse(a.publishedAt || '');
  });

  // Guarantee #1 is non-utility if any non-utility story exists, and keep top 10 diverse
  const rankedClusters = scoredClusters.slice(0, 10);

  // Build deduplicated per-channel lists inheriting corroboration metadata
  const dedupeList = (arr, limit = 10) => {
    const out = [];
    const sigs = [];
    for (const rawItem of arr) {
      const cleaned = cleanRawHeadline(rawItem.originalTitle || rawItem.title || '', rawItem.publisher || '');
      const item = { ...rawItem, originalTitle: cleaned || rawItem.originalTitle || rawItem.title };
      const sig = buildStorySignature(item);
      if (sigs.some((s) => computeStorySimilarity(sig, s) >= 0.55)) continue;
      sigs.push(sig);
      const matchingCluster = scoredClusters.find(
        (c) => computeStorySimilarity(sig, buildStorySignature(c)) >= 0.48
      );
      out.push({
        ...item,
        corroborationCount: matchingCluster?.corroborationCount ?? 1,
        corroboratedBy: matchingCluster?.corroboratedBy ?? [],
        crossVerified: matchingCluster?.crossVerified ?? false,
        impactScore: matchingCluster?.impactScore ?? 55,
      });
      if (out.length >= limit) break;
    }
    return out;
  };

  return {
    rankedClusters,
    dedupedNews: dedupeList(primaryNews, 10),
    dedupedTrends: dedupeList(trends, 10),
    dedupedSns: dedupeList(snsCombined, 10),
  };
}

// ---------------------------------------------------------------------------
// Post-Translation Weighted Multi-Domain & 11-Sub-Domain Semantic Classifier
// Strictly uses word boundaries (\b) for short ASCII tokens so "Thailand"/"said" NEVER match "ai"
// ---------------------------------------------------------------------------
const SUBDOMAIN_META = {
  AI_SEMI: { category: 'TECH', en: 'AI & Chips', ko: 'AI·반도체' },
  CYBER_DIGITAL: { category: 'TECH', en: 'Digital & Cyber', ko: '디지털·보안' },
  SCIENCE_SPACE: { category: 'TECH', en: 'Science & Space', ko: '과학·우주' },
  MACRO_RATES: { category: 'ECONOMY', en: 'Macro & Trade', ko: '거시·통상' },
  MARKETS_CORP: { category: 'ECONOMY', en: 'Markets & Corp', ko: '증시·기업' },
  SPORTS: { category: 'CULTURE', en: 'Sports', ko: '스포츠' },
  MEDIA_ENT: { category: 'CULTURE', en: 'Media & Culture', ko: '미디어·문화' },
  SOCIAL_VIRAL: { category: 'SNS', en: 'Social Buzz', ko: '소셜·이슈' },
  GEOPOLITICS: { category: 'BREAKING', en: 'Geopolitics', ko: '외교·안보' },
  POLITICS_LAW: { category: 'BREAKING', en: 'Policy & Law', ko: '정치·사법' },
  DISASTER_SAFETY: { category: 'BREAKING', en: 'Safety & Climate', ko: '재난·안전' },
  SOCIETY: { category: 'BREAKING', en: 'Society & Brief', ko: '사회·속보' },
};

const SUBDOMAIN_RULES = [
  {
    id: 'AI_SEMI',
    rules: [
      { re: /\b(openai|chatgpt|anthropic|claude|gemini|deepseek|nvidia|tsmc|asml|semiconductor|semiconductors|microchip|microchips|chipmaker|gpu|llm|generative\s+ai|artificial\s+intelligence|machine\s+learning|robotics|humanoid|autonomous\s+driving)\b/i, w: 3.4 },
      { re: /\b(ai|chips?|robot|robots|quantum|silicon\s+valley|wafer|foundry)\b/i, w: 2.3 },
      { re: /(인공지능|반도체|엔비디아|오픈ai|챗gpt|파운드리|로봇|양자컴퓨터|자율주행|초거대\s*ai|데이터센터)/i, w: 3.2 },
    ],
  },
  {
    id: 'CYBER_DIGITAL',
    rules: [
      { re: /\b(cyberattack|cybersecurity|ransomware|malware|data\s+breach|hacker|hackers|hacking|software|cloud\s+computing|iphone|android|galaxy\s+s\d+|smartphone|apple|google|microsoft|meta|amazon|aws|tesla|ev\s+battery|startup|fintech|blockchain|bitcoin|crypto|cryptocurrency|ethereum|tiktok|youtube|instagram|app\s+store|5g|telecom)\b/i, w: 2.8 },
      { re: /\b(tech|technology|digital|device|devices|gadget|software|platform|server|outage|internet|broadband|privacy)\b/i, w: 1.8 },
      { re: /(사이버\s*공격|해킹|랜섬웨어|정보\s*유출|스타트업|테크|아이폰|갤럭시|스마트폰|애플|구글|마이크로소프트|테슬라|전기차|배터리|비트코인|가상자산|암호화폐|소프트웨어|클라우드|통신|앱)/i, w: 2.8 },
    ],
  },
  {
    id: 'SCIENCE_SPACE',
    rules: [
      { re: /\b(nasa|spacex|starlink|rocket|satellite|orbit|astronaut|moon\s+mission|mars|telescope|asteroid|eclipse|researchers|scientists|clinical\s+trial|vaccine|cancer\s+treatment|genome|crispr|medical\s+breakthrough|nuclear\s+fusion|renewable\s+energy|solar\s+power)\b/i, w: 2.7 },
      { re: /(나사|스페이스x|위성|로켓|우주선|우주|천문|화성|달\s*탐사|연구진|과학자|임상시험|백신|신약|유전자|핵융합|신재생)/i, w: 2.7 },
    ],
  },
  {
    id: 'MACRO_RATES',
    rules: [
      { re: /\b(inflation|interest\s+rate|rate\s+cut|rate\s+hike|central\s+bank|federal\s+reserve|ecb|imf|world\s+bank|gdp|recession|tariff|tariffs|trade\s+war|trade\s+deal|exports?|imports?|fiscal|budget\s+deficit|currency|exchange\s+rate|unemployment|cpi|ppi|economy|economic|macroeconomic|sanctions?\s+on\s+oil|opec|oil\s+prices?|crude\s+oil|inflation|inflación|économie|wirtschaft)\b/i, w: 3.0 },
      { re: /\b(fed|trade|tax|taxes|debt|treasury|bonds?|yields?|subsidy|subsidies|minimum\s+wage|cost\s+of\s+living|housing\s+prices?|mortgage|real\s+estate|property\s+market)\b/i, w: 2.1 },
      { re: /(금리|인플레이션|물가|환율|관세|무역|수출|수입|중앙은행|연준|기준금리|경기\s*침체|경제|거시|재정|예산|부동산|집값|유가|원유|고용|실업률|세금|국채)/i, w: 3.0 },
    ],
  },
  {
    id: 'MARKETS_CORP',
    rules: [
      { re: /\b(stock\s+market|stocks|shares|wall\s+street|nasdaq|dow\s+jones|s&p\s*500|nikkei|kospi|ftse|dax|earnings|revenue|profit|profits|quarterly\s+results|ipo|merger|acquisition|buyout|dividend|investor|investors|hedge\s+fund|bank|banking|airline|airlines|boeing|airbus|automaker|retailer|layoffs|bankruptcy|billionaire|ceo|bourse|mercado|banco)\b/i, w: 2.8 },
      { re: /\b(market|markets|finance|financial|business|corporate|company|companies|industry|industrial|investment|fund|credit|loan|savings|insurance|gold\s+price|commodity)\b/i, w: 1.9 },
      { re: /(증시|주가|주식|코스피|코스닥|나스닥|뉴욕증시|실적|매출|영업이익|상장|인수합병|투자|은행|금융|기업|항공사|구조조정|파산|배당|펀드|대출|저축|보험|금값|시장)/i, w: 2.8 },
    ],
  },
  {
    id: 'SPORTS',
    rules: [
      { re: /\b(football|soccer|premier\s+league|champions\s+league|la\s+liga|serie\s+a|bundesliga|fifa|world\s+cup|nba|nfl|mlb|nhl|ufc|f1|formula\s+1|tennis|wimbledon|golf|cricket|rugby|olympics?|marathon|boxing|esports|coach|manager|striker|goalkeeper|transfer|playoffs?|championship|tournament|match|stadium|derby|fixture|club|vs\.?|bvb|arsenal|chelsea|liverpool|barcelona|real\s+madrid|manchester|bayern|juventus|lakers|yankees|roar|bullets|fútbol|futbol|liga)\b/i, w: 3.1 },
      { re: /\b(sport|sports|sporting\s+director|athlete|league|cup|medal|score|goal|goals|win|defeat|beat|beats|victory|season|roster|draft|injury)\b/i, w: 1.9 },
      { re: /(축구|야구|농구|배구|테니스|골프|올림픽|월드컵|프리미어리그|챔피언스리그|분데스리가|메이저리그|프로야구|감독|선수|구단|이적|결승|우승|경기|리그|스포츠|기록|메달|플레이오프)/i, w: 3.1 },
    ],
  },
  {
    id: 'MEDIA_ENT',
    rules: [
      { re: /\b(k-pop|kpop|movie|movies|film|films|cinema|box\s+office|netflix|disney|hollywood|oscar|oscars|grammy|emmy|record\s+awards?|music|album|song|singer|rapper|band|concert|tour|festival|actor|actress|celebrity|drama|series|anime|manga|gaming|video\s+game|playstation|nintendo|fashion|museum|exhibition|art|novel|author|chef|restaurant|cuisine|tourism|travel|heritage|christmas|new\s+year|fireworks|parade|celebration)\b/i, w: 2.9 },
      { re: /\b(culture|cultural|entertainment|show|shows|award|awards|star|stars|fan|fans|wedding|divorce|tv|broadcast|radio|food|drink|dish|recipe)\b/i, w: 1.8 },
      { re: /(영화|드라마|음악|가수|배우|아이돌|케이팝|k팝|콘서트|공연|축제|전시|박물관|미술|문학|소설|예능|방송|시상식|레코드\s*대상|오스카|넷플릭스|게임|애니|패션|여행|관광|맛집|요리|음식|문화|연예|결혼|열애|불꽃놀이|크리스마스|새해)/i, w: 2.9 },
    ],
  },
  {
    id: 'SOCIAL_VIRAL',
    rules: [
      { re: /\b(viral|trending|meme|memes|hashtag|influencer|youtuber|streamer|tiktoker|reddit|bluesky|mastodon|backlash|outrage|controversy|boycott|petition|netizens?|online\s+debate|social\s+media|challenge)\b/i, w: 2.6 },
      { re: /(바이럴|화제|커뮤니티|밈|인플루언서|유튜버|스트리머|네티즌|누리꾼|갑론을박|불매|챌린지|sns|온라인\s*논란|열광|역풍)/i, w: 2.6 },
    ],
  },
  {
    id: 'GEOPOLITICS',
    rules: [
      { re: /\b(war|ceasefire|truce|airstrike|airstrikes|missile|missiles|drone\s+strike|troops|military|army|navy|defense|defence|nato|pentagon|diplomacy|diplomatic|embassy|summit|treaty|border\s+clash|sanctions?|nuclear|peace\s+talks|conflict|invasion|occupation|hostage|geopolitics|security\s+pact|deepen\s+security|gaza|ukraine|kremlin|taiwan\s+strait|south\s+china\s+sea)\b/i, w: 3.1 },
      { re: /(전쟁|휴전|종전|공습|미사일|드론|군사|국방|안보|외교|정상회담|조약|제재|핵|평화협상|분쟁|침공|인질|나토|국경|대사관|무력)/i, w: 3.1 },
    ],
  },
  {
    id: 'POLITICS_LAW',
    rules: [
      { re: /\b(election|elections|vote|voting|ballot|parliament|congress|senate|cabinet|prime\s+minister|president|governor|mayor|minister|coalition|opposition|referendum|legislation|bill|law|lawmakers|supreme\s+court|court|judge|trial|verdict|indictment|arrest|arrested|prosecutor|corruption|scandal|protest|protests|strike|policy|reform|impeachment|gouvernement|élection)\b/i, w: 2.7 },
      { re: /(선거|투표|총선|대선|국회|의회|내각|총리|대통령|장관|여당|야당|법안|입법|대법원|법원|재판|판결|기소|체포|구속|검찰|부패|시위|파업|정책|개혁|탄핵|헌법|위원회|정치)/i, w: 2.7 },
    ],
  },
  {
    id: 'DISASTER_SAFETY',
    rules: [
      { re: /\b(earthquake|tsunami|typhoon|hurricane|cyclone|tornado|flood|floods|flooding|wildfire|wildfires|volcano|landslide|drought|heatwave|snowfall|blizzard|storm|avalanche|crash|plane\s+crash|train\s+derailment|explosion|fire|blaze|shooting|attack|casualties|evacuation|emergency|rescue|outbreak|epidemic|virus|health\s+warning|pollution|smog)\b/i, w: 2.9 },
      { re: /(지진|쓰나미|태풍|허리케인|홍수|폭우|폭설|한파|폭염|산불|화산|산사태|가뭄|추락|탈선|폭발|화재|총격|테러|사상자|대피|구조|비상|감염병|바이러스|전염병|미세먼지|재난|사고)/i, w: 2.9 },
    ],
  },
];

export function classifyTopicPrecision(text = '', sourceType = 'NEWS', lang = 'en') {
  const combined = String(text || '').trim();
  const scores = {};

  for (const group of SUBDOMAIN_RULES) {
    let total = 0;
    for (const rule of group.rules) {
      if (rule.re.test(combined)) {
        total += rule.w;
      }
    }
    if (total > 0) {
      scores[group.id] = total;
    }
  }

  // Slight channel prior for genuine SNS posts only when no strong domain signal overrides
  if (sourceType === 'SNS') {
    scores.SOCIAL_VIRAL = (scores.SOCIAL_VIRAL || 0) + 1.35;
  }

  let bestId = 'SOCIETY';
  let bestScore = 0;
  for (const [id, sc] of Object.entries(scores)) {
    if (sc > bestScore) {
      bestScore = sc;
      bestId = id;
    }
  }

  const meta = SUBDOMAIN_META[bestId] || SUBDOMAIN_META.SOCIETY;
  return {
    category: meta.category,
    subDomainKey: bestId,
    subDomain: lang === 'ko' ? meta.ko : meta.en,
    domainScore: Number(bestScore.toFixed(2)),
  };
}

const TONE_URGENT_RE =
  /\b(breaking|emergency|crisis|killed|dead|deaths|airstrike|missile|earthquake|flood|wildfire|crash|explosion|shooting|evacuate|evacuation|warning|alert|urgent|collapse|outbreak|attack|war)\b|(긴급|비상|위기|사망|참사|공습|미사일|지진|폭우|폭설|산불|추락|폭발|총격|대피|경보|붕괴|공격|전쟁)/i;
const TONE_CONTESTED_RE =
  /\b(protest|protests|backlash|clash|clashes|dispute|controversy|scandal|sanctions?|tariff|tariffs|lawsuit|indictment|arrest|impeach|boycott|strike|rift|tension|tensions|debate|criticize|criticism|accused|condemn|oppose|opposition)\b|(논란|반발|충돌|갈등|시위|파업|기소|체포|제재|관세|소송|탄핵|역풍|비판|항의|긴장|공방|의혹|불매)/i;
const TONE_POSITIVE_RE =
  /\b(record\s+high|surge|surges|rally|boom|breakthrough|victory|wins?|champion|award|awards|agreement|deal\s+signed|peace\s+deal|ceasefire|launch|launches|milestone|growth|recovery|invests?|investment|partnership|festival|celebrates?|celebration)\b|(사상\s*최고|급등|랠리|돌파|우승|승리|수상|합의|타결|휴전|출시|신기록|성장|회복|투자|협력|축제|기념|호조)/i;

export function analyzeTopicTone(text = '', lang = 'en') {
  const s = String(text || '');
  if (TONE_URGENT_RE.test(s)) {
    return { tone: 'URGENT', toneLabel: lang === 'ko' ? '긴급' : 'Urgent' };
  }
  if (TONE_CONTESTED_RE.test(s)) {
    return { tone: 'CONTESTED', toneLabel: lang === 'ko' ? '논쟁' : 'Debate' };
  }
  if (TONE_POSITIVE_RE.test(s)) {
    return { tone: 'POSITIVE', toneLabel: lang === 'ko' ? '호재' : 'Momentum' };
  }
  return { tone: 'NEUTRAL', toneLabel: lang === 'ko' ? '동향' : 'Brief' };
}

// ---------------------------------------------------------------------------
// Concise Contextual Map Headline Builder (derived AFTER full-context translation)
// ---------------------------------------------------------------------------
const DANGLING_EN_ENDINGS = new Set([
  'after', 'amid', 'with', 'for', 'of', 'in', 'on', 'at', 'to', 'by', 'from', 'as',
  'and', 'or', 'but', 'the', 'a', 'an', 'over', 'under', 'into', 'about', 'against',
  'between', 'through', 'during', 'before', 'without', 'its', 'his', 'her', 'their',
]);

export function makeConciseTopicHeadline(translatedTitle = '', originalKeyword = '', lang = 'en') {
  let text = cleanRawHeadline(translatedTitle, '');
  if (!text) text = cleanRawHeadline(originalKeyword, '');
  if (!text) return '';

  // Handle "Keyword — Headline" format cleanly
  const dashSplit = text.split(/\s[—–]\s/);
  if (dashSplit.length >= 2) {
    const left = dashSplit[0].trim();
    const right = dashSplit.slice(1).join(' — ').trim();
    const leftIsGibberish =
      /^(.)\1{2,}$/.test(left.replace(/\s+/g, '')) ||
      /쯧|ㅉ/.test(left) ||
      isCrypticShortCode(left) ||
      isRoutineUtilityTopic(left, left);
    if (leftIsGibberish && right.length >= 6) {
      text = right;
    } else if (left.length >= 3 && left.length <= 24 && !leftIsGibberish && right.length > 42) {
      // Combine clean keyword with short cue or pick the cleaner clause
      text = right.length <= 54 ? right : left;
    } else if (right.length >= 8) {
      text = right;
    } else {
      text = left;
    }
  }

  // Strip redundant trailing source attribution after " | " or " - "
  const pipeSplit = text.split(/\s[|·]\s/);
  if (pipeSplit[0] && pipeSplit[0].trim().length >= 10) {
    text = pipeSplit[0].trim();
  }
  text = text.replace(/[“”"]/g, '').trim();

  const maxLen = lang === 'ko' ? 28 : 44;
  if (text.length <= maxLen) return text;

  // Prefer natural clause break (comma / colon / semicolon) if within sweet spot
  const clauseIdx = text.search(/[,:;]\s/);
  if (clauseIdx >= (lang === 'ko' ? 12 : 18) && clauseIdx <= maxLen) {
    return text.slice(0, clauseIdx).trim();
  }

  // Trim cleanly at word boundary without dangling English prepositions/conjunctions
  const words = text.split(/\s+/);
  if (words.length >= 3) {
    const kept = [];
    let len = 0;
    for (const w of words) {
      const nextLen = len === 0 ? w.length : len + 1 + w.length;
      if (nextLen > maxLen - 1) break;
      kept.push(w);
      len = nextLen;
    }
    while (kept.length > 2 && DANGLING_EN_ENDINGS.has(kept[kept.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) {
      kept.pop();
    }
    const joined = kept.join(' ').replace(/[,:;\-–—]+$/, '').trim();
    if (joined.length >= (lang === 'ko' ? 8 : 12)) {
      return `${joined}…`;
    }
  }

  return `${text.slice(0, maxLen - 1).trim()}…`;
}

// ---------------------------------------------------------------------------
// Morphological Korean Particle Stripping & Multi-Word Named-Entity Extraction
// ---------------------------------------------------------------------------
const KO_PROTECTED_STEMS = new Set([
  '타이완', '이란', '수단', '페루', '쿠바', '칠레', '가나', '인도', '두바이', '하노이', '타이베이',
  '나이로비', '싱가포르', '러시아', '우크라이나', '이스라엘', '팔레스타인', '베네수엘라', '아르헨티나',
  '인도네시아', '말레이시아', '필리핀', '베트남', '태국', '캐나다', '멕시코', '브라질', '호주',
  '뉴질랜드', '이탈리아', '스페인', '폴란드', '스웨덴', '노르웨이', '핀란드', '덴마크', '네덜란드',
  '벨기에', '스위스', '오스트리아', '그리스', '튀르키예', '사우디', '카타르', '이집트', '모로코',
  '케냐', '나이지리아', '남아공', '파키스탄', '방글라데시', '카자흐스탄', '몽골', '대만', '홍콩',
  '미얀마', '캄보디아', '라오스', '네팔', '스리랑카', '오만', '요르단', '예멘', '레바논', '시리아',
  '아프간', '코소보', '세르비아', '크로아티아', '헝가리', '체코', '루마니아', '불가리아', '포르투갈',
  '아일랜드', '스코틀랜드', '아이슬란드', '에스토니아', '라트비아', '리투아니아', '조지아', '아르메니아',
  '아제르바이잔', '우즈베키스탄', '투르크메니스탄', '키르기스스탄', '타지키스탄', '에티오피아', '탄자니아',
  '우간다', '알제리', '튀니지', '리비아', '세네갈', '코트디부아르', '카메룬', '앙골라', '잠비아',
  '짐바브웨', '모잠비크', '보츠와나', '나미비아', '마다가스카르', '콜롬비아', '에콰도르', '볼리비아',
  '파라과이', '우루과이', '파나마', '코스타리카', '과테말라', '온두라스', '엘살바도르', '니카라과',
  '자메이카', '아이티', '도미니카', '푸에르토리코', '바하마', '바베이도스', '피지', '사모아', '통가',
  '팔라우', '나우루', '투발루', '키리바시', '바누아투', '솔로몬', '동티모르', '브루나이', '몰디브',
  '부탄', '바레인', '쿠웨이트', '키프로스', '몰타', '룩셈부르크', '모나코', '안도라', '산마리노',
  '바티칸', '리히텐슈타인', '유럽', '아시아', '아프리카', '중동', '북미', '남미', '오세아니아',
  '트럼프', '바이든', '푸틴', '젤렌스키', '시진핑', '네타냐후', '마크롱', '스타머', '메르츠', '모디',
  '머스크', '삼성전자', '애플', '엔비디아', '구글', '오픈ai', '테슬라', '메타', '아마존', '마이크로소프트',
  '비트코인', '이더리움', '나토', '유엔', '유럽연합', '연준', '코스피', '나스닥', '월드컵', '올림픽',
]);

const KO_MULTI_PARTICLES = [
  '에서는', '으로는', '에게는', '로부터', '에서도', '으로도', '에게도', '까지는', '부터는',
  '이라는', '에서는', '에서', '으로', '에게', '한테', '부터', '까지', '보다', '처럼',
  '에는', '에도', '과의', '와의', '이나', '라고', '라며', '하고', '이며', '조차', '마저', '밖에',
];
const KO_SINGLE_PARTICLES = new Set(['은', '는', '이', '가', '을', '를', '에', '의', '로', '와', '과', '도', '만']);

const KO_ENTITY_STOPLIST = new Set([
  '명의', '명에', '명과', '개국', '건의', '차례', '번째', '시간', '일간', '년만', '개월', '주일', '하루',
  '무엇', '어디', '누구', '언제', '어떻게', '왜', '이번', '올해', '내년', '작년', '오늘', '내일', '어제',
  '가운데', '관련', '이후', '이전', '대한', '통해', '위해', '따른', '통한', '위한', '대해', '에서', '으로',
  '정부', '대통령', '총리', '장관', '의원', '국회', '의회', '경찰', '검찰', '법원', '당국', '관계자', '지도자',
  '발표', '보도', '속보', '단독', '종합', '뉴스', '기자', '언론', '매체', '포토', '영상', '현장', '실시간',
  '공격', '사망', '논란', '이슈', '결과', '문제', '사람', '사람들', '모습', '이유', '가능성', '상황', '사건',
  '사고', '피해', '발생', '진행', '예정', '계획', '시작', '종료', '완료', '확인', '공개', '발견', '결정',
  '합의', '촉구', '경고', '비판', '우려', '강조', '주장', '밝혀', '전해', '알려', '보여', '나타나', '이어져',
  '있다', '했다', '한다', '됐다', '된다', '없다', '있는', '없는', '하는', '되는', '했던', '하고', '하며',
  '있습니다', '했습니다', '됩니다', '밝혔다', '전했다', '말했다', '보도했다', '나왔다', '열렸다', '열렸습니다',
  '가장', '모든', '다른', '다시', '현재', '최근', '지난', '다음', '이상', '이하', '약', '최대', '최소',
  '좋은', '새로운', '많은', '크게', '함께', '직접', '이미', '계속', '지속', '결국', '마침내', '사실',
  '국내', '해외', '현지', '세계', '글로벌', '국가', '나라', '지역', '도시', '국민', '시민', '주민',
  '한국', '대한민국', '미국', '일본', '중국', '영국', '프랑스', '독일', '서울', '도쿄', '뉴욕', '런던', '파리', '베를린',
  '오전', '오후', '저녁', '새벽', '주말', '연휴', '질문', '답변', '회담', '회의', '추첨', '당첨', '복권',
  '물고기', '죽어', '이제', '됐어요', '있어요', '입니다', '합니다', '같다', '때문', '위협', '대응', '방안',
  '쯧쯧', '쯧쯧쯧', '쯧쯧쯧쯧',
]);

const EN_ENTITY_STOPLIST = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'these', 'those', 'into', 'onto', 'upon',
  'over', 'under', 'after', 'before', 'about', 'amid', 'against', 'between', 'through', 'during',
  'without', 'within', 'around', 'across', 'since', 'until', 'while', 'where', 'when', 'what',
  'which', 'whose', 'whom', 'who', 'why', 'how', 'more', 'most', 'some', 'many', 'much', 'very',
  'just', 'also', 'only', 'even', 'still', 'here', 'there', 'then', 'than', 'they', 'them', 'their',
  'your', 'ours', 'hers', 'his', 'her', 'its', 'our', 'you', 'she', 'him', 'all', 'out', 'off', 'now',
  'not', 'but', 'yet', 'via', 'per', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'twenty', 'thirty', 'hundred', 'thousand', 'million', 'billion',
  'percent', 'first', 'second', 'third', 'last', 'next', 'back', 'down', 'new', 'old', 'big', 'top',
  'high', 'low', 'good', 'great', 'best', 'better', 'major', 'minor', 'large', 'small', 'early', 'late',
  'long', 'short', 'full', 'half', 'part', 'real', 'open', 'close', 'free', 'dead', 'live', 'local',
  'public', 'private', 'former', 'current', 'senior', 'chief', 'head', 'vice', 'prime', 'deputy',
  'special', 'official', 'officials', 'national', 'international', 'world', 'global', 'state', 'states',
  'country', 'countries', 'nation', 'nations', 'region', 'regional', 'city', 'town', 'area', 'north',
  'south', 'east', 'west', 'central', 'united', 'kingdom', 'republic', 'islands', 'island', 'people',
  'person', 'man', 'men', 'woman', 'women', 'child', 'children', 'family', 'group', 'team', 'club',
  'government', 'president', 'minister', 'prime', 'parliament', 'congress', 'senate', 'leader', 'leaders',
  'police', 'army', 'court', 'judge', 'law', 'policy', 'party', 'council', 'agency', 'authority',
  'attack', 'attacks', 'strike', 'strikes', 'killed', 'kill', 'kills', 'death', 'deaths', 'dead', 'die',
  'dies', 'died', 'war', 'clash', 'fight', 'crisis', 'case', 'cases', 'issue', 'problem', 'result',
  'results', 'report', 'reports', 'reported', 'update', 'updates', 'breaking', 'latest', 'news', 'press',
  'media', 'post', 'daily', 'times', 'herald', 'tribune', 'journal', 'gazette', 'chronicle', 'reuters',
  'video', 'watch', 'photo', 'photos', 'today', 'tomorrow', 'yesterday', 'year', 'years', 'month',
  'months', 'week', 'weeks', 'day', 'days', 'hour', 'hours', 'night', 'morning', 'time', 'says', 'said',
  'told', 'tell', 'tells', 'call', 'calls', 'called', 'make', 'makes', 'made', 'take', 'takes', 'took',
  'give', 'gives', 'gave', 'get', 'gets', 'got', 'set', 'sets', 'put', 'puts', 'let', 'lets', 'look',
  'looks', 'find', 'finds', 'found', 'finder', 'keep', 'keeps', 'kept', 'show', 'shows', 'shown',
  'plan', 'plans', 'move', 'moves', 'face', 'faces', 'deal', 'deals', 'talk', 'talks', 'warn', 'warns',
  'urge', 'urges', 'seek', 'seeks', 'win', 'wins', 'won', 'lose', 'loses', 'lost', 'hit', 'hits',
  'rise', 'rises', 'fall', 'falls', 'drop', 'drops', 'open', 'opens', 'become', 'becomes', 'became',
  'filing', 'filed', 'question', 'questions', 'answer', 'researchers', 'scientists', 'study', 'held',
  'hands', 'deepen', 'could', 'would', 'should', 'might', 'must', 'will', 'shall', 'have', 'has', 'had',
  'are', 'was', 'were', 'been', 'being', 'can', 'did', 'does', 'doing', 'done', 'reason', 'why',
  'announce', 'announces', 'announced', 'announcing', 'reveal', 'reveals', 'revealed', 'confirm',
  'confirms', 'confirmed', 'claim', 'claims', 'claimed', 'deny', 'denies', 'denied', 'approve',
  'approves', 'approved', 'reject', 'rejects', 'rejected', 'launch', 'launches', 'launched',
  'suspend', 'suspends', 'suspended', 'facing', 'expected', 'using', 'ahead', 'behind', 'after',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
  'november', 'december', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  '2024', '2025', '2026', '2027', 'http', 'https', 'www', 'com', 'org', 'net', 'lottery', 'savings',
  'draw', 'xsmn', 'xsmb', 'xsmt', 'mn', 'xs',
]);

const ENTITY_CANONICAL_ALIASES = {
  'donald trump': 'Trump',
  '도널드 트럼프': '트럼프',
  'vladimir putin': 'Putin',
  '블라디미르 푸틴': '푸틴',
  'volodymyr zelensky': 'Zelensky',
  'volodymyr zelenskyy': 'Zelensky',
  'zelenskyy': 'Zelensky',
  'elon musk': 'Elon Musk',
  '일론 머스크': '머스크',
  'benjamin netanyahu': 'Netanyahu',
  'xi jinping': 'Xi Jinping',
  'russian': 'Russia',
  'ukrainian': 'Ukraine',
  'israeli': 'Israel',
  'iranian': 'Iran',
  'chinese': 'China',
  'american': 'US',
  'korean': 'Korea',
  'japanese': 'Japan',
  'taiwanese': 'Taiwan',
  'palestinian': 'Palestine',
  'syrian': 'Syria',
  'cuban': 'Cuba',
  'venezuelan': 'Venezuela',
  'ai': 'AI',
  'openai': 'OpenAI',
  'chatgpt': 'ChatGPT',
  'nvidia': 'NVIDIA',
  'spacex': 'SpaceX',
  'nato': 'NATO',
  'eu': 'EU',
  'un': 'UN',
  'gdp': 'GDP',
  'cpi': 'CPI',
  'ipo': 'IPO',
  'nba': 'NBA',
  'nfl': 'NFL',
  'mlb': 'MLB',
  'ufc': 'UFC',
  'fifa': 'FIFA',
};

export function normalizeKoreanEntity(raw = '') {
  let token = String(raw || '').trim().replace(/^['"“”‘’(\[]+|['"“”‘’)\],.:;!?]+$/g, '');
  if (!token || !/[가-힣]/.test(token)) return '';
  if (/^\d+[가-힣]{1,2}$/.test(token)) return '';
  if (KO_ENTITY_STOPLIST.has(token)) return '';
  if (KO_PROTECTED_STEMS.has(token)) return token;

  // Strip multi-char trailing particles first
  for (const p of KO_MULTI_PARTICLES) {
    if (token.endsWith(p) && token.length - p.length >= 2) {
      const stem = token.slice(0, -p.length);
      if (!KO_ENTITY_STOPLIST.has(stem)) {
        token = stem;
        break;
      }
    }
  }

  // Strip single-char trailing Josa only when stem >= 2 chars and not protected
  if (!KO_PROTECTED_STEMS.has(token) && token.length >= 3) {
    const last = token.slice(-1);
    if (KO_SINGLE_PARTICLES.has(last)) {
      const stem = token.slice(0, -1);
      if (stem.length >= 2 && /[가-힣]/.test(stem)) {
        token = stem;
      }
    }
  }

  if (token.length < 2 || token.length > 12) return '';
  if (KO_ENTITY_STOPLIST.has(token)) return '';
  if (/(하다|했다|된다|됐다|있다|없다|였다|이다|겠다|으며|면서|지만|라고|라며|라는|하고|하여|해서|에는|에서|으로|까지|부터)$/.test(token)) {
    return '';
  }
  return ENTITY_CANONICAL_ALIASES[token] || token;
}

function normalizeEnglishEntity(raw = '') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^['"“”‘’(\[#]+|['"“”‘’)\],.:;!?]+$/g, '')
    .replace(/['’]s$/i, '');
  if (!cleaned || cleaned.length < 2 || cleaned.length > 26) return '';
  if (/^\d+$/.test(cleaned)) return '';

  const lower = cleaned.toLowerCase();
  if (ENTITY_CANONICAL_ALIASES[lower]) {
    return ENTITY_CANONICAL_ALIASES[lower];
  }

  const parts = lower.split(/\s+/);
  if (parts.length === 1) {
    if (cleaned.length < 3 && !/^[A-Z]{2}$/.test(cleaned)) return '';
    if (EN_ENTITY_STOPLIST.has(lower)) return '';
  } else {
    if (parts.every((p) => EN_ENTITY_STOPLIST.has(p))) return '';
    if (EN_ENTITY_STOPLIST.has(parts[0]) || EN_ENTITY_STOPLIST.has(parts[parts.length - 1])) return '';
  }

  return cleaned;
}

export function extractPrecisionEntities(
  items = [],
  { lang = 'en', ignoreWords = [], maxCount = 6 } = {}
) {
  const ignoreSet = new Set();
  for (const w of ignoreWords) {
    const raw = String(w || '').trim();
    if (!raw) continue;
    ignoreSet.add(raw.toLowerCase());
    for (const part of raw.toLowerCase().split(/[\s,.-]+/)) {
      if (part.length >= 2) ignoreSet.add(part);
    }
    const koNorm = normalizeKoreanEntity(raw);
    if (koNorm) ignoreSet.add(koNorm.toLowerCase());
  }

  const tally = new Map();
  const bump = (label, weight, sourceItem) => {
    const key = label.toLowerCase();
    if (!key || ignoreSet.has(key)) return;
    const prev = tally.get(key);
    if (prev) {
      prev.score += weight;
      if (/^[A-Z]/.test(label) && !/^[A-Z]/.test(prev.label)) {
        prev.label = label;
      }
      if (sourceItem?.category) {
        prev.catCounts.set(sourceItem.category, (prev.catCounts.get(sourceItem.category) || 0) + 1);
      }
    } else {
      const catCounts = new Map();
      if (sourceItem?.category) catCounts.set(sourceItem.category, 1);
      tally.set(key, { label, score: weight, catCounts });
    }
  };

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    if (!item) continue;
    if (isRoutineUtilityTopic(item.translatedTitle || item.title, item.keyword)) continue;

    const text = String(item.translatedTitle || item.title || '').trim();
    if (!text) continue;

    const rankDecay = Math.max(0.55, 1.35 - idx * 0.08);
    const baseWeight =
      (item.sourceType === 'TREND' ? 2.6 : item.sourceType === 'SNS' ? 1.8 : 2.0) * rankDecay;
    const seenInItem = new Set();

    // 1. Clean keyword metadata when appropriate for the target language
    if (item.keyword && !isCrypticShortCode(item.keyword) && !isRoutineUtilityTopic(item.keyword, item.keyword)) {
      const kw = String(item.keyword).trim();
      const kwNorm =
        lang === 'ko'
          ? /[가-힣]/.test(kw)
            ? normalizeKoreanEntity(kw)
            : /^[A-Z][A-Za-z0-9]{1,10}$/.test(kw)
              ? normalizeEnglishEntity(kw)
              : ''
          : /^[A-Za-z][A-Za-z0-9\s'-]{2,22}$/.test(kw)
            ? normalizeEnglishEntity(kw)
            : '';
      if (kwNorm && !seenInItem.has(kwNorm.toLowerCase())) {
        seenInItem.add(kwNorm.toLowerCase());
        bump(kwNorm, baseWeight * 1.15, item);
      }
    }

    // 2. Korean morphological entity extraction (priority in KO mode)
    if (lang === 'ko') {
      const koMatches = text.match(/[가-힣A-Za-z0-9]{2,14}/g) || [];
      for (const rawTok of koMatches) {
        let norm = '';
        if (/[가-힣]/.test(rawTok)) {
          norm = normalizeKoreanEntity(rawTok);
        } else if (/^[A-Z][A-Za-z0-9]{1,12}$/.test(rawTok)) {
          norm = normalizeEnglishEntity(rawTok);
        }
        if (!norm) continue;
        const k = norm.toLowerCase();
        if (seenInItem.has(k)) continue;
        seenInItem.add(k);
        bump(norm, baseWeight, item);
      }
      continue;
    }

    // 3. English multi-word proper-noun phrases first (e.g. "White House", "Premier League", "Middle East")
    const coveredPhraseWords = new Set();
    const phraseRegex = /\b([A-Z][a-z]{2,14}(?:\s+[A-Z][a-z]{2,14}){1,2})\b/g;
    let m;
    while ((m = phraseRegex.exec(text)) !== null) {
      const norm = normalizeEnglishEntity(m[1]);
      if (!norm) continue;
      for (const pw of m[1].toLowerCase().split(/\s+/)) {
        coveredPhraseWords.add(pw);
      }
      const k = norm.toLowerCase();
      if (seenInItem.has(k)) continue;
      seenInItem.add(k);
      bump(norm, baseWeight * 1.35, item);
    }

    // 4. English acronyms & single proper/domain tokens
    const enTokens = text.match(/\b[A-Za-z][A-Za-z0-9'-]{1,18}\b/g) || [];
    for (let tIdx = 0; tIdx < enTokens.length; tIdx++) {
      const tok = enTokens[tIdx];
      const isAcronym = /^[A-Z]{2,6}$/.test(tok);
      const isMidSentenceProper = tIdx > 0 && /^[A-Z][a-z]{2,}$/.test(tok);
      const norm = normalizeEnglishEntity(tok);
      if (!norm) continue;
      const k = norm.toLowerCase();
      if (seenInItem.has(k) || coveredPhraseWords.has(k) || coveredPhraseWords.has(tok.toLowerCase())) {
        continue;
      }
      seenInItem.add(k);
      const properBoost = isAcronym ? 1.25 : isMidSentenceProper ? 1.2 : 0.85;
      bump(norm, baseWeight * properBoost, item);
    }
  }

  return [...tally.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .map((x) => x.label);
}

// ---------------------------------------------------------------------------
// Post-Translation Enrichment & Per-Hub Topic Intelligence Synthesis
// ---------------------------------------------------------------------------
export function enrichTranslatedTopicItems(items = [], lang = 'en') {
  return items.map((item) => {
    const combinedText = `${item.translatedTitle || item.title || ''} ${item.originalTitle || ''} ${item.keyword || ''}`;
    const cls = classifyTopicPrecision(combinedText, item.sourceType, lang);
    const toneInfo = analyzeTopicTone(combinedText, lang);
    return {
      ...item,
      category: cls.category,
      subDomain: cls.subDomain,
      subDomainKey: cls.subDomainKey,
      tone: toneInfo.tone,
      toneLabel: toneInfo.toneLabel,
    };
  });
}

const CAT_BRIEF_LABEL = {
  en: {
    BREAKING: 'Breaking & Policy',
    TECH: 'Tech & AI',
    ECONOMY: 'Markets & Economy',
    CULTURE: 'Culture & Sports',
    SNS: 'Social Buzz',
  },
  ko: {
    BREAKING: '정치·안보·속보',
    TECH: '테크·AI',
    ECONOMY: '경제·시장',
    CULTURE: '문화·스포츠',
    SNS: '소셜·이슈',
  },
};

export function buildHubTopicIntelligence({
  meta,
  place,
  topTopics = [],
  news = [],
  trends = [],
  sns = [],
  lang = 'en',
}) {
  const analyzedPool = topTopics.length > 0 ? topTopics : [...news, ...trends, ...sns].slice(0, 10);
  const allCats = ['BREAKING', 'TECH', 'ECONOMY', 'CULTURE', 'SNS'];
  const weightedCat = new Map(allCats.map((c) => [c, 0]));
  const subDomainTally = new Map();
  const toneTally = new Map();
  const publishers = new Set();
  const channels = new Set();

  let totalWeight = 0;
  let freshCount = 0;
  let corroboratedTopics = 0;
  const now = Date.now();

  analyzedPool.forEach((item, idx) => {
    const rankW = Math.max(0.45, 2.2 - idx * 0.22);
    const cat = weightedCat.has(item.category) ? item.category : 'BREAKING';
    weightedCat.set(cat, (weightedCat.get(cat) || 0) + rankW);
    totalWeight += rankW;

    if (item.subDomain) {
      subDomainTally.set(item.subDomain, (subDomainTally.get(item.subDomain) || 0) + rankW);
    }
    if (item.tone) {
      toneTally.set(item.tone, (toneTally.get(item.tone) || 0) + rankW);
    }
    if (item.publisher) publishers.add(String(item.publisher).trim().toLowerCase());
    if (item.channel || item.sourceType) channels.add(item.channel || item.sourceType);
    if ((item.corroborationCount || 1) >= 2 || item.crossVerified) {
      corroboratedTopics += 1;
    }
    const pubMs = Date.parse(item.publishedAt || '');
    if (Number.isFinite(pubMs) && now - pubMs < 6 * 3600_000) {
      freshCount += 1;
    }
  });

  const categoryMix = allCats
    .map((category) => {
      const w = weightedCat.get(category) || 0;
      const sharePct = totalWeight > 0 ? Math.round((w / totalWeight) * 100) : 0;
      return { category, sharePct };
    })
    .filter((c) => c.sharePct > 0)
    .sort((a, b) => b.sharePct - a.sharePct);

  // Use lead #1 item's category if non-generic, else highest rank-weighted category
  const leadCat = analyzedPool[0]?.category;
  const dominantCategory =
    (leadCat && leadCat !== 'BREAKING' ? leadCat : categoryMix[0]?.category || leadCat) || 'BREAKING';

  const dominantSubDomain =
    analyzedPool[0]?.subDomain ||
    [...subDomainTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ||
    (lang === 'ko' ? '사회·속보' : 'Society & Brief');

  const dominantTone =
    [...toneTally.entries()]
      .filter(([t]) => t !== 'NEUTRAL')
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'NEUTRAL';

  const entities = extractPrecisionEntities(analyzedPool, {
    lang,
    ignoreWords: [
      place?.name,
      meta?.nameEn,
      meta?.nameKo,
      meta?.countryLabelEn,
      meta?.countryLabelKo,
      meta?.countryCode,
      ...(meta?.snsTags || []),
    ],
    maxCount: 6,
  });

  const freshRatio = analyzedPool.length > 0 ? freshCount / analyzedPool.length : 0;
  const confidenceScore = Math.max(
    58,
    Math.min(
      98,
      Math.round(
        56 +
          Math.min(18, publishers.size * 3.2) +
          Math.min(10, channels.size * 3.5) +
          Math.min(8, corroboratedTopics * 4) +
          Math.round(freshRatio * 7)
      )
    )
  );

  const catNames = CAT_BRIEF_LABEL[lang] || CAT_BRIEF_LABEL.en;
  const topCat = categoryMix[0] || { category: dominantCategory, sharePct: 100 };
  const leadCategory = analyzedPool[0]?.category || dominantCategory;
  const secondCat = categoryMix.find((c) => c.category !== leadCategory && c.sharePct >= 18);
  const topEnts = entities.slice(0, 3);
  const cityLabel = place?.name || meta?.nameEn || '';

  let brief;
  if (lang === 'ko') {
    const domainPart = secondCat
      ? `${dominantSubDomain}·${catNames[secondCat.category]}`
      : `${dominantSubDomain}(${topCat.sharePct}%)`;
    const entPart =
      topEnts.length > 0
        ? ` ${topEnts.map((e) => `'${e}'`).join(', ')} 관련 이슈가 핵심을 이룹니다.`
        : ' 실시간 주요 헤드라인과 검색 급상승이 집계되었습니다.';
    const verifyPart =
      corroboratedTopics > 0
        ? ` ${publishers.size}개 매체에서 ${corroboratedTopics}건이 교차 검증되었습니다.`
        : publishers.size >= 2
          ? ` ${publishers.size}개 독립 매체 신호를 종합했습니다.`
          : '';
    brief = `${cityLabel} 지역은 ${domainPart} 축이 주도하며${entPart}${verifyPart}`.trim();
  } else {
    const domainPart = secondCat
      ? `${dominantSubDomain} and ${catNames[secondCat.category]}`
      : `${dominantSubDomain} (${topCat.sharePct}%)`;
    const entPart =
      topEnts.length > 0
        ? `, led by ${topEnts.join(', ')}.`
        : ' across active dispatches.';
    const verifyPart =
      corroboratedTopics > 0
        ? ` ${corroboratedTopics} story cluster${corroboratedTopics > 1 ? 's' : ''} corroborated across ${publishers.size} sources.`
        : publishers.size >= 2
          ? ` Synthesized across ${publishers.size} independent outlets.`
          : '';
    brief = `${cityLabel} momentum centers on ${domainPart}${entPart}${verifyPart}`.trim();
  }

  return {
    dominantCategory,
    intelligence: {
      brief,
      confidenceScore,
      corroboratedTopics,
      distinctPublishers: publishers.size,
      dominantSubDomain,
      dominantTone,
      categoryMix,
      entities,
    },
  };
}
