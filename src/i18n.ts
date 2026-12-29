import type { Lang, RegionGroup, TopicCategory } from './types';

export const UI_COPY = {
  en: {
    brandName: 'PULSE 3D',
    brandTagline: 'Live Global Trends',
    searchPlaceholder: 'Search any city or country…',
    clearSearch: 'Clear search',
    flyBadge: 'Fly & Track',
    view3D: '3D Globe',
    view2D: '2D Map',
    orbitView: 'Reset Globe',
    citySkyline: '3D Skyline',
    autoOrbit: 'Orbit',
    arcsLabel: 'Links',
    toneDark: 'Obsidian',
    toneSilver: 'Silver',
    refresh: 'Refresh',
    liveSyncing: 'Syncing live feeds…',
    spotsActive: (hubs: number, items: number) => `${hubs} cities · ${items} live signals`,
    tapHint: 'Click any trend badge on the map to inspect live news & social posts',
    retry: 'Retry',
    dismiss: 'Dismiss',
    missingKey: 'Missing VITE_GOOGLE_MAPS_API_KEY. Configure a restricted Client Key.',
    authFailure: 'Google Maps authentication failed (gm_authFailure). Check key restrictions.',
    networkError: 'Unable to reach live global trend server.',
    webglFallback: 'WebGL2 3D acceleration is unavailable in this browser; switched to Monotone 2D Map.',
    modalLocalTime: 'Local',
    modalPulse: 'Trend Index',
    modalFly3D: 'Zoom to 3D City',
    modalOpenMaps: 'Google Maps',
    tabAll: 'Top Signals',
    tabNews: 'News',
    tabSns: 'Social & Community',
    tabTrends: 'Search Surge',
    loadingDeep: 'Loading live news, social posts & trending searches…',
    emptyTab: 'No recent signals in this category.',
    versionTitle: 'Version & Release Notes',
    currentVersion: 'Current Release',
    terms: 'Terms',
    privacy: 'Privacy',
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
    searchPlaceholder: '전 세계 도시·국가 검색…',
    clearSearch: '검색어 지우기',
    flyBadge: '이동 · 수집',
    view3D: '3D 지구본',
    view2D: '2D 지도',
    orbitView: '전체 지구본',
    citySkyline: '3D 도시뷰',
    autoOrbit: '자동 회전',
    arcsLabel: '연결선',
    toneDark: '다크 모노',
    toneSilver: '실버 모노',
    refresh: '새로고침',
    liveSyncing: '실시간 트렌드 동기화 중…',
    spotsActive: (hubs: number, items: number) => `${hubs}개 거점 · 실시간 ${items}건`,
    tapHint: '지도 위의 트렌드 카드를 클릭하면 뉴스·SNS 원문을 바로 확인합니다',
    retry: '다시 시도',
    dismiss: '닫기',
    missingKey: 'VITE_GOOGLE_MAPS_API_KEY가 설정되어 있지 않습니다.',
    authFailure: 'Google Maps 인증 오류(gm_authFailure)가 발생했습니다.',
    networkError: '실시간 글로벌 트렌드 서버와 통신할 수 없습니다.',
    webglFallback: '현재 브라우저에서 WebGL2 3D 가속을 사용할 수 없어 모노톤 2D 지도로 전환되었습니다.',
    modalLocalTime: '현지',
    modalPulse: '트렌드 지수',
    modalFly3D: '3D 도시 밀착 뷰',
    modalOpenMaps: 'Google 지도',
    tabAll: '핵심 트렌드',
    tabNews: '뉴스',
    tabSns: 'SNS · 커뮤니티',
    tabTrends: '급상승 검색',
    loadingDeep: '실시간 뉴스·SNS·급상승 데이터를 불러오는 중…',
    emptyTab: '현재 탭에 표시할 최신 트렌드가 없습니다.',
    versionTitle: '버전 관리 및 릴리스 노트',
    currentVersion: '현재 배포 버전',
    terms: '약관',
    privacy: '개인정보',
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
      SNS: 'SNS 화제',
      TECH: '테크·AI',
      ECONOMY: '경제·시장',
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
