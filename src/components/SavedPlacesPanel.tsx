import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Map as MapIcon,
  Navigation,
  Pencil,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildOsmContributeUrl,
  SavedPlace,
  SavedPlaceStatus,
} from '../services/savedPlacesService';
import {
  formatDistanceCompact,
  haversineDistanceMeters,
  ServiceGeoLocation,
} from '../services/localServicesApi';
import { openExternalUrl } from '../utils/doraBridge';

type SavedFilter = 'all' | SavedPlaceStatus;

interface SavedPlacesPanelProps {
  places: SavedPlace[];
  currentLocation: ServiceGeoLocation | null;
  accentHex: string;
  onCenterOnMap: (place: SavedPlace) => void;
  onRouteToPlace: (place: SavedPlace) => void;
  onToggleStatus: (place: SavedPlace, status: SavedPlaceStatus) => void;
  onSaveNote: (place: SavedPlace, note: string) => void;
  onRemovePlace: (id: string) => void;
  onExportBackup: () => number;
  onImportBackupJson: (raw: string) => { importedCount: number; totalCount: number };
}

export function SavedPlacesPanel({
  places,
  currentLocation,
  accentHex,
  onCenterOnMap,
  onRouteToPlace,
  onToggleStatus,
  onSaveNote,
  onRemovePlace,
  onExportBackup,
  onImportBackupJson,
}: SavedPlacesPanelProps) {
  const [filter, setFilter] = useState<SavedFilter>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const counts = useMemo(() => {
    let fav = 0;
    let visited = 0;
    for (const p of places) {
      if (p.status === 'favorite') fav += 1;
      else if (p.status === 'visited') visited += 1;
    }
    return { all: places.length, favorite: fav, visited };
  }, [places]);

  const filteredPlaces = useMemo(() => {
    if (filter === 'all') return places;
    return places.filter((p) => p.status === filter);
  }, [places, filter]);

  const handleExport = () => {
    const count = onExportBackup();
    setFeedback({
      kind: 'ok',
      text:
        count === 0
          ? 'Backup vazio exportado (.json).'
          : `Backup exportado com ${count} ${count === 1 ? 'local' : 'locais'}.`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { importedCount, totalCount } = onImportBackupJson(text);
      setFeedback({
        kind: 'ok',
        text: `Importado: ${importedCount} ${importedCount === 1 ? 'local' : 'locais'} mesclados (total: ${totalCount}).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Erro ao importar backup.',
      });
    }
  };


  return (
    <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 pb-8">
      {/* Filter tabs + Backup/Sync actions */}
      <div className="bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#24303C] rounded-2xl p-3 space-y-2.5 shadow-2xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all' as SavedFilter, label: `Todos (${counts.all})` },
              { id: 'favorite' as SavedFilter, label: `Favoritos (${counts.favorite})` },
              { id: 'visited' as SavedFilter, label: `Já fui (${counts.visited})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-[0.75rem] font-bold transition-colors border ${
                  active
                    ? 'text-white border-transparent shadow-2xs'
                    : 'bg-[#F8FAFC] dark:bg-[#10171E] text-[#334155] dark:text-slate-300 border-[#CBD5E1] dark:border-[#24303C]'
                }`}
                style={active ? { backgroundColor: accentHex } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Persistence: Export JSON + Import JSON */}
        <div className="flex items-center flex-wrap gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Importar backup (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-[0.75rem] flex items-center justify-between gap-2 border ${
              feedback.kind === 'ok'
                ? 'bg-[#EBF7F1] dark:bg-[#16794A]/20 border-[#B7DFC9] dark:border-[#16794A]/40 text-[#115E39] dark:text-[#86EFAC]'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span className="leading-snug">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Fechar aviso"
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Saved Places List */}
      {filteredPlaces.length === 0 ? (
        <div className="bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#24303C] rounded-2xl p-6 text-center space-y-1.5 shadow-2xs">
          <p className="font-display font-bold text-[0.9375rem] text-[#0F172A] dark:text-white">
            {filter === 'all'
              ? 'Nenhum local salvo ainda'
              : filter === 'favorite'
              ? 'Nenhum favorito salvo'
              : 'Nenhum local marcado como "Já fui"'}
          </p>
          <p className="text-[0.8125rem] text-[#475569] dark:text-slate-400 leading-relaxed">
            Marque lugares no Mapa ou nos Serviços como <strong>Favorito</strong> ou{' '}
            <strong>Já fui</strong> para acessá-los rapidamente aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPlaces.map((place) => {
          const distanceMeters = currentLocation
            ? haversineDistanceMeters(
                currentLocation.lat,
                currentLocation.lng,
                place.lat,
                place.lon
              )
            : null;
          const distText =
            distanceMeters !== null ? formatDistanceCompact(distanceMeters) : '';
          const isEditingNote = editingNoteId === place.id;
          const isFavorite = place.status === 'favorite';

          return (
            <article
              key={place.id}
              className="bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#24303C] rounded-2xl p-3.5 space-y-2 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onCenterOnMap(place)}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="flex items-center gap-1.5">
                    {isFavorite ? (
                      <Star
                        className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Check
                        className="w-4 h-4 text-[#16794A] dark:text-[#34D399] shrink-0"
                        strokeWidth={2.6}
                        aria-hidden="true"
                      />
                    )}
                    <h3 className="text-[16px] font-medium text-[#0F172A] dark:text-white leading-snug break-words group-hover:underline">
                      {place.name}
                    </h3>
                  </div>
                  <p className="text-[0.8125rem] text-[#64748B] dark:text-slate-400 leading-snug break-words mt-0.5">
                    <span>{place.category}</span>
                    {place.address ? <span>{` · ${place.address}`}</span> : null}
                  </p>
                </button>

                {distText && (
                  <span className="text-[0.75rem] text-[#475569] dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                    {distText}
                  </span>
                )}
              </div>

              {/* Personal Note Display / Inline Editor */}
              {isEditingNote ? (
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#10171E] border border-[#CBD5E1] dark:border-[#24303C] p-2.5 space-y-2">
                  <input
                    type="text"
                    value={noteDraft}
                    maxLength={180}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Escreva uma anotação curta sobre este local..."
                    autoFocus
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#151E27] border border-[#CBD5E1] dark:border-[#2C3A47] text-[0.8125rem] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#16794A]/40"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      className="px-2.5 py-1 rounded-lg text-[0.75rem] font-medium text-[#475569] dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveNote(place, noteDraft);
                        setEditingNoteId(null);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#16794A] text-white text-[0.75rem] font-semibold"
                    >
                      Salvar nota
                    </button>
                  </div>
                </div>
              ) : (
                place.note && (
                  <p className="text-[0.8125rem] text-[#334155] dark:text-slate-300 bg-[#F8FAFC] dark:bg-[#10171E] border border-slate-200/80 dark:border-slate-800 rounded-xl px-2.5 py-1.5 leading-snug break-words">
                    {place.note}
                  </p>
                )
              )}

              {/* Actions */}
              <div className="pt-1 flex items-center flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onRouteToPlace(place)}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-semibold inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rota</span>
                </button>

                <button
                  type="button"
                  onClick={() => onCenterOnMap(place)}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-semibold inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mapa</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onToggleStatus(place, isFavorite ? 'visited' : 'favorite')
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-medium inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  {isFavorite ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Marcar Já fui</span>
                    </>
                  ) : (
                    <>
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mover p/ Favoritos</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(place.id);
                    setNoteDraft(place.note || '');
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-medium inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{place.note ? 'Editar nota' : 'Nota'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openExternalUrl(buildOsmContributeUrl(place.lat, place.lon))}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#1E293B] dark:text-slate-200 text-[0.75rem] font-medium inline-flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>OSM</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRemovePlace(place.id)}
                  aria-label={`Remover ${place.name}`}
                  className="min-h-[34px] px-2 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-[0.75rem] font-medium inline-flex items-center justify-center hover:bg-rose-100 dark:hover:bg-rose-950/55 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
          })}
        </div>
      )}
    </div>
  );
}
