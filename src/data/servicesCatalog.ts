export type ServiceMiniAppId =
  | 'mapas'
  | 'saude'
  | 'emergencia'
  | 'alimentacao'
  | 'turismo'
  | 'transporte'
  | 'bancos'
  | 'servicos-publicos'
  | 'clima'
  | 'cambio'
  | 'feriados'
  | 'utilidades-rua';

export type ServiceHubCategory = 'todos' | 'essenciais' | 'dia-a-dia' | 'cidade-cultura';

export type ServiceIconKey =
  | 'map'
  | 'medical-cross'
  | 'siren-alert'
  | 'utensils'
  | 'landmark'
  | 'bus'
  | 'banknote'
  | 'building'
  | 'cloud-sun'
  | 'exchange'
  | 'calendar'
  | 'street-utility'
  | 'hospital'
  | 'pill'
  | 'stethoscope'
  | 'siren'
  | 'flame'
  | 'coffee'
  | 'croissant'
  | 'shopping-cart'
  | 'sparkles'
  | 'trees'
  | 'monument'
  | 'train'
  | 'fuel'
  | 'credit-card'
  | 'mail'
  | 'book-open'
  | 'graduation-cap'
  | 'compass'
  | 'parking'
  | 'restroom'
  | 'water-drop'
  | 'bench'
  | 'recycle'
  | 'hydrant'
  | 'grid';

export interface ServiceTonalPalette {
  /** 1. Light base background */
  light: string;
  /** 2. Soft medium accent (highlights / terrain / secondary elements) */
  soft: string;
  /** 3. Primary medium action color (header / CTAs / pins) */
  main: string;
  /** 4. Deep dark ink / contrast color */
  dark: string;
}

export interface ServiceSubFilter {
  id: string;
  label: string;
  icon: ServiceIconKey;
  source: 'overpass' | 'wikipedia';
  /** Exact-match OSM node tag clauses ONLY (no regex ~, max 2-3 clauses) */
  overpassClauses?: string[];
  /** Simple English/OSM category term used for automatic Nominatim viewbox fallback */
  nominatimQuery?: string;
}

export interface ServiceMiniAppDefinition {
  id: ServiceMiniAppId;
  name: string;
  shortLabel: string;
  subtitle: string;
  keywords: string;
  hubCategory: Exclude<ServiceHubCategory, 'todos'>;
  kind: 'places' | 'weather' | 'currency' | 'holidays';
  icon: ServiceIconKey;
  /** Unique Hub icon container background HEX (no duplicate colors across 12 services) */
  iconBgHex: string;
  /** Icon stroke/glyph color inside the circle (#FFFFFF or #0F172A for yellow Transporte) */
  iconFgHex: string;
  /** Exact 4-color tonal scale for this mini-app */
  palette: ServiceTonalPalette;
  defaultView: 'list' | 'map';
  subFilters: ServiceSubFilter[];
}

export const SERVICE_HUB_CHIPS: Array<{ id: ServiceHubCategory; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'essenciais', label: 'Essenciais' },
  { id: 'dia-a-dia', label: 'Dia a dia' },
  { id: 'cidade-cultura', label: 'Cidade & Cultura' },
];

export const SERVICES_CATALOG: ServiceMiniAppDefinition[] = [
  {
    id: 'mapas',
    name: 'Mapas',
    shortLabel: 'Mapas',
    subtitle: 'Mapa interativo e busca global de endereços e lugares',
    keywords: 'mapa gps endereço rua cidade rota navegação localização photon osm',
    hubCategory: 'essenciais',
    kind: 'places',
    icon: 'map',
    iconBgHex: '#1A73E8',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#E8F1FC',
      soft: '#34A853',
      main: '#1A73E8',
      dark: '#0D1B2A',
    },
    defaultView: 'map',
    subFilters: [
      {
        id: 'pracas',
        label: 'Praças',
        icon: 'trees',
        source: 'overpass',
        overpassClauses: ['["leisure"="park"]', '["place"="square"]'],
        nominatimQuery: 'park',
      },
      {
        id: 'postos',
        label: 'Postos',
        icon: 'fuel',
        source: 'overpass',
        overpassClauses: ['["amenity"="fuel"]'],
        nominatimQuery: 'fuel',
      },
      {
        id: 'estacionamento',
        label: 'Estacionar',
        icon: 'parking',
        source: 'overpass',
        overpassClauses: ['["amenity"="parking"]'],
        nominatimQuery: 'parking',
      },
      {
        id: 'cafes',
        label: 'Cafés',
        icon: 'coffee',
        source: 'overpass',
        overpassClauses: ['["amenity"="cafe"]'],
        nominatimQuery: 'cafe',
      },
    ],
  },
  {
    id: 'saude',
    name: 'Saúde',
    shortLabel: 'Saúde',
    subtitle: 'Hospitais, UPAs, clínicas e farmácias próximas',
    keywords: 'hospital upa clínica médico farmácia drogaria remédio pronto socorro saúde',
    hubCategory: 'essenciais',
    kind: 'places',
    icon: 'medical-cross',
    iconBgHex: '#007A87',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#EAF6F5',
      soft: '#28B49E',
      main: '#007A87',
      dark: '#0E2E33',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'hospitais',
        label: 'Hospitais',
        icon: 'hospital',
        source: 'overpass',
        overpassClauses: ['["amenity"="hospital"]', '["healthcare"="hospital"]'],
        nominatimQuery: 'hospital',
      },
      {
        id: 'farmacias',
        label: 'Farmácias',
        icon: 'pill',
        source: 'overpass',
        overpassClauses: ['["amenity"="pharmacy"]'],
        nominatimQuery: 'pharmacy',
      },
      {
        id: 'clinicas',
        label: 'Clínicas',
        icon: 'stethoscope',
        source: 'overpass',
        overpassClauses: ['["amenity"="clinic"]', '["amenity"="doctors"]'],
        nominatimQuery: 'clinic',
      },
    ],
  },
  {
    id: 'emergencia',
    name: 'Emergência',
    shortLabel: 'Emergência',
    subtitle: 'Telefones de emergência locais, polícia e hospitais',
    keywords: 'emergência socorro polícia samu ambulância bombeiros delegacia 190 192 193 911 112',
    hubCategory: 'essenciais',
    kind: 'places',
    icon: 'siren-alert',
    iconBgHex: '#C51B1B',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#FEF2F2',
      soft: '#EF4444',
      main: '#C51B1B',
      dark: '#3B0707',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'delegacias',
        label: 'Polícia',
        icon: 'siren',
        source: 'overpass',
        overpassClauses: ['["amenity"="police"]'],
        nominatimQuery: 'police',
      },
      {
        id: 'hospitais',
        label: 'Hospitais',
        icon: 'hospital',
        source: 'overpass',
        overpassClauses: ['["amenity"="hospital"]'],
        nominatimQuery: 'hospital',
      },
      {
        id: 'bombeiros',
        label: 'Bombeiros',
        icon: 'flame',
        source: 'overpass',
        overpassClauses: ['["amenity"="fire_station"]'],
        nominatimQuery: 'fire station',
      },
    ],
  },
  {
    id: 'alimentacao',
    name: 'Alimentação',
    shortLabel: 'Alimentação',
    subtitle: 'Restaurantes, cafés, padarias e mercados',
    keywords: 'restaurante comida almoço jantar café padaria mercado supermercado lanche',
    hubCategory: 'dia-a-dia',
    kind: 'places',
    icon: 'utensils',
    iconBgHex: '#FF9F1C',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#FEF6EC',
      soft: '#FF9F1C',
      main: '#DC2626',
      dark: '#3A120E',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'restaurantes',
        label: 'Restaurantes',
        icon: 'utensils',
        source: 'overpass',
        overpassClauses: ['["amenity"="restaurant"]', '["amenity"="fast_food"]'],
        nominatimQuery: 'restaurant',
      },
      {
        id: 'cafes',
        label: 'Cafés',
        icon: 'coffee',
        source: 'overpass',
        overpassClauses: ['["amenity"="cafe"]'],
        nominatimQuery: 'cafe',
      },
      {
        id: 'padarias',
        label: 'Padarias',
        icon: 'croissant',
        source: 'overpass',
        overpassClauses: ['["shop"="bakery"]'],
        nominatimQuery: 'bakery',
      },
      {
        id: 'mercados',
        label: 'Mercados',
        icon: 'shopping-cart',
        source: 'overpass',
        overpassClauses: ['["shop"="supermarket"]', '["shop"="convenience"]'],
        nominatimQuery: 'supermarket',
      },
    ],
  },
  {
    id: 'turismo',
    name: 'Turismo e Cultura',
    shortLabel: 'Turismo',
    subtitle: 'Pontos turísticos, museus, parques e monumentos com fotos',
    keywords: 'turismo cultura museu parque monumento passeio lazer mirante história wikipedia fotos',
    hubCategory: 'cidade-cultura',
    kind: 'places',
    icon: 'landmark',
    iconBgHex: '#6B2D90',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#F6F2FA',
      soft: '#D4942A',
      main: '#6B2D90',
      dark: '#230F33',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'destaques',
        label: 'Destaques',
        icon: 'sparkles',
        source: 'wikipedia',
        nominatimQuery: 'tourist attraction',
      },
      {
        id: 'museus',
        label: 'Museus',
        icon: 'landmark',
        source: 'overpass',
        overpassClauses: ['["tourism"="museum"]', '["tourism"="gallery"]'],
        nominatimQuery: 'museum',
      },
      {
        id: 'parques',
        label: 'Parques',
        icon: 'trees',
        source: 'overpass',
        overpassClauses: ['["leisure"="park"]', '["leisure"="garden"]'],
        nominatimQuery: 'park',
      },
      {
        id: 'monumentos',
        label: 'Monumentos',
        icon: 'monument',
        source: 'overpass',
        overpassClauses: [
          '["historic"="monument"]',
          '["historic"="memorial"]',
          '["tourism"="attraction"]',
        ],
        nominatimQuery: 'monument',
      },
    ],
  },
  {
    id: 'transporte',
    name: 'Transporte',
    shortLabel: 'Transporte',
    subtitle: 'Pontos de ônibus, estações de trem/metrô, terminais e postos',
    keywords: 'ônibus metrô trem estação terminal rodoviária transporte posto combustível gasolina',
    hubCategory: 'dia-a-dia',
    kind: 'places',
    icon: 'bus',
    iconBgHex: '#F5C518',
    iconFgHex: '#0F172A',
    palette: {
      light: '#F3F5F7',
      soft: '#F5C518',
      main: '#334155',
      dark: '#0F172A',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'onibus',
        label: 'Ônibus',
        icon: 'bus',
        source: 'overpass',
        overpassClauses: ['["highway"="bus_stop"]', '["amenity"="bus_station"]'],
        nominatimQuery: 'bus stop',
      },
      {
        id: 'metro-trem',
        label: 'Metrô/Trem',
        icon: 'train',
        source: 'overpass',
        overpassClauses: [
          '["railway"="station"]',
          '["railway"="subway_entrance"]',
          '["railway"="halt"]',
        ],
        nominatimQuery: 'train station',
      },
      {
        id: 'postos',
        label: 'Postos',
        icon: 'fuel',
        source: 'overpass',
        overpassClauses: ['["amenity"="fuel"]'],
        nominatimQuery: 'fuel',
      },
    ],
  },
  {
    id: 'bancos',
    name: 'Bancos e Caixas',
    shortLabel: 'Bancos',
    subtitle: 'Agências bancárias e caixas eletrônicos próximos',
    keywords: 'banco agência caixa eletrônico 24h saque atm dinheiro financeiro',
    hubCategory: 'dia-a-dia',
    kind: 'places',
    icon: 'banknote',
    iconBgHex: '#006644',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#F0F6F5',
      soft: '#D9A426',
      main: '#006644',
      dark: '#0D1E2D',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'bancos',
        label: 'Bancos',
        icon: 'banknote',
        source: 'overpass',
        overpassClauses: ['["amenity"="bank"]'],
        nominatimQuery: 'bank',
      },
      {
        id: 'caixas',
        label: 'Caixas',
        icon: 'credit-card',
        source: 'overpass',
        overpassClauses: ['["amenity"="atm"]'],
        nominatimQuery: 'atm',
      },
    ],
  },
  {
    id: 'servicos-publicos',
    name: 'Serviços Públicos',
    shortLabel: 'Públicos',
    subtitle: 'Correios, bibliotecas, prefeituras e escolas',
    keywords: 'correios biblioteca prefeitura escola câmara cartório serviço público cidadão',
    hubCategory: 'cidade-cultura',
    kind: 'places',
    icon: 'building',
    iconBgHex: '#1E40AF',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#EBF2FA',
      soft: '#D97706',
      main: '#1E40AF',
      dark: '#0F172A',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'correios',
        label: 'Correios',
        icon: 'mail',
        source: 'overpass',
        overpassClauses: ['["amenity"="post_office"]'],
        nominatimQuery: 'post office',
      },
      {
        id: 'bibliotecas',
        label: 'Bibliotecas',
        icon: 'book-open',
        source: 'overpass',
        overpassClauses: ['["amenity"="library"]'],
        nominatimQuery: 'library',
      },
      {
        id: 'prefeituras',
        label: 'Prefeituras',
        icon: 'building',
        source: 'overpass',
        overpassClauses: ['["amenity"="townhall"]', '["amenity"="courthouse"]'],
        nominatimQuery: 'town hall',
      },
      {
        id: 'escolas',
        label: 'Escolas',
        icon: 'graduation-cap',
        source: 'overpass',
        overpassClauses: ['["amenity"="school"]', '["amenity"="university"]'],
        nominatimQuery: 'school',
      },
    ],
  },
  {
    id: 'clima',
    name: 'Clima Global',
    shortLabel: 'Clima',
    subtitle: 'Tempo atual, sensação térmica, UV e previsão de 7 dias',
    keywords: 'clima tempo previsão chuva temperatura umidade vento sol uv open-meteo meteorologia',
    hubCategory: 'essenciais',
    kind: 'weather',
    icon: 'cloud-sun',
    iconBgHex: '#0284C7',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#EFF8FF',
      soft: '#FBBF24',
      main: '#0284C7',
      dark: '#0C2D48',
    },
    defaultView: 'list',
    subFilters: [],
  },
  {
    id: 'cambio',
    name: 'Câmbio',
    shortLabel: 'Câmbio',
    subtitle: 'Conversor rápido entre moedas e cotações principais',
    keywords: 'câmbio moeda dólar euro real libra cotação conversão frankfurter dinheiro viagem',
    hubCategory: 'dia-a-dia',
    kind: 'currency',
    icon: 'exchange',
    iconBgHex: '#15803D',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#F0FDF4',
      soft: '#22C55E',
      main: '#15803D',
      dark: '#052E16',
    },
    defaultView: 'list',
    subFilters: [],
  },
  {
    id: 'feriados',
    name: 'Feriados Locais',
    shortLabel: 'Feriados',
    subtitle: 'Próximos feriados e calendário anual por país',
    keywords: 'feriados calendário folga data comemorativa nacional país nager',
    hubCategory: 'cidade-cultura',
    kind: 'holidays',
    icon: 'calendar',
    iconBgHex: '#F59E0B',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#FFF5F5',
      soft: '#F59E0B',
      main: '#D32F2F',
      dark: '#4A0E17',
    },
    defaultView: 'list',
    subFilters: [],
  },
  {
    id: 'utilidades-rua',
    name: 'Utilidades de Rua',
    shortLabel: 'Utilidades',
    subtitle: 'Banheiros públicos, água potável, bancos, lixeiras e hidrantes',
    keywords: 'utilidades rua banheiro público água potável bebedouro banco praça lixeira reciclagem hidrante',
    hubCategory: 'cidade-cultura',
    kind: 'places',
    icon: 'street-utility',
    iconBgHex: '#F97316',
    iconFgHex: '#FFFFFF',
    palette: {
      light: '#EFF3F3',
      soft: '#F97316',
      main: '#15803D',
      dark: '#1E293B',
    },
    defaultView: 'list',
    subFilters: [
      {
        id: 'banheiros',
        label: 'Banheiros',
        icon: 'restroom',
        source: 'overpass',
        overpassClauses: ['["amenity"="toilets"]'],
        nominatimQuery: 'toilets',
      },
      {
        id: 'agua',
        label: 'Água potável',
        icon: 'water-drop',
        source: 'overpass',
        overpassClauses: ['["amenity"="drinking_water"]'],
        nominatimQuery: 'drinking water',
      },
      {
        id: 'bancos-pracas',
        label: 'Bancos/Praças',
        icon: 'bench',
        source: 'overpass',
        overpassClauses: ['["amenity"="bench"]'],
        nominatimQuery: 'park',
      },
      {
        id: 'lixeiras',
        label: 'Lixeiras',
        icon: 'recycle',
        source: 'overpass',
        overpassClauses: ['["amenity"="waste_basket"]', '["amenity"="recycling"]'],
        nominatimQuery: 'recycling',
      },
      {
        id: 'hidrantes',
        label: 'Hidrantes',
        icon: 'hydrant',
        source: 'overpass',
        overpassClauses: ['["emergency"="fire_hydrant"]'],
        nominatimQuery: 'fire hydrant',
      },
    ],
  },
];

export function getServiceDefinition(id: ServiceMiniAppId): ServiceMiniAppDefinition {
  return SERVICES_CATALOG.find((item) => item.id === id) || SERVICES_CATALOG[0];
}

// =================== FAVORITE SERVICES STORAGE (UP TO 4) ===================

export const MAX_FAVORITE_SERVICES = 4;
const FAVORITE_SERVICES_KEY = 'dora_favorite_services_v1';
const FAVORITE_SERVICES_EVENT = 'dora:favorite-services-changed';
const DEFAULT_FAVORITE_SERVICES: ServiceMiniAppId[] = [];

const VALID_SERVICE_IDS = new Set<string>(SERVICES_CATALOG.map((s) => s.id));

export function loadFavoriteServices(): ServiceMiniAppId[] {
  try {
    const raw = window.localStorage.getItem(FAVORITE_SERVICES_KEY);
    if (!raw) return [...DEFAULT_FAVORITE_SERVICES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_FAVORITE_SERVICES];
    const filtered = parsed.filter(
      (id): id is ServiceMiniAppId => typeof id === 'string' && VALID_SERVICE_IDS.has(id)
    );
    return Array.from(new Set(filtered)).slice(0, MAX_FAVORITE_SERVICES);
  } catch {
    return [...DEFAULT_FAVORITE_SERVICES];
  }
}

export function saveFavoriteServices(ids: ServiceMiniAppId[]): ServiceMiniAppId[] {
  const unique = Array.from(
    new Set(ids.filter((id) => VALID_SERVICE_IDS.has(id)))
  ).slice(0, MAX_FAVORITE_SERVICES);
  try {
    window.localStorage.setItem(FAVORITE_SERVICES_KEY, JSON.stringify(unique));
    window.dispatchEvent(new CustomEvent(FAVORITE_SERVICES_EVENT, { detail: unique }));
  } catch {
    // Ignore storage errors
  }
  return unique;
}

export function subscribeFavoriteServices(
  listener: (ids: ServiceMiniAppId[]) => void
): () => void {
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<ServiceMiniAppId[]>).detail;
    listener(Array.isArray(detail) ? detail : loadFavoriteServices());
  };
  window.addEventListener(FAVORITE_SERVICES_EVENT, handler);
  return () => window.removeEventListener(FAVORITE_SERVICES_EVENT, handler);
}

// =================== OFFLINE INTERNATIONAL EMERGENCY DIRECTORY ===================

export interface CountryEmergencyNumbers {
  code: string;
  countryName: string;
  police: string;
  ambulance: string;
  fire: string;
  unified?: string;
  note?: string;
}

export const EMERGENCY_COUNTRIES: CountryEmergencyNumbers[] = [
  { code: 'BR', countryName: 'Brasil', police: '190', ambulance: '192', fire: '193', note: 'SAMU 192 · Defesa Civil 199' },
  { code: 'PT', countryName: 'Portugal', police: '112', ambulance: '112', fire: '112', unified: '112', note: 'Número Europeu de Emergência' },
  { code: 'US', countryName: 'Estados Unidos', police: '911', ambulance: '911', fire: '911', unified: '911' },
  { code: 'CA', countryName: 'Canadá', police: '911', ambulance: '911', fire: '911', unified: '911' },
  { code: 'AR', countryName: 'Argentina', police: '911', ambulance: '107', fire: '100', note: 'Emergência geral 911' },
  { code: 'UY', countryName: 'Uruguai', police: '911', ambulance: '105', fire: '104' },
  { code: 'CL', countryName: 'Chile', police: '133', ambulance: '131', fire: '132' },
  { code: 'CO', countryName: 'Colômbia', police: '123', ambulance: '125', fire: '119', unified: '123' },
  { code: 'MX', countryName: 'México', police: '911', ambulance: '911', fire: '911', unified: '911' },
  { code: 'PE', countryName: 'Peru', police: '105', ambulance: '106', fire: '116' },
  { code: 'PY', countryName: 'Paraguai', police: '911', ambulance: '141', fire: '132' },
  { code: 'BO', countryName: 'Bolívia', police: '110', ambulance: '118', fire: '119' },
  { code: 'EC', countryName: 'Equador', police: '911', ambulance: '911', fire: '911', unified: '911' },
  { code: 'ES', countryName: 'Espanha', police: '091', ambulance: '061', fire: '080', unified: '112', note: 'Emergência geral 112' },
  { code: 'FR', countryName: 'França', police: '17', ambulance: '15', fire: '18', unified: '112', note: 'Emergência geral 112' },
  { code: 'IT', countryName: 'Itália', police: '113', ambulance: '118', fire: '115', unified: '112', note: 'Emergência geral 112' },
  { code: 'DE', countryName: 'Alemanha', police: '110', ambulance: '112', fire: '112', unified: '112' },
  { code: 'GB', countryName: 'Reino Unido', police: '999', ambulance: '999', fire: '999', unified: '112', note: '999 ou 112' },
  { code: 'IE', countryName: 'Irlanda', police: '112', ambulance: '112', fire: '112', unified: '112', note: '999 ou 112' },
  { code: 'NL', countryName: 'Países Baixos', police: '112', ambulance: '112', fire: '112', unified: '112' },
  { code: 'CH', countryName: 'Suíça', police: '117', ambulance: '144', fire: '118', unified: '112' },
  { code: 'JP', countryName: 'Japão', police: '110', ambulance: '119', fire: '119' },
  { code: 'CN', countryName: 'China', police: '110', ambulance: '120', fire: '119' },
  { code: 'KR', countryName: 'Coreia do Sul', police: '112', ambulance: '119', fire: '119' },
  { code: 'AU', countryName: 'Austrália', police: '000', ambulance: '000', fire: '000', unified: '000' },
  { code: 'NZ', countryName: 'Nova Zelândia', police: '111', ambulance: '111', fire: '111', unified: '111' },
  { code: 'IN', countryName: 'Índia', police: '112', ambulance: '108', fire: '101', unified: '112' },
  { code: 'ZA', countryName: 'África do Sul', police: '10111', ambulance: '10177', fire: '10177', unified: '112' },
  { code: 'AO', countryName: 'Angola', police: '113', ambulance: '112', fire: '115' },
  { code: 'MZ', countryName: 'Moçambique', police: '119', ambulance: '117', fire: '198' },
  { code: 'CV', countryName: 'Cabo Verde', police: '132', ambulance: '130', fire: '131' },
  { code: 'INTL', countryName: 'Padrão Internacional', police: '112', ambulance: '112', fire: '112', unified: '112', note: 'Padrão GSM mundial de emergência' },
];

export function getEmergencyNumbersForCountry(countryCode?: string | null): CountryEmergencyNumbers {
  const normalized = (countryCode || '').trim().toUpperCase();
  if (normalized) {
    const match = EMERGENCY_COUNTRIES.find((c) => c.code === normalized);
    if (match) return match;
  }
  return EMERGENCY_COUNTRIES[EMERGENCY_COUNTRIES.length - 1];
}

export const HOLIDAY_COUNTRIES: Array<{ code: string; name: string }> = [
  { code: 'BR', name: 'Brasil' },
  { code: 'PT', name: 'Portugal' },
  { code: 'US', name: 'Estados Unidos' },
  { code: 'CA', name: 'Canadá' },
  { code: 'AR', name: 'Argentina' },
  { code: 'UY', name: 'Uruguai' },
  { code: 'CL', name: 'Chile' },
  { code: 'CO', name: 'Colômbia' },
  { code: 'MX', name: 'México' },
  { code: 'PE', name: 'Peru' },
  { code: 'PY', name: 'Paraguai' },
  { code: 'ES', name: 'Espanha' },
  { code: 'FR', name: 'França' },
  { code: 'IT', name: 'Itália' },
  { code: 'DE', name: 'Alemanha' },
  { code: 'GB', name: 'Reino Unido' },
  { code: 'IE', name: 'Irlanda' },
  { code: 'NL', name: 'Países Baixos' },
  { code: 'CH', name: 'Suíça' },
  { code: 'JP', name: 'Japão' },
  { code: 'CN', name: 'China' },
  { code: 'KR', name: 'Coreia do Sul' },
  { code: 'AU', name: 'Austrália' },
  { code: 'NZ', name: 'Nova Zelândia' },
  { code: 'ZA', name: 'África do Sul' },
];
