// @vitest-environment jsdom
import { setTimeout as wait } from "node:timers/promises";
import type { DriverState } from "@fleet/shared";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import { act, createRef, type RefObject } from "react";
import { createRoot } from "react-dom/client";
import { MapContainer, Marker } from "react-leaflet";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { useSlidingMarker } from "../src/hooks/useSlidingMarker";

const start = { lat: 31.9, lng: 35.2 };
const next = { lat: 31.901, lng: 35.201 };

function driverAt(position: typeof start, lastSeenAt: number): DriverState {
  return { driverId: "driver-1", ...position, timestamp: lastSeenAt, lastSeenAt };
}

/** Shows a real map with one marker. */
async function openMap() {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const mapRef = createRef<LeafletMap>();
  let markerRef: RefObject<LeafletMarker | null>;

  function SlidingMarker({ driver }: { driver: DriverState }) {
    markerRef = useSlidingMarker(driver);
    return <Marker ref={markerRef} position={start} />;
  }

  const showDriver = (driver: DriverState) =>
    act(() =>
      root.render(
        <MapContainer ref={mapRef} center={start} zoom={14}>
          <SlidingMarker driver={driver} />
        </MapContainer>,
      ),
    );

  await showDriver(driverAt(start, 0));
  onTestFinished(() => act(() => root.unmount()));
  return { map: mapRef.current!, showDriver, markerPosition: () => markerRef.current!.getLatLng() };
}

function dragMap(map: LeafletMap) {
  const target = map.getPane("mapPane")!;
  const mouse = (type: string, clientX: number) =>
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, which: 1, clientX, clientY: 100 }));
  mouse("mousedown", 100);
  mouse("mousemove", 150);
  mouse("mouseup", 150);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // jsdom draws nothing, so it has no sizes and no matchMedia. Its animation frames
  // also use another clock than performance.now, which real browsers do not.
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
});

describe("useSlidingMarker", () => {
  it("slides to the new position instead of jumping", async () => {
    const { showDriver, markerPosition } = await openMap();
    await showDriver(driverAt(next, 2_500));

    await wait(500);
    expect(markerPosition().lat).toBeGreaterThan(start.lat);
    expect(markerPosition().lat).toBeLessThan(next.lat);
    await vi.waitFor(() => expect(markerPosition()).toMatchObject(next), 3_000);
  });

  it("keeps moving when the map is dragged while it flies to a driver", async () => {
    const { map, showDriver, markerPosition } = await openMap();
    map.flyTo(next, 16, { duration: 0.8 });
    await wait(100);
    dragMap(map);

    await showDriver(driverAt(next, 2_500));

    await vi.waitFor(() => expect(markerPosition()).toMatchObject(next), 3_000);
    expect(map.getZoom()).toBeLessThan(16); // the drag really stopped the flight
  });
});
