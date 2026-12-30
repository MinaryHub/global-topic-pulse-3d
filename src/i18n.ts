import type { Lang, RegionGroup, TopicCategory, TopicSourceType } from './types';

export interface CategoryColorTheme {
  color: string;
  bg: string;
  border: string;
  glow: string;
  textOnFill: string;
}

export const CATEGORY_THEME: Record<TopicCategory, CategoryColorTheme> = {
  BREAKING: {
    color: '#FF5A36',
    bg: 'rgba(255, 90, 54, 0.11)',
    border: 'rgba(255, 90, 54, 0.28)',
    glow: 'rgba(255, 90, 54, 0.14)',
    textOnFill: '#ffffff',
  },
  SNS: {
    color: '#EB4770',
    bg: 'rgba(235, 71, 112, 0.11)',
    border: 'rgba(235, 71, 112, 0.28)',
    glow: 'rgba(235, 71, 112, 0.14)',
    textOnFill: '#ffffff',
  },
  TECH: {
    color: '#2B95FF',
    bg: 'rgba(43, 149, 255, 0.11)',
    border: 'rgba(43, 149, 255, 0.28)',
    glow: 'rgba(43, 149, 255, 0.14)',
    textOnFill: '#ffffff',
  },
  ECONOMY: {
    color: '#E5A91A',
    bg: 'rgba(229, 169, 26, 0.11)',
    border: 'rgba(229, 169, 26, 0.28)',
    glow: 'rgba(229, 169, 26, 0.14)',
    textOnFill: '#140e00',
  },
  CULTURE: {
    color: '#19B885',
    bg: 'rgba(25, 184, 133, 0.11)',
    border: 'rgba(25, 184, 133, 0.28)',
    glow: 'rgba(25, 184, 133, 0.14)',
    textOnFill: '#031a12',
  },
};

export const SOURCE_BADGE_THEME: Record<TopicSourceType, { color: string; bg: string; border: string }> = {
  NEWS: {
    color: '#2B95FF',
    bg: 'rgba(43, 149, 255, 0.11)',
    border: 'rgba(43, 149, 255, 0.28)',
  },
  SNS: {
    color: '#EB4770',
    bg: 'rgba(235, 71, 112, 0.11)',
    border: 'rgba(235, 71, 112, 0.28)',
  },
  TREND: {
    color: '#F27A24',
    bg: 'rgba(242, 122, 36, 0.12)',
    border: 'rgba(242, 122, 36, 0.30)',
  },
};

export const UI_COPY = {
  en: {
    brandName: 'PULSE 3D',
    brandTagline: 'Live Global Trends',
    searchPlaceholder: 'Search city or country…',
    clearSearch: 'Clear search',
    flyBadge: 'Inspect',
    view3D: '3D Globe',
    view2D: '2D Map',
    orbitView: 'Reset Globe',
    citySkyline: '3D Skyline',
    autoOrbit: 'Auto-Rotate',
    arcsLabel: 'Links',
    toneDark: 'Slate',
    toneSilver: 'Paper',
    globeLoading: 'Initializing 3D Globe…',
    refresh: 'Refresh',
    liveSyncing: 'Syncing live feeds…',
    spotsActive: (hubs: number, items: number) => `${hubs} hubs · ${items} signals`,
    tapHint: 'Click any country or beacon on the globe to inspect live Top 10 topics',
    retry: 'Retry',
    dismiss: 'Dismiss',
    networkError: 'Unable to reach live global trend server.',
    webglFallback: 'WebGL 3D acceleration is unavailable in this browser; switched to 2D Vector Map.',
    modalLocalTime: 'Local',
    modalPulse: 'INDEX',
    modalFly3D: '3D City',
    modalOpenMaps: 'Open Map',
    openDataCredit: 'Natural Earth · Open-Meteo',
    rankBadge: (r: number) => String(r).padStart(2, '0'),
    top1Badge: '#1',
    origTag: 'ORIG',
    targetLangTag: 'EN',
    sidebarHeading: 'Top 1–10 Live Dispatch',
    sidebarBilingualSub: 'Original + English',
    loadingTop10: 'Loading live Top 1–10 topics…',
    tabAll: 'Top 1–10',
    tabNews: 'News',
    tabSns: 'Social & Community',
    tabTrends: 'Search Surge',
    loadingDeep: 'Loading live news, social posts & trending searches…',
    emptyTab: 'No recent signals in this location.',
    versionTitle: 'Version & Release Notes',
    currentVersion: 'Current Release',
    regions: {
      ALL: 'Global',
      APAC: 'Asia-Pacific',
      EUR: 'Europe',
      AMER_N: 'N. America',
      AMER_S: 'LatAm',
      MEA: 'MEA',
      CUSTOM: 'Searched',
    } as Record<RegionGroup, string>,
    categories: {
      ALL: 'All',
      BREAKING: 'Breaking',
      SNS: 'Social',
      TECH: 'Tech & AI',
      ECONOMY: 'Markets',
      CULTURE: 'Culture',
    } as Record<'ALL' | TopicCategory, string>,
  },
  ko: {
    brandName: '펄스 3D',
    brandTagline: '실시간 글로벌 트렌드',
    searchPlaceholder: '도시·국가 검색…',
    clearSearch: '검색어 지우기',
    flyBadge: '이동',
    view3D: '3D 지구본',
    view2D: '2D 지도',
    orbitView: '전체 지구본',
    citySkyline: '3D 도시뷰',
    autoOrbit: '자동 회전',
    arcsLabel: '연결선',
    toneDark: '슬레이트',
    toneSilver: '페이퍼',
    globeLoading: '3D 지구본 초기화 중…',
    refresh: '새로고침',
    liveSyncing: '실시간 동기화 중…',
    spotsActive: (hubs: number, items: number) => `${hubs}개 거점 · ${items}건`,
    tapHint: '지구본의 국가나 1위 카드를 클릭하면 우측에서 1~10위 토픽을 확인합니다',
    retry: '다시 시도',
    dismiss: '닫기',
    networkError: '실시간 글로벌 트렌드 서버와 통신할 수 없습니다.',
    webglFallback: '현재 브라우저에서 WebGL 3D 가속을 사용할 수 없어 2D 벡터 지도로 전환되었습니다.',
    modalLocalTime: '현지',
    modalPulse: '지수',
    modalFly3D: '3D 밀착',
    modalOpenMaps: '지도 열기',
    openDataCredit: 'Natural Earth · Open-Meteo',
    rankBadge: (r: number) => String(r).padStart(2, '0'),
    top1Badge: '1위',
    origTag: '원어',
    targetLangTag: '한국어',
    sidebarHeading: '실시간 1–10위 브리핑',
    sidebarBilingualSub: '원어 + 한국어 번역',
    loadingTop10: '실시간 1~10위 원어 및 한국어 번역 불러오는 중…',
    tabAll: '1~10위 전체',
    tabNews: '뉴스',
    tabSns: 'SNS · 커뮤니티',
    tabTrends: '급상승 검색',
    loadingDeep: '실시간 뉴스·SNS·급상승 데이터를 불러오는 중…',
    emptyTab: '표시할 최신 토픽이 없습니다.',
    versionTitle: '버전 관리 및 릴리스 노트',
    currentVersion: '현재 배포 버전',
    regions: {
      ALL: '전 세계',
      APAC: '아시아·태평양',
      EUR: '유럽',
      AMER_N: '북미',
      AMER_S: '중남미',
      MEA: '중동·아프리카',
      CUSTOM: '검색 지역',
    } as Record<RegionGroup, string>,
    categories: {
      ALL: '전체',
      BREAKING: '속보',
      SNS: 'SNS',
      TECH: '테크·AI',
      ECONOMY: '경제',
      CULTURE: '문화',
    } as Record<'ALL' | TopicCategory, string>,
  },
} as const;

export function formatRelativeTime(iso: string, lang: Lang): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 60_000) {
    return lang === 'ko' ? '방금 전' : 'Just now';
  }
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) {
    return lang === 'ko' ? `${mins}분 전` : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return lang === 'ko' ? `${hours}시간 전` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return lang === 'ko' ? `${days}일 전` : `${days}d ago`;
}
