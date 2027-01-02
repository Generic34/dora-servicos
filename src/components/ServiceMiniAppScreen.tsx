import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  Crosshair,
  ExternalLink,
  Globe,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  EMERGENCY_COUNTRIES,
  getEmergencyNumbersForCountry,
  getServiceDefinition,
  ServiceMiniAppId,
  ServiceSubFilter,
} from '../data/servicesCatalog';
import {
  fetchLocalServicePlaces,
  fetchOsrmRoute,
  formatDistanceCompact,
  haversineDistanceMeters,
  isAbortLikeError,
  loadSavedServiceLocation,
  LocalServicePlace,
  OsrmRouteResult,
  OsrmTravelMode,
  PhotonSearchCandidate,
  requestBrowserGps,
  reverseGeocodeLocation,
  sanitizePhoneForTel,
  saveServiceLocation,
  searchGlobalPlacesPhoton,
  ServiceGeoLocation,
} from '../services/localServicesApi';
import { useI18n } from '../i18n/I18nContext';
import { ServiceGlyph } from './ServiceGlyph';
import { LeafletActiveRoute, ServicesLeafletMap } from './ServicesLeafletMap';
import { ServiceBannerStrip } from './ServiceBannerStrip';
import {
  MapRoutesComposer,
  MapRouteSummaryBar,
  RouteEndpoint,
} from './MapRoutesPanel';
import {
  CurrencyConverterPanel,
  GlobalWeatherPanel,
  PublicHolidaysPanel,
} from './ServiceSpecializedViews';
import {
  buildOsmContributeUrl,
  SavedPlace,
  SavedPlaceStatus,
  useSavedPlaces,
} from '../services/savedPlacesService';
import { SavedPlacesPanel } from './SavedPlacesPanel';
import { openExternalUrl } from '../utils/doraBridge';
import { useModalBackHandler } from '../utils/backHistory';

export interface InitialRouteDestination {
  name: string;
  lat: number;
  lng: number;
  address?: string;
}

interface ServiceMiniAppScreenProps {
  serviceId: ServiceMiniAppId;
  appMode: boolean;
  initialRouteDestination?: InitialRouteDestination;
  onOpenMapRoute?: (destination: InitialRouteDestination) => void;
  onClose: () => void;
}

const DEFAULT_FALLBACK_LOCATION: ServiceGeoLocation = {
  lat: -23.5505,
  lng: -46.6333,
  city: 'São Paulo',
  region: 'SP',
  country: 'Brasil',
  countryCode: 'BR',
  source: 'saved',
};

const CARD_ACTION_BTN_CLASS =
  'min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.8125rem] font-medium inline-flex items-center gap-1.5 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 active:scale-[0.98] transition-colors';

function ServicePlaceCard({
  place,
  savedPlace,
  onShowOnMap,
  onOpenRoute,
  onToggleSave,
  onSaveNote,
}: {
  place: LocalServicePlace;
  savedPlace?: SavedPlace;
  onShowOnMap: (place: LocalServicePlace) => void;
  onOpenRoute: (place: LocalServicePlace) => void;
  onToggleSave: (place: LocalServicePlace, status: SavedPlaceStatus) => void;
  onSaveNote: (place: LocalServicePlace, note: string) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(savedPlace?.note || '');
  const showImage = Boolean(place.imageUrl && !imgFailed);
  const distText = formatDistanceCompact(place.distanceMeters);
  const telDigits = place.phone ? sanitizePhoneForTel(place.phone) : '';
  const hasLine3 = Boolean(place.openingHours || place.phone);
  const isFavorite = savedPlace?.status === 'favorite';
  const isVisited = savedPlace?.status === 'visited';

  return (
    <article className="bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#24303C] rounded-2xl overflow-hidden shadow-2xs transition-colors">
      <div className="p-3.5 flex items-start gap-3">
        {showImage && (
          <img
            src={place.imageUrl}
            alt={place.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-20 h-20 rounded-xl object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
          />
        )}

        <div className="flex-1 min-w-0 space-y-1">
          {/* Line 1: Place name (16.5px regular/medium) + distance right */}
          <div className="flex items-start justify-between gap-2.5">
            <h3 className="text-[16.5px] font-medium text-[#0F172A] dark:text-white leading-snug break-words">
              {place.name}
            </h3>
            {distText && (
              <span className="text-[0.8125rem] font-normal text-[#475569] dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                {distText}
              </span>
            )}
          </div>

          {/* Line 2: Category + address in smaller neutral text */}
          <p className="text-[0.8125rem] text-[#64748B] dark:text-slate-400 leading-snug break-words">
            <span>
              {place.categoryLabel}
              {place.source === 'wikipedia' ? ' · Wikipédia' : ''}
            </span>
            {place.address ? <span>{` · ${place.address}`}</span> : null}
          </p>

          {place.summary && (
            <p className="text-[0.8125rem] text-[#334155] dark:text-slate-300 leading-relaxed line-clamp-3">
              {place.summary}
            </p>
          )}

          {/* Line 3 (optional): Opening hours / phone in discreet text */}
          {hasLine3 && (
            <p className="text-[0.75rem] text-[#64748B] dark:text-slate-400 flex items-center flex-wrap gap-x-3 gap-y-1 leading-snug">
              {place.openingHours && (
                <span className="inline-flex items-center gap-1 break-words">
                  <Clock className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span>{place.openingHours}</span>
                </span>
              )}
              {place.phone && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Phone className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span>{place.phone}</span>
                </span>
              )}
            </p>
          )}

          {/* Personal Note Preview / Inline Editor */}
          {editingNote ? (
            <div className="pt-1">
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#24303C] p-2 space-y-2">
                <input
                  type="text"
                  value={noteDraft}
                  maxLength={180}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Anotação pessoal curta..."
                  autoFocus
                  className="w-full h-8 px-2.5 rounded-lg bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.8125rem] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#16794A]/40"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingNote(false)}
                    className="px-2 py-1 rounded-lg text-[0.75rem] font-medium text-[#475569] dark:text-slate-400"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveNote(place, noteDraft);
                      setEditingNote(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#16794A] text-white text-[0.75rem] font-semibold"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </div>
          ) : (
            savedPlace?.note && (
              <p className="text-[0.75rem] text-[#334155] dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#10171E] border border-slate-200/80 dark:border-slate-800 rounded-lg px-2.5 py-1 leading-snug break-words">
                {savedPlace.note}
              </p>
            )
          )}

          {/* Standardized discreet action buttons */}
          <div className="pt-2 flex items-center flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onOpenRoute(place)}
              className={CARD_ACTION_BTN_CLASS}
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rota</span>
            </button>

            <button
              type="button"
              onClick={() => onShowOnMap(place)}
              className={CARD_ACTION_BTN_CLASS}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mapa</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(place, 'favorite')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[0.8125rem] font-medium inline-flex items-center gap-1.5 active:scale-[0.98] transition-colors border ${
                isFavorite
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/70 text-amber-800 dark:text-amber-200'
                  : 'bg-[#F1F5F9] dark:bg-[#1E293B] border-transparent text-[#1E293B] dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-400 text-amber-500' : ''}`}
                aria-hidden="true"
              />
              <span>Favorito</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(place, 'visited')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[0.8125rem] font-medium inline-flex items-center gap-1.5 active:scale-[0.98] transition-colors border ${
                isVisited
                  ? 'bg-[#EBF7F1] dark:bg-[#16794A]/25 border-[#16794A]/50 text-[#115E39] dark:text-[#86EFAC]'
                  : 'bg-[#F1F5F9] dark:bg-[#1E293B] border-transparent text-[#1E293B] dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
              }`}
            >
              <Check className="w-3.5 h-3.5" strokeWidth={isVisited ? 2.6 : 2} aria-hidden="true" />
              <span>Já fui</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNoteDraft(savedPlace?.note || '');
                setEditingNote((v) => !v);
              }}
              className={CARD_ACTION_BTN_CLASS}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savedPlace?.note ? 'Nota' : 'Anotar'}</span>
            </button>

            {telDigits && (
              <button
                type="button"
                onClick={() => openExternalUrl(`tel:${telDigits}`)}
                className={CARD_ACTION_BTN_CLASS}
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ligar</span>
              </button>
            )}

            {place.website && (
              <button
                type="button"
                onClick={() => openExternalUrl(place.website!)}
                className={CARD_ACTION_BTN_CLASS}
              >
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Site</span>
              </button>
            )}

            {place.wikiUrl && (
              <button
                type="button"
                onClick={() => openExternalUrl(place.wikiUrl!)}
                className={CARD_ACTION_BTN_CLASS}
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ler</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openExternalUrl(buildOsmContributeUrl(place.lat, place.lng))}
              title="Contribuir no OpenStreetMap"
              className={CARD_ACTION_BTN_CLASS}
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contribuir no OSM</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ServiceMiniAppScreen({
  serviceId,
  appMode,
  initialRouteDestination,
  onOpenMapRoute,
  onClose,
}: ServiceMiniAppScreenProps) {
  const { lang } = useI18n();
  const service = useMemo(() => getServiceDefinition(serviceId), [serviceId]);
  const needsLocation = service.kind !== 'currency';

  const [activeSubFilterId, setActiveSubFilterId] = useState<string>(
    () => service.subFilters[0]?.id || 'todos'
  );
  const [viewMode, setViewMode] = useState<'list' | 'map' | 'saved'>(service.defaultView);
  const [specializedRefreshToken, setSpecializedRefreshToken] = useState(0);
  const [specializedLoading, setSpecializedLoading] = useState(false);

  // Saved Places ("Favoritos" & "Já fui") + JSON backup
  const {
    places: savedPlaces,
    togglePlaceStatus: toggleSavedPlaceStatus,
    savePlaceNote: persistSavedPlaceNote,
    removePlace: removeSavedPlaceItem,
    downloadBackup: downloadSavedPlacesBackupFile,
    importBackupJson: importSavedPlacesBackupJson,
  } = useSavedPlaces();

  const savedPlacesById = useMemo(() => {
    const map: Record<string, SavedPlace> = {};
    for (const item of savedPlaces) {
      map[item.id] = item;
    }
    return map;
  }, [savedPlaces]);

  const [focusedSavedPin, setFocusedSavedPin] = useState<LocalServicePlace | null>(null);
  const [noteModalPlace, setNoteModalPlace] = useState<LocalServicePlace | null>(null);
  const [noteModalDraft, setNoteModalDraft] = useState('');

  // Reset subfilter & default view when switching serviceId
  useEffect(() => {
    setActiveSubFilterId(service.subFilters[0]?.id || 'todos');
    setViewMode(service.defaultView);
    setSelectedPlaceId(null);
    setFocusedSavedPin(null);
    setMapSearchQuery('');
    setMapSearchResults([]);
    setMapSearchError(null);
    setSpecializedRefreshToken(0);
  }, [service]);

  const activeSubFilter = useMemo(
    () => service.subFilters.find((f) => f.id === activeSubFilterId) || service.subFilters[0],
    [service, activeSubFilterId]
  );

  // Location State (GPS + manual Photon/Nominatim picker)
  const [location, setLocation] = useState<ServiceGeoLocation | null>(() =>
    loadSavedServiceLocation()
  );
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsWarning, setGpsWarning] = useState<string | null>(null);

  // Manual City Modal
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityCandidates, setCityCandidates] = useState<PhotonSearchCandidate[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [citySearchError, setCitySearchError] = useState<string | null>(null);

  useModalBackHandler(Boolean(noteModalPlace), () => setNoteModalPlace(null));
  useModalBackHandler(cityPickerOpen, () => setCityPickerOpen(false));

  // Emergency Country Override (auto-synced to detected GPS countryCode, works offline!)
  const [emergencyCountryCode, setEmergencyCountryCode] = useState<string>(
    () => loadSavedServiceLocation()?.countryCode || 'BR'
  );
  const [manualEmergencyCountry, setManualEmergencyCountry] = useState(false);

  useEffect(() => {
    if (!manualEmergencyCountry && location?.countryCode) {
      setEmergencyCountryCode(location.countryCode);
    }
  }, [location?.countryCode, manualEmergencyCountry]);

  const emergencyInfo = useMemo(
    () => getEmergencyNumbersForCountry(emergencyCountryCode),
    [emergencyCountryCode]
  );

  // Places State (for kind === 'places')
  const [places, setPlaces] = useState<LocalServicePlace[]>([]);
  const [radiusMeters, setRadiusMeters] = useState<number>(2000);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const placesAbortRef = useRef<AbortController | null>(null);

  // Mapas Global Search (Photon + Nominatim fallback)
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSearchResults, setMapSearchResults] = useState<PhotonSearchCandidate[]>([]);
  const [searchingMap, setSearchingMap] = useState(false);
  const [mapSearchError, setMapSearchError] = useState<string | null>(null);
  const [mapCustomPin, setMapCustomPin] = useState<LocalServicePlace | null>(null);

  // Mapas OSRM FOSSGIS Routes State
  const [routesPanelOpen, setRoutesPanelOpen] = useState<boolean>(
    () => serviceId === 'mapas' && Boolean(initialRouteDestination)
  );
  const [routeOrigin, setRouteOrigin] = useState<RouteEndpoint | null>(() => {
    const saved = loadSavedServiceLocation();
    return saved
      ? {
          label: 'Minha localização',
          lat: saved.lat,
          lng: saved.lng,
          isCurrentLocation: true,
        }
      : null;
  });
  const [routeDestination, setRouteDestination] = useState<RouteEndpoint | null>(() =>
    initialRouteDestination
      ? {
          label: initialRouteDestination.name,
          lat: initialRouteDestination.lat,
          lng: initialRouteDestination.lng,
          isCurrentLocation: false,
        }
      : null
  );
  const [routeMode, setRouteMode] = useState<OsrmTravelMode>('driving');
  const [osrmRoute, setOsrmRoute] = useState<OsrmRouteResult | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeRetryToken, setRouteRetryToken] = useState(0);
  const routeAbortRef = useRef<AbortController | null>(null);

  // Sync initialRouteDestination when navigating into Mapas from any card
  useEffect(() => {
    if (service.id === 'mapas' && initialRouteDestination) {
      setRoutesPanelOpen(true);
      setViewMode('map');
      setRouteDestination({
        label: initialRouteDestination.name,
        lat: initialRouteDestination.lat,
        lng: initialRouteDestination.lng,
        isCurrentLocation: false,
      });
    } else if (service.id !== 'mapas') {
      setRoutesPanelOpen(false);
      setOsrmRoute(null);
      setRouteError(null);
    }
  }, [service.id, initialRouteDestination]);

  // Keep origin synced to current GPS/detected location unless user manually picked another origin
  useEffect(() => {
    if (!location) return;
    setRouteOrigin((prev) => {
      if (!prev || prev.isCurrentLocation) {
        return {
          label: 'Minha localização',
          lat: location.lat,
          lng: location.lng,
          isCurrentLocation: true,
        };
      }
      return prev;
    });
  }, [location]);

  // Fetch OSRM FOSSGIS route automatically when origin & destination are both set in Mapas
  useEffect(() => {
    if (service.id !== 'mapas' || !routeOrigin || !routeDestination) {
      routeAbortRef.current?.abort();
      setOsrmRoute(null);
      setRouteError(null);
      setLoadingRoute(false);
      return;
    }

    routeAbortRef.current?.abort();
    const controller = new AbortController();
    routeAbortRef.current = controller;

    setLoadingRoute(true);
    setRouteError(null);

    fetchOsrmRoute({
      origin: { lat: routeOrigin.lat, lng: routeOrigin.lng },
      destination: { lat: routeDestination.lat, lng: routeDestination.lng },
      mode: routeMode,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        setOsrmRoute(res);
      })
      .catch((err) => {
        if (isAbortLikeError(err, controller.signal)) return;
        setOsrmRoute(null);
        setRouteError(
          err instanceof Error ? err.message : 'Não foi possível traçar a rota.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingRoute(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [service.id, routeOrigin, routeDestination, routeMode, routeRetryToken]);

  const handleOpenRouteForPlace = useCallback(
    (place: LocalServicePlace) => {
      if (service.id === 'mapas') {
        setRoutesPanelOpen(true);
        setViewMode('map');
        setSelectedPlaceId(null);
        if (location && (!routeOrigin || routeOrigin.isCurrentLocation)) {
          setRouteOrigin({
            label: 'Minha localização',
            lat: location.lat,
            lng: location.lng,
            isCurrentLocation: true,
          });
        }
        setRouteDestination({
          label: place.name,
          lat: place.lat,
          lng: place.lng,
          isCurrentLocation: false,
        });
        return;
      }

      if (onOpenMapRoute) {
        onOpenMapRoute({
          name: place.name,
          lat: place.lat,
          lng: place.lng,
          address: place.address,
        });
      }
    },
    [service.id, location, routeOrigin, onOpenMapRoute]
  );

  const activeLeafletRoute = useMemo<LeafletActiveRoute | null>(() => {
    if (service.id !== 'mapas' || !osrmRoute || !routeOrigin || !routeDestination) {
      return null;
    }
    return {
      coordinates: osrmRoute.coordinates,
      origin: {
        lat: routeOrigin.lat,
        lng: routeOrigin.lng,
        label: routeOrigin.label,
      },
      destination: {
        lat: routeDestination.lat,
        lng: routeDestination.lng,
        label: routeDestination.label,
      },
    };
  }, [service.id, osrmRoute, routeOrigin, routeDestination]);

  // Detect GPS on demand when entering a location-based mini-app
  const detectCurrentGpsLocation = useCallback(async () => {
    setDetectingGps(true);
    setGpsWarning(null);
    try {
      const coords = await requestBrowserGps(8500);
      const rev = await reverseGeocodeLocation(coords.lat, coords.lng);
      const nextLoc: ServiceGeoLocation = { ...rev, source: 'gps' };
      setLocation(nextLoc);
      saveServiceLocation(nextLoc);
      setGpsWarning(null);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível detectar o GPS. Escolha uma cidade manualmente.';
      setGpsWarning(msg);
      setLocation((prev) => prev || DEFAULT_FALLBACK_LOCATION);
    } finally {
      setDetectingGps(false);
    }
  }, []);

  useEffect(() => {
    if (!needsLocation) return;
    void detectCurrentGpsLocation();
  }, [detectCurrentGpsLocation, needsLocation]);

  // On-demand fetch of places whenever location or activeSubFilter changes (only for kind === 'places')
  const loadPlaces = useCallback(
    async (forceRefresh = false) => {
      if (service.kind !== 'places' || !location || !activeSubFilter) return;

      if (placesAbortRef.current) {
        placesAbortRef.current.abort();
      }
      const controller = new AbortController();
      placesAbortRef.current = controller;

      setLoadingPlaces(true);
      setPlacesError(null);

      try {
        const result = await fetchLocalServicePlaces({
          serviceId: service.id,
          subFilter: activeSubFilter,
          lat: location.lat,
          lng: location.lng,
          appLanguage: lang,
          forceRefresh,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setPlaces(result.places);
        setRadiusMeters(result.radiusMeters);
      } catch (err) {
        if (isAbortLikeError(err, controller.signal)) {
          return;
        }
        setPlacesError(
          err instanceof Error ? err.message : 'Overpass falhou: Erro de rede/CORS'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingPlaces(false);
        }
      }
    },
    [location, activeSubFilter, service.id, service.kind, lang]
  );

  useEffect(() => {
    if (service.kind !== 'places' || !location) return;
    void loadPlaces(false);
    return () => {
      placesAbortRef.current?.abort();
    };
  }, [loadPlaces, location, service.kind]);

  // Debounced Photon search (limit: 5) for City Picker modal
  useEffect(() => {
    if (!cityPickerOpen) return;
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      setCityCandidates([]);
      setCitySearchError(null);
      setSearchingCity(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingCity(true);
      setCitySearchError(null);
      try {
        const found = await searchGlobalPlacesPhoton(trimmed, {
          limit: 5,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setCityCandidates(found);
        }
      } catch (err) {
        if (isAbortLikeError(err, controller.signal)) {
          return;
        }
        setCityCandidates([]);
        setCitySearchError(
          err instanceof Error ? err.message : 'Busca de local falhou: Erro de rede/CORS'
        );
      } finally {
        if (!controller.signal.aborted) {
          setSearchingCity(false);
        }
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityPickerOpen, cityQuery]);

  // Global Photon search inside "Mapas" mini-app (limit: 5)
  const handleMapGlobalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = mapSearchQuery.trim();
    if (q.length < 2) {
      setMapSearchResults([]);
      setMapSearchError(null);
      return;
    }
    setSearchingMap(true);
    setMapSearchError(null);
    try {
      const results = await searchGlobalPlacesPhoton(q, {
        biasLat: location?.lat,
        biasLng: location?.lng,
        limit: 5,
      });
      setMapSearchResults(results);
      if (results.length === 0) {
        setMapSearchError(`Nenhum endereço encontrado para "${q}".`);
      }
    } catch (err) {
      setMapSearchResults([]);
      setMapSearchError(
        err instanceof Error ? err.message : 'Busca de local falhou: Erro de rede/CORS'
      );
    } finally {
      setSearchingMap(false);
    }
  };

  const handleSelectPhotonPlaceOnMap = (candidate: PhotonSearchCandidate) => {
    const nextLoc: ServiceGeoLocation = {
      lat: candidate.lat,
      lng: candidate.lng,
      city: candidate.city || candidate.name,
      region: candidate.region,
      country: candidate.country,
      countryCode: candidate.countryCode,
      source: 'manual',
    };
    const pinned: LocalServicePlace = {
      id: candidate.id,
      name: candidate.name,
      categoryLabel: candidate.categoryLabel,
      lat: candidate.lat,
      lng: candidate.lng,
      distanceMeters: location
        ? haversineDistanceMeters(location.lat, location.lng, candidate.lat, candidate.lng)
        : 0,
      address: candidate.subtitle || undefined,
      source: 'photon',
    };
    setMapCustomPin(pinned);
    setSelectedPlaceId(pinned.id);
    setMapSearchResults([]);
    setMapSearchError(null);
    setLocation(nextLoc);
    saveServiceLocation(nextLoc);
    setViewMode('map');
  };

  const handleChooseManualCity = (candidate: PhotonSearchCandidate) => {
    const nextLoc: ServiceGeoLocation = {
      lat: candidate.lat,
      lng: candidate.lng,
      city: candidate.city || candidate.name,
      region: candidate.region,
      country: candidate.country,
      countryCode: candidate.countryCode,
      source: 'manual',
    };
    setLocation(nextLoc);
    saveServiceLocation(nextLoc);
    setGpsWarning(null);
    setCityPickerOpen(false);
    setCityQuery('');
    setCityCandidates([]);
    setCitySearchError(null);
    setSelectedPlaceId(null);
  };

  const handleHeaderRefresh = () => {
    if (service.kind === 'places') {
      void loadPlaces(true);
    } else {
      setSpecializedRefreshToken((prev) => prev + 1);
    }
  };

  const isHeaderRefreshing = service.kind === 'places' ? loadingPlaces : specializedLoading;

  const displayedPlaces = useMemo(() => {
    const extras: LocalServicePlace[] = [];
    if (service.id === 'mapas' && mapCustomPin) {
      extras.push(mapCustomPin);
    }
    if (focusedSavedPin && !extras.some((p) => p.id === focusedSavedPin.id)) {
      extras.push(focusedSavedPin);
    }
    if (extras.length === 0) return places;
    const extraIds = new Set(extras.map((p) => p.id));
    return [...extras, ...places.filter((p) => !extraIds.has(p.id))];
  }, [service.id, mapCustomPin, focusedSavedPin, places]);

  const handleToggleLocalPlaceSaved = useCallback(
    (place: LocalServicePlace, status: SavedPlaceStatus) => {
      toggleSavedPlaceStatus(
        {
          id: place.id,
          name: place.name,
          category: place.categoryLabel || service.name,
          lat: place.lat,
          lon: place.lng,
          address: place.address || '',
        },
        status
      );
    },
    [service.name, toggleSavedPlaceStatus]
  );

  const handleSaveLocalPlaceNote = useCallback(
    (place: LocalServicePlace, note: string) => {
      persistSavedPlaceNote(
        {
          id: place.id,
          name: place.name,
          category: place.categoryLabel || service.name,
          lat: place.lat,
          lon: place.lng,
          address: place.address || '',
        },
        note
      );
    },
    [service.name, persistSavedPlaceNote]
  );

  const savedPlaceToLocalPlace = useCallback(
    (saved: SavedPlace): LocalServicePlace => ({
      id: saved.id,
      name: saved.name,
      categoryLabel: saved.category || 'Local salvo',
      lat: saved.lat,
      lng: saved.lon,
      distanceMeters: location
        ? haversineDistanceMeters(location.lat, location.lng, saved.lat, saved.lon)
        : 0,
      address: saved.address || undefined,
      source: 'osm',
    }),
    [location]
  );

  const handleCenterSavedPlaceOnMap = useCallback(
    (saved: SavedPlace) => {
      const asLocal = savedPlaceToLocalPlace(saved);
      setFocusedSavedPin(asLocal);
      setSelectedPlaceId(asLocal.id);
      setViewMode('map');
    },
    [savedPlaceToLocalPlace]
  );

  const handleRouteToSavedPlace = useCallback(
    (saved: SavedPlace) => {
      const asLocal = savedPlaceToLocalPlace(saved);
      setFocusedSavedPin(asLocal);
      handleOpenRouteForPlace(asLocal);
    },
    [savedPlaceToLocalPlace, handleOpenRouteForPlace]
  );

  const locationLabel = location
    ? [location.city, location.country || location.region].filter(Boolean).join(', ')
    : detectingGps
    ? 'Detectando cidade...'
    : 'Definir localização';

  const paletteStyle = {
    '--svc-light': service.palette.light,
    '--svc-soft': service.palette.soft,
    '--svc-main': service.palette.main,
    '--svc-dark': service.palette.dark,
  } as React.CSSProperties;

  const containerClass = appMode ? 'w-full' : 'w-full max-w-5xl mx-auto';

  return (
    <div
      style={paletteStyle}
      className="flex-1 flex flex-col min-h-0 bg-[var(--svc-light)] dark:bg-[#0C1116] relative"
    >
      {/* Clean Navigation Top Bar: Back to Serviços grid + context label */}
      <div className="shrink-0 bg-white dark:bg-[#10171E] border-b border-[#CBD5E1] dark:border-[#24303C]">
        <div className={`${containerClass} px-3 sm:px-5 py-2 flex items-center justify-between gap-2`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Voltar para Serviços"
            className="min-h-[38px] pr-3 pl-2 py-1.5 rounded-full hover:bg-[#F1F5F9] dark:hover:bg-[#1B2530] text-[#0F172A] dark:text-white text-[0.875rem] font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Serviços</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: service.palette.main }}
              aria-hidden="true"
            />
            <span className="font-display font-bold text-[0.8125rem] text-[#334155] dark:text-slate-300 truncate">
              Dora Serviços
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Themed Colored Header using exact 4-color tonal scale */}
        <section
          className="shrink-0 text-white shadow-xs relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${service.palette.main} 0%, ${service.palette.dark} 100%)`,
          }}
        >
          {/* Subtle top tonal highlight bar */}
          <div
            className="absolute inset-x-0 top-0 h-[3px]"
            style={{ backgroundColor: service.palette.soft }}
            aria-hidden="true"
          />

          <div className={`${containerClass} px-4 sm:px-5 pt-3.5 pb-4`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs border border-white/25"
                  style={{
                    backgroundColor: service.iconBgHex,
                    color: service.iconFgHex,
                  }}
                >
                  <ServiceGlyph
                    icon={service.icon}
                    className="w-6 h-6"
                    strokeWidth={2.1}
                    style={{ color: service.iconFgHex }}
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display font-extrabold text-[1.1875rem] leading-tight truncate">
                    {service.name}
                  </h1>
                  <p className="text-[0.8125rem] text-white/90 leading-snug line-clamp-1 mt-0.5">
                    {service.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleHeaderRefresh}
                disabled={isHeaderRefreshing || (needsLocation && !location && service.kind !== 'holidays')}
                aria-label="Atualizar resultados"
                className="w-10 h-10 rounded-full bg-white/18 hover:bg-white/28 text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isHeaderRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Current Detected City/Country + Change City trigger (shown for location-based services) */}
            {needsLocation && (
              <div className="mt-3 flex items-center justify-between gap-2 bg-black/22 backdrop-blur-xs rounded-xl px-3 py-2 border border-white/15">
                <div className="flex items-center gap-2 min-w-0">
                  {detectingGps ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-white" aria-hidden="true" />
                  ) : (
                    <MapPin
                      className="w-4 h-4 shrink-0"
                      style={{ color: service.palette.soft }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-[0.8125rem] font-semibold text-white truncate">
                    {locationLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCityPickerOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-white/22 hover:bg-white/30 text-white text-[0.75rem] font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  Trocar cidade
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Specialized Mini-App Bodies: Clima Global / Câmbio / Feriados Locais */}
        {service.kind === 'weather' ? (
          <div className={`flex-1 flex flex-col min-h-0 ${containerClass}`}>
            <GlobalWeatherPanel
              service={service}
              location={location}
              gpsWarning={gpsWarning}
              onOpenCityPicker={() => setCityPickerOpen(true)}
              refreshToken={specializedRefreshToken}
              onLoadingChange={setSpecializedLoading}
            />
          </div>
        ) : service.kind === 'currency' ? (
          <div className={`flex-1 flex flex-col min-h-0 ${containerClass}`}>
            <CurrencyConverterPanel
              service={service}
              refreshToken={specializedRefreshToken}
              onLoadingChange={setSpecializedLoading}
            />
          </div>
        ) : service.kind === 'holidays' ? (
          <div className={`flex-1 flex flex-col min-h-0 ${containerClass}`}>
            <PublicHolidaysPanel
              service={service}
              detectedCountryCode={location?.countryCode}
              gpsWarning={gpsWarning}
              onOpenCityPicker={() => setCityPickerOpen(true)}
              refreshToken={specializedRefreshToken}
              onLoadingChange={setSpecializedLoading}
            />
          </div>
        ) : (
          /* Standard Places + Map Mini-App Body (9 OSM/Wikipedia Services including Utilidades de Rua) */
          <>
            {/* Subfilters + View Toggle Bar */}
            <div className="shrink-0 bg-white dark:bg-[#151E27] border-b border-[#CBD5E1] dark:border-[#24303C]">
              <div className={`${containerClass} px-3.5 sm:px-5 py-2.5 space-y-2.5`}>
              {/* Mapas Global Photon Search Bar + Routes Toggle / Panel */}
              {service.id === 'mapas' && (
                <div className="relative space-y-2">
                  <form onSubmit={handleMapGlobalSearch} className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={mapSearchQuery}
                        onChange={(e) => setMapSearchQuery(e.target.value)}
                        placeholder="Buscar endereço, rua ou lugar..."
                        className="w-full h-10 pl-9 pr-3 rounded-full bg-[#EEF3F8] dark:bg-[#1E252B] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.875rem] text-[#0F172A] dark:text-white placeholder:text-[#475569] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/40"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searchingMap}
                      className="h-10 px-3.5 rounded-full text-white text-[0.8125rem] font-semibold shrink-0 disabled:opacity-50"
                      style={{ backgroundColor: service.palette.main }}
                    >
                      {searchingMap ? '...' : 'Buscar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRoutesPanelOpen((prev) => !prev);
                        setViewMode('map');
                      }}
                      className={`h-10 px-3 rounded-full text-[0.8125rem] font-semibold inline-flex items-center gap-1.5 shrink-0 border transition-colors ${
                        routesPanelOpen
                          ? 'bg-[#1A73E8] text-white border-[#1A73E8]'
                          : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 border-[#CBD5E1] dark:border-[#2C3A47]'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rotas</span>
                    </button>
                  </form>

                  {mapSearchError && (
                    <p className="text-[0.75rem] font-medium text-rose-700 dark:text-rose-300 px-1">
                      {mapSearchError}
                    </p>
                  )}

                  {mapSearchResults.length > 0 && (
                    <div className="rounded-xl bg-white dark:bg-[#10171E] border border-[#B6C4D4] dark:border-[#24303C] shadow-md max-h-52 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
                      {mapSearchResults.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => handleSelectPhotonPlaceOnMap(cand)}
                          className="w-full px-3 py-2.5 text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1B2530] flex items-start gap-2.5"
                        >
                          <MapPin
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: service.palette.main }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[0.875rem] font-medium text-[#0F172A] dark:text-white truncate">
                              {cand.name}
                            </p>
                            {cand.subtitle && (
                              <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                                {cand.subtitle}
                              </p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {routesPanelOpen && (
                    <MapRoutesComposer
                      currentLocation={location}
                      origin={routeOrigin}
                      destination={routeDestination}
                      travelMode={routeMode}
                      loadingRoute={loadingRoute}
                      onChangeOrigin={setRouteOrigin}
                      onChangeDestination={setRouteDestination}
                      onChangeTravelMode={setRouteMode}
                      onUseCurrentLocationAsOrigin={() => {
                        if (!location) return;
                        setRouteOrigin({
                          label: 'Minha localização',
                          lat: location.lat,
                          lng: location.lng,
                          isCurrentLocation: true,
                        });
                      }}
                      onSwapEndpoints={() => {
                        const prevOrig = routeOrigin;
                        const prevDest = routeDestination;
                        setRouteOrigin(
                          prevDest ? { ...prevDest, isCurrentLocation: false } : null
                        );
                        setRouteDestination(
                          prevOrig ? { ...prevOrig, isCurrentLocation: false } : null
                        );
                      }}
                      onClosePanel={() => setRoutesPanelOpen(false)}
                    />
                  )}
                </div>
              )}

              {/* Circular Subfilters Row (hidden while Routes composer is expanded in Mapas to keep map spacious) */}
              {service.subFilters.length > 0 && activeSubFilter && !(service.id === 'mapas' && routesPanelOpen) && (
                <div className="flex items-start gap-3 overflow-x-auto scrollbar-none py-0.5">
                  {service.subFilters.map((sf) => {
                    const isSelected = sf.id === activeSubFilter.id;
                    return (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() => {
                          setActiveSubFilterId(sf.id);
                          setSelectedPlaceId(null);
                        }}
                        className="flex flex-col items-center gap-1 min-w-[66px] shrink-0 group focus-visible:outline-none"
                      >
                        <span
                          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all border ${
                            isSelected
                              ? 'text-white shadow-xs scale-[1.03]'
                              : 'bg-[#F1F5F9] dark:bg-[#1B2530] text-[#334155] dark:text-slate-300 border-[#CBD5E1] dark:border-[#2C3A47] group-hover:border-slate-400'
                          }`}
                          style={
                            isSelected
                              ? {
                                  backgroundColor: service.palette.main,
                                  borderColor: service.palette.main,
                                }
                              : undefined
                          }
                        >
                          <ServiceGlyph icon={sf.icon} className="w-[18px] h-[18px]" />
                        </span>
                        <span
                          className={`text-[0.75rem] leading-tight whitespace-nowrap ${
                            isSelected
                              ? 'font-bold text-[var(--svc-dark)] dark:text-white'
                              : 'font-medium text-[#334155] dark:text-slate-400'
                          }`}
                        >
                          {sf.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Lista / Mapa / Meus Locais Toggle + Radius Metadata */}
              <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                <p className="text-[0.75rem] text-[#334155] dark:text-slate-400 tabular-nums truncate">
                  {viewMode === 'saved'
                    ? `${savedPlaces.length} ${
                        savedPlaces.length === 1 ? 'local salvo' : 'locais salvos'
                      }`
                    : loadingPlaces
                    ? 'Buscando locais próximos...'
                    : `${displayedPlaces.length} ${
                        displayedPlaces.length === 1 ? 'resultado' : 'resultados'
                      } · raio ${(radiusMeters / 1000).toFixed(0)} km`}
                </p>

                <div className="inline-flex items-center p-0.5 rounded-xl bg-[#E4ECF4] dark:bg-[#0C1116] border border-[#CBD5E1] dark:border-[#24303C] shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[0.75rem] font-bold inline-flex items-center gap-1 transition-colors ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-[#1B2530] shadow-2xs'
                        : 'text-[#334155] dark:text-slate-400'
                    }`}
                    style={viewMode === 'list' ? { color: service.palette.main } : undefined}
                  >
                    <List className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[0.75rem] font-bold inline-flex items-center gap-1 transition-colors ${
                      viewMode === 'map'
                        ? 'bg-white dark:bg-[#1B2530] shadow-2xs'
                        : 'text-[#334155] dark:text-slate-400'
                    }`}
                    style={viewMode === 'map' ? { color: service.palette.main } : undefined}
                  >
                    <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mapa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('saved')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[0.75rem] font-bold inline-flex items-center gap-1 transition-colors ${
                      viewMode === 'saved'
                        ? 'bg-white dark:bg-[#1B2530] shadow-2xs'
                        : 'text-[#334155] dark:text-slate-400'
                    }`}
                    style={viewMode === 'saved' ? { color: service.palette.main } : undefined}
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Meus Locais</span>
                    {savedPlaces.length > 0 && (
                      <span className="text-[0.6875rem] opacity-80 tabular-nums">
                        ({savedPlaces.length})
                      </span>
                    )}
                  </button>
                </div>
              </div>
              </div>
            </div>

            {/* Main View Area: Meus Locais OR Interactive Leaflet Map OR List */}
            {viewMode === 'saved' ? (
              <div className={`flex-1 flex flex-col min-h-0 ${containerClass}`}>
                <SavedPlacesPanel
                  places={savedPlaces}
                  currentLocation={location}
                  accentHex={service.palette.main}
                  onCenterOnMap={handleCenterSavedPlaceOnMap}
                  onRouteToPlace={handleRouteToSavedPlace}
                  onToggleStatus={(saved, nextStatus) =>
                    toggleSavedPlaceStatus(
                      {
                        id: saved.id,
                        name: saved.name,
                        category: saved.category,
                        lat: saved.lat,
                        lon: saved.lon,
                        address: saved.address,
                        note: saved.note,
                      },
                      nextStatus
                    )
                  }
                  onSaveNote={(saved, note) =>
                    persistSavedPlaceNote(
                      {
                        id: saved.id,
                        name: saved.name,
                        category: saved.category,
                        lat: saved.lat,
                        lon: saved.lon,
                        address: saved.address,
                      },
                      note,
                      saved.status
                    )
                  }
                  onRemovePlace={removeSavedPlaceItem}
                  onExportBackup={downloadSavedPlacesBackupFile}
                  onImportBackupJson={importSavedPlacesBackupJson}
                />
              </div>
            ) : viewMode === 'map' ? (
              <div className={`flex-1 min-h-0 flex flex-col ${containerClass}`}>
                <div className="flex-1 min-h-0 flex flex-col relative">
                  {location ? (
                    <ServicesLeafletMap
                      centerLat={location.lat}
                      centerLng={location.lng}
                      places={displayedPlaces}
                      accentHex={service.palette.main}
                      selectedPlaceId={selectedPlaceId}
                      onSelectPlace={(p) => setSelectedPlaceId(p.id)}
                      onRouteToPlace={handleOpenRouteForPlace}
                      savedPlacesById={savedPlacesById}
                      onToggleSavePlace={handleToggleLocalPlaceSaved}
                      onEditPlaceNote={(target) => {
                        setNoteModalPlace(target);
                        setNoteModalDraft(savedPlacesById[target.id]?.note || '');
                      }}
                      activeRoute={activeLeafletRoute}
                      className="flex-1 w-full h-full"
                    />
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 text-[#334155] dark:text-slate-400">
                      <Loader2 className="w-6 h-6 animate-spin" style={{ color: service.palette.main }} />
                      <p className="text-[0.875rem]">Preparando mapa...</p>
                    </div>
                  )}

                  {/* Discreet OpenStreetMap Contribution Button on Map */}
                  {location && (
                    <button
                      type="button"
                      onClick={() => {
                        const sel = selectedPlaceId
                          ? displayedPlaces.find((p) => p.id === selectedPlaceId)
                          : null;
                        openExternalUrl(
                          buildOsmContributeUrl(
                            sel ? sel.lat : location.lat,
                            sel ? sel.lng : location.lng
                          )
                        );
                      }}
                      className="absolute left-3 bottom-6 z-[400] h-9 px-3 rounded-full bg-white/95 dark:bg-[#151E27]/95 border border-[#B6C4D4] dark:border-[#24303C] shadow-md text-[0.75rem] font-semibold text-[#115E39] dark:text-[#86EFAC] inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-[#1B2530] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Contribuir no OpenStreetMap</span>
                    </button>
                  )}

                  {/* Floating GPS Recenter Button on Map */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlaceId(null);
                      void detectCurrentGpsLocation();
                    }}
                    aria-label="Centralizar no meu GPS"
                    className="absolute right-3 bottom-6 z-[400] w-11 h-11 rounded-full bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] shadow-md flex items-center justify-center active:scale-95 transition-transform"
                    style={{ color: service.palette.main }}
                  >
                    <Crosshair className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {service.id === 'mapas' && (
                  <MapRouteSummaryBar
                    route={osrmRoute}
                    destination={routeDestination}
                    loading={loadingRoute}
                    error={routeError}
                    onRetry={() => setRouteRetryToken((n) => n + 1)}
                    onClearRoute={() => {
                      setRouteDestination(null);
                      setOsrmRoute(null);
                      setRouteError(null);
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className={`${containerClass} px-3.5 sm:px-5 py-3.5 space-y-3 pb-8`}>
                {/* Discreet GPS Warning Banner (only shown when location is disabled/denied) */}
                {gpsWarning && (
                  <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[0.8125rem] text-amber-900 dark:text-amber-200">
                    <p className="leading-snug">{gpsWarning}</p>
                    <button
                      type="button"
                      onClick={() => setCityPickerOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-800/60 font-bold text-[0.75rem] shrink-0"
                    >
                      Escolher
                    </button>
                  </div>
                )}

                {/* Scrollable Photographic Banner Strip (84px height, hidden silently if file doesn't exist) */}
                <ServiceBannerStrip serviceId={service.id} serviceName={service.name} />

                {/* Offline International Emergency Numbers Card (ALWAYS visible at top of Emergência) */}
                {service.id === 'emergencia' && (
                  <section className="bg-white dark:bg-[#151E27] border border-[#FCA5A5] dark:border-[#991B1B]/70 rounded-2xl p-3.5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="min-w-0">
                        <h2 className="font-display font-bold text-[0.9375rem] text-[#3B0707] dark:text-white">
                          Telefones de emergência (funciona offline)
                        </h2>
                        {emergencyInfo.note && (
                          <p className="text-[0.75rem] text-[#334155] dark:text-slate-400 mt-0.5">
                            {emergencyInfo.note}
                          </p>
                        )}
                      </div>

                      <select
                        aria-label="Selecionar país para números de emergência"
                        value={emergencyInfo.code}
                        onChange={(e) => {
                          setManualEmergencyCountry(true);
                          setEmergencyCountryCode(e.target.value);
                        }}
                        className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2530] border border-[#B6C4D4] dark:border-[#2C3A47] text-[0.8125rem] font-semibold text-[#0F172A] dark:text-white"
                      >
                        {EMERGENCY_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.countryName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => openExternalUrl(`tel:${emergencyInfo.police}`)}
                        className="rounded-xl bg-[#EFF6FF] dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 p-2.5 flex flex-col items-center text-center gap-1 active:scale-[0.97] transition-transform"
                      >
                        <span className="text-[0.75rem] font-semibold text-blue-900 dark:text-blue-200">
                          Polícia
                        </span>
                        <span className="font-display font-extrabold text-[1.1875rem] text-blue-700 dark:text-blue-300 tabular-nums">
                          {emergencyInfo.police}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-blue-700 dark:text-blue-300">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          Ligar
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExternalUrl(`tel:${emergencyInfo.ambulance}`)}
                        className="rounded-xl bg-[#FEF2F2] dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 p-2.5 flex flex-col items-center text-center gap-1 active:scale-[0.97] transition-transform"
                      >
                        <span className="text-[0.75rem] font-semibold text-rose-900 dark:text-rose-200">
                          Ambulância
                        </span>
                        <span className="font-display font-extrabold text-[1.1875rem] text-rose-700 dark:text-rose-300 tabular-nums">
                          {emergencyInfo.ambulance}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-rose-700 dark:text-rose-300">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          Ligar
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExternalUrl(`tel:${emergencyInfo.fire}`)}
                        className="rounded-xl bg-[#FFF7ED] dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/70 p-2.5 flex flex-col items-center text-center gap-1 active:scale-[0.97] transition-transform"
                      >
                        <span className="text-[0.75rem] font-semibold text-orange-900 dark:text-orange-200">
                          Bombeiros
                        </span>
                        <span className="font-display font-extrabold text-[1.1875rem] text-orange-700 dark:text-orange-300 tabular-nums">
                          {emergencyInfo.fire}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-orange-700 dark:text-orange-300">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          Ligar
                        </span>
                      </button>
                    </div>
                  </section>
                )}

                {/* Real Short Diagnostic Error Notice */}
                {placesError && (
                  <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 flex items-center justify-between gap-2.5 text-rose-800 dark:text-rose-200 text-[0.8125rem]">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="leading-snug">{placesError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadPlaces(true)}
                      className="px-3 py-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/70 text-rose-900 dark:text-rose-100 font-bold text-[0.75rem] whitespace-nowrap shrink-0"
                    >
                      Tentar novamente
                    </button>
                  </div>
                )}

                {/* Loading / Empty / Results List */}
                {loadingPlaces && displayedPlaces.length === 0 ? (
                  <div className="py-12 flex flex-col items-center gap-2.5 text-[#334155] dark:text-slate-400">
                    <Loader2
                      className="w-6 h-6 animate-spin"
                      style={{ color: service.palette.main }}
                    />
                    <p className="text-[0.875rem] font-medium">
                      Consultando{' '}
                      {activeSubFilter?.source === 'wikipedia' ? 'Wikipédia' : 'OpenStreetMap'}...
                    </p>
                  </div>
                ) : displayedPlaces.length === 0 ? (
                  <div className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-6 text-center space-y-2 shadow-2xs">
                    <p className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
                      Nenhum local encontrado em até {(radiusMeters / 1000).toFixed(0)} km
                    </p>
                    <p className="text-[0.8125rem] text-[#334155] dark:text-slate-400">
                      Você pode testar outro subfiltro ou trocar a cidade para explorar outra região.
                    </p>
                  </div>
                ) : (
                  <div className={appMode ? 'space-y-3' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
                    {displayedPlaces.map((place) => (
                      <ServicePlaceCard
                        key={place.id}
                        place={place}
                        savedPlace={savedPlacesById[place.id]}
                        onShowOnMap={(target) => {
                          setSelectedPlaceId(target.id);
                          setViewMode('map');
                        }}
                        onOpenRoute={handleOpenRouteForPlace}
                        onToggleSave={handleToggleLocalPlaceSaved}
                        onSaveNote={handleSaveLocalPlaceNote}
                      />
                    ))}
                  </div>
                )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Personal Note Modal (triggered from Leaflet Map popup) */}
      {noteModalPlace && (
        <div
          className="absolute inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setNoteModalPlace(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#151E27] rounded-t-3xl sm:rounded-2xl border border-[#B6C4D4] dark:border-[#24303C] shadow-xl p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-[1rem] text-[#0F172A] dark:text-white truncate">
                  Anotação pessoal
                </h2>
                <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                  {noteModalPlace.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalPlace(null)}
                aria-label="Fechar anotação"
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-[#334155] dark:text-slate-300 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              maxLength={180}
              value={noteModalDraft}
              onChange={(e) => setNoteModalDraft(e.target.value)}
              placeholder="Ex.: Café excelente, fácil de estacionar..."
              autoFocus
              className="w-full p-3 rounded-xl bg-[#EEF3F8] dark:bg-[#1E252B] border border-[#B6C4D4] dark:border-[#2C3A47] text-[0.875rem] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#16794A]/40 resize-none"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModalPlace(null)}
                className="h-9 px-3 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#334155] dark:text-slate-200 text-[0.8125rem] font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSaveLocalPlaceNote(noteModalPlace, noteModalDraft);
                  setNoteModalPlace(null);
                }}
                className="h-9 px-4 rounded-xl bg-[#16794A] hover:bg-[#115E39] text-white text-[0.8125rem] font-semibold"
              >
                Salvar nota
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual City Selector Modal (Photon limit: 5 -> Nominatim fallback) */}
      {cityPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCityPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#151E27] rounded-t-3xl sm:rounded-2xl border border-[#B6C4D4] dark:border-[#24303C] shadow-xl overflow-hidden max-h-[82dvh] flex flex-col"
          >
            <div className="px-4 py-3.5 border-b border-[#CBD5E1] dark:border-[#24303C] flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-[1rem] text-[#0F172A] dark:text-white">
                Escolher cidade ou endereço
              </h2>
              <button
                type="button"
                onClick={() => setCityPickerOpen(false)}
                aria-label="Fechar seletor de cidade"
                className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-[#334155] dark:text-slate-300 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setCityPickerOpen(false);
                  void detectCurrentGpsLocation();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#EBF7F1] dark:bg-[#16794A]/25 border border-[#B7DFC9] dark:border-[#16794A]/40 text-[#115E39] dark:text-[#86EFAC] text-[0.875rem] font-bold flex items-center justify-center gap-2"
              >
                <Crosshair className="w-4 h-4" aria-hidden="true" />
                <span>Usar minha localização GPS atual</span>
              </button>

              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Digite cidade, bairro ou país (ex.: Lisboa, Curitiba)..."
                  autoFocus
                  className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#EEF3F8] dark:bg-[#1E252B] border border-[#B6C4D4] dark:border-[#2C3A47] text-[0.9375rem] text-[#0F172A] dark:text-white placeholder:text-[#475569] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#16794A]/40"
                />
              </div>

              {searchingCity && (
                <div className="py-4 flex items-center justify-center gap-2 text-[0.8125rem] text-[#334155] dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#16794A]" />
                  <span>Buscando cidades...</span>
                </div>
              )}

              {!searchingCity && citySearchError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-2.5 text-[0.8125rem] text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{citySearchError}</span>
                </div>
              )}

              {!searchingCity && cityCandidates.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-[#CBD5E1] dark:border-[#24303C] rounded-xl overflow-hidden">
                  {cityCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => handleChooseManualCity(cand)}
                      className="w-full px-3.5 py-3 text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1B2530] flex items-start gap-2.5 transition-colors"
                    >
                      <MapPin
                        className="w-4 h-4 text-[#16794A] dark:text-[#34D399] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.875rem] font-semibold text-[#0F172A] dark:text-white truncate">
                          {cand.name}
                        </p>
                        {cand.subtitle && (
                          <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                            {cand.subtitle}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {!searchingCity &&
                !citySearchError &&
                cityQuery.trim().length >= 2 &&
                cityCandidates.length === 0 && (
                  <p className="text-center text-[0.8125rem] text-[#475569] dark:text-slate-400 py-3">
                    Nenhum lugar encontrado para &ldquo;{cityQuery.trim()}&rdquo;.
                  </p>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
