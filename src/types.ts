export type Lang = 'en' | 'ko';

export type MonotoneTheme = 'DARK' | 'SILVER';

export type TopicSourceType = 'NEWS' | 'SNS' | 'TREND';

export type TopicCategory = 'BREAKING' | 'TECH' | 'ECONOMY' | 'CULTURE' | 'SNS';

export type RegionGroup = 'ALL' | 'APAC' | 'EUR' | 'AMER_N' | 'AMER_S' | 'MEA' | 'CUSTOM';

export interface TopicItem {
  id: string;
  rank?: number;
  title: string;
  originalTitle: string;
  translatedTitle: string;
  sourceLang: string;
  isTranslated: boolean;
  keyword?: string;
  traffic?: string;
  publisher: string;
  url: string;
  publishedAt: string;
  sourceType: TopicSourceType;
  platform: string;
  category: TopicCategory;
  engagement?: number;
  tags?: string[];
}

export interface TopTopicSummary {
  rank: number;
  id: string;
  originalLabel: string;
  translatedLabel: string;
  originalTitle: string;
  translatedTitle: string;
  sourceLang: string;
  isTranslated: boolean;
  category: TopicCategory;
  sourceType: TopicSourceType;
  platform: string;
  publisher: string;
  url: string;
  publishedAt: string;
}

export interface WeatherSnapshot {
  timeZoneId: string | null;
  conditionText: string;
  temperatureC: number | null;
  isDaytime: boolean;
}

export interface GlobalHub {
  id: string;
  rank?: number;
  placeId: string;
  name: string;
  countryName: string;
  countryCode: string;
  formattedAddress: string;
  mapUri?: string;
  position: {
    lat: number;
    lng: number;
  };
  viewport: {
    south: number;
    west: number;
    north: number;
    east: number;
  } | null;
  region: RegionGroup;
  buzzScore: number;
  dominantCategory: TopicCategory;
  leadHeadline: string;
  topTrendTitle: string;
  topTopic?: TopTopicSummary | null;
  topTopics?: TopicItem[];
  keywords: string[];
  counts: {
    news: number;
    sns: number;
    trends: number;
    total: number;
  };
  previewTopics: TopicItem[];
  weather?: WeatherSnapshot | null;
  news?: TopicItem[];
  sns?: TopicItem[];
  trends?: TopicItem[];
}

export interface ResonanceArc {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  topic: string;
  category: TopicCategory;
}

export interface GlobalSnsTag {
  name: string;
  url: string;
  uses: number;
}

export interface PulseResponse {
  version: string;
  lang: Lang;
  updatedAt: string;
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  globalSnsTags: GlobalSnsTag[];
}

export interface AutocompletePrediction {
  placeId: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
  position: { lat: number; lng: number };
  countryCode: string;
  countryName: string;
  timeZone?: string;
}

export interface ReleaseEntry {
  version: string;
  date: string;
  tag: string;
  highlightsEn: string[];
  highlightsKo: string[];
}

export interface VersionInfoResponse {
  name: string;
  version: string;
  releases: ReleaseEntry[];
}
