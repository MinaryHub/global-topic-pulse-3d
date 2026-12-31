import { geoBounds, geoCentroid, geoContains, type GeoPermissibleObjects } from 'd3-geo';
import type { MultiLineString, MultiPolygon } from 'geojson';
import * as topojson from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-50m.json';
import type { Lang } from './types';

export interface CountryGeoFeature {
  iso2: string;
  nameEn: string;
  center: { lat: number; lng: number };
  bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  crossesAntimeridian: boolean;
  feature: GeoPermissibleObjects;
}

const SKIP_NUMERIC_IDS = new Set(['010', '260']); // Antarctica & Fr. S. Antarctic Lands

const NUMERIC_TO_ISO2: Record<string, string> = {
  '004': 'AF',
  '008': 'AL',
  '012': 'DZ',
  '016': 'AS',
  '020': 'AD',
  '024': 'AO',
  '028': 'AG',
  '031': 'AZ',
  '032': 'AR',
  '036': 'AU',
  '040': 'AT',
  '044': 'BS',
  '048': 'BH',
  '050': 'BD',
  '051': 'AM',
  '052': 'BB',
  '056': 'BE',
  '060': 'BM',
  '064': 'BT',
  '068': 'BO',
  '070': 'BA',
  '072': 'BW',
  '076': 'BR',
  '084': 'BZ',
  '086': 'IO',
  '090': 'SB',
  '092': 'VG',
  '096': 'BN',
  '100': 'BG',
  '104': 'MM',
  '108': 'BI',
  '112': 'BY',
  '116': 'KH',
  '120': 'CM',
  '124': 'CA',
  '132': 'CV',
  '136': 'KY',
  '140': 'CF',
  '144': 'LK',
  '148': 'TD',
  '152': 'CL',
  '156': 'CN',
  '158': 'TW',
  '170': 'CO',
  '174': 'KM',
  '178': 'CG',
  '180': 'CD',
  '184': 'CK',
  '188': 'CR',
  '191': 'HR',
  '192': 'CU',
  '196': 'CY',
  '203': 'CZ',
  '204': 'BJ',
  '208': 'DK',
  '212': 'DM',
  '214': 'DO',
  '218': 'EC',
  '222': 'SV',
  '226': 'GQ',
  '231': 'ET',
  '232': 'ER',
  '233': 'EE',
  '234': 'FO',
  '238': 'FK',
  '239': 'GS',
  '242': 'FJ',
  '246': 'FI',
  '248': 'AX',
  '250': 'FR',
  '258': 'PF',
  '262': 'DJ',
  '266': 'GA',
  '268': 'GE',
  '270': 'GM',
  '275': 'PS',
  '276': 'DE',
  '288': 'GH',
  '296': 'KI',
  '300': 'GR',
  '304': 'GL',
  '308': 'GD',
  '316': 'GU',
  '320': 'GT',
  '324': 'GN',
  '328': 'GY',
  '332': 'HT',
  '334': 'HM',
  '336': 'VA',
  '340': 'HN',
  '344': 'HK',
  '348': 'HU',
  '352': 'IS',
  '356': 'IN',
  '360': 'ID',
  '364': 'IR',
  '368': 'IQ',
  '372': 'IE',
  '376': 'IL',
  '380': 'IT',
  '384': 'CI',
  '388': 'JM',
  '392': 'JP',
  '398': 'KZ',
  '400': 'JO',
  '404': 'KE',
  '408': 'KP',
  '410': 'KR',
  '414': 'KW',
  '417': 'KG',
  '418': 'LA',
  '422': 'LB',
  '426': 'LS',
  '428': 'LV',
  '430': 'LR',
  '434': 'LY',
  '438': 'LI',
  '440': 'LT',
  '442': 'LU',
  '446': 'MO',
  '450': 'MG',
  '454': 'MW',
  '458': 'MY',
  '462': 'MV',
  '466': 'ML',
  '470': 'MT',
  '478': 'MR',
  '480': 'MU',
  '484': 'MX',
  '492': 'MC',
  '496': 'MN',
  '498': 'MD',
  '499': 'ME',
  '500': 'MS',
  '504': 'MA',
  '508': 'MZ',
  '512': 'OM',
  '516': 'NA',
  '520': 'NR',
  '524': 'NP',
  '528': 'NL',
  '531': 'CW',
  '533': 'AW',
  '534': 'SX',
  '540': 'NC',
  '548': 'VU',
  '554': 'NZ',
  '558': 'NI',
  '562': 'NE',
  '566': 'NG',
  '570': 'NU',
  '574': 'NF',
  '578': 'NO',
  '580': 'MP',
  '583': 'FM',
  '584': 'MH',
  '585': 'PW',
  '586': 'PK',
  '591': 'PA',
  '598': 'PG',
  '600': 'PY',
  '604': 'PE',
  '608': 'PH',
  '612': 'PN',
  '616': 'PL',
  '620': 'PT',
  '624': 'GW',
  '626': 'TL',
  '630': 'PR',
  '634': 'QA',
  '642': 'RO',
  '643': 'RU',
  '646': 'RW',
  '652': 'BL',
  '654': 'SH',
  '659': 'KN',
  '660': 'AI',
  '662': 'LC',
  '663': 'MF',
  '666': 'PM',
  '670': 'VC',
  '674': 'SM',
  '678': 'ST',
  '682': 'SA',
  '686': 'SN',
  '688': 'RS',
  '690': 'SC',
  '694': 'SL',
  '702': 'SG',
  '703': 'SK',
  '704': 'VN',
  '705': 'SI',
  '706': 'SO',
  '710': 'ZA',
  '716': 'ZW',
  '724': 'ES',
  '728': 'SS',
  '729': 'SD',
  '732': 'EH',
  '740': 'SR',
  '748': 'SZ',
  '752': 'SE',
  '756': 'CH',
  '760': 'SY',
  '762': 'TJ',
  '764': 'TH',
  '768': 'TG',
  '776': 'TO',
  '780': 'TT',
  '784': 'AE',
  '788': 'TN',
  '792': 'TR',
  '795': 'TM',
  '796': 'TC',
  '800': 'UG',
  '804': 'UA',
  '807': 'MK',
  '818': 'EG',
  '826': 'GB',
  '831': 'GG',
  '832': 'JE',
  '833': 'IM',
  '834': 'TZ',
  '840': 'US',
  '850': 'VI',
  '854': 'BF',
  '858': 'UY',
  '860': 'UZ',
  '862': 'VE',
  '876': 'WF',
  '882': 'WS',
  '887': 'YE',
  '894': 'ZM',
};

const NAME_TO_ISO2: Record<string, string> = {
  Kosovo: 'XK',
  'N. Cyprus': 'CY',
  Somaliland: 'SO',
};

const COUNTRY_MAINLAND_CENTER: Partial<Record<string, { lat: number; lng: number }>> = {
  US: { lat: 39.8, lng: -98.6 },
  FR: { lat: 46.6, lng: 2.4 },
  RU: { lat: 60.0, lng: 92.0 },
  GB: { lat: 54.0, lng: -2.0 },
  NL: { lat: 52.2, lng: 5.3 },
  ES: { lat: 40.3, lng: -3.7 },
  PT: { lat: 39.6, lng: -8.0 },
  DK: { lat: 56.0, lng: 10.0 },
  NO: { lat: 61.5, lng: 8.5 },
  CN: { lat: 35.8, lng: 104.2 },
  AU: { lat: -25.3, lng: 133.8 },
  CA: { lat: 56.1, lng: -106.3 },
  BR: { lat: -14.2, lng: -51.9 },
  SG: { lat: 1.35, lng: 103.82 },
  HK: { lat: 22.32, lng: 114.17 },
  MO: { lat: 22.2, lng: 113.55 },
};

const regionNamesCache: Partial<Record<Lang, Intl.DisplayNames | null>> = {};

function getRegionDisplayNames(lang: Lang): Intl.DisplayNames | null {
  if (lang in regionNamesCache) {
    return regionNamesCache[lang] ?? null;
  }
  try {
    const dn = new Intl.DisplayNames([lang === 'ko' ? 'ko' : 'en'], { type: 'region' });
    regionNamesCache[lang] = dn;
    return dn;
  } catch {
    regionNamesCache[lang] = null;
    return null;
  }
}

export function getLocalizedCountryName(iso2: string, fallbackEn: string, lang: Lang): string {
  const code = String(iso2 || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(code)) {
    try {
      const dn = getRegionDisplayNames(lang);
      const localized = dn?.of(code);
      if (localized && localized !== code) {
        return localized;
      }
    } catch {
      // Fallback below
    }
  }
  return fallbackEn || code;
}

const countriesTopology = countriesAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name?: string }>;
}>;

// Filter out Antarctica & Fr. S. Antarctic Lands once so landmass, coastlines, and borders match
const nonAntarcticCollection: GeometryCollection<{ name?: string }> = {
  type: 'GeometryCollection',
  geometries: countriesTopology.objects.countries.geometries.filter((geom) => {
    const rawId = geom.id != null ? String(geom.id).padStart(3, '0') : '';
    return !SKIP_NUMERIC_IDS.has(rawId);
  }),
};

const countriesGeo = topojson.feature(countriesTopology, nonAntarcticCollection);

export const COUNTRIES_LAND_GEO: MultiPolygon = topojson.merge(
  countriesTopology,
  nonAntarcticCollection.geometries as never
);

export const COASTLINES_MESH: MultiLineString = topojson.mesh(
  countriesTopology,
  nonAntarcticCollection,
  (a, b) => a === b
);

export const BORDERS_MESH: MultiLineString = topojson.mesh(
  countriesTopology,
  nonAntarcticCollection,
  (a, b) => a !== b
);

const decodedFeatures: CountryGeoFeature[] = [];
const featuresByIso2 = new Map<string, CountryGeoFeature>();

if (countriesGeo.type === 'FeatureCollection') {
  for (const feat of countriesGeo.features) {
    const rawId = feat.id != null ? String(feat.id).padStart(3, '0') : '';
    if (rawId && SKIP_NUMERIC_IDS.has(rawId)) continue;

    const nameEn = String(feat.properties?.name || '').trim();
    const iso2 = NUMERIC_TO_ISO2[rawId] || NAME_TO_ISO2[nameEn] || '';
    if (!iso2) continue;

    const geoObj = feat as unknown as GeoPermissibleObjects;
    const overrideCenter = COUNTRY_MAINLAND_CENTER[iso2];
    let center: { lat: number; lng: number };
    if (overrideCenter) {
      center = overrideCenter;
    } else {
      const [cLng, cLat] = geoCentroid(geoObj);
      center = {
        lat: Number.isFinite(cLat) ? cLat : 0,
        lng: Number.isFinite(cLng) ? cLng : 0,
      };
    }

    const [[minLng, minLat], [maxLng, maxLat]] = geoBounds(geoObj);
    const validBounds =
      Number.isFinite(minLng) &&
      Number.isFinite(minLat) &&
      Number.isFinite(maxLng) &&
      Number.isFinite(maxLat);
    const bbox: [number, number, number, number] = validBounds
      ? [minLng, minLat, maxLng, maxLat]
      : [-180, -90, 180, 90];
    const crossesAntimeridian = validBounds && minLng > maxLng;

    const entry: CountryGeoFeature = {
      iso2,
      nameEn: nameEn || iso2,
      center,
      bbox,
      crossesAntimeridian,
      feature: geoObj,
    };
    decodedFeatures.push(entry);
    if (!featuresByIso2.has(iso2)) {
      featuresByIso2.set(iso2, entry);
    }
  }
}

export const COUNTRIES_FEATURES: readonly CountryGeoFeature[] = decodedFeatures;

export function getCountryFeatureByIso2(iso2: string): CountryGeoFeature | null {
  return featuresByIso2.get(String(iso2 || '').trim().toUpperCase()) ?? null;
}

export function findCountryAtLatLng(
  lat: number,
  lng: number,
  lang: Lang
): { countryCode: string; countryName: string; center: { lat: number; lng: number } } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pt: [number, number] = [lng, lat];
  const pad = 0.12;
  for (const entry of decodedFeatures) {
    const [minLng, minLat, maxLng, maxLat] = entry.bbox;
    if (lat < minLat - pad || lat > maxLat + pad) continue;
    if (!entry.crossesAntimeridian) {
      if (lng < minLng - pad || lng > maxLng + pad) continue;
    } else if (lng < minLng - pad && lng > maxLng + pad) {
      continue;
    }
    if (geoContains(entry.feature, pt)) {
      return {
        countryCode: entry.iso2,
        countryName: getLocalizedCountryName(entry.iso2, entry.nameEn, lang),
        center: entry.center,
      };
    }
  }
  return null;
}
