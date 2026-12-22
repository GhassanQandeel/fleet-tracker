import type { DriverState } from "@fleet/shared";
import { useEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "../reducedMotion";

type GoogleMarker = google.maps.marker.AdvancedMarkerElement;
type Position = google.maps.LatLngLiteral;

/** The average time between two locations, so the marker rarely stands still. */
const SLIDE_MS = 2_500;
/** After a longer gap the real path is unknown, so the marker jumps. */
const MAX_GAP_TO_SLIDE_MS = 10_000;

/** Moves a marker smoothly to each new position of its driver. */
export function useSlidingMarker(driver: DriverState): RefObject<GoogleMarker | null> {
  const markerRef = useRef<GoogleMarker>(null);
  const positionRef = useRef<Position>({ lat: driver.lat, lng: driver.lng });
  const lastSeenRef = useRef(driver.lastSeenAt);

  useEffect(() => {
    const moveTo = (position: Position) => {
      positionRef.current = position;
      if (markerRef.current) markerRef.current.position = position;
    };

    const target = { lat: driver.lat, lng: driver.lng };
    const gap = driver.lastSeenAt - lastSeenRef.current;
    lastSeenRef.current = driver.lastSeenAt;
    if (gap > MAX_GAP_TO_SLIDE_MS || prefersReducedMotion()) {
      moveTo(target);
      return;
    }

    const start = positionRef.current;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function slide(time) {
      const progress = Math.min(1, Math.max(0, (time - startedAt) / SLIDE_MS));
      moveTo(pointBetween(start, target, progress));
      if (progress < 1) frame = requestAnimationFrame(slide);
    });
    return () => cancelAnimationFrame(frame);
  }, [driver]);

  return markerRef;
}

function pointBetween(start: Position, end: Position, progress: number): Position {
  return {
    lat: start.lat + (end.lat - start.lat) * progress,
    lng: start.lng + (end.lng - start.lng) * progress,
  };
}
