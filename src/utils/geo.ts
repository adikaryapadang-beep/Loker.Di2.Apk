import type { GeoPointApprox } from '../types/loker';

/**
 * Requests browser geolocation ONLY on explicit user action.
 * Rounds coordinates to 2 decimal places (~1.1 km precision) so raw coordinates are never stored or displayed.
 */
export function requestApproximateLocation(): Promise<GeoPointApprox> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Fitur GPS tidak didukung pada perangkat ini.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Math.round(position.coords.latitude * 100) / 100;
        const lng = Math.round(position.coords.longitude * 100) / 100;
        resolve({ lat, lng });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Izin lokasi GPS ditolak. Aktifkan izin lokasi di browser/perangkat agar Lokasi Kerja GPS dapat diisi.'));
        } else {
          reject(new Error('Gagal mengambil perkiraan lokasi saat ini.'));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  });
}

export function calculateDistanceKm(
  a: GeoPointApprox,
  b: GeoPointApprox
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

export function formatApproxDistance(km: number): string {
  if (km < 1) {
    return '± < 1 km';
  }
  if (km < 10) {
    return `± ${km.toFixed(1).replace('.', ',')} km`;
  }
  return `± ${Math.round(km)} km`;
}
