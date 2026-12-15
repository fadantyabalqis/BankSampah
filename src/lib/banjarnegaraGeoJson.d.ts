import type { GeoJsonObject } from 'geojson';

export interface BanjarnegaraDistrict {
  name: string;
  slug: string;
  lat: number;
  lng: number;
}

export interface LoadedBanjarnegaraGeoJson {
  source: 'local' | 'remote' | 'fallback';
  data: GeoJsonObject;
}

export declare const BANJARNEGARA_CENTER: { lat: number; lng: number };
export declare const BANJARNEGARA_BOUNDS: {
  southWest: [number, number];
  northEast: [number, number];
};
export declare const BANJARNEGARA_DISTRICTS: BanjarnegaraDistrict[];
export declare const BANJARNEGARA_FALLBACK_GEOJSON: GeoJsonObject;

export declare function clampToBanjarnegara(
  lat: number,
  lng: number,
): { lat: number; lng: number };

export declare function isWithinBanjarnegara(
  lat: number,
  lng: number,
): boolean;

export declare function findNearestBanjarnegaraDistrict(
  lat: number,
  lng: number,
): string;

export declare function loadBanjarnegaraGeoJson(): Promise<LoadedBanjarnegaraGeoJson>;
