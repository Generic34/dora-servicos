import { useCallback, useEffect, useState } from 'react';

export type SavedPlaceStatus = 'favorite' | 'visited';

export interface SavedPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  address: string;
  note?: string;
  status: SavedPlaceStatus;
  updatedAt: number;
}

interface SavedPlacesEnvelope {
  version: 1;
  places: SavedPlace[];
  deleted: Record<string, number>;
}

const STORAGE_KEY = 'dora_saved_places_v1';
const CHANGE_EVENT = 'dora:saved-places-changed';

function isValidCoordinate(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function normalizePlace(raw: unknown): SavedPlace | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const lat = isValidCoordinate(obj.lat) ? obj.lat : Number(obj.lat);
  const lonRaw = obj.lon !== undefined ? obj.lon : obj.lng;
  const lon = isValidCoordinate(lonRaw) ? lonRaw : Number(lonRaw);

  if (!id || !name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;

  const status: SavedPlaceStatus = obj.status === 'visited' ? 'visited' : 'favorite';
  const category =
    typeof obj.category === 'string' && obj.category.trim() ? obj.category.trim() : 'Local';
  const address = typeof obj.address === 'string' ? obj.address.trim() : '';
  const note =
    typeof obj.note === 'string' && obj.note.trim().length > 0 ? obj.note.trim() : undefined;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? Math.floor(obj.updatedAt)
      : Date.now();

  return {
    id,
    name,
    category,
    lat,
    lon,
    address,
    ...(note ? { note } : {}),
    status,
    updatedAt,
  };
}

function normalizeDeletedMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && k.trim() && typeof v === 'number' && Number.isFinite(v) && v > 0) {
      result[k.trim()] = Math.floor(v);
    }
  }
  return result;
}

function readEnvelope(): SavedPlacesEnvelope {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, places: [], deleted: {} };
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const places = parsed
        .map(normalizePlace)
        .filter((p): p is SavedPlace => p !== null)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      return { version: 1, places, deleted: {} };
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const rawPlaces = Array.isArray(obj.places) ? obj.places : [];
      const places = rawPlaces
        .map(normalizePlace)
        .filter((p): p is SavedPlace => p !== null)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const deleted = normalizeDeletedMap(obj.deleted);
      return { version: 1, places, deleted };
    }
  } catch {
    // Ignore storage read errors
  }
  return { version: 1, places: [], deleted: {} };
}

function writeEnvelope(envelope: SavedPlacesEnvelope): void {
  const sorted: SavedPlacesEnvelope = {
    version: 1,
    places: [...envelope.places].sort((a, b) => b.updatedAt - a.updatedAt),
    deleted: envelope.deleted,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }
}

export function mergeSavedPlaceEnvelopes(
  local: SavedPlacesEnvelope,
  incoming: SavedPlacesEnvelope
): { merged: SavedPlacesEnvelope; changedLocal: boolean; changedIncoming: boolean } {
  const deleted: Record<string, number> = { ...local.deleted };
  for (const [id, ts] of Object.entries(incoming.deleted)) {
    if (!deleted[id] || ts > deleted[id]) {
      deleted[id] = ts;
    }
  }

  const byId = new Map<string, SavedPlace>();
  for (const p of local.places) {
    byId.set(p.id, p);
  }
  for (const p of incoming.places) {
    const existing = byId.get(p.id);
    if (!existing || p.updatedAt > existing.updatedAt) {
      byId.set(p.id, p);
    }
  }

  const finalPlaces: SavedPlace[] = [];
  for (const [id, place] of byId.entries()) {
    const deletedAt = deleted[id] || 0;
    if (deletedAt > place.updatedAt) {
      continue;
    }
    if (deletedAt > 0 && place.updatedAt >= deletedAt) {
      delete deleted[id];
    }
    finalPlaces.push(place);
  }

  finalPlaces.sort((a, b) => b.updatedAt - a.updatedAt);

  const merged: SavedPlacesEnvelope = {
    version: 1,
    places: finalPlaces,
    deleted,
  };

  const serialize = (env: SavedPlacesEnvelope) =>
    JSON.stringify({
      p: [...env.places]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((x) => [x.id, x.status, x.note || '', x.updatedAt, x.name, x.address, x.lat, x.lon]),
      d: Object.entries(env.deleted).sort(([a], [b]) => a.localeCompare(b)),
    });

  const mergedSig = serialize(merged);
  return {
    merged,
    changedLocal: mergedSig !== serialize(local),
    changedIncoming: mergedSig !== serialize(incoming),
  };
}

export function loadSavedPlaces(): SavedPlace[] {
  return readEnvelope().places;
}

export function buildOsmContributeUrl(lat: number, lon: number): string {
  const safeLat = Number.isFinite(lat) ? lat.toFixed(6) : '0';
  const safeLon = Number.isFinite(lon) ? lon.toFixed(6) : '0';
  return `https://www.openstreetmap.org/note/new#map=17/${safeLat}/${safeLon}`;
}

export function upsertSavedPlace(
  input: Omit<SavedPlace, 'updatedAt'> & { updatedAt?: number }
): SavedPlace[] {
  const envelope = readEnvelope();
  const normalized = normalizePlace({
    ...input,
    updatedAt: input.updatedAt ?? Date.now(),
  });
  if (!normalized) return envelope.places;

  const nextPlaces = envelope.places.filter((p) => p.id !== normalized.id);
  nextPlaces.unshift(normalized);

  const nextDeleted = { ...envelope.deleted };
  delete nextDeleted[normalized.id];

  const nextEnvelope: SavedPlacesEnvelope = {
    version: 1,
    places: nextPlaces,
    deleted: nextDeleted,
  };
  writeEnvelope(nextEnvelope);
  return nextEnvelope.places;
}

export function removeSavedPlace(id: string): SavedPlace[] {
  const cleanId = id.trim();
  if (!cleanId) return loadSavedPlaces();

  const envelope = readEnvelope();
  const nextPlaces = envelope.places.filter((p) => p.id !== cleanId);
  const nextDeleted = {
    ...envelope.deleted,
    [cleanId]: Date.now(),
  };

  const nextEnvelope: SavedPlacesEnvelope = {
    version: 1,
    places: nextPlaces,
    deleted: nextDeleted,
  };
  writeEnvelope(nextEnvelope);
  return nextEnvelope.places;
}

export function updateSavedPlaceNote(id: string, note: string): SavedPlace[] {
  const envelope = readEnvelope();
  const existing = envelope.places.find((p) => p.id === id);
  if (!existing) return envelope.places;

  const trimmed = note.trim();
  return upsertSavedPlace({
    ...existing,
    note: trimmed || undefined,
    updatedAt: Date.now(),
  });
}

export function exportSavedPlacesJson(): string {
  const envelope = readEnvelope();
  return JSON.stringify(
    {
      version: 1,
      app: 'dora-social-servicos',
      exportedAt: new Date().toISOString(),
      places: envelope.places,
    },
    null,
    2
  );
}

export function downloadSavedPlacesBackup(): number {
  const envelope = readEnvelope();
  const json = exportSavedPlacesJson();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dora-meus-locais-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return envelope.places.length;
}

export function importSavedPlacesJson(rawJson: string): {
  importedCount: number;
  totalCount: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Arquivo JSON inválido.');
  }

  let incomingList: unknown[] = [];
  let incomingDeleted: Record<string, number> = {};

  if (Array.isArray(parsed)) {
    incomingList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.places)) {
      incomingList = obj.places;
    } else {
      throw new Error('O arquivo não contém uma lista válida de locais salvos.');
    }
    incomingDeleted = normalizeDeletedMap(obj.deleted);
  } else {
    throw new Error('Formato de backup não reconhecido.');
  }

  const normalizedIncoming = incomingList
    .map(normalizePlace)
    .filter((p): p is SavedPlace => p !== null);

  if (normalizedIncoming.length === 0 && incomingList.length > 0) {
    throw new Error('Nenhum local válido foi encontrado no arquivo.');
  }

  const local = readEnvelope();
  const localWithoutRevivedTombstones: SavedPlacesEnvelope = {
    ...local,
    deleted: { ...local.deleted },
  };
  for (const p of normalizedIncoming) {
    if (localWithoutRevivedTombstones.deleted[p.id]) {
      delete localWithoutRevivedTombstones.deleted[p.id];
    }
  }

  const { merged } = mergeSavedPlaceEnvelopes(localWithoutRevivedTombstones, {
    version: 1,
    places: normalizedIncoming,
    deleted: incomingDeleted,
  });

  writeEnvelope(merged);

  return {
    importedCount: normalizedIncoming.length,
    totalCount: merged.places.length,
  };
}

export function useSavedPlaces() {
  const [places, setPlaces] = useState<SavedPlace[]>(() => loadSavedPlaces());

  useEffect(() => {
    const handleUpdate = () => {
      setPlaces(loadSavedPlaces());
    };
    window.addEventListener(CHANGE_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const getSavedPlace = useCallback(
    (id: string): SavedPlace | undefined => places.find((p) => p.id === id),
    [places]
  );

  const togglePlaceStatus = useCallback(
    (
      place: {
        id: string;
        name: string;
        category: string;
        lat: number;
        lon: number;
        address?: string;
        note?: string;
      },
      targetStatus: SavedPlaceStatus
    ) => {
      const existing = loadSavedPlaces().find((p) => p.id === place.id);
      if (existing && existing.status === targetStatus) {
        removeSavedPlace(place.id);
        return null;
      }
      upsertSavedPlace({
        id: place.id,
        name: place.name,
        category: place.category || 'Local',
        lat: place.lat,
        lon: place.lon,
        address: place.address || existing?.address || '',
        note: place.note !== undefined ? place.note : existing?.note,
        status: targetStatus,
      });
      return targetStatus;
    },
    []
  );

  const savePlaceNote = useCallback(
    (
      place: {
        id: string;
        name: string;
        category: string;
        lat: number;
        lon: number;
        address?: string;
      },
      note: string,
      fallbackStatus: SavedPlaceStatus = 'favorite'
    ) => {
      const existing = loadSavedPlaces().find((p) => p.id === place.id);
      const trimmed = note.trim();
      if (existing) {
        updateSavedPlaceNote(existing.id, trimmed);
      } else {
        upsertSavedPlace({
          id: place.id,
          name: place.name,
          category: place.category || 'Local',
          lat: place.lat,
          lon: place.lon,
          address: place.address || '',
          note: trimmed || undefined,
          status: fallbackStatus,
        });
      }
    },
    []
  );

  return {
    places,
    getSavedPlace,
    togglePlaceStatus,
    savePlaceNote,
    removePlace: removeSavedPlace,
    upsertPlace: upsertSavedPlace,
    downloadBackup: downloadSavedPlacesBackup,
    importBackupJson: importSavedPlacesJson,
  };
}
