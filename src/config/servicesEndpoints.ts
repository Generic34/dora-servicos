import { ServiceMiniAppId } from '../data/servicesCatalog';

export type OsrmTravelMode = 'driving' | 'foot' | 'bike';

/**
 * Centralized external endpoints for all "Dora Serviços" mini-apps.
 * Edit this file to point any provider to a custom proxy or self-hosted mirror
 * without modifying service logic or UI components.
 */
export const SERVICES_ENDPOINTS = {
  mapTiles: {
    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  },
  photon: {
    searchUrl: 'https://photon.komoot.io/api/',
    reverseUrl: 'https://photon.komoot.io/reverse',
  },
  nominatim: {
    searchUrl: 'https://nominatim.openstreetmap.org/search',
    reverseUrl: 'https://nominatim.openstreetmap.org/reverse',
  },
  overpass: {
    endpoints: [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.openstreetmap.fr/api/interpreter',
    ] as readonly string[],
  },
  osrm: {
    driving: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
    foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
    bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/bike',
  } as Record<OsrmTravelMode, string>,
  openMeteo: {
    forecastUrl: 'https://api.open-meteo.com/v1/forecast',
  },
  frankfurter: {
    currenciesUrl: 'https://api.frankfurter.dev/v1/currencies',
    latestUrl: 'https://api.frankfurter.dev/v1/latest',
  },
  nagerDate: {
    publicHolidaysBaseUrl: 'https://date.nager.at/api/v3/PublicHolidays',
  },
  wikipedia: {
    buildApiUrl: (lang: string) => `https://${lang}.wikipedia.org/w/api.php`,
    commonsFilePathBaseUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/',
  },
  osmDirectionsUrl: 'https://www.openstreetmap.org/directions',
} as const;

/**
 * Explicit fixed banner filename mapping for all 12 services under:
 * `${import.meta.env.BASE_URL}services/banners/<arquivo>`
 */
export const SERVICE_BANNER_FILES: Record<ServiceMiniAppId, string> = {
  mapas: 'mapas.jpg',
  saude: 'saude.jpg',
  emergencia: 'emergencia.jpg',
  alimentacao: 'alimentacao.jpg',
  turismo: 'turismo.jpg',
  transporte: 'transporte.jpg',
  bancos: 'bancos.jpg',
  'servicos-publicos': 'servicos-publicos.jpg',
  clima: 'clima.jpg',
  cambio: 'cambio.jpg',
  feriados: 'feriados.jpg',
  'utilidades-rua': 'utilidades.jpg',
};

export function getServiceBannerUrl(serviceId: ServiceMiniAppId): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}services/banners/${SERVICE_BANNER_FILES[serviceId]}`;
}
