import type { DriverState, Point } from "@fleet/shared";
import type { Marker, Polyline as LeafletPolyline } from "leaflet";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Polyline } from "react-leaflet";
import { driverColor } from "../state/driverIdentity";

/**
 * The marker moves 60 times a second and covers the end of the line, so the line
 * can follow less often. This keeps the page fast with 100 drivers.
 */
const REDRAW_MS = 100;
const NO_POINTS: Point[] = [];

interface DriverTrailProps {
  driver: DriverState;
  points: Point[];
  markerRef: RefObject<Marker | null>;
  offline: boolean;
  selected: boolean;
}

/** The line behind a driver. It always ends at the marker. */
export function DriverTrail({ driver, points, markerRef, offline, selected }: DriverTrailProps) {
  const lineRef = useRef<LeafletPolyline>(null);
  const { driverId } = driver;

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    const passedPoints = pointsBehind(driver, points);
    let drawnAt = 0;
    const followMarker = () => {
      const now = performance.now();
      if (now - drawnAt < REDRAW_MS) return;
      drawnAt = now;
      lineRef.current?.setLatLngs([...passedPoints, marker.getLatLng()]);
    };
    marker.on("move", followMarker);
    return () => void marker.off("move", followMarker);
  }, [driver, points, markerRef]);

  useEffect(() => {
    if (selected) lineRef.current?.bringToFront();
  }, [selected]);

  const pathOptions = useMemo(
    () => ({
      color: offline ? "var(--offline)" : driverColor(driverId),
      weight: selected ? 6 : 4,
      opacity: selected ? 1 : 0.75,
    }),
    [driverId, offline, selected],
  );

  // React draws an empty line. After that, the effect above sets the points.
  return (
    <Polyline ref={lineRef} positions={NO_POINTS} pathOptions={pathOptions} interactive={false} />
  );
}

/** The newest point is usually where the marker is still going, so it is left out. */
function pointsBehind({ lat, lng }: DriverState, points: Point[]): Point[] {
  const newest = points.at(-1);
  const isAhead = newest?.lat === lat && newest.lng === lng;
  return isAhead ? points.slice(0, -1) : points;
}
