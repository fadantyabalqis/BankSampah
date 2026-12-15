/**
 * Utilitas pemuatan peta GeoJSON wilayah Kabupaten Banjarnegara per kecamatan.
 * Sumber primer: lokal (/geojson/banjarnegara/...) jika file telah diunduh,
 * fallback otomatis ke raw URL GitHub diskonnekted/exposedland,
 * lalu fallback poligon batas & titik 20 kecamatan Banjarnegara jika offline.
 */

export const BANJARNEGARA_CENTER = {
  lat: -7.386,
  lng: 109.635,
};

export const BANJARNEGARA_BOUNDS = {
  southWest: /** @type {[number, number]} */ ([-7.6, 109.28]),
  northEast: /** @type {[number, number]} */ ([-7.12, 109.94]),
};

export const BANJARNEGARA_DISTRICTS = [
  { name: 'Susukan', slug: 'susukan', lat: -7.475, lng: 109.406 },
  { name: 'Purwareja Klampok', slug: 'purwareja-klampok', lat: -7.477, lng: 109.439 },
  { name: 'Mandiraja', slug: 'mandiraja', lat: -7.468, lng: 109.512 },
  { name: 'Purwanegara', slug: 'purwanegara', lat: -7.439, lng: 109.567 },
  { name: 'Bawang', slug: 'bawang', lat: -7.412, lng: 109.629 },
  { name: 'Banjarnegara', slug: 'banjarnegara', lat: -7.3985, lng: 109.6962 },
  { name: 'Pagedongan', slug: 'pagedongan', lat: -7.464, lng: 109.679 },
  { name: 'Sigaluh', slug: 'sigaluh', lat: -7.396, lng: 109.754 },
  { name: 'Madukara', slug: 'madukara', lat: -7.359, lng: 109.711 },
  { name: 'Banjarmangu', slug: 'banjarmangu', lat: -7.352, lng: 109.687 },
  { name: 'Wanadadi', slug: 'wanadadi', lat: -7.394, lng: 109.619 },
  { name: 'Rakit', slug: 'rakit', lat: -7.427, lng: 109.566 },
  { name: 'Punggelan', slug: 'punggelan', lat: -7.345, lng: 109.575 },
  { name: 'Karangkobar', slug: 'karangkobar', lat: -7.284, lng: 109.723 },
  { name: 'Pagentan', slug: 'pagentan', lat: -7.319, lng: 109.766 },
  { name: 'Pejawaran', slug: 'pejawaran', lat: -7.259, lng: 109.791 },
  { name: 'Batur', slug: 'batur', lat: -7.211, lng: 109.826 },
  { name: 'Wanayasa', slug: 'wanayasa', lat: -7.246, lng: 109.727 },
  { name: 'Kalibening', slug: 'kalibening', lat: -7.243, lng: 109.634 },
  { name: 'Pandanarum', slug: 'pandanarum', lat: -7.295, lng: 109.614 },
];

const RAW_EXPOSEDLAND_BASE =
  'https://raw.githubusercontent.com/diskonnekted/exposedland/main/geojson/per-kecamatan';

/**
 * Fallback GeoJSON Kabupaten Banjarnegara + poligon area utama & 20 titik kecamatan
 * agar peta tetap informatif dan berfungsi penuh meskipun tanpa file GeoJSON eksternal.
 */
export const BANJARNEGARA_FALLBACK_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        name: 'Kabupaten Banjarnegara (Area Layanan BSB)',
        kecamatan: 'Kabupaten Banjarnegara',
        kabupaten: 'Banjarnegara',
        kind: 'boundary',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [109.36, -7.51],
            [109.44, -7.53],
            [109.59, -7.51],
            [109.72, -7.5],
            [109.84, -7.42],
            [109.88, -7.25],
            [109.81, -7.17],
            [109.65, -7.19],
            [109.54, -7.26],
            [109.48, -7.36],
            [109.37, -7.43],
            [109.36, -7.51],
          ],
        ],
      },
    },
    ...BANJARNEGARA_DISTRICTS.map((d) => ({
      type: 'Feature',
      properties: {
        name: `Kec. ${d.name}`,
        kecamatan: d.name,
        kabupaten: 'Banjarnegara',
        kind: 'district_point',
      },
      geometry: {
        type: 'Point',
        coordinates: [d.lng, d.lat],
      },
    })),
  ],
};

let cachedGeoJson = null;

/**
 * Memastikan koordinat tetap berada di wilayah Kabupaten Banjarnegara.
 * @param {number} lat
 * @param {number} lng
 * @returns {{ lat: number, lng: number }}
 */
export function clampToBanjarnegara(lat, lng) {
  const minLat = BANJARNEGARA_BOUNDS.southWest[0];
  const maxLat = BANJARNEGARA_BOUNDS.northEast[0];
  const minLng = BANJARNEGARA_BOUNDS.southWest[1];
  const maxLng = BANJARNEGARA_BOUNDS.northEast[1];
  return {
    lat: Math.round(Math.min(Math.max(lat, minLat), maxLat) * 10000) / 10000,
    lng: Math.round(Math.min(Math.max(lng, minLng), maxLng) * 10000) / 10000,
  };
}

/**
 * Mengecek apakah koordinat berada di dalam batas wilayah Kabupaten Banjarnegara.
 * @param {number} lat
 * @param {number} lng
 * @returns {boolean}
 */
export function isWithinBanjarnegara(lat, lng) {
  const minLat = BANJARNEGARA_BOUNDS.southWest[0];
  const maxLat = BANJARNEGARA_BOUNDS.northEast[0];
  const minLng = BANJARNEGARA_BOUNDS.southWest[1];
  const maxLng = BANJARNEGARA_BOUNDS.northEast[1];
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}

/**
 * Mencari kecamatan terdekat di Kabupaten Banjarnegara dari koordinat tertentu.
 * @param {number} lat
 * @param {number} lng
 * @returns {string}
 */
export function findNearestBanjarnegaraDistrict(lat, lng) {
  let nearest = BANJARNEGARA_DISTRICTS[10]; // Wanadadi default
  let bestDist = Infinity;
  for (const d of BANJARNEGARA_DISTRICTS) {
    const dLat = lat - d.lat;
    const dLng = lng - d.lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDist) {
      bestDist = distSq;
      nearest = d;
    }
  }
  return nearest.name;
}

/**
 * Validasi struktur GeoJSON agar aman di-render oleh Leaflet.
 * @param {unknown} data
 * @returns {boolean}
 */
function isValidGeoJson(data) {
  if (!data || typeof data !== 'object') return false;
  const obj = /** @type {Record<string, unknown>} */ (data);
  if (obj.type === 'FeatureCollection') {
    return Array.isArray(obj.features) && obj.features.length > 0;
  }
  if (obj.type === 'Feature') {
    return Boolean(obj.geometry && typeof obj.geometry === 'object');
  }
  return false;
}

/**
 * Fetch aman dengan timeout singkat agar peta tidak hang bila sumber lambat/offline.
 * @param {string} url
 * @param {number} timeoutMs
 */
async function fetchJsonWithTimeout(url, timeoutMs = 2200) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = await res.json();
    return isValidGeoJson(json) ? json : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Memuat GeoJSON Kabupaten Banjarnegara per kecamatan dengan prioritas:
 * 1. File lokal (/geojson/banjarnegara/banjarnegara-kecamatan.geojson atau per kecamatan)
 * 2. Fallback raw URL GitHub diskonnekted/exposedland
 * 3. Fallback poligon & 20 titik kecamatan lokal (BANJARNEGARA_FALLBACK_GEOJSON)
 */
export async function loadBanjarnegaraGeoJson() {
  if (cachedGeoJson) {
    return cachedGeoJson;
  }

  // 1. Cek bundle lokal jika sudah diletakkan di public/geojson/banjarnegara/
  const localCandidates = [
    '/geojson/banjarnegara/banjarnegara-kecamatan.geojson',
    '/geojson/banjarnegara/kabupaten-banjarnegara.geojson',
    '/geojson/banjarnegara/all-kecamatan.geojson',
  ];

  for (const localUrl of localCandidates) {
    const data = await fetchJsonWithTimeout(localUrl, 1200);
    if (data) {
      cachedGeoJson = { source: 'local', data };
      return cachedGeoJson;
    }
  }

  // 2. Fallback ke raw repository GitHub (hanya URL HTTPS resmi allowlist)
  const remoteCandidates = [
    `${RAW_EXPOSEDLAND_BASE}/3304-banjarnegara.geojson`,
    `${RAW_EXPOSEDLAND_BASE}/banjarnegara.geojson`,
    `${RAW_EXPOSEDLAND_BASE}/33.04.geojson`,
  ];

  for (const remoteUrl of remoteCandidates) {
    if (!remoteUrl.startsWith('https://raw.githubusercontent.com/diskonnekted/exposedland/')) {
      continue;
    }
    const data = await fetchJsonWithTimeout(remoteUrl, 2200);
    if (data) {
      cachedGeoJson = { source: 'remote', data };
      return cachedGeoJson;
    }
  }

  // 3. Fallback poligon batas + 20 titik kecamatan Kabupaten Banjarnegara
  cachedGeoJson = {
    source: 'fallback',
    data: BANJARNEGARA_FALLBACK_GEOJSON,
  };
  return cachedGeoJson;
}
