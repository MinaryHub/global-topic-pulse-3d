export type TopicSourceType = 'NEWS' | 'SNS' | 'TREND';

export type TopicCategory = 'BREAKING' | 'TECH' | 'ECONOMY' | 'CULTURE' | 'SNS';

export type RegionGroup = 'ALL' | 'APAC' | 'EUR' | 'AMER_N' | 'AMER_S' | 'MEA' | 'CUSTOM';

export interface TopicItem {
  id: string;
  title: string;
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

export interface WeatherSnapshot {
  timeZoneId: string | null;
  conditionText: string;
  temperatureC: number | null;
  isDaytime: boolean;
}

export interface GlobalHub {
  id: string;
  placeId: string;
  name: string;
  countryName: string;
  countryCode: string;
  formattedAddress: string;
  googleMapsUri: string;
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
  keywords: string[];
  counts: {
    news: number;
    sns: number;
    trends: number;
    total: number;
  };
  previewTopics: TopicItem[];
  weather?: WeatherSnapshot | null;
  newsKo?: TopicItem[];
  newsLocal?: TopicItem[];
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

export interface TickerItem {
  id: string;
  hubId: string;
  cityName: string;
  countryName: string;
  title: string;
  sourceType: TopicSourceType;
  platform: string;
  publishedAt: string;
  url: string;
}

export interface PulseResponse {
  updatedAt: string;
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  globalSnsTags: GlobalSnsTag[];
  ticker: TickerItem[];
  mapsError?: string | null;
}

export interface AutocompletePrediction {
  placeId: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
}
