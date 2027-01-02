import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Bike,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildRouteHref,
  formatDistanceCompact,
  formatDurationCompact,
  isAbortLikeError,
  OsrmRouteResult,
  OsrmTravelMode,
  PhotonSearchCandidate,
  searchGlobalPlacesPhoton,
  ServiceGeoLocation,
} from '../services/localServicesApi';
import { useI18n } from '../i18n/I18nContext';
import { openExternalUrl, speakText, stopSpeak } from '../utils/doraBridge';

function buildStandardRouteNarration(
  route: OsrmRouteResult,
  destinationLabel: string,
  lang: string
): string {
  const duration = formatDurationCompact(route.durationSeconds);
  const distance = formatDistanceCompact(route.distanceMeters);
  const dest = destinationLabel.trim();

  const isEn = lang.toLowerCase().startsWith('en');
  const isEs = lang.toLowerCase().startsWith('es');

  const modeLabel =
    route.mode === 'foot'
      ? isEn
        ? 'on foot'
        : isEs
        ? 'a pie'
        : 'a pé'
      : route.mode === 'bike'
      ? isEn
        ? 'by bicycle'
        : isEs
        ? 'en bicicleta'
        : 'de bicicleta'
      : isEn
      ? 'by car'
      : isEs
      ? 'en coche'
      : 'de carro';

  const header = isEn
    ? `Route ${dest ? `to ${dest} ` : ''}${modeLabel}: ${distance}, about ${duration}.`
    : isEs
    ? `Ruta ${dest ? `hacia ${dest} ` : ''}${modeLabel}: ${distance}, aproximadamente ${duration}.`
    : `Rota ${dest ? `até ${dest} ` : ''}${modeLabel}: ${distance}, cerca de ${duration}.`;

  const topSteps = route.steps
    .slice(0, 8)
    .map((s, idx) => {
      const dist = s.distanceMeters > 0 ? ` (${formatDistanceCompact(s.distanceMeters)})` : '';
      return `${idx + 1}. ${s.instruction}${dist}.`;
    })
    .join(' ');

  return topSteps ? `${header} ${topSteps}` : header;
}

export interface RouteEndpoint {
  label: string;
  lat: number;
  lng: number;
  isCurrentLocation?: boolean;
}

interface MapRoutesComposerProps {
  currentLocation: ServiceGeoLocation | null;
  origin: RouteEndpoint | null;
  destination: RouteEndpoint | null;
  travelMode: OsrmTravelMode;
  loadingRoute: boolean;
  onChangeOrigin: (endpoint: RouteEndpoint | null) => void;
  onChangeDestination: (endpoint: RouteEndpoint | null) => void;
  onChangeTravelMode: (mode: OsrmTravelMode) => void;
  onUseCurrentLocationAsOrigin: () => void;
  onSwapEndpoints: () => void;
  onClosePanel: () => void;
}

const TRAVEL_MODES: Array<{
  id: OsrmTravelMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'driving', label: 'Carro', icon: Car },
  { id: 'foot', label: 'A pé', icon: Footprints },
  { id: 'bike', label: 'Bicicleta', icon: Bike },
];

export function MapRoutesComposer({
  currentLocation,
  origin,
  destination,
  travelMode,
  loadingRoute,
  onChangeOrigin,
  onChangeDestination,
  onChangeTravelMode,
  onUseCurrentLocationAsOrigin,
  onSwapEndpoints,
  onClosePanel,
}: MapRoutesComposerProps) {
  const [originInput, setOriginInput] = useState(origin?.label || '');
  const [destInput, setDestInput] = useState(destination?.label || '');
  const [activeField, setActiveField] = useState<'origin' | 'destination' | null>(null);
  const [suggestions, setSuggestions] = useState<PhotonSearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);

  // Sync external updates into inputs
  useEffect(() => {
    setOriginInput(origin?.label || '');
  }, [origin?.label, origin?.lat, origin?.lng]);

  useEffect(() => {
    setDestInput(destination?.label || '');
  }, [destination?.label, destination?.lat, destination?.lng]);

  const activeQuery = activeField === 'origin' ? originInput : activeField === 'destination' ? destInput : '';

  // Debounced Photon autocomplete (limit: 5) for editable Origin / Destination fields
  useEffect(() => {
    if (!activeField) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const trimmed = activeQuery.trim();
    const isUnchangedSelected =
      (activeField === 'origin' && origin && trimmed === origin.label) ||
      (activeField === 'destination' && destination && trimmed === destination.label);

    if (trimmed.length < 2 || trimmed === 'Minha localização' || isUnchangedSelected) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchGlobalPlacesPhoton(trimmed, {
          biasLat: currentLocation?.lat,
          biasLng: currentLocation?.lng,
          limit: 5,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setSuggestions(found);
        }
      } catch (err) {
        if (!isAbortLikeError(err, controller.signal) && !controller.signal.aborted) {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeField, activeQuery, currentLocation?.lat, currentLocation?.lng, origin, destination]);

  const handlePickSuggestion = (cand: PhotonSearchCandidate) => {
    const picked: RouteEndpoint = {
      label: cand.subtitle ? `${cand.name} · ${cand.city}` : cand.name,
      lat: cand.lat,
      lng: cand.lng,
      isCurrentLocation: false,
    };
    if (activeField === 'origin') {
      onChangeOrigin(picked);
      setOriginInput(picked.label);
    } else if (activeField === 'destination') {
      onChangeDestination(picked);
      setDestInput(picked.label);
    }
    setSuggestions([]);
    setActiveField(null);
  };

  return (
    <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#24303C] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.75rem] font-semibold text-[#334155] dark:text-slate-300 inline-flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-[#1A73E8]" aria-hidden="true" />
          <span>Traçar rota</span>
        </span>
        <button
          type="button"
          onClick={onClosePanel}
          aria-label="Fechar painel de rotas"
          className="text-[0.75rem] font-medium text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ocultar</span>
        </button>
      </div>

      {/* Origin + Destination compact inputs with swap */}
      <div className="flex items-center gap-1.5">
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Origin */}
          <div className="relative flex items-center">
            <span
              className="w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-white dark:ring-[#10171E] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={originInput}
              onFocus={() => setActiveField('origin')}
              onChange={(e) => {
                setOriginInput(e.target.value);
                setActiveField('origin');
                if (!e.target.value.trim()) {
                  onChangeOrigin(null);
                }
              }}
              placeholder="Origem (ex.: Minha localização ou endereço)"
              className="w-full h-9 pl-8 pr-8 rounded-xl bg-white dark:bg-[#1B2530] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.8125rem] text-[#0F172A] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/40"
            />
            {currentLocation && (
              <button
                type="button"
                onClick={() => {
                  onUseCurrentLocationAsOrigin();
                  setSuggestions([]);
                  setActiveField(null);
                }}
                title="Usar minha localização atual"
                aria-label="Usar minha localização atual"
                className="absolute right-1.5 w-6 h-6 rounded-lg text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center"
              >
                <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Destination */}
          <div className="relative flex items-center">
            <span
              className="w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-white dark:ring-[#10171E] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={destInput}
              onFocus={() => setActiveField('destination')}
              onChange={(e) => {
                setDestInput(e.target.value);
                setActiveField('destination');
                if (!e.target.value.trim()) {
                  onChangeDestination(null);
                }
              }}
              placeholder="Destino (busque rua, local ou endereço)..."
              className="w-full h-9 pl-8 pr-7 rounded-xl bg-white dark:bg-[#1B2530] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.8125rem] text-[#0F172A] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/40"
            />
            {destInput && (
              <button
                type="button"
                onClick={() => {
                  setDestInput('');
                  onChangeDestination(null);
                  setSuggestions([]);
                }}
                aria-label="Limpar destino"
                className="absolute right-1.5 w-6 h-6 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onSwapEndpoints}
          disabled={!origin && !destination}
          title="Inverter origem e destino"
          aria-label="Inverter origem e destino"
          className="w-8 h-16 rounded-xl bg-[#F1F5F9] dark:bg-[#1B2530] border border-[#CBD5E1] dark:border-[#2C3A47] text-[#334155] dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 disabled:opacity-40"
        >
          <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Photon Suggestions Dropdown */}
      {activeField && (searching || suggestions.length > 0) && (
        <div className="rounded-xl bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#24303C] shadow-md max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {searching && suggestions.length === 0 ? (
            <div className="px-3 py-2 flex items-center gap-2 text-[0.75rem] text-[#475569] dark:text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1A73E8]" />
              <span>Buscando endereços...</span>
            </div>
          ) : (
            suggestions.map((cand) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => handlePickSuggestion(cand)}
                className="w-full px-3 py-2 text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1B2530] flex items-start gap-2"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1A73E8]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.8125rem] font-medium text-[#0F172A] dark:text-white truncate">
                    {cand.name}
                  </p>
                  {cand.subtitle && (
                    <p className="text-[0.75rem] text-[#64748B] dark:text-slate-400 truncate">
                      {cand.subtitle}
                    </p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Travel Mode Selector: Carro / A pé / Bicicleta */}
      <div className="grid grid-cols-3 gap-1.5">
        {TRAVEL_MODES.map((m) => {
          const Icon = m.icon;
          const active = travelMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeTravelMode(m.id)}
              disabled={loadingRoute}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[0.75rem] font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                active
                  ? 'bg-[#1A73E8] text-white border-[#1A73E8]'
                  : 'bg-white dark:bg-[#1B2530] text-[#334155] dark:text-slate-300 border-[#CBD5E1] dark:border-[#2C3A47] hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface MapRouteSummaryBarProps {
  route: OsrmRouteResult | null;
  destination: RouteEndpoint | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onClearRoute: () => void;
}

export function MapRouteSummaryBar({
  route,
  destination,
  loading,
  error,
  onRetry,
  onClearRoute,
}: MapRouteSummaryBarProps) {
  const { lang } = useI18n();
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [voiceState, setVoiceState] = useState<'idle' | 'speaking'>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  useEffect(() => {
    setStepsExpanded(false);
    setVoiceState('idle');
    setVoiceError(null);
    stopSpeak();
  }, [route?.mode, destination?.lat, destination?.lng, route]);

  useEffect(() => {
    return () => {
      stopSpeak();
    };
  }, []);

  const handleToggleVoiceNarration = () => {
    if (!route) return;
    if (voiceState !== 'idle') {
      stopSpeak();
      setVoiceState('idle');
      return;
    }

    setVoiceError(null);
    const narrationText = buildStandardRouteNarration(
      route,
      destination?.label || '',
      lang
    );

    setVoiceState('speaking');
    speakText(narrationText, {
      lang,
      onEnd: () => setVoiceState('idle'),
      onError: (msg) => {
        setVoiceError(msg);
        setVoiceState('idle');
      },
    });
  };

  if (!loading && !error && !route) return null;

  const externalGpsRoute = destination
    ? buildRouteHref(destination.lat, destination.lng, destination.label)
    : null;

  return (
    <div className="shrink-0 bg-white dark:bg-[#151E27] border-t border-[#CBD5E1] dark:border-[#24303C] px-3.5 py-2.5 shadow-sm">
      {loading && (
        <div className="flex items-center justify-between gap-2 py-1 text-[0.8125rem] text-[#334155] dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#1A73E8]" aria-hidden="true" />
            <span>Calculando rota gratuita...</span>
          </div>
          <button
            type="button"
            onClick={onClearRoute}
            className="text-[0.75rem] font-medium text-[#64748B] dark:text-slate-400"
          >
            Cancelar
          </button>
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center justify-between gap-2 text-[0.8125rem] text-rose-800 dark:text-rose-200">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 font-medium text-[0.75rem] whitespace-nowrap shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!loading && !error && route && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="font-display font-semibold text-[1rem] text-[#0F172A] dark:text-white">
                  {formatDurationCompact(route.durationSeconds)}
                </span>
                <span className="text-[0.875rem] text-[#475569] dark:text-slate-400">
                  · {formatDistanceCompact(route.distanceMeters)}
                </span>
              </div>
              <p className="text-[0.6875rem] text-[#64748B] dark:text-slate-400 leading-snug">
                O tempo estimado não considera trânsito em tempo real.
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
              <button
                type="button"
                onClick={handleToggleVoiceNarration}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[0.75rem] font-medium inline-flex items-center gap-1.5 transition-colors ${
                  voiceState !== 'idle'
                    ? 'bg-[#16794A] text-white hover:bg-[#115E39]'
                    : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700/80'
                }`}
              >
                {voiceState === 'speaking' ? (
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{voiceState === 'speaking' ? 'Parar' : 'Ouvir rota'}</span>
              </button>

              {route.steps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStepsExpanded((prev) => !prev)}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-medium inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <span>Manobras ({route.steps.length})</span>
                  {stepsExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              )}

              {externalGpsRoute && (
                <button
                  type="button"
                  onClick={() => openExternalUrl(externalGpsRoute.href)}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-medium inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Abrir no GPS</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopSpeak();
                  onClearRoute();
                }}
                aria-label="Limpar rota"
                className="w-8 h-8 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#475569] dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {voiceError && (
            <p className="text-[0.72rem] text-rose-700 dark:text-rose-300 leading-snug">
              {voiceError}
            </p>
          )}

          {stepsExpanded && route.steps.length > 0 && (
            <ol className="max-h-44 overflow-y-auto rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#E2E8F0] dark:border-[#24303C] divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
              {route.steps.map((step, idx) => (
                <li
                  key={`${idx}-${step.instruction}`}
                  className="px-3 py-2 flex items-start justify-between gap-2 text-[0.8125rem]"
                >
                  <span className="text-[#1E293B] dark:text-slate-200 leading-snug">
                    <span className="text-[#64748B] dark:text-slate-400 mr-1.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    {step.instruction}
                  </span>
                  {step.distanceMeters > 0 && (
                    <span className="text-[0.75rem] text-[#64748B] dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                      {formatDistanceCompact(step.distanceMeters)}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
