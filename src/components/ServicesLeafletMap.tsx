import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SERVICES_ENDPOINTS } from '../config/servicesEndpoints';
import {
  buildRouteHref,
  formatDistanceCompact,
  LocalServicePlace,
} from '../services/localServicesApi';
import {
  buildOsmContributeUrl,
  SavedPlace,
  SavedPlaceStatus,
} from '../services/savedPlacesService';
import { openExternalUrl } from '../utils/doraBridge';

export interface LeafletActiveRoute {
  coordinates: Array<[number, number]>;
  origin: { lat: number; lng: number; label: string };
  destination: { lat: number; lng: number; label: string };
}

interface ServicesLeafletMapProps {
  centerLat: number;
  centerLng: number;
  places: LocalServicePlace[];
  accentHex: string;
  selectedPlaceId?: string | null;
  onSelectPlace?: (place: LocalServicePlace) => void;
  onRouteToPlace?: (place: LocalServicePlace) => void;
  savedPlacesById?: Record<string, SavedPlace>;
  onToggleSavePlace?: (place: LocalServicePlace, status: SavedPlaceStatus) => void;
  onEditPlaceNote?: (place: LocalServicePlace) => void;
  activeRoute?: LeafletActiveRoute | null;
  className?: string;
}

function createPinIcon(accentHex: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 24 : 18;
  const ring = isSelected
    ? '0 0 0 5px rgba(255,255,255,0.94), 0 4px 12px rgba(0,0,0,0.4)'
    : '0 0 0 3px rgba(255,255,255,0.94), 0 2px 6px rgba(0,0,0,0.32)';
  return L.divIcon({
    className: 'dora-leaflet-pin',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${accentHex};box-shadow:${ring};transition:transform 150ms ease;"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'dora-leaflet-user-dot',
    html: `<span style="display:block;width:16px;height:16px;border-radius:9999px;background:#16794A;border:3px solid #FFFFFF;box-shadow:0 0 0 5px rgba(22,121,74,0.28),0 2px 6px rgba(0,0,0,0.35);"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function createRouteEndpointIcon(kind: 'origin' | 'destination'): L.DivIcon {
  const isOrigin = kind === 'origin';
  const bg = isOrigin ? '#16A34A' : '#DC2626';
  const ring = isOrigin ? 'rgba(22,163,74,0.28)' : 'rgba(220,38,38,0.28)';
  const letter = isOrigin ? 'A' : 'B';
  return L.divIcon({
    className: `dora-leaflet-route-${kind}`,
    html: `<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};color:#FFFFFF;font-weight:700;font-size:12px;font-family:var(--font-sans);border:3px solid #FFFFFF;box-shadow:0 0 0 4px ${ring},0 3px 10px rgba(0,0,0,0.32);">${letter}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

function buildSafePopupNode(
  place: LocalServicePlace,
  options: {
    savedPlace?: SavedPlace;
    onRouteToPlace?: (place: LocalServicePlace) => void;
    onToggleSavePlace?: (place: LocalServicePlace, status: SavedPlaceStatus) => void;
    onEditPlaceNote?: (place: LocalServicePlace) => void;
  }
): HTMLElement {
  const { savedPlace, onRouteToPlace, onToggleSavePlace, onEditPlaceNote } = options;
  const root = document.createElement('div');
  root.style.minWidth = '195px';
  root.style.maxWidth = '255px';
  root.style.fontFamily = 'var(--font-sans)';

  const title = document.createElement('div');
  title.textContent = place.name;
  title.style.fontWeight = '600';
  title.style.fontSize = '14px';
  title.style.lineHeight = '1.3';
  title.style.color = '#0F172A';
  root.appendChild(title);

  const meta = document.createElement('div');
  const distText = formatDistanceCompact(place.distanceMeters);
  meta.textContent = distText ? `${place.categoryLabel} · ${distText}` : place.categoryLabel;
  meta.style.fontSize = '11.5px';
  meta.style.color = '#475569';
  meta.style.marginTop = '3px';
  root.appendChild(meta);

  if (place.address) {
    const addr = document.createElement('div');
    addr.textContent = place.address;
    addr.style.fontSize = '11.5px';
    addr.style.color = '#334155';
    addr.style.marginTop = '4px';
    root.appendChild(addr);
  }

  if (savedPlace?.note) {
    const noteEl = document.createElement('div');
    noteEl.textContent = `Nota: ${savedPlace.note}`;
    noteEl.style.fontSize = '11.5px';
    noteEl.style.color = '#1E293B';
    noteEl.style.background = '#F8FAFC';
    noteEl.style.border = '1px solid #E2E8F0';
    noteEl.style.borderRadius = '8px';
    noteEl.style.padding = '4px 7px';
    noteEl.style.marginTop = '5px';
    root.appendChild(noteEl);
  }

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.flexWrap = 'wrap';
  actions.style.gap = '5px';
  actions.style.marginTop = '8px';

  const styleChip = (el: HTMLElement, activeBg?: string, activeColor?: string, activeBorder?: string) => {
    el.style.display = 'inline-flex';
    el.style.alignItems = 'center';
    el.style.justifyContent = 'center';
    el.style.padding = '4px 9px';
    el.style.borderRadius = '8px';
    el.style.background = activeBg || '#F1F5F9';
    el.style.color = activeColor || '#1E293B';
    el.style.fontWeight = '600';
    el.style.fontSize = '11.5px';
    el.style.border = `1px solid ${activeBorder || '#CBD5E1'}`;
    el.style.cursor = 'pointer';
    el.style.textDecoration = 'none';
  };

  if (onRouteToPlace) {
    const routeBtn = document.createElement('button');
    routeBtn.type = 'button';
    routeBtn.textContent = 'Rota';
    styleChip(routeBtn);
    routeBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onRouteToPlace(place);
    });
    actions.appendChild(routeBtn);
  } else {
    const route = buildRouteHref(place.lat, place.lng, place.name);
    const goLink = document.createElement('a');
    goLink.href = route.href;
    goLink.textContent = 'Rota';
    styleChip(goLink);
    goLink.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openExternalUrl(route.href);
    });
    actions.appendChild(goLink);
  }

  if (onToggleSavePlace) {
    const isFav = savedPlace?.status === 'favorite';
    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.textContent = isFav ? '★ Favorito' : '☆ Favorito';
    styleChip(
      favBtn,
      isFav ? '#FEF3C7' : undefined,
      isFav ? '#92400E' : undefined,
      isFav ? '#F59E0B' : undefined
    );
    favBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onToggleSavePlace(place, 'favorite');
    });
    actions.appendChild(favBtn);

    const isVisited = savedPlace?.status === 'visited';
    const visitedBtn = document.createElement('button');
    visitedBtn.type = 'button';
    visitedBtn.textContent = isVisited ? '✓ Já fui' : 'Já fui';
    styleChip(
      visitedBtn,
      isVisited ? '#EBF7F1' : undefined,
      isVisited ? '#115E39' : undefined,
      isVisited ? '#16794A' : undefined
    );
    visitedBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onToggleSavePlace(place, 'visited');
    });
    actions.appendChild(visitedBtn);
  }

  if (onEditPlaceNote) {
    const noteBtn = document.createElement('button');
    noteBtn.type = 'button';
    noteBtn.textContent = savedPlace?.note ? 'Editar nota' : 'Nota';
    styleChip(noteBtn);
    noteBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onEditPlaceNote(place);
    });
    actions.appendChild(noteBtn);
  }

  root.appendChild(actions);

  const osmRow = document.createElement('div');
  osmRow.style.marginTop = '7px';
  osmRow.style.paddingTop = '6px';
  osmRow.style.borderTop = '1px solid #E2E8F0';

  const osmUrl = buildOsmContributeUrl(place.lat, place.lng);
  const osmLink = document.createElement('a');
  osmLink.href = osmUrl;
  osmLink.textContent = 'Contribuir no OpenStreetMap ↗';
  osmLink.style.fontSize = '11px';
  osmLink.style.fontWeight = '600';
  osmLink.style.color = '#16794A';
  osmLink.style.textDecoration = 'none';
  osmLink.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    openExternalUrl(osmUrl);
  });
  osmRow.appendChild(osmLink);
  root.appendChild(osmRow);

  return root;
}

export function ServicesLeafletMap({
  centerLat,
  centerLng,
  places,
  accentHex,
  selectedPlaceId,
  onSelectPlace,
  onRouteToPlace,
  savedPlacesById,
  onToggleSavePlace,
  onEditPlaceNote,
  activeRoute,
  className = 'w-full h-full min-h-[320px]',
}: ServicesLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;
  const onRouteToPlaceRef = useRef(onRouteToPlace);
  onRouteToPlaceRef.current = onRouteToPlace;
  const onToggleSavePlaceRef = useRef(onToggleSavePlace);
  onToggleSavePlaceRef.current = onToggleSavePlace;
  const onEditPlaceNoteRef = useRef(onEditPlaceNote);
  onEditPlaceNoteRef.current = onEditPlaceNote;

  // Mount Leaflet map once with centralized OpenStreetMap tiles (no API key)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [centerLat, centerLng],
      zoom: 14,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(SERVICES_ENDPOINTS.mapTiles.urlTemplate, {
      attribution: SERVICES_ENDPOINTS.mapTiles.attribution,
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);
    const userMarker = L.marker([centerLat, centerLng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 500,
    }).addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    routeLayerRef.current = routeLayer;
    userMarkerRef.current = userMarker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      resizeObserver.observe(el);
    }

    const handleAttributionClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      const anchor = target?.closest('.leaflet-control-attribution a') as HTMLAnchorElement | null;
      if (anchor?.href) {
        ev.preventDefault();
        ev.stopPropagation();
        openExternalUrl(anchor.href);
      }
    };
    el.addEventListener('click', handleAttributionClick);

    return () => {
      el.removeEventListener('click', handleAttributionClick);
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      userMarkerRef.current = null;
      markerByIdRef.current.clear();
    };
  }, []);

  // Update center & user location pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([centerLat, centerLng]);
    }
    if (!selectedPlaceId && !activeRoute) {
      map.setView([centerLat, centerLng], Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [centerLat, centerLng, selectedPlaceId, activeRoute]);

  // Render place markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    const boundsCoords: Array<[number, number]> = [[centerLat, centerLng]];

    for (const place of places) {
      const isSelected = Boolean(selectedPlaceId && place.id === selectedPlaceId);
      const marker = L.marker([place.lat, place.lng], {
        icon: createPinIcon(accentHex, isSelected),
        zIndexOffset: isSelected ? 400 : 100,
      });

      const savedPlace = savedPlacesById?.[place.id];
      marker.bindPopup(
        buildSafePopupNode(place, {
          savedPlace,
          onRouteToPlace: (target) => onRouteToPlaceRef.current?.(target),
          onToggleSavePlace: onToggleSavePlaceRef.current
            ? (target, status) => onToggleSavePlaceRef.current?.(target, status)
            : undefined,
          onEditPlaceNote: onEditPlaceNoteRef.current
            ? (target) => onEditPlaceNoteRef.current?.(target)
            : undefined,
        }),
        {
          closeButton: true,
          autoPan: true,
        }
      );

      marker.on('click', () => {
        onSelectPlaceRef.current?.(place);
      });

      marker.addTo(layer);
      markerByIdRef.current.set(place.id, marker);
      boundsCoords.push([place.lat, place.lng]);
    }

    if (activeRoute) {
      return;
    }

    if (selectedPlaceId) {
      const activeMarker = markerByIdRef.current.get(selectedPlaceId);
      if (activeMarker) {
        const ll = activeMarker.getLatLng();
        map.setView(ll, Math.max(map.getZoom(), 15), { animate: true });
        activeMarker.openPopup();
        return;
      }
    }

    if (places.length > 0 && boundsCoords.length > 1) {
      const bounds = L.latLngBounds(boundsCoords.slice(0, 14));
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
      }
    }
  }, [places, accentHex, selectedPlaceId, centerLat, centerLng, activeRoute, savedPlacesById]);

  // Render OSRM route polyline (#1A73E8) + distinct Origin (A) and Destination (B) markers + fitBounds
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();
    if (!activeRoute || activeRoute.coordinates.length === 0) return;

    // Subtle white halo behind the #1A73E8 line for crisp legibility on any map zoom
    L.polyline(activeRoute.coordinates, {
      color: '#FFFFFF',
      weight: 8,
      opacity: 0.78,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(routeLayer);

    const routeLine = L.polyline(activeRoute.coordinates, {
      color: '#1A73E8',
      weight: 5,
      opacity: 0.96,
      lineJoin: 'round',
      lineCap: 'round',
    }).addTo(routeLayer);

    const originPopup = document.createElement('div');
    originPopup.style.fontFamily = 'var(--font-sans)';
    originPopup.style.fontSize = '12.5px';
    originPopup.textContent = `Origem: ${activeRoute.origin.label}`;

    L.marker([activeRoute.origin.lat, activeRoute.origin.lng], {
      icon: createRouteEndpointIcon('origin'),
      zIndexOffset: 700,
    })
      .bindPopup(originPopup)
      .addTo(routeLayer);

    const destPopup = document.createElement('div');
    destPopup.style.fontFamily = 'var(--font-sans)';
    destPopup.style.fontSize = '12.5px';
    destPopup.textContent = `Destino: ${activeRoute.destination.label}`;

    L.marker([activeRoute.destination.lat, activeRoute.destination.lng], {
      icon: createRouteEndpointIcon('destination'),
      zIndexOffset: 720,
    })
      .bindPopup(destPopup)
      .addTo(routeLayer);

    const bounds = routeLine.getBounds();
    bounds.extend([activeRoute.origin.lat, activeRoute.origin.lng]);
    bounds.extend([activeRoute.destination.lat, activeRoute.destination.lng]);
    if (bounds.isValid()) {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16, animate: true });
    }
  }, [activeRoute]);

  return (
    <div
      ref={containerRef}
      className={`relative z-0 bg-[#E2E8F0] dark:bg-[#0F172A] dark:[&_.leaflet-tile-pane]:brightness-[0.84] dark:[&_.leaflet-tile-pane]:contrast-[1.06] ${className}`}
      aria-label="Mapa interativo OpenStreetMap"
    />
  );
}
