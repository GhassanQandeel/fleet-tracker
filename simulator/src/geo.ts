export interface Point {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** Distance between two points in meters (haversine formula). */
export function distanceBetween(a: Point, b: Point): number {
  const halfLat = Math.sin(toRadians(b.lat - a.lat) / 2);
  const halfLng = Math.sin(toRadians(b.lng - a.lng) / 2);
  const h =
    halfLat ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * halfLng ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
}

/** Moves a point by a few meters north and east. Use negatives for south and west. */
export function offsetPoint(point: Point, metersNorth: number, metersEast: number): Point {
  const lat = point.lat + toDegrees(metersNorth / EARTH_RADIUS_METERS);
  const radiusAtLat = EARTH_RADIUS_METERS * Math.cos(toRadians(point.lat));
  const lng = point.lng + toDegrees(metersEast / radiusAtLat);
  return { lat, lng };
}
