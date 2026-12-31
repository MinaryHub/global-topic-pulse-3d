export type Lang = 'en' | 'ko';

export type MonotoneTheme = 'DARK' | 'SILVER';

export type TopicSourceType = 'NEWS' | 'SNS' | 'TREND';

export type TopicCategory = 'BREAKING' | 'TECH' | 'ECONOMY' | 'CULTURE' | 'SNS';

export type TopicTone = 'URGENT' | 'CONTESTED' | 'POSITIVE' | 'NEUTRAL';

export type RegionGroup = 'ALL' | 'APAC' | 'EUR' | 'AMER_N' | 'AMER_S' | 'MEA' | 'CUSTOM';

export type MapDisplayDensity = 'AUTO' | 'COMPACT' | 'MINIMAL';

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
  channel?: string;
  publisher: string;
  url: string;
  publishedAt: string;
  sourceType: TopicSourceType;
  platform: string;
  category: TopicCategory;
  subDomain?: string;
  tone?: TopicTone;
  toneLabel?: string;
  corroborationCount?: number;
  corroboratedBy?: string[];
  crossVerified?: boolean;
  impactScore?: number;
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
  traffic?: string;
  channel?: string;
  category: TopicCategory;
  subDomain?: string;
  tone?: TopicTone;
  toneLabel?: string;
  corroborationCount?: number;
  crossVerified?: boolean;
  impactScore?: number;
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

export interface HubVelocity {
  deltaPct: number;
  rankDelta: number;
  surgeState: 'NEW' | 'SURGING' | 'RISING' | 'STEADY';
  isNewLead?: boolean;
}

export interface HubCategoryMixItem {
  category: TopicCategory;
  sharePct: number;
}

export interface HubTopicIntelligence {
  brief: string;
  confidenceScore: number;
  corroboratedTopics: number;
  distinctPublishers: number;
  dominantSubDomain: string;
  dominantTone: TopicTone;
  categoryMix: HubCategoryMixItem[];
  entities: string[];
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
  momentumScore?: number;
  velocity?: HubVelocity;
  dominantCategory: TopicCategory;
  leadHeadline: string;
  topTrendTitle: string;
  topTopic?: TopTopicSummary | null;
  topTopics?: TopicItem[];
  keywords: string[];
  intelligence?: HubTopicIntelligence | null;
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

export interface GlobalCategoryShare {
  category: TopicCategory;
  count: number;
  sharePct: number;
}

export interface GlobalThemeItem {
  keyword: string;
  countryCount: number;
  countryCodes: string[];
  hubIds: string[];
  leadHubId: string;
  category: TopicCategory;
  subDomain?: string;
  avgImpact?: number;
}

export interface RegionalLeaderItem {
  region: RegionGroup;
  hubCount: number;
  hubId: string;
  hubName: string;
  countryCode: string;
  countryName: string;
  category: TopicCategory;
  headline: string;
  buzzScore: number;
}

export interface VelocityLeaderItem {
  hubId: string;
  hubName: string;
  countryCode: string;
  countryName: string;
  category: TopicCategory;
  headline: string;
  buzzScore: number;
  deltaPct: number;
  rankDelta: number;
  surgeState: 'NEW' | 'SURGING' | 'RISING' | 'STEADY';
}

export interface EngineTelemetryInfo {
  backend: string;
  cacheLayer: string;
  snapshotAgeSec: number;
  lastCronAt: string | null;
  lastShardSweep: string | null;
  historySnapshots: number;
  shardCount: number;
  preloadedCountries: number;
  freshTtlSec: number;
  swrTtlSec: number;
  optionalPlugins?: string[];
  collectorMode?: string;
  bgCyclesCompleted?: number;
  deepCachedHubs?: number;
  compressedSnapKb?: number | null;
  mapResolution?: string;
}

export interface GlobalSourceStat {
  id: string;
  label: string;
  count: number;
  unit: string;
  color: string;
}

export interface GlobalSocialPulseItem {
  label: string;
  platform: string;
  url: string;
  meta?: string;
}

export interface GlobalPulseSummary {
  totalCountries: number;
  totalHubs: number;
  totalSignals: number;
  avgBuzzScore: number;
  categoryBreakdown: GlobalCategoryShare[];
  topThemes: GlobalThemeItem[];
  regionalLeaders: RegionalLeaderItem[];
  velocityLeaders?: VelocityLeaderItem[];
  sourceBreakdown?: GlobalSourceStat[];
  socialPulse?: GlobalSocialPulseItem[];
  engineTelemetry?: EngineTelemetryInfo;
  digest: string;
}

export interface PulseResponse {
  version: string;
  lang: Lang;
  updatedAt: string;
  hubs: GlobalHub[];
  arcs: ResonanceArc[];
  globalSnsTags: GlobalSnsTag[];
  summary?: GlobalPulseSummary;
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
