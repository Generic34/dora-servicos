import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Info, Moon, Search, Settings, Sun, X } from 'lucide-react';
import {
  loadFavoriteServices,
  MAX_FAVORITE_SERVICES,
  saveFavoriteServices,
  SERVICE_HUB_CHIPS,
  ServiceHubCategory,
  ServiceMiniAppId,
  SERVICES_CATALOG,
} from '../data/servicesCatalog';
import { ServiceGlyph } from './ServiceGlyph';
import { useModalBackHandler } from '../utils/backHistory';

interface ServicesHubScreenProps {
  appMode: boolean;
  onBack?: () => void;
  onOpenMiniApp: (serviceId: ServiceMiniAppId) => void;
  isDarkTheme?: boolean;
  onToggleTheme?: () => void;
}

export function ServicesHubScreen({
  appMode,
  onBack,
  onOpenMiniApp,
  isDarkTheme = false,
  onToggleTheme,
}: ServicesHubScreenProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ServiceHubCategory>('todos');

  // Favorites Customization Modal (up to 4 pinned services)
  const [favoritesModalOpen, setFavoritesModalOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<ServiceMiniAppId[]>(() => loadFavoriteServices());
  const [limitHint, setLimitHint] = useState<string | null>(null);

  useModalBackHandler(favoritesModalOpen, () => setFavoritesModalOpen(false));

  const normalizedQuery = query.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    return SERVICES_CATALOG.filter((service) => {
      if (activeCategory !== 'todos' && service.hubCategory !== activeCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = `${service.name} ${service.subtitle} ${service.keywords}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeCategory, normalizedQuery]);

  const handleToggleFavorite = (serviceId: ServiceMiniAppId) => {
    setLimitHint(null);
    const exists = favoriteIds.includes(serviceId);
    if (exists) {
      const next = saveFavoriteServices(favoriteIds.filter((id) => id !== serviceId));
      setFavoriteIds(next);
      return;
    }

    if (favoriteIds.length >= MAX_FAVORITE_SERVICES) {
      setLimitHint(
        `Você pode escolher no máximo ${MAX_FAVORITE_SERVICES} favoritos. Desmarque um para trocar.`
      );
      return;
    }

    const next = saveFavoriteServices([...favoriteIds, serviceId]);
    setFavoriteIds(next);
  };

  const containerClass = appMode ? 'w-full' : 'w-full max-w-5xl mx-auto';

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#EEF3F8] dark:bg-[#0C1116] relative">
      {/* Header: Mobile iframe (<- Serviços, 100% width) vs Desktop (centered max-w-5xl, no close iframe button) */}
      <header className="shrink-0 dora-desktop-header border-b border-[#B6C4D4] dark:border-[#24303C]">
        <div className={`${containerClass} px-3 sm:px-5 pt-2.5 pb-3 space-y-2.5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {appMode ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Voltar para o Dora Social"
                  className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#0F172A] dark:text-slate-100 flex items-center justify-center transition-colors active:scale-95 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <img
                  src="/logo-dora-D.png"
                  alt="Dora Social"
                  className="w-9 h-9 rounded-xl shadow-2xs shrink-0 object-contain"
                />
              )}
              <div className="min-w-0">
                <h1 className="font-display font-extrabold text-[1.125rem] sm:text-[1.25rem] tracking-tight text-[#0F172A] dark:text-white truncate leading-tight">
                  Serviços
                </h1>
                {!appMode && (
                  <p className="text-[0.75rem] font-medium text-[#475569] dark:text-slate-400 leading-tight truncate">
                    Dora Social · Utilitários abertos e gratuitos
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!appMode && onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isDarkTheme ? 'Ativar tema claro' : 'Ativar tema escuro'}
                  title={isDarkTheme ? 'Tema claro' : 'Tema escuro'}
                  className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#1E293B] dark:text-slate-200 flex items-center justify-center transition-colors active:scale-95 shrink-0"
                >
                  {isDarkTheme ? (
                    <Sun className="w-[19px] h-[19px]" strokeWidth={1.95} />
                  ) : (
                    <Moon className="w-[19px] h-[19px]" strokeWidth={1.95} />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setLimitHint(null);
                  setFavoriteIds(loadFavoriteServices());
                  setFavoritesModalOpen(true);
                }}
                aria-label="Configurar serviços favoritos"
                title="Serviços favoritos"
                className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#1E293B] dark:text-slate-200 flex items-center justify-center transition-colors active:scale-95 shrink-0"
              >
                <Settings className="w-[19px] h-[19px]" strokeWidth={1.95} />
              </button>
            </div>
          </div>

          {/* Local Search Bar (zero external requests) */}
          <div className="relative px-0.5">
            <Search
              className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar serviços por nome ou categoria..."
              className="w-full h-11 pl-10 pr-9 rounded-full bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] text-[0.9375rem] text-[#0F172A] dark:text-white placeholder:text-[#475569] dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#16794A]/35"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#475569] dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Filter Chips (#16794A active highlight) */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none px-0.5 pb-0.5">
            {SERVICE_HUB_CHIPS.map((chip) => {
              const isActive = activeCategory === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setActiveCategory(chip.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[0.8125rem] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                    isActive
                      ? 'bg-[#16794A] text-white border-[#16794A] shadow-2xs'
                      : 'bg-white dark:bg-[#151E27] text-[#273444] dark:text-slate-200 border-[#B6C4D4] dark:border-[#24303C] hover:border-[#16794A]/60'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content: 12-Service Circular Mini-App Grid + Discreet Open Data Footer */}
      <div className="flex-1 overflow-y-auto">
        <div
          className={`${containerClass} min-h-full px-4 sm:px-5 py-4 sm:py-6 flex flex-col justify-between gap-6`}
        >
          <div className="space-y-4">
            {filteredServices.length === 0 ? (
              <div className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-6 text-center space-y-2 shadow-2xs">
                <p className="font-display font-bold text-[1rem] text-[#0F172A] dark:text-white">
                  Nenhum serviço encontrado
                </p>
                <p className="text-[0.875rem] text-[#334155] dark:text-slate-400">
                  Tente buscar outro termo ou volte para o filtro &ldquo;Todos&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveCategory('todos');
                  }}
                  className="mt-1 px-4 py-2 rounded-xl bg-[#16794A] text-white text-[0.8125rem] font-semibold"
                >
                  Ver todos os serviços
                </button>
              </div>
            ) : (
              <section className="bg-white dark:bg-[#151E27] border border-[#B6C4D4] dark:border-[#24303C] rounded-2xl p-4 sm:p-6 shadow-2xs">
                <div
                  className={`grid gap-x-3 gap-y-5 ${
                    appMode
                      ? 'grid-cols-3 sm:grid-cols-4'
                      : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 sm:gap-x-4 sm:gap-y-6'
                  }`}
                >
                  {filteredServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => onOpenMiniApp(service.id)}
                      className="group flex flex-col items-center text-center gap-2 rounded-2xl p-1.5 sm:p-2 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2530] active:scale-[0.96] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794A]"
                    >
                      <span
                        className="w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full shadow-sm flex items-center justify-center group-hover:scale-[1.04] transition-transform"
                        style={{
                          backgroundColor: service.iconBgHex,
                          color: service.iconFgHex,
                        }}
                      >
                        <ServiceGlyph
                          icon={service.icon}
                          className="w-6 h-6"
                          strokeWidth={2.05}
                          style={{ color: service.iconFgHex }}
                        />
                      </span>
                      <span className="font-display font-semibold text-[0.8125rem] text-[#0F172A] dark:text-slate-100 leading-tight line-clamp-2">
                        {service.name}
                      </span>
                      {!appMode && (
                        <span className="hidden md:block text-[0.6875rem] text-[#64748B] dark:text-slate-400 leading-snug line-clamp-1">
                          {service.subtitle}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Discreet Open-Source Informative Notice */}
          <footer className="pb-2">
            <div className="rounded-2xl bg-white/80 dark:bg-[#151E27]/80 border border-[#CBD5E1] dark:border-[#24303C] px-3.5 py-3 flex items-start gap-2.5 text-[0.75rem] leading-relaxed text-[#334155] dark:text-slate-400">
              <Info
                className="w-4 h-4 text-[#16794A] dark:text-[#34D399] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p>
                Os dados dos mini-apps vêm de fontes abertas e gratuitas sem chave comercial (
                <strong className="font-semibold text-[#0F172A] dark:text-slate-200">
                  OpenStreetMap
                </strong>
                ,{' '}
                <strong className="font-semibold text-[#0F172A] dark:text-slate-200">
                  Wikimedia
                </strong>
                ,{' '}
                <strong className="font-semibold text-[#0F172A] dark:text-slate-200">
                  Open-Meteo
                </strong>
                ,{' '}
                <strong className="font-semibold text-[#0F172A] dark:text-slate-200">
                  Frankfurter
                </strong>{' '}
                e{' '}
                <strong className="font-semibold text-[#0F172A] dark:text-slate-200">
                  Nager.Date
                </strong>
                ). As consultas só acontecem quando você abre um serviço.
              </p>
            </div>
          </footer>
        </div>
      </div>

      {/* Favorites Customization Modal (choose up to 4 pinned services) */}
      {favoritesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setFavoritesModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-[#151E27] rounded-t-3xl sm:rounded-2xl border border-[#B6C4D4] dark:border-[#24303C] shadow-xl overflow-hidden max-h-[85dvh] flex flex-col"
          >
            <div className="px-4 py-3.5 border-b border-[#CBD5E1] dark:border-[#24303C] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-[1rem] text-[#0F172A] dark:text-white truncate">
                  Serviços favoritos
                </h2>
                <p className="text-[0.75rem] text-[#475569] dark:text-slate-400">
                  Escolha até {MAX_FAVORITE_SERVICES} serviços ({favoriteIds.length}/
                  {MAX_FAVORITE_SERVICES} selecionados)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFavoritesModalOpen(false)}
                aria-label="Fechar configuração de favoritos"
                className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-[#334155] dark:text-slate-300 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {limitHint && (
              <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[0.75rem] font-medium text-amber-900 dark:text-amber-200 shrink-0">
                {limitHint}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
              {SERVICES_CATALOG.map((service) => {
                const isSelected = favoriteIds.includes(service.id);
                const disabledByLimit =
                  !isSelected && favoriteIds.length >= MAX_FAVORITE_SERVICES;
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => handleToggleFavorite(service.id)}
                    className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#EBF7F1] dark:bg-[#16794A]/20 border-[#16794A]/50'
                        : disabledByLimit
                        ? 'bg-slate-50/70 dark:bg-[#10171E] border-[#E2E8F0] dark:border-[#24303C] opacity-65'
                        : 'bg-white dark:bg-[#10171E] border-[#E2E8F0] dark:border-[#24303C] hover:bg-[#F6F9FC] dark:hover:bg-[#1B2530]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-2xs"
                        style={{
                          backgroundColor: service.iconBgHex,
                          color: service.iconFgHex,
                        }}
                      >
                        <ServiceGlyph
                          icon={service.icon}
                          className="w-5 h-5"
                          strokeWidth={2.05}
                          style={{ color: service.iconFgHex }}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-[0.875rem] text-[#0F172A] dark:text-white truncate">
                          {service.name}
                        </p>
                        <p className="text-[0.75rem] text-[#475569] dark:text-slate-400 truncate">
                          {service.subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'bg-[#16794A] border-[#16794A] text-white'
                          : 'border-[#94A3B8] dark:border-slate-600 bg-transparent'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 py-3 border-t border-[#CBD5E1] dark:border-[#24303C] shrink-0">
              <button
                type="button"
                onClick={() => setFavoritesModalOpen(false)}
                className="w-full h-11 rounded-xl bg-[#16794A] hover:bg-[#12623C] text-white font-display font-bold text-[0.9375rem] active:scale-[0.98] transition-all"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
