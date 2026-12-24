import type { DriverState } from "@fleet/shared";
import { latLng, type LatLng, type Marker } from "leaflet";
import { useEffect, useRef, type RefObject } from "react";
import { useMap } from "react-leaflet";
import { prefersReducedMotion } from "../reducedMotion";

/** The average time between two locations, so the marker rarely stands still. */
const SLIDE_MS = 2_500;
/** After a longer gap the real path is unknown, so the marker jumps. */
const MAX_GAP_TO_SLIDE_MS = 10_000;

/** Moves a marker smoothly to each new position of its driver. */
export function useSlidingMarker(driver: DriverState): RefObject<Marker | null> {
  const markerRef = useRef<Marker>(null);
  const lastSeenRef = useRef(driver.lastSeenAt);
  const zoomingRef = useZoomingRef();

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    const target = latLng(driver.lat, driver.lng);
    const gap = driver.lastSeenAt - lastSeenRef.current;
    lastSeenRef.current = driver.lastSeenAt;
    if (gap > MAX_GAP_TO_SLIDE_MS || prefersReducedMotion()) {
      marker.setLatLng(target);
      return;
    }

    const start = marker.getLatLng();
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function slide(time) {
      const progress = Math.min(1, Math.max(0, (time - startedAt) / SLIDE_MS));
      if (!zoomingRef.current) marker.setLatLng(pointBetween(start, target, progress));
      if (progress < 1 || zoomingRef.current) frame = requestAnimationFrame(slide);
    });
    return () => cancelAnimationFrame(frame);
  }, [driver, zoomingRef]);

  return markerRef;
}

/**
 * Leaflet moves the markers itself during a zoom animation, so sliding has to
 * wait. "zoomstart" would be wrong here: when someone drags the map during a
 * flight to a driver, there is no "zoomend", and the markers would wait forever.
 */
function useZoomingRef(): RefObject<boolean> {
  const map = useMap();
  const zoomingRef = useRef(false);

  useEffect(() => {
    const handleStart = () => void (zoomingRef.current = true);
    const handleEnd = () => void (zoomingRef.current = false);
    map.on("zoomanim", handleStart).on("zoomend", handleEnd);
    return () => void map.off("zoomanim", handleStart).off("zoomend", handleEnd);
  }, [map]);

  return zoomingRef;
}

function pointBetween(start: LatLng, end: LatLng, progress: number): LatLng {
  return latLng(
    start.lat + (end.lat - start.lat) * progress,
    start.lng + (end.lng - start.lng) * progress,
  );
}
