import { ServiceMiniAppId, ServiceSubFilter } from '../data/servicesCatalog';
import { OsrmTravelMode, SERVICES_ENDPOINTS } from '../config/servicesEndpoints';

export type { OsrmTravelMode };

export interface ServiceGeoLocation {
  lat: number;
  lng: number;
  city: string;
  region?: string;
  country?: string;
  countryCode?: string;
  source: 'gps' | 'manual' | 'saved';
}

export interface LocalServicePlace {
  id: string;
  name: string;
  categoryLabel: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  address?: string;
  openingHours?: string;
  phone?: string;
  website?: string;
  summary?: string;
  imageUrl?: string;
  wikiUrl?: string;
  source: 'osm' | 'wikipedia' | 'photon';
}

export interface LocalServiceFetchResult {
  places: LocalServicePlace[];
  radiusMeters: number;
  fromCache: boolean;
}

export interface GlobalWeatherDailyItem {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  uvIndexMax: number;
  precipitationProbMax: number;
}

export interface GlobalWeatherData {
  current: {
    temperature: number;
    apparentTemperature: number;
    humidity: number;
    weatherCode: number;
    windSpeed: number;
    time: string;
  };
  daily: GlobalWeatherDailyItem[];
  timezone: string;
  fetchedAt: number;
}

export interface FrankfurterRatesData {
  base: string;
  date: string;
  rates: Record<string, number>;
}

export interface PublicHolidayItem {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
  fixed: boolean;
  global: boolean;
  types: string[];
}

const LAST_LOCATION_STORAGE_KEY = 'dora_services_last_location_v1';
const CACHE_PREFIX = 'dora_services_cache_v2:';
const REVERSE_CACHE_PREFIX = 'dora_services_rev_v2:';
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const REVERSE_CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes
const CURRENCIES_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// =================== DIAGNOSTIC ERROR HANDLING ===================

class HttpStatusError extends Error {
  status: number;
  constructor(status: number, statusText?: string) {
    super(statusText ? `HTTP ${status} (${statusText})` : `HTTP ${status}`);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

class ServiceTimeoutError extends Error {
  constructor() {
    super('Timeout');
    this.name = 'ServiceTimeoutError';
  }
}

export function isAbortLikeError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err instanceof ServiceTimeoutError) return false;
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

export function classifyServiceError(context: string, err: unknown): string {
  console.warn(`[Dora Serviços] ${context}:`, err);
  if (err instanceof HttpStatusError) {
    return `HTTP ${err.status}`;
  }
  if (err instanceof ServiceTimeoutError) {
    return 'Timeout';
  }
  if (err instanceof TypeError) {
    return 'Erro de rede/CORS';
  }
  if (err instanceof Error && err.message) {
    const clean = err.message.trim();
    if (/^HTTP \d{3}/.test(clean)) return clean.slice(0, 24);
    if (/timeout/i.test(clean)) return 'Timeout';
    if (/failed to fetch|networkerror|load failed/i.test(clean)) return 'Erro de rede/CORS';
    return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
  }
  return 'Erro de rede/CORS';
}

// =================== MATH & FORMATTING ===================

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceCompact(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '';
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
}

export function formatDurationCompact(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
}

export function buildRouteHref(
  lat: number,
  lng: number,
  label: string
): {
  href: string;
  isNativeGeo: boolean;
} {
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile) {
    return {
      href: `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label || 'Destino')})`,
      isNativeGeo: true,
    };
  }
  return {
    href: `${SERVICES_ENDPOINTS.osmDirectionsUrl}?to=${encodeURIComponent(`${lat},${lng}`)}`,
    isNativeGeo: false,
  };
}

export function sanitizePhoneForTel(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

// =================== LOCATION STORAGE & GPS ===================

export function loadSavedServiceLocation(): ServiceGeoLocation | null {
  try {
    const raw = window.localStorage.getItem(LAST_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServiceGeoLocation;
    if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
      return { ...parsed, source: 'saved' };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveServiceLocation(loc: ServiceGeoLocation): void {
  try {
    window.localStorage.setItem(LAST_LOCATION_STORAGE_KEY, JSON.stringify(loc));
  } catch {
    // Ignore storage quota errors
  }
}

export function requestBrowserGps(timeoutMs = 9000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS indisponível neste dispositivo.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Permissão de localização negada. Você pode escolher uma cidade manualmente.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Tempo esgotado ao detectar GPS. Você pode digitar sua cidade.'));
        } else {
          reject(new Error('Não foi possível obter sua localização agora.'));
        }
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 5 * 60 * 1000 }
    );
  });
}

// =================== LOCALSTORAGE CACHE (20 MIN TTL) ===================

interface CacheEnvelope<T> {
  savedAt: number;
  data: T;
}

function readCache<T>(key: string, ttlMs: number): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > ttlMs) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    const payload: CacheEnvelope<T> = { savedAt: Date.now(), data };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

function makePlaceCacheKey(
  serviceId: ServiceMiniAppId,
  subFilterId: string,
  lat: number,
  lng: number,
  extra = ''
): string {
  const latR = lat.toFixed(2);
  const lngR = lng.toFixed(2);
  return `${CACHE_PREFIX}${serviceId}:${subFilterId}:${latR}:${lngR}${extra ? `:${extra}` : ''}`;
}

/**
 * Clean public HTTP helper for Serviços:
 * - Uses standard browser `fetch` with ZERO extra headers on public GET calls.
 * - Distinguishes internal timeout (`ServiceTimeoutError`) from external cancellation (`AbortError`).
 */
async function fetchJsonWithTimeout<T>(
  url: string,
  init: {
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: string;
  } | undefined,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<T> {
  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  // Standard web fetch with no extra headers on GET
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const fetchInit: RequestInit = { signal: controller.signal };
    if (init?.method && init.method !== 'GET') {
      fetchInit.method = init.method;
    }
    if (init?.headers && Object.keys(init.headers).length > 0) {
      fetchInit.headers = init.headers;
    }
    if (init?.body !== undefined) {
      fetchInit.body = init.body;
    }

    const res = await fetch(url, fetchInit);
    if (res.status === 204) {
      return ([] as unknown) as T;
    }
    if (!res.ok) {
      throw new HttpStatusError(res.status, res.statusText);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (timedOut) {
      throw new ServiceTimeoutError();
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

// =================== REVERSE GEOCODE (NOMINATIM -> PHOTON FALLBACK, ZERO CUSTOM HEADERS) ===================

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<Omit<ServiceGeoLocation, 'source'>> {
  const key = `${REVERSE_CACHE_PREFIX}${lat.toFixed(2)}:${lng.toFixed(2)}`;
  const cached = readCache<Omit<ServiceGeoLocation, 'source'>>(key, REVERSE_CACHE_TTL_MS);
  if (cached) {
    return { ...cached, lat, lng };
  }

  // Primary: Nominatim reverse geocoding (simple GET, no custom headers)
  try {
    const url = `${SERVICES_ENDPOINTS.nominatim.reverseUrl}?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(5)
    )}&lon=${encodeURIComponent(lng.toFixed(5))}&zoom=10&addressdetails=1`;
    const data = await fetchJsonWithTimeout<{
      address?: {
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        state?: string;
        country?: string;
        country_code?: string;
      };
      name?: string;
    }>(url, undefined, 7500, signal);

    const addr = data.address || {};
    const city =
      addr.city || addr.town || addr.municipality || addr.village || data.name || 'Localização atual';
    const result: Omit<ServiceGeoLocation, 'source'> = {
      lat,
      lng,
      city,
      region: addr.state || undefined,
      country: addr.country || undefined,
      countryCode: addr.country_code ? addr.country_code.toUpperCase() : undefined,
    };
    writeCache(key, result);
    return result;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    console.warn('[Dora Serviços] Reverse Geocode Nominatim:', err);
  }

  // Fallback: Photon reverse geocoding (simple GET, no custom headers)
  try {
    const url = `${SERVICES_ENDPOINTS.photon.reverseUrl}?lat=${encodeURIComponent(
      lat.toFixed(5)
    )}&lon=${encodeURIComponent(lng.toFixed(5))}`;
    const data = await fetchJsonWithTimeout<{
      features?: Array<{
        properties?: {
          city?: string;
          name?: string;
          state?: string;
          country?: string;
          countrycode?: string;
        };
      }>;
    }>(url, undefined, 7000, signal);

    const props = data.features?.[0]?.properties || {};
    const result: Omit<ServiceGeoLocation, 'source'> = {
      lat,
      lng,
      city: props.city || props.name || 'Localização atual',
      region: props.state || undefined,
      country: props.country || undefined,
      countryCode: props.countrycode ? props.countrycode.toUpperCase() : undefined,
    };
    writeCache(key, result);
    return result;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    console.warn('[Dora Serviços] Reverse Geocode Photon:', err);
    return {
      lat,
      lng,
      city: `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
    };
  }
}

// =================== GLOBAL SEARCH (PHOTON -> NOMINATIM FALLBACK, ZERO CUSTOM HEADERS) ===================

export interface PhotonSearchCandidate {
  id: string;
  name: string;
  subtitle: string;
  city: string;
  region?: string;
  country?: string;
  countryCode?: string;
  lat: number;
  lng: number;
  categoryLabel: string;
}

export async function searchGlobalPlacesPhoton(
  query: string,
  options?: {
    biasLat?: number;
    biasLng?: number;
    limit?: number;
    signal?: AbortSignal;
  }
): Promise<PhotonSearchCandidate[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const limit = options?.limit ?? 5;
  const params = new URLSearchParams({
    q: trimmed,
    limit: String(limit),
  });
  if (typeof options?.biasLat === 'number' && typeof options?.biasLng === 'number') {
    params.set('lat', options.biasLat.toFixed(4));
    params.set('lon', options.biasLng.toFixed(4));
  }

  let photonError: unknown = null;

  // Primary: Photon (no custom headers)
  try {
    const data = await fetchJsonWithTimeout<{
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          name?: string;
          street?: string;
          housenumber?: string;
          district?: string;
          city?: string;
          state?: string;
          country?: string;
          countrycode?: string;
          osm_value?: string;
          osm_key?: string;
        };
      }>;
    }>(`${SERVICES_ENDPOINTS.photon.searchUrl}?${params.toString()}`, undefined, 8000, options?.signal);

    const results: PhotonSearchCandidate[] = [];
    for (const feat of data.features || []) {
      const coords = feat.geometry?.coordinates;
      const p = feat.properties;
      if (!coords || coords.length < 2 || !p) continue;
      const [lng, lat] = coords;
      const primaryName =
        p.name ||
        [p.street, p.housenumber].filter(Boolean).join(', ') ||
        p.city ||
        p.state ||
        p.country ||
        trimmed;
      const subtitleParts = [
        p.street && p.name !== p.street
          ? [p.street, p.housenumber].filter(Boolean).join(', ')
          : '',
        p.district,
        p.city,
        p.state,
        p.country,
      ].filter(Boolean);
      const uniqueSub = Array.from(new Set(subtitleParts)).join(' · ');

      results.push({
        id: `photon-${p.osm_id || `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
        name: primaryName,
        subtitle: uniqueSub,
        city: p.city || p.name || p.state || primaryName,
        region: p.state,
        country: p.country,
        countryCode: p.countrycode ? p.countrycode.toUpperCase() : undefined,
        lat,
        lng,
        categoryLabel: translateOsmCategory(p.osm_value || p.osm_key || 'place'),
      });
    }
    if (results.length > 0) return results;
  } catch (err) {
    if (isAbortLikeError(err, options?.signal)) {
      return [];
    }
    photonError = err;
    console.warn('[Dora Serviços] Busca Photon:', err);
  }

  // Fallback: Nominatim (simple GET, no custom headers)
  try {
    const nomUrl = `${SERVICES_ENDPOINTS.nominatim.searchUrl}?format=jsonv2&addressdetails=1&limit=${limit}&q=${encodeURIComponent(
      trimmed
    )}`;
    const rows = await fetchJsonWithTimeout<
      Array<{
        place_id: number;
        lat: string;
        lon: string;
        name?: string;
        display_name: string;
        type?: string;
        address?: {
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          state?: string;
          country?: string;
          country_code?: string;
        };
      }>
    >(nomUrl, undefined, 8000, options?.signal);

    return rows.map((row) => {
      const addr = row.address || {};
      const city = addr.city || addr.town || addr.municipality || addr.village || row.name || trimmed;
      return {
        id: `nom-${row.place_id}`,
        name: row.name || row.display_name.split(',')[0] || trimmed,
        subtitle: row.display_name,
        city,
        region: addr.state,
        country: addr.country,
        countryCode: addr.country_code ? addr.country_code.toUpperCase() : undefined,
        lat: Number(row.lat),
        lng: Number(row.lon),
        categoryLabel: translateOsmCategory(row.type || 'place'),
      };
    });
  } catch (err) {
    if (isAbortLikeError(err, options?.signal)) {
      return [];
    }
    const reason = classifyServiceError('Busca Photon/Nominatim', err || photonError);
    throw new Error(`Busca de local falhou: ${reason}`);
  }
}

// =================== OSM IMAGE & TAG HELPERS ===================

function resolveOsmImageUrl(tags: Record<string, string>): string | undefined {
  const rawImg = (tags.image || '').trim();
  if (rawImg.startsWith('https://')) {
    return rawImg;
  }

  const commons = (tags.wikimedia_commons || '').trim();
  if (commons && !commons.toLowerCase().startsWith('category:')) {
    const cleaned = commons.replace(/^File:/i, '').trim();
    if (cleaned) {
      return `${SERVICES_ENDPOINTS.wikipedia.commonsFilePathBaseUrl}${encodeURIComponent(
        cleaned
      )}?width=400`;
    }
  }
  return undefined;
}

function buildOsmAddress(tags: Record<string, string>): string | undefined {
  const streetLine = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(', ');
  const rest = [tags['addr:suburb'] || tags['addr:neighbourhood'], tags['addr:city']]
    .filter(Boolean)
    .join(' - ');
  const combined = [streetLine, rest].filter(Boolean).join(' · ');
  if (combined) return combined;
  return tags['addr:full'] || undefined;
}

function translateOsmCategory(raw?: string): string {
  const v = (raw || '').toLowerCase();
  const map: Record<string, string> = {
    hospital: 'Hospital',
    pharmacy: 'Farmácia',
    clinic: 'Clínica',
    doctors: 'Consultório',
    police: 'Delegacia / Polícia',
    fire_station: 'Corpo de Bombeiros',
    restaurant: 'Restaurante',
    fast_food: 'Lanchonete',
    cafe: 'Café',
    bakery: 'Padaria',
    supermarket: 'Supermercado',
    convenience: 'Mercado',
    greengrocer: 'Hortifrúti',
    museum: 'Museu',
    gallery: 'Galeria',
    arts_centre: 'Centro Cultural',
    park: 'Parque',
    garden: 'Jardim',
    nature_reserve: 'Reserva Natural',
    monument: 'Monumento',
    memorial: 'Memorial',
    castle: 'Castelo / Forte',
    ruins: 'Ruínas',
    archaeological_site: 'Sítio Arqueológico',
    attraction: 'Atração Turística',
    viewpoint: 'Mirante',
    bus_stop: 'Ponto de Ônibus',
    bus_station: 'Terminal de Ônibus',
    station: 'Estação',
    subway_entrance: 'Estação de Metrô',
    tram_stop: 'Parada de VLT',
    halt: 'Estação de Trem',
    fuel: 'Posto de Combustível',
    bank: 'Banco',
    atm: 'Caixa Eletrônico',
    post_office: 'Correios',
    library: 'Biblioteca',
    townhall: 'Prefeitura',
    public_building: 'Órgão Público',
    courthouse: 'Fórum / Tribunal',
    school: 'Escola',
    university: 'Universidade',
    college: 'Faculdade',
    parking: 'Estacionamento',
    square: 'Praça',
    toilets: 'Banheiro Público',
    drinking_water: 'Água Potável',
    bench: 'Banco de Praça',
    waste_basket: 'Lixeira',
    recycling: 'Ponto de Reciclagem',
    fire_hydrant: 'Hidrante',
    city: 'Cidade',
    town: 'Cidade',
    village: 'Vila',
    suburb: 'Bairro',
  };
  return map[v] || 'Local';
}

// =================== FAST OVERPASS (BBOX + NODE ONLY + 10s TIMEOUT) + NOMINATIM FALLBACK ===================

interface GeoBoundingBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

function computeBoundingBox(lat: number, lng: number, radiusMeters: number): GeoBoundingBox {
  const latDelta = radiusMeters / 111320;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusMeters / (111320 * cosLat);
  return {
    south: Number((lat - latDelta).toFixed(5)),
    west: Number((lng - lngDelta).toFixed(5)),
    north: Number((lat + latDelta).toFixed(5)),
    east: Number((lng + lngDelta).toFixed(5)),
  };
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const OVERPASS_COOLDOWN_MS = 2 * 60 * 1000;
const overpassEndpointCooldown = new Map<string, number>();

async function runOverpassQuery(
  clauses: string[],
  bbox: GeoBoundingBox,
  signal?: AbortSignal
): Promise<OverpassElement[]> {
  // Fast node-only bounding-box query (NO around:, NO way/relation/nwr, NO regex ~)
  const bboxStr = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const cleanClauses = clauses.slice(0, 3);
  const ql =
    cleanClauses.length === 1
      ? `[out:json][timeout:10];node${cleanClauses[0]}(${bboxStr});out 25;`
      : `[out:json][timeout:10];(${cleanClauses
          .map((clause) => `node${clause}(${bboxStr});`)
          .join('')});out 25;`;

  const encodedBody = `data=${encodeURIComponent(ql)}`;
  let lastError: unknown = null;

  // Prioritize mirrors not in cooldown so a rate-limited/unavailable endpoint isn't hit first repeatedly
  const now = Date.now();
  const orderedEndpoints = [...SERVICES_ENDPOINTS.overpass.endpoints].sort((a, b) => {
    const aCooling = (overpassEndpointCooldown.get(a) ?? 0) > now ? 1 : 0;
    const bCooling = (overpassEndpointCooldown.get(b) ?? 0) > now ? 1 : 0;
    return aCooling - bCooling;
  });

  for (const endpoint of orderedEndpoints) {
    try {
      const data = await fetchJsonWithTimeout<{ elements?: OverpassElement[] }>(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: encodedBody,
        },
        10000,
        signal
      );
      overpassEndpointCooldown.delete(endpoint);
      return Array.isArray(data.elements) ? data.elements : [];
    } catch (err) {
      if (isAbortLikeError(err, signal)) {
        throw err;
      }
      overpassEndpointCooldown.set(endpoint, Date.now() + OVERPASS_COOLDOWN_MS);
      console.warn(`[Dora Serviços] Overpass (${endpoint}) indisponível, tentando fallback:`, err);
      lastError = err;
    }
  }

  const reason = classifyServiceError('Overpass (todos os servidores)', lastError);
  throw new Error(`Overpass falhou: ${reason}`);
}

interface NominatimCategoryRow {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  type?: string;
  class?: string;
  address?: {
    road?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state?: string;
  };
}

async function searchCategoryNominatimFallback(
  categoryTerm: string,
  bbox: GeoBoundingBox,
  originLat: number,
  originLng: number,
  fallbackCategoryLabel: string,
  signal?: AbortSignal
): Promise<LocalServicePlace[]> {
  // Nominatim viewbox order: west(minLon), north(maxLat), east(maxLon), south(minLat)
  const viewbox = `${bbox.west},${bbox.north},${bbox.east},${bbox.south}`;
  const url =
    `${SERVICES_ENDPOINTS.nominatim.searchUrl}?format=json&addressdetails=1&limit=20&bounded=1` +
    `&viewbox=${encodeURIComponent(viewbox)}&q=${encodeURIComponent(categoryTerm)}`;

  const rows = await fetchJsonWithTimeout<NominatimCategoryRow[]>(url, undefined, 10000, signal);
  const seen = new Set<string>();
  const places: LocalServicePlace[] = [];

  for (const row of Array.isArray(rows) ? rows : []) {
    const elLat = Number(row.lat);
    const elLng = Number(row.lon);
    if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

    const firstPart = (row.display_name || '').split(',')[0]?.trim();
    const name = (row.name || '').trim() || firstPart || fallbackCategoryLabel;
    const dedupeKey = `${name.toLowerCase()}|${elLat.toFixed(4)}|${elLng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const addr = row.address || {};
    const streetLine = [addr.road, addr.house_number].filter(Boolean).join(', ');
    const cityLine = [
      addr.suburb || addr.neighbourhood,
      addr.city || addr.town || addr.municipality || addr.village,
    ]
      .filter(Boolean)
      .join(' - ');
    const formattedAddress =
      [streetLine, cityLine].filter(Boolean).join(' · ') ||
      (row.display_name || '').split(',').slice(1, 4).join(',').trim() ||
      undefined;

    const translated = translateOsmCategory(row.type);
    const categoryLabel = translated !== 'Local' ? translated : fallbackCategoryLabel;

    places.push({
      id: `nom-${row.place_id}`,
      name,
      categoryLabel,
      lat: elLat,
      lng: elLng,
      distanceMeters: haversineDistanceMeters(originLat, originLng, elLat, elLng),
      address: formattedAddress,
      source: 'osm',
    });
  }

  places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return places;
}

const UNNAMED_ALLOWED_CATEGORIES = new Set([
  'bus_stop',
  'atm',
  'parking',
  'toilets',
  'drinking_water',
  'bench',
  'waste_basket',
  'recycling',
  'fire_hydrant',
]);

function mapOverpassElementsToPlaces(
  elements: OverpassElement[],
  originLat: number,
  originLng: number,
  fallbackCategoryLabel: string
): LocalServicePlace[] {
  const seen = new Set<string>();
  const places: LocalServicePlace[] = [];

  for (const el of elements) {
    const elLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const elLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

    const tags = el.tags || {};
    const rawCat =
      tags.amenity ||
      tags.emergency ||
      tags.healthcare ||
      tags.shop ||
      tags.tourism ||
      tags.leisure ||
      tags.historic ||
      tags.railway ||
      tags.highway ||
      tags.place;
    const categoryLabel = translateOsmCategory(rawCat) || fallbackCategoryLabel;

    const rawName = (tags.name || tags.brand || tags.operator || '').trim();
    const allowUnnamed = Boolean(rawCat && UNNAMED_ALLOWED_CATEGORIES.has(rawCat));
    if (!rawName && !allowUnnamed) continue;

    const extraTag =
      tags.ref ||
      (tags.fee === 'no' ? 'Gratuito' : tags.fee === 'yes' ? 'Pago' : '') ||
      (tags.wheelchair === 'yes' ? 'Acessível' : '');
    const name = rawName || (extraTag ? `${categoryLabel} · ${extraTag}` : categoryLabel);

    const dedupeKey = `${name.toLowerCase()}|${elLat.toFixed(4)}|${elLng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const phone =
      (tags.phone || tags['contact:phone'] || tags['phone:mobile'] || '').trim() || undefined;
    const website = (tags.website || tags['contact:website'] || '').trim() || undefined;
    const openingHours = (tags.opening_hours || '').trim() || undefined;

    places.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      categoryLabel,
      lat: elLat,
      lng: elLng,
      distanceMeters: haversineDistanceMeters(originLat, originLng, elLat, elLng),
      address: buildOsmAddress(tags),
      openingHours,
      phone,
      website,
      imageUrl: resolveOsmImageUrl(tags),
      source: 'osm',
    });
  }

  places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return places.slice(0, 40);
}

// =================== WIKIPEDIA GEOSEARCH (TURISMO & CULTURA) ===================

async function queryWikipediaGeosearchLang(
  wikiLang: string,
  lat: number,
  lng: number,
  radiusMeters: number,
  signal?: AbortSignal
): Promise<LocalServicePlace[]> {
  const clampedRadius = Math.min(10000, Math.max(1000, radiusMeters));
  const url =
    `${SERVICES_ENDPOINTS.wikipedia.buildApiUrl(wikiLang)}?action=query&generator=geosearch` +
    `&ggscoord=${encodeURIComponent(`${lat.toFixed(5)}|${lng.toFixed(5)}`)}` +
    `&ggsradius=${clampedRadius}&ggslimit=20` +
    `&prop=pageimages|extracts|coordinates|info&inprop=url` +
    `&exintro=1&explaintext=1&exsentences=2` +
    `&piprop=thumbnail&pithumbsize=400&format=json&origin=*`;

  const data = await fetchJsonWithTimeout<{
    query?: {
      pages?: Record<
        string,
        {
          pageid: number;
          title: string;
          extract?: string;
          fullurl?: string;
          thumbnail?: { source?: string };
          coordinates?: Array<{ lat: number; lon: number }>;
        }
      >;
    };
  }>(url, undefined, 9000, signal);

  const pages = Object.values(data.query?.pages || {});
  const results: LocalServicePlace[] = [];

  for (const p of pages) {
    const coord = p.coordinates?.[0];
    if (!coord) continue;
    results.push({
      id: `wiki-${wikiLang}-${p.pageid}`,
      name: p.title,
      categoryLabel: 'Ponto de Interesse',
      lat: coord.lat,
      lng: coord.lon,
      distanceMeters: haversineDistanceMeters(lat, lng, coord.lat, coord.lon),
      summary: (p.extract || '').trim() || undefined,
      imageUrl: p.thumbnail?.source || undefined,
      wikiUrl: p.fullurl || undefined,
      source: 'wikipedia',
    });
  }

  results.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return results;
}

// =================== MAIN PLACES ON-DEMAND FETCHER ===================

export async function fetchLocalServicePlaces(params: {
  serviceId: ServiceMiniAppId;
  subFilter: ServiceSubFilter;
  lat: number;
  lng: number;
  appLanguage?: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<LocalServiceFetchResult> {
  const { serviceId, subFilter, lat, lng, appLanguage = 'pt', forceRefresh = false, signal } = params;
  const wikiLang = appLanguage.toLowerCase().startsWith('en')
    ? 'en'
    : appLanguage.toLowerCase().startsWith('es')
    ? 'es'
    : appLanguage.toLowerCase().startsWith('zh')
    ? 'zh'
    : 'pt';

  const cacheKey = makePlaceCacheKey(
    serviceId,
    subFilter.id,
    lat,
    lng,
    subFilter.source === 'wikipedia' ? wikiLang : ''
  );

  if (!forceRefresh) {
    const cached = readCache<{ places: LocalServicePlace[]; radiusMeters: number }>(
      cacheKey,
      CACHE_TTL_MS
    );
    if (cached) {
      const refreshed = cached.places
        .map((p) => ({
          ...p,
          distanceMeters: haversineDistanceMeters(lat, lng, p.lat, p.lng),
        }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
      return { places: refreshed, radiusMeters: cached.radiusMeters, fromCache: true };
    }
  }

  // Wikipedia Geosearch path (Turismo & Cultura -> Destaques)
  if (subFilter.source === 'wikipedia') {
    let radius = 3000;
    let firstErr: unknown = null;
    const items: LocalServicePlace[] = await queryWikipediaGeosearchLang(
      wikiLang,
      lat,
      lng,
      radius,
      signal
    ).catch((err): LocalServicePlace[] => {
      if (isAbortLikeError(err, signal)) throw err;
      firstErr = err;
      return [];
    });

    if (items.length < 4 && wikiLang !== 'en') {
      const enItems: LocalServicePlace[] = await queryWikipediaGeosearchLang(
        'en',
        lat,
        lng,
        radius,
        signal
      ).catch((err): LocalServicePlace[] => {
        if (isAbortLikeError(err, signal)) throw err;
        if (!firstErr) firstErr = err;
        return [];
      });
      const seenTitles = new Set(items.map((i) => i.name.toLowerCase()));
      for (const item of enItems) {
        if (!seenTitles.has(item.name.toLowerCase())) {
          seenTitles.add(item.name.toLowerCase());
          items.push(item);
        }
      }
    }

    if (items.length < 3) {
      radius = 5000;
      const wider: LocalServicePlace[] = await queryWikipediaGeosearchLang(
        wikiLang,
        lat,
        lng,
        radius,
        signal
      ).catch((err): LocalServicePlace[] => {
        if (isAbortLikeError(err, signal)) throw err;
        if (!firstErr) firstErr = err;
        return [];
      });
      const seenIds = new Set(items.map((i) => i.name.toLowerCase()));
      for (const item of wider) {
        if (!seenIds.has(item.name.toLowerCase())) {
          seenIds.add(item.name.toLowerCase());
          items.push(item);
        }
      }
      if (items.length < 4 && wikiLang !== 'en') {
        const widerEn: LocalServicePlace[] = await queryWikipediaGeosearchLang(
          'en',
          lat,
          lng,
          radius,
          signal
        ).catch((err): LocalServicePlace[] => {
          if (isAbortLikeError(err, signal)) throw err;
          return [];
        });
        for (const item of widerEn) {
          if (!seenIds.has(item.name.toLowerCase())) {
            seenIds.add(item.name.toLowerCase());
            items.push(item);
          }
        }
      }
    }

    if (items.length === 0 && firstErr) {
      const reason = classifyServiceError('Wikipédia Geosearch', firstErr);
      throw new Error(`Wikipédia falhou: ${reason}`);
    }

    items.sort((a, b) => {
      if (
        Boolean(a.imageUrl) !== Boolean(b.imageUrl) &&
        Math.abs(a.distanceMeters - b.distanceMeters) < 900
      ) {
        return a.imageUrl ? -1 : 1;
      }
      return a.distanceMeters - b.distanceMeters;
    });

    const trimmed = items.slice(0, 30);
    writeCache(cacheKey, { places: trimmed, radiusMeters: radius });
    return { places: trimmed, radiusMeters: radius, fromCache: false };
  }

  // Fast Overpass bbox node path (2 km -> 4 km) with automatic Nominatim viewbox fallback
  const clauses = subFilter.overpassClauses || [];
  const nominatimTerm = subFilter.nominatimQuery || subFilter.label;
  let radius = 2000;
  let places: LocalServicePlace[] = [];
  let overpassFailedError: unknown = null;

  try {
    const bbox2k = computeBoundingBox(lat, lng, radius);
    const elements2k = await runOverpassQuery(clauses, bbox2k, signal);
    places = mapOverpassElementsToPlaces(elements2k, lat, lng, subFilter.label);

    if (places.length === 0) {
      radius = 4000;
      const bbox4k = computeBoundingBox(lat, lng, radius);
      const elements4k = await runOverpassQuery(clauses, bbox4k, signal);
      places = mapOverpassElementsToPlaces(elements4k, lat, lng, subFilter.label);
    }
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    overpassFailedError = err;
  }

  // Automatic fallback to Nominatim when Overpass fails (504/429/timeout) OR node-only query returns empty
  if (overpassFailedError || places.length === 0) {
    try {
      const fallbackRadius = overpassFailedError ? 2000 : radius;
      let nomPlaces = await searchCategoryNominatimFallback(
        nominatimTerm,
        computeBoundingBox(lat, lng, fallbackRadius),
        lat,
        lng,
        subFilter.label,
        signal
      );
      let usedRadius = fallbackRadius;
      if (nomPlaces.length === 0 && usedRadius < 4000) {
        usedRadius = 4000;
        nomPlaces = await searchCategoryNominatimFallback(
          nominatimTerm,
          computeBoundingBox(lat, lng, usedRadius),
          lat,
          lng,
          subFilter.label,
          signal
        );
      }
      places = nomPlaces;
      radius = usedRadius;
    } catch (nomErr) {
      if (isAbortLikeError(nomErr, signal)) throw nomErr;
      if (overpassFailedError) {
        const reason = classifyServiceError('Fallback Nominatim', nomErr);
        throw new Error(`Overpass e Nominatim falharam: ${reason}`);
      }
      console.warn('[Dora Serviços] Fallback Nominatim (lista vazia):', nomErr);
    }
  }

  writeCache(cacheKey, { places, radiusMeters: radius });
  return { places, radiusMeters: radius, fromCache: false };
}

// =================== 1. CLIMA GLOBAL (OPEN-METEO, 20 MIN CACHE) ===================

export function describeWmoWeatherCode(code: number): {
  label: string;
  kind: 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
} {
  if (code === 0) return { label: 'Céu limpo', kind: 'sun' };
  if (code === 1) return { label: 'Predominantemente limpo', kind: 'sun' };
  if (code === 2) return { label: 'Parcialmente nublado', kind: 'partly' };
  if (code === 3) return { label: 'Nublado', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Neblina / Nevoeiro', kind: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Garoa', kind: 'rain' };
  if (code >= 61 && code <= 67) return { label: 'Chuva', kind: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Neve', kind: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Pancadas de chuva', kind: 'rain' };
  if (code >= 85 && code <= 86) return { label: 'Pancadas de neve', kind: 'snow' };
  if (code >= 95) return { label: 'Tempestade', kind: 'storm' };
  return { label: 'Tempo variável', kind: 'partly' };
}

export async function fetchGlobalWeatherOpenMeteo(
  lat: number,
  lng: number,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<GlobalWeatherData> {
  const cacheKey = `${CACHE_PREFIX}clima:${lat.toFixed(2)}:${lng.toFixed(2)}`;
  if (!forceRefresh) {
    const cached = readCache<GlobalWeatherData>(cacheKey, CACHE_TTL_MS);
    if (cached) return cached;
  }

  const url =
    `${SERVICES_ENDPOINTS.openMeteo.forecastUrl}?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lng.toFixed(4))}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max` +
    `&timezone=auto`;

  try {
    const raw = await fetchJsonWithTimeout<{
      timezone?: string;
      current?: {
        time?: string;
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        uv_index_max?: number[];
        precipitation_probability_max?: number[];
      };
    }>(url, undefined, 10000, signal);

    const times = raw.daily?.time || [];
    const daily: GlobalWeatherDailyItem[] = times.slice(0, 7).map((date, idx) => ({
      date,
      weatherCode: raw.daily?.weather_code?.[idx] ?? 0,
      tempMax: raw.daily?.temperature_2m_max?.[idx] ?? 0,
      tempMin: raw.daily?.temperature_2m_min?.[idx] ?? 0,
      uvIndexMax: raw.daily?.uv_index_max?.[idx] ?? 0,
      precipitationProbMax: raw.daily?.precipitation_probability_max?.[idx] ?? 0,
    }));

    const result: GlobalWeatherData = {
      current: {
        temperature: raw.current?.temperature_2m ?? 0,
        apparentTemperature: raw.current?.apparent_temperature ?? 0,
        humidity: raw.current?.relative_humidity_2m ?? 0,
        weatherCode: raw.current?.weather_code ?? 0,
        windSpeed: raw.current?.wind_speed_10m ?? 0,
        time: raw.current?.time || new Date().toISOString(),
      },
      daily,
      timezone: raw.timezone || 'auto',
      fetchedAt: Date.now(),
    };

    writeCache(cacheKey, result);
    return result;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    const reason = classifyServiceError('Open-Meteo Clima', err);
    throw new Error(`Open-Meteo falhou: ${reason}`);
  }
}

// =================== 2. CÂMBIO (FRANKFURTER, 20 MIN CACHE) ===================

const FALLBACK_CURRENCIES: Record<string, string> = {
  BRL: 'Real Brasileiro',
  USD: 'Dólar Americano',
  EUR: 'Euro',
  GBP: 'Libra Esterlina',
  JPY: 'Iene Japonês',
  CAD: 'Dólar Canadense',
  CHF: 'Franco Suíço',
  AUD: 'Dólar Australiano',
  MXN: 'Peso Mexicano',
  CNY: 'Yuan Chinês',
};

export async function fetchFrankfurterCurrencies(
  signal?: AbortSignal
): Promise<Record<string, string>> {
  const cacheKey = `${CACHE_PREFIX}frankfurter:currencies`;
  const cached = readCache<Record<string, string>>(cacheKey, CURRENCIES_CACHE_TTL_MS);
  if (cached) return cached;

  try {
    const data = await fetchJsonWithTimeout<Record<string, string>>(
      SERVICES_ENDPOINTS.frankfurter.currenciesUrl,
      undefined,
      9000,
      signal
    );
    if (data && Object.keys(data).length > 0) {
      writeCache(cacheKey, data);
      return data;
    }
    return FALLBACK_CURRENCIES;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    console.warn('[Dora Serviços] Frankfurter Currencies:', err);
    return FALLBACK_CURRENCIES;
  }
}

export async function fetchFrankfurterRates(
  baseCurrency: string,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<FrankfurterRatesData> {
  const base = (baseCurrency || 'USD').trim().toUpperCase();
  const cacheKey = `${CACHE_PREFIX}frankfurter:rates:${base}`;
  if (!forceRefresh) {
    const cached = readCache<FrankfurterRatesData>(cacheKey, CACHE_TTL_MS);
    if (cached) return cached;
  }

  try {
    const data = await fetchJsonWithTimeout<{
      base?: string;
      date?: string;
      rates?: Record<string, number>;
    }>(
      `${SERVICES_ENDPOINTS.frankfurter.latestUrl}?from=${encodeURIComponent(base)}`,
      undefined,
      9000,
      signal
    );
    const result: FrankfurterRatesData = {
      base: data.base || base,
      date: data.date || '',
      rates: { [base]: 1, ...(data.rates || {}) },
    };
    writeCache(cacheKey, result);
    return result;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    const reason = classifyServiceError('Frankfurter Câmbio', err);
    throw new Error(`Frankfurter falhou: ${reason}`);
  }
}

// =================== 3. FERIADOS LOCAIS (NAGER.DATE, 20 MIN CACHE) ===================

export async function fetchPublicHolidaysNager(
  year: number,
  countryCode: string,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<PublicHolidayItem[]> {
  // Strictly enforce uppercase ISO 3166-1 alpha-2 country code (e.g., BR, PT, US)
  const normalized = (countryCode || '').trim().toUpperCase();
  const cc = /^[A-Z]{2}$/.test(normalized) ? normalized : 'BR';
  const cacheKey = `${CACHE_PREFIX}nager:${year}:${cc}`;
  if (!forceRefresh) {
    const cached = readCache<PublicHolidayItem[]>(cacheKey, CACHE_TTL_MS);
    if (cached) return cached;
  }

  try {
    const data = await fetchJsonWithTimeout<PublicHolidayItem[]>(
      `${SERVICES_ENDPOINTS.nagerDate.publicHolidaysBaseUrl}/${encodeURIComponent(String(year))}/${cc}`,
      undefined,
      9500,
      signal
    );
    const list = Array.isArray(data) ? data : [];
    writeCache(cacheKey, list);
    return list;
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    const reason = classifyServiceError('Nager.Date Feriados', err);
    throw new Error(`Nager.Date falhou: ${reason}`);
  }
}

// =================== 4. ROTAS GRATUITAS (OSRM FOSSGIS) ===================

export interface OsrmRouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  streetName?: string;
}

export interface OsrmRouteResult {
  mode: OsrmTravelMode;
  distanceMeters: number;
  durationSeconds: number;
  /** Converted to [lat, lng] order for direct use in Leaflet L.polyline */
  coordinates: Array<[number, number]>;
  steps: OsrmRouteStep[];
}

function describeModifierPt(modifier?: string): string {
  switch ((modifier || '').toLowerCase()) {
    case 'uturn':
      return 'Faça o retorno';
    case 'sharp right':
      return 'Vire acentuadamente à direita';
    case 'right':
      return 'Vire à direita';
    case 'slight right':
      return 'Mantenha-se à direita';
    case 'straight':
      return 'Siga em frente';
    case 'slight left':
      return 'Mantenha-se à esquerda';
    case 'left':
      return 'Vire à esquerda';
    case 'sharp left':
      return 'Vire acentuadamente à esquerda';
    default:
      return 'Siga em frente';
  }
}

function formatOsrmManeuverPt(
  type?: string,
  modifier?: string,
  streetName?: string,
  exit?: number
): string {
  const street = (streetName || '').trim();
  const onStreet = street ? ` em ${street}` : '';
  const intoStreet = street ? ` para ${street}` : '';
  const mod = (modifier || '').toLowerCase();

  switch ((type || '').toLowerCase()) {
    case 'depart':
      return street ? `Saia por ${street}` : 'Inicie o trajeto';
    case 'arrive':
      if (mod === 'left') return street ? `Destino à esquerda em ${street}` : 'Você chegou ao destino (à esquerda)';
      if (mod === 'right') return street ? `Destino à direita em ${street}` : 'Você chegou ao destino (à direita)';
      return street ? `Você chegou ao destino em ${street}` : 'Você chegou ao destino';
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn': {
      const exitText = typeof exit === 'number' && exit > 0 ? `pegue a ${exit}ª saída` : 'saia da rotatória';
      return street ? `Na rotatória, ${exitText} para ${street}` : `Na rotatória, ${exitText}`;
    }
    case 'exit roundabout':
    case 'exit rotary':
      return street ? `Saia da rotatória em ${street}` : 'Saia da rotatória';
    case 'merge':
      return `${describeModifierPt(mod === 'straight' ? undefined : mod)} e entre na via${onStreet}`;
    case 'on ramp':
      return street ? `Acesse a alça para ${street}` : 'Acesse a alça de entrada';
    case 'off ramp':
      return street ? `Pegue a saída para ${street}` : 'Pegue a saída da via';
    case 'fork':
      if (mod.includes('left')) return `Na bifurcação, mantenha-se à esquerda${intoStreet}`;
      if (mod.includes('right')) return `Na bifurcação, mantenha-se à direita${intoStreet}`;
      return `Na bifurcação, siga em frente${intoStreet}`;
    case 'end of road':
      return `No fim da via, ${describeModifierPt(modifier).toLowerCase()}${intoStreet}`;
    case 'new name':
      return street ? `Continue em ${street}` : 'Continue em frente';
    case 'continue':
      return `${describeModifierPt(modifier)}${onStreet}`;
    case 'turn':
    default:
      return `${describeModifierPt(modifier)}${intoStreet}`;
  }
}

export async function fetchOsrmRoute(params: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  mode: OsrmTravelMode;
  signal?: AbortSignal;
}): Promise<OsrmRouteResult> {
  const { origin, destination, mode, signal } = params;
  const baseEndpoint = SERVICES_ENDPOINTS.osrm[mode];
  const host = (() => {
    try {
      return new URL(baseEndpoint).host;
    } catch {
      return baseEndpoint;
    }
  })();
  // CRITICAL: OSRM coordinate order is ALWAYS longitude,latitude
  const url =
    `${baseEndpoint}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}` +
    `?overview=full&geometries=geojson&steps=true`;

  try {
    const data = await fetchJsonWithTimeout<{
      code?: string;
      message?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: {
          type?: string;
          coordinates?: Array<[number, number]>;
        };
        legs?: Array<{
          steps?: Array<{
            name?: string;
            distance?: number;
            duration?: number;
            maneuver?: {
              type?: string;
              modifier?: string;
              exit?: number;
            };
          }>;
        }>;
      }>;
    }>(url, undefined, 12000, signal);

    if (data.code && data.code !== 'Ok') {
      throw new Error(data.message || `OSRM retornou ${data.code}`);
    }

    const firstRoute = data.routes?.[0];
    if (!firstRoute) {
      throw new Error('Nenhuma rota encontrada entre esses pontos.');
    }

    const rawCoords = firstRoute.geometry?.coordinates || [];
    // Convert GeoJSON [lng, lat] -> Leaflet [lat, lng]
    const coordinates: Array<[number, number]> = rawCoords
      .filter((pair) => Array.isArray(pair) && pair.length >= 2)
      .map(([lng, lat]) => [lat, lng]);

    const rawSteps = firstRoute.legs?.[0]?.steps || [];
    const steps: OsrmRouteStep[] = rawSteps.map((step) => {
      const streetName = (step.name || '').trim() || undefined;
      return {
        instruction: formatOsrmManeuverPt(
          step.maneuver?.type,
          step.maneuver?.modifier,
          streetName,
          step.maneuver?.exit
        ),
        distanceMeters: Math.round(step.distance ?? 0),
        durationSeconds: Math.round(step.duration ?? 0),
        streetName,
      };
    });

    return {
      mode,
      distanceMeters: Math.round(firstRoute.distance ?? 0),
      durationSeconds: Math.round(firstRoute.duration ?? 0),
      coordinates,
      steps,
    };
  } catch (err) {
    if (isAbortLikeError(err, signal)) throw err;
    const reason = classifyServiceError(`OSRM (${mode}) @ ${host}`, err);
    throw new Error(`Não foi possível traçar a rota (${reason} em ${host}).`);
  }
}

