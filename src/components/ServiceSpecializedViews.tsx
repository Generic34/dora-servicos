import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CalendarDays,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudSnow,
  CloudSun,
  Droplets,
  Loader2,
  Sun,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react';
import {
  HOLIDAY_COUNTRIES,
  ServiceMiniAppDefinition,
} from '../data/servicesCatalog';
import {
  describeWmoWeatherCode,
  fetchFrankfurterCurrencies,
  fetchFrankfurterRates,
  fetchGlobalWeatherOpenMeteo,
  fetchPublicHolidaysNager,
  FrankfurterRatesData,
  GlobalWeatherData,
  isAbortLikeError,
  PublicHolidayItem,
  ServiceGeoLocation,
} from '../services/localServicesApi';
import { ServiceBannerStrip } from './ServiceBannerStrip';

// =================== WEATHER VIEW (OPEN-METEO) ===================

function WeatherGlyph({
  kind,
  className = 'w-6 h-6',
  style,
}: {
  kind: ReturnType<typeof describeWmoWeatherCode>['kind'];
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (kind) {
    case 'sun':
      return <Sun className={className} style={style} aria-hidden="true" />;
    case 'partly':
      return <CloudSun className={className} style={style} aria-hidden="true" />;
    case 'cloud':
      return <Cloud className={className} style={style} aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={className} style={style} aria-hidden="true" />;
    case 'rain':
      return <CloudDrizzle className={className} style={style} aria-hidden="true" />;
    case 'snow':
      return <CloudSnow className={className} style={style} aria-hidden="true" />;
    case 'storm':
      return <CloudLightning className={className} style={style} aria-hidden="true" />;
  }
}

function formatIsoDateShort(isoDate: string, index: number): string {
  if (index === 0) return 'Hoje';
  if (index === 1) return 'Amanhã';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  const label = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  }).format(dateObj);
  return label.charAt(0).toUpperCase() + label.slice(1).replace('.', '');
}

export function GlobalWeatherPanel({
  service,
  location,
  gpsWarning,
  onOpenCityPicker,
  refreshToken,
  onLoadingChange,
}: {
  service: ServiceMiniAppDefinition;
  location: ServiceGeoLocation | null;
  gpsWarning?: string | null;
  onOpenCityPicker?: () => void;
  refreshToken: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [weather, setWeather] = useState<GlobalWeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadWeather = useCallback(
    async (forceRefresh: boolean) => {
      if (!location) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      onLoadingChange(true);
      setError(null);

      try {
        const data = await fetchGlobalWeatherOpenMeteo(
          location.lat,
          location.lng,
          forceRefresh,
          controller.signal
        );
        if (controller.signal.aborted) return;
        setWeather(data);
      } catch (err) {
        if (isAbortLikeError(err, controller.signal)) return;
        setError(err instanceof Error ? err.message : 'Open-Meteo falhou: Erro de rede/CORS');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          onLoadingChange(false);
        }
      }
    },
    [location, onLoadingChange]
  );

  useEffect(() => {
    if (!location) return;
    void loadWeather(refreshToken > 0);
    return () => {
      abortRef.current?.abort();
    };
  }, [loadWeather, location, refreshToken]);

  const currentDesc = weather ? describeWmoWeatherCode(weather.current.weatherCode) : null;
  const todayDaily = weather?.daily?.[0];

  return (
    <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 pb-8">
      {gpsWarning && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[0.8125rem] text-amber-900 dark:text-amber-200">
          <p className="leading-snug">{gpsWarning}</p>
          {onOpenCityPicker && (
            <button
              type="button"
              onClick={onOpenCityPicker}
              className="px-2.5 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-800/60 font-bold text-[0.75rem] shrink-0"
            >
              Escolher
            </button>
          )}
        </div>
      )}

      <ServiceBannerStrip serviceId={service.id} serviceName={service.name} />

      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 flex items-center justify-between gap-2.5 text-rose-800 dark:text-rose-200 text-[0.8125rem]">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadWeather(true)}
            className="px-3 py-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/70 text-rose-900 dark:text-rose-100 font-bold text-[0.75rem] whitespace-nowrap shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loading && !weather ? (
        <div className="py-14 flex flex-col items-center gap-2.5 text-[#334155] dark:text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: service.palette.main }} />
          <p className="text-[0.875rem] font-medium">Consultando Open-Meteo...</p>
        </div>
      ) : weather && currentDesc ? (
        <>
          {/* Current Weather Hero Card */}
          <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-4 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[0.75rem] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                  Agora em {location?.city || 'sua região'}
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span
                    className="font-display font-extrabold text-[2.75rem] leading-none tabular-nums text-[var(--svc-dark)] dark:text-white"
                  >
                    {Math.round(weather.current.temperature)}°
                  </span>
                  <span className="text-[0.9375rem] font-semibold text-[#334155] dark:text-slate-300">
                    {currentDesc.label}
                  </span>
                </div>
                <p className="text-[0.8125rem] text-[#475569] dark:text-slate-400 mt-1 tabular-nums">
                  Sensação de {Math.round(weather.current.apparentTemperature)}°
                  {todayDaily
                    ? ` · Mín ${Math.round(todayDaily.tempMin)}° / Máx ${Math.round(todayDaily.tempMax)}°`
                    : ''}
                </p>
              </div>

              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: `${service.palette.soft}26`,
                  color:
                    currentDesc.kind === 'sun' || currentDesc.kind === 'partly'
                      ? '#D97706'
                      : service.palette.main,
                }}
              >
                <WeatherGlyph kind={currentDesc.kind} className="w-9 h-9" />
              </div>
            </div>

            {/* 4 Key Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#E2E8F0] dark:border-[#24303C] p-2.5">
                <div className="flex items-center gap-1.5 text-[0.75rem] text-[#475569] dark:text-slate-400">
                  <Droplets className="w-3.5 h-3.5" style={{ color: service.palette.main }} />
                  <span>Umidade</span>
                </div>
                <p className="font-display font-bold text-[1.0625rem] text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                  {Math.round(weather.current.humidity)}%
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#E2E8F0] dark:border-[#24303C] p-2.5">
                <div className="flex items-center gap-1.5 text-[0.75rem] text-[#475569] dark:text-slate-400">
                  <Wind className="w-3.5 h-3.5" style={{ color: service.palette.main }} />
                  <span>Vento</span>
                </div>
                <p className="font-display font-bold text-[1.0625rem] text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                  {Math.round(weather.current.windSpeed)} km/h
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#E2E8F0] dark:border-[#24303C] p-2.5">
                <div className="flex items-center gap-1.5 text-[0.75rem] text-[#475569] dark:text-slate-400">
                  <Sun className="w-3.5 h-3.5" style={{ color: '#D97706' }} />
                  <span>UV máx.</span>
                </div>
                <p className="font-display font-bold text-[1.0625rem] text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                  {todayDaily ? todayDaily.uvIndexMax.toFixed(1).replace('.', ',') : '--'}
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#E2E8F0] dark:border-[#24303C] p-2.5">
                <div className="flex items-center gap-1.5 text-[0.75rem] text-[#475569] dark:text-slate-400">
                  <Umbrella className="w-3.5 h-3.5" style={{ color: service.palette.main }} />
                  <span>Chuva hoje</span>
                </div>
                <p className="font-display font-bold text-[1.0625rem] text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                  {todayDaily ? `${Math.round(todayDaily.precipitationProbMax)}%` : '--'}
                </p>
              </div>
            </div>
          </section>

          {/* 7-Day Forecast List */}
          <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#24303C] flex items-center justify-between">
              <h2 className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white flex items-center gap-2">
                <Thermometer className="w-4 h-4" style={{ color: service.palette.main }} />
                <span>Previsão para 7 dias</span>
              </h2>
              <span className="text-[0.75rem] text-[#475569] dark:text-slate-400">Open-Meteo</span>
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
              {weather.daily.map((day, idx) => {
                const desc = describeWmoWeatherCode(day.weatherCode);
                return (
                  <div
                    key={day.date}
                    className="px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${service.palette.main}16`,
                          color:
                            desc.kind === 'sun' || desc.kind === 'partly'
                              ? '#D97706'
                              : service.palette.main,
                        }}
                      >
                        <WeatherGlyph kind={desc.kind} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-[0.875rem] text-[#0F172A] dark:text-white truncate">
                          {formatIsoDateShort(day.date, idx)}
                        </p>
                        <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                          {desc.label}
                          {day.precipitationProbMax > 0
                            ? ` · Chuva ${Math.round(day.precipitationProbMax)}%`
                            : ''}
                          {` · UV ${day.uvIndexMax.toFixed(0)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[0.8125rem] text-[#475569] dark:text-slate-400 font-medium">
                        {Math.round(day.tempMin)}°
                      </span>
                      <div className="w-10 h-1.5 rounded-full bg-[#E2E8F0] dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: '100%',
                            background: `linear-gradient(90deg, ${service.palette.main}, ${service.palette.soft})`,
                          }}
                        />
                      </div>
                      <span className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
                        {Math.round(day.tempMax)}°
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

// =================== CURRENCY VIEW (FRANKFURTER) ===================

const FEATURED_CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'CHF', 'AUD', 'MXN', 'CNY'];

function formatCurrencyValue(value: number): string {
  if (!Number.isFinite(value)) return '--';
  const digits = value >= 100 ? 2 : value >= 1 ? 2 : 4;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function CurrencyConverterPanel({
  service,
  refreshToken,
  onLoadingChange,
}: {
  service: ServiceMiniAppDefinition;
  refreshToken: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [currencies, setCurrencies] = useState<Record<string, string>>({
    BRL: 'Brazilian Real',
    USD: 'United States Dollar',
    EUR: 'Euro',
    GBP: 'British Pound',
    JPY: 'Japanese Yen',
    CAD: 'Canadian Dollar',
    CHF: 'Swiss Franc',
    AUD: 'Australian Dollar',
  });
  const [amountInput, setAmountInput] = useState('100');
  const [baseCurrency, setBaseCurrency] = useState('USD');
  const [targetCurrency, setTargetCurrency] = useState('BRL');
  const [ratesData, setRatesData] = useState<FrankfurterRatesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load supported currencies once on open
  useEffect(() => {
    const controller = new AbortController();
    fetchFrankfurterCurrencies(controller.signal)
      .then((map) => {
        if (!controller.signal.aborted && map && Object.keys(map).length > 0) {
          setCurrencies(map);
        }
      })
      .catch(() => {
        // Fallback map already present
      });
    return () => controller.abort();
  }, []);

  const loadRates = useCallback(
    async (base: string, forceRefresh: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      onLoadingChange(true);
      setError(null);

      try {
        const data = await fetchFrankfurterRates(base, forceRefresh, controller.signal);
        if (controller.signal.aborted) return;
        setRatesData(data);
      } catch (err) {
        if (isAbortLikeError(err, controller.signal)) return;
        setError(err instanceof Error ? err.message : 'Frankfurter falhou: Erro de rede/CORS');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          onLoadingChange(false);
        }
      }
    },
    [onLoadingChange]
  );

  useEffect(() => {
    void loadRates(baseCurrency, refreshToken > 0);
    return () => {
      abortRef.current?.abort();
    };
  }, [baseCurrency, loadRates, refreshToken]);

  const parsedAmount = useMemo(() => {
    const normalized = amountInput.replace(',', '.').trim();
    const num = Number(normalized);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [amountInput]);

  const unitRate = ratesData?.rates?.[targetCurrency] ?? (baseCurrency === targetCurrency ? 1 : null);
  const convertedValue = unitRate !== null ? parsedAmount * unitRate : null;

  const sortedCurrencyCodes = useMemo(() => {
    const all = Object.keys(currencies).sort();
    const priority = FEATURED_CURRENCIES.filter((c) => all.includes(c));
    const rest = all.filter((c) => !priority.includes(c));
    return [...priority, ...rest];
  }, [currencies]);

  const tableCurrencies = useMemo(() => {
    return FEATURED_CURRENCIES.filter(
      (code) => code !== baseCurrency && typeof ratesData?.rates?.[code] === 'number'
    );
  }, [baseCurrency, ratesData]);

  const handleSwap = () => {
    const prevBase = baseCurrency;
    setBaseCurrency(targetCurrency);
    setTargetCurrency(prevBase);
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 pb-8">
      <ServiceBannerStrip serviceId={service.id} serviceName={service.name} />

      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 flex items-center justify-between gap-2.5 text-rose-800 dark:text-rose-200 text-[0.8125rem]">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadRates(baseCurrency, true)}
            className="px-3 py-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/70 text-rose-900 dark:text-rose-100 font-bold text-[0.75rem] whitespace-nowrap shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Fast Editable Converter Card */}
      <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-4 shadow-2xs space-y-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="dora-cambio-amount"
            className="block text-[0.75rem] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400"
          >
            Valor para converter
          </label>
          <input
            id="dora-cambio-amount"
            type="text"
            inputMode="decimal"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value.replace(/[^\d.,]/g, ''))}
            placeholder="100"
            className="w-full h-12 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#2C3A47] font-display font-extrabold text-[1.25rem] text-[#0F172A] dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803D]/40"
          />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div className="space-y-1 min-w-0">
            <label
              htmlFor="dora-cambio-base"
              className="block text-[0.75rem] font-semibold text-[#475569] dark:text-slate-400"
            >
              De
            </label>
            <select
              id="dora-cambio-base"
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value)}
              className="w-full h-11 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.875rem] font-bold text-[#0F172A] dark:text-white"
            >
              {sortedCurrencyCodes.map((code) => (
                <option key={code} value={code}>
                  {code} · {currencies[code]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Inverter moedas"
            className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform shadow-2xs"
            style={{ backgroundColor: service.palette.main }}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="space-y-1 min-w-0">
            <label
              htmlFor="dora-cambio-target"
              className="block text-[0.75rem] font-semibold text-[#475569] dark:text-slate-400"
            >
              Para
            </label>
            <select
              id="dora-cambio-target"
              value={targetCurrency}
              onChange={(e) => setTargetCurrency(e.target.value)}
              className="w-full h-11 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.875rem] font-bold text-[#0F172A] dark:text-white"
            >
              {sortedCurrencyCodes.map((code) => (
                <option key={code} value={code}>
                  {code} · {currencies[code]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Highlighted Result Box */}
        <div
          className="rounded-2xl p-4 border space-y-1"
          style={{
            backgroundColor: `${service.palette.soft}18`,
            borderColor: `${service.palette.main}40`,
          }}
        >
          {loading && !ratesData ? (
            <div className="flex items-center gap-2 text-[0.875rem] text-[#334155] dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: service.palette.main }} />
              <span>Atualizando cotações...</span>
            </div>
          ) : (
            <>
              <p className="text-[0.75rem] font-semibold text-[#334155] dark:text-slate-300 tabular-nums">
                {formatCurrencyValue(parsedAmount)} {baseCurrency} =
              </p>
              <p
                className="font-display font-extrabold text-[1.875rem] leading-tight tabular-nums text-[var(--svc-dark)] dark:text-white"
              >
                {convertedValue !== null ? formatCurrencyValue(convertedValue) : '--'}{' '}
                <span style={{ color: service.palette.main }}>{targetCurrency}</span>
              </p>
              {unitRate !== null && (
                <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 tabular-nums">
                  1 {baseCurrency} = {formatCurrencyValue(unitRate)} {targetCurrency}
                  {ratesData?.date ? ` · Ref. BCE ${ratesData.date}` : ''}
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Main Quotes Table */}
      <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#24303C] flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
            Principais cotações (base {baseCurrency})
          </h2>
          <span className="text-[0.75rem] text-[#475569] dark:text-slate-400">Frankfurter</span>
        </div>

        {tableCurrencies.length === 0 && loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[0.875rem] text-[#475569] dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: service.palette.main }} />
            <span>Carregando tabela...</span>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
            {tableCurrencies.map((code) => {
              const rate = ratesData?.rates?.[code] ?? 0;
              const isSelectedTarget = code === targetCurrency;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setTargetCurrency(code)}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                    isSelectedTarget
                      ? 'bg-[#F0FDF4] dark:bg-[#15803D]/20'
                      : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1B2530]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-extrabold text-[0.9375rem] text-[#0F172A] dark:text-white">
                        {code}
                      </span>
                      {isSelectedTarget && (
                        <span
                          className="text-[0.6875rem] font-bold px-1.5 py-0.5 rounded-md text-white"
                          style={{ backgroundColor: service.palette.main }}
                        >
                          Selecionada
                        </span>
                      )}
                    </div>
                    <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                      {currencies[code] || code}
                    </p>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <p className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
                      {formatCurrencyValue(rate)} {code}
                    </p>
                    <p className="text-[0.75rem] text-[#475569] dark:text-slate-400">
                      {formatCurrencyValue(parsedAmount)} {baseCurrency} → {formatCurrencyValue(parsedAmount * rate)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// =================== HOLIDAYS VIEW (NAGER.DATE) ===================

function parseHolidayDateLocal(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatHolidayFullDate(isoDate: string): string {
  const dateObj = parseHolidayDateLocal(isoDate);
  const label = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(dateObj);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function PublicHolidaysPanel({
  service,
  detectedCountryCode,
  gpsWarning,
  onOpenCityPicker,
  refreshToken,
  onLoadingChange,
}: {
  service: ServiceMiniAppDefinition;
  detectedCountryCode?: string;
  gpsWarning?: string | null;
  onOpenCityPicker?: () => void;
  refreshToken: number;
  onLoadingChange: (loading: boolean) => void;
}) {
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [countryCode, setCountryCode] = useState<string>(() => {
    const code = (detectedCountryCode || 'BR').toUpperCase();
    return HOLIDAY_COUNTRIES.some((c) => c.code === code) ? code : 'BR';
  });
  const [manualCountry, setManualCountry] = useState(false);

  const [holidays, setHolidays] = useState<PublicHolidayItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!manualCountry && detectedCountryCode) {
      const cc = detectedCountryCode.toUpperCase();
      if (HOLIDAY_COUNTRIES.some((c) => c.code === cc)) {
        setCountryCode(cc);
      }
    }
  }, [detectedCountryCode, manualCountry]);

  const loadHolidays = useCallback(
    async (year: number, cc: string, forceRefresh: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      onLoadingChange(true);
      setError(null);

      try {
        const list = await fetchPublicHolidaysNager(year, cc, forceRefresh, controller.signal);
        if (controller.signal.aborted) return;
        setHolidays(list);
      } catch (err) {
        if (isAbortLikeError(err, controller.signal)) return;
        setError(err instanceof Error ? err.message : 'Nager.Date falhou: Erro de rede/CORS');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          onLoadingChange(false);
        }
      }
    },
    [onLoadingChange]
  );

  useEffect(() => {
    void loadHolidays(selectedYear, countryCode, refreshToken > 0);
    return () => {
      abortRef.current?.abort();
    };
  }, [selectedYear, countryCode, loadHolidays, refreshToken]);

  const todayMidnight = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }, []);

  const nextHoliday = useMemo(() => {
    for (const h of holidays) {
      const ts = parseHolidayDateLocal(h.date).getTime();
      if (ts >= todayMidnight) {
        const diffDays = Math.round((ts - todayMidnight) / (1000 * 60 * 60 * 24));
        return { item: h, diffDays };
      }
    }
    return null;
  }, [holidays, todayMidnight]);

  return (
    <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 pb-8">
      {gpsWarning && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[0.8125rem] text-amber-900 dark:text-amber-200">
          <p className="leading-snug">{gpsWarning}</p>
          {onOpenCityPicker && (
            <button
              type="button"
              onClick={onOpenCityPicker}
              className="px-2.5 py-1 rounded-lg bg-amber-200/70 dark:bg-amber-800/60 font-bold text-[0.75rem] shrink-0"
            >
              Escolher
            </button>
          )}
        </div>
      )}

      <ServiceBannerStrip serviceId={service.id} serviceName={service.name} />

      {/* Country + Year Selector Bar */}
      <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 flex-wrap">
        <div className="flex-1 min-w-[170px]">
          <label
            htmlFor="dora-holidays-country"
            className="block text-[0.6875rem] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1"
          >
            País
          </label>
          <select
            id="dora-holidays-country"
            value={countryCode}
            onChange={(e) => {
              setManualCountry(true);
              setCountryCode(e.target.value);
            }}
            className="w-full h-10 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.875rem] font-bold text-[#0F172A] dark:text-white"
          >
            {HOLIDAY_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
        </div>

        <div className="w-[110px] shrink-0">
          <label
            htmlFor="dora-holidays-year"
            className="block text-[0.6875rem] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1"
          >
            Ano
          </label>
          <select
            id="dora-holidays-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="w-full h-10 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.875rem] font-bold text-[#0F172A] dark:text-white tabular-nums"
          >
            <option value={currentYear}>{currentYear}</option>
            <option value={currentYear + 1}>{currentYear + 1}</option>
          </select>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 flex items-center justify-between gap-2.5 text-rose-800 dark:text-rose-200 text-[0.8125rem]">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadHolidays(selectedYear, countryCode, true)}
            className="px-3 py-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/70 text-rose-900 dark:text-rose-100 font-bold text-[0.75rem] whitespace-nowrap shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loading && holidays.length === 0 ? (
        <div className="py-14 flex flex-col items-center gap-2.5 text-[#334155] dark:text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: service.palette.main }} />
          <p className="text-[0.875rem] font-medium">Consultando Nager.Date...</p>
        </div>
      ) : (
        <>
          {/* Next Upcoming Holiday Highlight Card */}
          {nextHoliday && (
            <section
              className="rounded-2xl p-4 border shadow-2xs space-y-2 bg-white dark:bg-[#151E27]"
              style={{ borderColor: `${service.palette.soft}99` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[0.75rem] font-extrabold uppercase tracking-wider"
                  style={{ color: service.palette.main }}
                >
                  Próximo feriado
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[0.75rem] font-bold text-white tabular-nums"
                  style={{ backgroundColor: service.palette.soft }}
                >
                  {nextHoliday.diffDays === 0
                    ? 'Hoje!'
                    : nextHoliday.diffDays === 1
                    ? 'Amanhã'
                    : `Em ${nextHoliday.diffDays} dias`}
                </span>
              </div>

              <h2 className="font-display font-extrabold text-[1.1875rem] leading-snug text-[var(--svc-dark)] dark:text-white">
                {nextHoliday.item.localName}
              </h2>

              <p className="text-[0.875rem] font-medium text-[#334155] dark:text-slate-300 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 shrink-0" style={{ color: service.palette.main }} />
                <span>{formatHolidayFullDate(nextHoliday.item.date)}</span>
              </p>

              {nextHoliday.item.name !== nextHoliday.item.localName && (
                <p className="text-[0.75rem] text-[#475569] dark:text-slate-400">
                  {nextHoliday.item.name}
                </p>
              )}
            </section>
          )}

          {/* Full Annual Holiday List */}
          <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl overflow-hidden shadow-2xs">
            <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-[#24303C] flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
                Calendário de {selectedYear} ({holidays.length})
              </h2>
              <span className="text-[0.75rem] text-[#475569] dark:text-slate-400">Nager.Date</span>
            </div>

            {holidays.length === 0 ? (
              <div className="p-6 text-center text-[0.875rem] text-[#475569] dark:text-slate-400">
                Nenhum feriado público listado para este país em {selectedYear}.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
                {holidays.map((h, index) => {
                  const dateObj = parseHolidayDateLocal(h.date);
                  const isPast = dateObj.getTime() < todayMidnight;
                  const isNext = nextHoliday?.item.date === h.date && nextHoliday?.item.localName === h.localName;
                  const dayNum = String(dateObj.getDate()).padStart(2, '0');
                  const monthShort = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
                    .format(dateObj)
                    .replace('.', '')
                    .toUpperCase();
                  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(dateObj);

                  return (
                    <div
                      key={`${h.date}-${h.localName}-${index}`}
                      className={`px-4 py-3 flex items-center gap-3 ${
                        isPast ? 'opacity-60' : ''
                      } ${isNext ? 'bg-[#FFF5F5] dark:bg-[#D32F2F]/12' : ''}`}
                    >
                      <div
                        className="w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 tabular-nums border"
                        style={
                          isNext
                            ? {
                                backgroundColor: service.palette.main,
                                borderColor: service.palette.main,
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: isPast ? 'transparent' : `${service.palette.main}14`,
                                borderColor: isPast ? '#CBD5E1' : `${service.palette.main}33`,
                                color: isPast ? '#64748B' : service.palette.main,
                              }
                        }
                      >
                        <span className="font-display font-extrabold text-[1rem] leading-none">
                          {dayNum}
                        </span>
                        <span className="text-[0.625rem] font-bold tracking-wide mt-0.5">
                          {monthShort}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white leading-snug">
                          {h.localName}
                        </p>
                        <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 capitalize">
                          {weekday}
                          {!h.global ? ' · Regional' : ' · Nacional'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
