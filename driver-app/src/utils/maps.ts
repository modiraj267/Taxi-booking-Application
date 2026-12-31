export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Decodes an OSRM/Google precision-5 encoded polyline into ordered { lat, lng } points.
 */
export function decodePolyline(encoded: string, precision = 5): LatLng[] {
  if (!encoded) return [];
  const factor = 10 ** precision;
  const coordinates: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);

    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    if (index >= encoded.length) break;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);

    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    coordinates.push({
      lat: Number((lat / factor).toFixed(precision)),
      lng: Number((lng / factor).toFixed(precision)),
    });
  }

  return coordinates;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(distanceMeters: number): string {
  const km = distanceMeters / 1000;
  return km >= 10 ? `${km.toFixed(1)} km` : `${km.toFixed(2).replace(/\.00$/, '')} km`;
}

export function formatDurationMin(durationSeconds: number): string {
  const mins = Math.max(1, Math.round(durationSeconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}
