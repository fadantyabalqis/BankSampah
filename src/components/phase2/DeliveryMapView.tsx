'use client';

import type * as LeafletType from 'leaflet';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  LocateFixed,
  Navigation,
  Route,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { BSB_COORDS } from '../../data/bsbInitialData';
import {
  BANJARNEGARA_BOUNDS,
  BANJARNEGARA_CENTER,
  clampToBanjarnegara,
  findNearestBanjarnegaraDistrict,
  isWithinBanjarnegara,
  loadBanjarnegaraGeoJson,
} from '../../lib/banjarnegaraGeoJson';
import { haversineDistanceKm } from '../../lib/validators';

export interface MapDestinationPin {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
  status?: string;
  pinColor?: string;
}

interface RoadRouteStep {
  instruction: string;
  distanceText: string;
}

interface RoadRouteData {
  coordinates: [number, number][];
  distanceKm: number;
  durationMin: number;
  steps: RoadRouteStep[];
  source: 'osrm' | 'fallback';
}

interface DeliveryMapViewProps {
  mode: 'picker' | 'tracker' | 'dispatch';
  selectedLat?: number;
  selectedLng?: number;
  onSelectLocation?: (lat: number, lng: number, distanceKm: number) => void;
  pins?: MapDestinationPin[];
  heightClass?: string;
  pickerLabel?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(
  L: typeof LeafletType,
  color: string,
  labelText: string,
): LeafletType.DivIcon {
  const safeLabel = escapeHtml(labelText);
  return L.divIcon({
    className: 'custom-bsb-pin',
    html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-10px,-10px);">
      <span style="width:14px;height:14px;border-radius:9999px;background:${color};border:2px solid #FFFFFF;box-shadow:0 1px 3px rgba(15,36,26,0.35);display:inline-block;"></span>
      <span style="background:#133828;color:#FFFFFF;border:1px solid #C7D8CE;font-family:'Space Mono',monospace;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;white-space:nowrap;text-transform:uppercase;">${safeLabel}</span>
    </div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

const EMPTY_PINS: MapDestinationPin[] = [];
const clientRouteCache = new Map<string, RoadRouteData>();

async function fetchRoadRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  signal?: AbortSignal,
): Promise<RoadRouteData> {
  const cacheKey = `${fromLat.toFixed(4)},${fromLng.toFixed(4)}->${toLat.toFixed(4)},${toLng.toFixed(4)}`;
  const cached = clientRouteCache.get(cacheKey);
  if (cached) return cached;

  const straightDist = haversineDistanceKm(fromLat, fromLng, toLat, toLng);
  const fallback: RoadRouteData = {
    coordinates: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    distanceKm: straightDist,
    durationMin: Math.max(1, Math.round((straightDist / 30) * 60)),
    steps: [],
    source: 'fallback',
  };

  try {
    const params = new URLSearchParams({
      fromLat: String(fromLat),
      fromLng: String(fromLng),
      toLat: String(toLat),
      toLng: String(toLng),
    });
    const res = await fetch(`/api/public/route?${params.toString()}`, { signal });
    if (!res.ok) return fallback;
    const json = (await res.json()) as { ok?: boolean; route?: RoadRouteData };
    if (
      !json.ok ||
      !json.route ||
      !Array.isArray(json.route.coordinates) ||
      json.route.coordinates.length < 2
    ) {
      return fallback;
    }
    if (json.route.source === 'osrm') {
      if (clientRouteCache.size >= 150) {
        const firstKey = clientRouteCache.keys().next().value;
        if (firstKey) clientRouteCache.delete(firstKey);
      }
      clientRouteCache.set(cacheKey, json.route);
    }
    return json.route;
  } catch {
    return fallback;
  }
}

export const DeliveryMapView: React.FC<DeliveryMapViewProps> = ({
  mode,
  selectedLat = -7.386,
  selectedLng = 109.633,
  onSelectLocation,
  pins = EMPTY_PINS,
  heightClass = 'h-[320px]',
  pickerLabel = 'Titik Kirim Anda',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletType.Map | null>(null);
  const geoLayerRef = useRef<LeafletType.LayerGroup | null>(null);
  const markerLayerRef = useRef<LeafletType.LayerGroup | null>(null);
  const routeLayerRef = useRef<LeafletType.LayerGroup | null>(null);
  const leafletRef = useRef<typeof LeafletType | null>(null);
  const onSelectLocationRef = useRef(onSelectLocation);
  onSelectLocationRef.current = onSelectLocation;
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const pinsKey = pins
    .map((p) => `${p.id}:${p.lat}:${p.lng}:${p.label}:${p.pinColor ?? ''}`)
    .join('|');
  const lastRouteNotifyRef = useRef<string>('');

  const [mapReady, setMapReady] = useState(false);
  const [geoSource, setGeoSource] = useState<'local' | 'remote' | 'fallback' | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [roadRoute, setRoadRoute] = useState<RoadRouteData | null>(null);
  const [geoStatus, setGeoStatus] = useState<{
    type: 'ok' | 'warn' | 'err';
    message: string;
    showNewTabLink?: boolean;
  } | null>(null);

  const clampedSelected = clampToBanjarnegara(selectedLat, selectedLng);
  const nearestDistrict = findNearestBanjarnegaraDistrict(
    clampedSelected.lat,
    clampedSelected.lng,
  );

  // Initialize Leaflet map once per mode
  useEffect(() => {
    let active = true;
    if (!containerRef.current || mapRef.current) return;

    void import('leaflet').then((mod) => {
      if (!active || !containerRef.current || mapRef.current) return;
      const L = mod.default;
      leafletRef.current = L;

      const banjarBounds = L.latLngBounds(
        BANJARNEGARA_BOUNDS.southWest,
        BANJARNEGARA_BOUNDS.northEast,
      );

      const map = L.map(containerRef.current, {
        center: [BANJARNEGARA_CENTER.lat, BANJARNEGARA_CENTER.lng],
        zoom: 12,
        minZoom: 10,
        maxZoom: 18,
        maxBounds: banjarBounds.pad(0.06),
        maxBoundsViscosity: 0.9,
        scrollWheelZoom: false,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors · Fokus Kab. Banjarnegara',
        maxZoom: 18,
      }).addTo(map);

      const geoGroup = L.layerGroup().addTo(map);
      const routeGroup = L.layerGroup().addTo(map);
      const markerGroup = L.layerGroup().addTo(map);
      geoLayerRef.current = geoGroup;
      routeLayerRef.current = routeGroup;
      markerLayerRef.current = markerGroup;
      mapRef.current = map;

      void loadBanjarnegaraGeoJson().then((loaded) => {
        if (
          !active ||
          mapRef.current !== map ||
          !geoLayerRef.current ||
          !leafletRef.current ||
          !containerRef.current?.isConnected
        ) {
          return;
        }
        setGeoSource(loaded.source);
        L.geoJSON(loaded.data, {
          interactive: false,
          style: () => ({
            color: '#1B5E3A',
            weight: 2,
            opacity: 0.55,
            fillColor: '#1B5E3A',
            fillOpacity: 0.04,
          }),
          pointToLayer: (_feature, latlng) =>
            L.circleMarker(latlng, {
              radius: 3.5,
              color: '#1B5E3A',
              weight: 1.5,
              opacity: 0.7,
              fillColor: '#FFFFFF',
              fillOpacity: 0.9,
              interactive: true,
            }),
          onEachFeature: (feature, layer) => {
            if (feature.geometry?.type !== 'Point') return;
            const props = (feature.properties ?? {}) as Record<string, unknown>;
            const rawName = String(
              props.name ?? props.kecamatan ?? props.NAMOBJ ?? 'Kecamatan Banjarnegara',
            );
            layer.bindTooltip(escapeHtml(rawName), {
              direction: 'top',
            });
          },
        }).addTo(geoGroup);
      });

      if (mode === 'picker') {
        map.on('click', (e: LeafletType.LeafletMouseEvent) => {
          const cb = onSelectLocationRef.current;
          if (!cb) return;
          const clamped = clampToBanjarnegara(e.latlng.lat, e.latlng.lng);
          const dist = haversineDistanceKm(
            BSB_COORDS.lat,
            BSB_COORDS.lng,
            clamped.lat,
            clamped.lng,
          );
          cb(clamped.lat, clamped.lng, dist);
        });
      }

      setMapReady(true);
    });

    return () => {
      active = false;
      setMapReady(false);
      const currentMap = mapRef.current;
      mapRef.current = null;
      geoLayerRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
      if (currentMap) {
        try {
          currentMap.stop();
          currentMap.off();
          currentMap.remove();
        } catch {
          // Ignore cleanup errors if DOM container was already detached
        }
      }
    };
  }, [mode]);

  // Draw markers & fetch/draw real road routes
  useEffect(() => {
    if (!mapReady) return;
    const map = mapRef.current;
    const markerGroup = markerLayerRef.current;
    const routeGroup = routeLayerRef.current;
    const L = leafletRef.current;
    if (!map || !markerGroup || !routeGroup || !L) return;

    const controller = new AbortController();
    markerGroup.clearLayers();
    routeGroup.clearLayers();

    const originMarker = L.marker([BSB_COORDS.lat, BSB_COORDS.lng], {
      icon: createPinIcon(L, '#1B5E3A', 'Workshop BSB Kasilib'),
    });
    originMarker.bindPopup(
      `<strong>${escapeHtml(BSB_COORDS.label)}</strong><br/>Koordinat: ${BSB_COORDS.lat}, ${BSB_COORDS.lng}`,
    );
    originMarker.addTo(markerGroup);

    if (mode === 'picker' || mode === 'tracker') {
      const destLat = clampedSelected.lat;
      const destLng = clampedSelected.lng;
      const straightDist = haversineDistanceKm(
        BSB_COORDS.lat,
        BSB_COORDS.lng,
        destLat,
        destLng,
      );

      const destMarker = L.marker([destLat, destLng], {
        draggable: mode === 'picker',
        icon: createPinIcon(
          L,
          '#D97706',
          mode === 'picker' ? pickerLabel : 'Titik Lokasi Banjarnegara',
        ),
      });
      destMarker.bindPopup(
        `<strong>${escapeHtml(pickerLabel)}</strong><br/>Kec. ${escapeHtml(nearestDistrict)}, Banjarnegara<br/>Koordinat: ${destLat.toFixed(4)}, ${destLng.toFixed(4)}`,
      );

      if (mode === 'picker') {
        destMarker.on('dragend', () => {
          const cb = onSelectLocationRef.current;
          if (!cb) return;
          const pos = destMarker.getLatLng();
          const clamped = clampToBanjarnegara(pos.lat, pos.lng);
          destMarker.setLatLng([clamped.lat, clamped.lng]);
          const newDist = haversineDistanceKm(
            BSB_COORDS.lat,
            BSB_COORDS.lng,
            clamped.lat,
            clamped.lng,
          );
          cb(clamped.lat, clamped.lng, newDist);
        });
      }
      destMarker.addTo(markerGroup);

      const routeCacheKey = `${BSB_COORDS.lat.toFixed(4)},${BSB_COORDS.lng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}`;
      const cachedRoute = clientRouteCache.get(routeCacheKey);

      const applyRoadRoute = (route: RoadRouteData) => {
        if (
          controller.signal.aborted ||
          mapRef.current !== map ||
          !containerRef.current?.isConnected
        ) {
          return;
        }
        routeGroup.clearLayers();
        setRoadRoute(route);
        setLoadingRoute(false);

        if (route.source === 'osrm') {
          L.polyline(route.coordinates, {
            color: '#FFFFFF',
            weight: 7,
            opacity: 0.85,
            lineJoin: 'round',
          }).addTo(routeGroup);

          const roadLine = L.polyline(route.coordinates, {
            color: '#1B5E3A',
            weight: 4.5,
            opacity: 0.94,
            lineJoin: 'round',
          }).addTo(routeGroup);

          destMarker.setPopupContent(
            `<strong>${escapeHtml(pickerLabel)}</strong><br/>Kec. ${escapeHtml(nearestDistrict)}, Banjarnegara<br/>Rute Jalan: <strong>${route.distanceKm} km</strong> (~${route.durationMin} mnt)`,
          );

          map.fitBounds(roadLine.getBounds().pad(0.22), {
            maxZoom: 14,
            animate: false,
          });

          if (mode === 'picker' && onSelectLocationRef.current) {
            const notifyKey = `${destLat.toFixed(4)},${destLng.toFixed(4)}:${route.distanceKm}`;
            if (lastRouteNotifyRef.current !== notifyKey) {
              lastRouteNotifyRef.current = notifyKey;
              onSelectLocationRef.current(destLat, destLng, route.distanceKm);
            }
          }
        } else {
          L.polyline(
            [
              [BSB_COORDS.lat, BSB_COORDS.lng],
              [destLat, destLng],
            ],
            {
              color: '#1B5E3A',
              weight: 2.5,
              opacity: 0.55,
              dashArray: '6 6',
            },
          ).addTo(routeGroup);
          destMarker.setPopupContent(
            `<strong>${escapeHtml(pickerLabel)}</strong><br/>Kec. ${escapeHtml(nearestDistrict)}, Banjarnegara<br/>Estimasi Jarak Lurus: ${straightDist} km`,
          );
        }
      };

      if (cachedRoute) {
        applyRoadRoute(cachedRoute);
      } else {
        // Show temporary faint preview line while real road route loads
        L.polyline(
          [
            [BSB_COORDS.lat, BSB_COORDS.lng],
            [destLat, destLng],
          ],
          {
            color: '#1B5E3A',
            weight: 2.5,
            opacity: 0.45,
            dashArray: '6 6',
          },
        ).addTo(routeGroup);

        map.fitBounds(
          L.latLngBounds([
            [BSB_COORDS.lat, BSB_COORDS.lng],
            [destLat, destLng],
          ]).pad(0.28),
          { maxZoom: 13, animate: false },
        );

        setLoadingRoute(true);
        void fetchRoadRoute(
          BSB_COORDS.lat,
          BSB_COORDS.lng,
          destLat,
          destLng,
          controller.signal,
        ).then(applyRoadRoute);
      }
    } else if (mode === 'dispatch') {
      const points: [number, number][] = [[BSB_COORDS.lat, BSB_COORDS.lng]];
      const clampedPins = pinsRef.current.map((pin) => {
        const clamped = clampToBanjarnegara(pin.lat, pin.lng);
        points.push([clamped.lat, clamped.lng]);
        return { pin, clamped };
      });

      clampedPins.forEach(({ pin, clamped }) => {
        const m = L.marker([clamped.lat, clamped.lng], {
          icon: createPinIcon(L, pin.pinColor ?? '#1B5E3A', pin.label),
        });
        const dist = haversineDistanceKm(
          BSB_COORDS.lat,
          BSB_COORDS.lng,
          clamped.lat,
          clamped.lng,
        );
        const kec = findNearestBanjarnegaraDistrict(clamped.lat, clamped.lng);
        m.bindPopup(
          `<strong>${escapeHtml(pin.label)}</strong><br/>${escapeHtml(pin.sublabel ?? '')}<br/>Wilayah: Kec. ${escapeHtml(kec)} · Jarak lurus: ${dist} km`,
        );
        m.addTo(markerGroup);

        const placeholderLine = L.polyline(
          [
            [BSB_COORDS.lat, BSB_COORDS.lng],
            [clamped.lat, clamped.lng],
          ],
          { color: pin.pinColor ?? '#1B5E3A', weight: 2, opacity: 0.45, dashArray: '5 5' },
        ).addTo(routeGroup);

        void fetchRoadRoute(
          BSB_COORDS.lat,
          BSB_COORDS.lng,
          clamped.lat,
          clamped.lng,
          controller.signal,
        ).then((route) => {
          if (
            controller.signal.aborted ||
            mapRef.current !== map ||
            !containerRef.current?.isConnected ||
            route.source !== 'osrm'
          ) {
            return;
          }
          routeGroup.removeLayer(placeholderLine);
          L.polyline(route.coordinates, {
            color: '#FFFFFF',
            weight: 5,
            opacity: 0.75,
            lineJoin: 'round',
          }).addTo(routeGroup);
          L.polyline(route.coordinates, {
            color: pin.pinColor ?? '#1B5E3A',
            weight: 3,
            opacity: 0.9,
            lineJoin: 'round',
          }).addTo(routeGroup);
          m.setPopupContent(
            `<strong>${escapeHtml(pin.label)}</strong><br/>${escapeHtml(pin.sublabel ?? '')}<br/>Wilayah: Kec. ${escapeHtml(kec)} · Rute Jalan: <strong>${route.distanceKm} km</strong> (~${route.durationMin} mnt)`,
          );
        });
      });

      if (points.length > 1) {
        map.fitBounds(L.latLngBounds(points).pad(0.22), {
          maxZoom: 13,
          animate: false,
        });
      } else {
        map.setView([BANJARNEGARA_CENTER.lat, BANJARNEGARA_CENTER.lng], 11, {
          animate: false,
        });
      }
    }

    return () => {
      controller.abort();
    };
  }, [
    mapReady,
    mode,
    clampedSelected.lat,
    clampedSelected.lng,
    nearestDistrict,
    pinsKey,
    pickerLabel,
  ]);

  const fallbackDistance = haversineDistanceKm(
    BSB_COORDS.lat,
    BSB_COORDS.lng,
    clampedSelected.lat,
    clampedSelected.lng,
  );
  const displayDistanceKm = roadRoute?.distanceKm ?? fallbackDistance;
  const displayDurationMin = roadRoute?.durationMin;

  const handleDetectMyLocation = () => {
    if (!onSelectLocation) return;

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoStatus({
        type: 'err',
        message: 'Browser atau perangkat Anda tidak mendukung deteksi lokasi GPS.',
      });
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGeoStatus({
        type: 'err',
        message: 'Deteksi lokasi memerlukan koneksi HTTPS yang aman.',
      });
      return;
    }

    setIsLocating(true);
    setGeoStatus(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const rawLat = Math.round(position.coords.latitude * 10000) / 10000;
        const rawLng = Math.round(position.coords.longitude * 10000) / 10000;
        const inside = isWithinBanjarnegara(rawLat, rawLng);
        const target = inside
          ? { lat: rawLat, lng: rawLng }
          : clampToBanjarnegara(rawLat, rawLng);
        const dist = haversineDistanceKm(
          BSB_COORDS.lat,
          BSB_COORDS.lng,
          target.lat,
          target.lng,
        );

        onSelectLocation(target.lat, target.lng, dist);

        const kec = findNearestBanjarnegaraDistrict(target.lat, target.lng);
        if (inside) {
          setGeoStatus({
            type: 'ok',
            message: `Lokasi Anda terdeteksi di Kec. ${kec} (${target.lat.toFixed(4)}, ${target.lng.toFixed(4)} · akurasi ±${Math.round(position.coords.accuracy)} m). Rute jalan sedang ditampilkan dari Workshop BSB Kasilib.`,
          });
        } else {
          setGeoStatus({
            type: 'warn',
            message: `GPS terdeteksi di (${rawLat.toFixed(4)}, ${rawLng.toFixed(4)}) di luar batas Kab. Banjarnegara. Titik diarahkan ke batas wilayah Kec. ${kec}; rute jalan disesuaikan dan Anda bisa menggeser pin bila perlu.`,
          });
        }
        setIsLocating(false);
      },
      (err) => {
        const inIframe =
          typeof window !== 'undefined' && window.self !== window.top;
        const policyBlocked =
          /permissions policy|not allowed|blocked/i.test(err.message || '');
        let message = 'Gagal mendeteksi lokasi Anda saat ini.';
        let showNewTabLink = false;
        if (err.code === err.PERMISSION_DENIED) {
          if (inIframe || policyBlocked) {
            message =
              'Izin lokasi ditolak atau diblokir oleh frame preview. Anda tidak perlu menjalankan di lokal: izinkan lokasi di browser lalu muat ulang, atau buka halaman di tab baru.';
            showNewTabLink = true;
          } else {
            message =
              'Izin akses lokasi ditolak oleh browser. Klik ikon gembok/izin di samping alamat URL browser, pilih Izinkan Lokasi, lalu coba lagi.';
          }
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message =
            'Sinyal lokasi tidak tersedia. Pastikan GPS atau lokasi perangkat aktif.';
        } else if (err.code === err.TIMEOUT) {
          message =
            'Waktu deteksi lokasi habis. Coba lagi atau klik langsung di peta.';
        }
        setGeoStatus({ type: 'err', message, showNewTabLink });
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  };

  const googleMapsDirUrl = `https://www.google.com/maps/dir/?api=1&origin=${BSB_COORDS.lat},${BSB_COORDS.lng}&destination=${clampedSelected.lat},${clampedSelected.lng}&travelmode=driving`;

  return (
    <div className="space-y-3">
      {mode === 'picker' && onSelectLocation && (
        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[var(--text-muted)]">
              Klik peta Kab. Banjarnegara, geser pin, atau deteksi lokasi Anda saat ini.
            </span>
            <button
              type="button"
              onClick={handleDetectMyLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              {isLocating ? 'Mendeteksi Lokasi...' : 'Deteksi Lokasi Saya'}
            </button>
          </div>
          {geoStatus && (
            <div
              role="status"
              className={`px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                geoStatus.type === 'ok'
                  ? 'ds-status-ok'
                  : geoStatus.type === 'warn'
                    ? 'ds-status-warn'
                    : 'ds-status-err'
              }`}
            >
              <span>{geoStatus.message}</span>
              {geoStatus.showNewTabLink && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 cprep-btn-glass font-semibold whitespace-nowrap"
                >
                  Buka di Tab Baru
                </a>
              )}
            </div>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-lg border border-[var(--border)] overflow-hidden bg-[var(--surface-strong)]`}
      />

      <div className="text-xs text-[var(--text-muted)] cprep-surface-strong px-3.5 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Fokus Peta: <strong className="text-[var(--text-primary)]">Kabupaten Banjarnegara</strong>
            {geoSource
              ? ` (${geoSource === 'local' ? 'Batas Kecamatan Lokal' : geoSource === 'remote' ? 'GeoJSON Kecamatan' : '20 Titik Kecamatan'})`
              : ''}
          </span>
          {mode !== 'dispatch' ? (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Kecamatan:{' '}
                <strong className="text-[var(--text-primary)]">{nearestDistrict}</strong>
              </span>
              <span>
                Titik:{' '}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {clampedSelected.lat.toFixed(4)}, {clampedSelected.lng.toFixed(4)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Route className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                {loadingRoute ? (
                  <span className="text-[var(--text-muted)]">Menghitung rute jalan...</span>
                ) : (
                  <>
                    {roadRoute?.source === 'osrm' ? 'Rute Jalan:' : 'Estimasi Jarak:'}{' '}
                    <strong className="text-[var(--accent-text)] tabular-nums">
                      {displayDistanceKm} km
                    </strong>
                    {displayDurationMin ? (
                      <span className="text-[var(--text-primary)] font-semibold tabular-nums">
                        (~{displayDurationMin} mnt)
                      </span>
                    ) : null}
                  </>
                )}
              </span>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Pusat BSB Kasilib:{' '}
              <strong className="text-[var(--text-primary)] tabular-nums">-7.394, 109.619</strong>
            </span>
          )}
        </div>

        {mode !== 'dispatch' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            {roadRoute && roadRoute.steps.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowSteps((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                {showSteps ? 'Sembunyikan' : 'Lihat'} Petunjuk Rute Jalan ({roadRoute.steps.length}{' '}
                segmen)
                {showSteps ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="text-[var(--text-muted)]">
                Garis hijau mengikuti jalur jalan raya dari Workshop BSB Kasilib ke titik lokasi.
              </span>
            )}

            <a
              href={googleMapsDirUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] underline"
            >
              Navigasi Google Maps
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {mode !== 'dispatch' && showSteps && roadRoute && roadRoute.steps.length > 0 && (
          <ol className="pt-2 border-t border-[var(--border)] space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {roadRoute.steps.map((step, idx) => (
              <li
                key={`${idx}-${step.instruction}`}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-[var(--text-primary)]">
                  <strong className="font-mono text-[var(--accent-text)] mr-1.5">
                    {idx + 1}.
                  </strong>
                  {step.instruction}
                </span>
                <span className="font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                  {step.distanceText}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
