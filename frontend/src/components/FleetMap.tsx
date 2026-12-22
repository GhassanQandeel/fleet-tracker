import type { DriverState } from "@fleet/shared";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import {
  Map as MapboxMap,
  NavigationControl,
  useMap,
  type ErrorEvent,
  type MapRef,
} from "react-map-gl/mapbox";
import { isOffline } from "../state/driverStatus";
import { DriverMarker } from "./DriverMarker";
import styles from "./FleetMap.module.css";

const TOKEN: string | undefined = import.meta.env.DASHBOARD_MAPBOX_TOKEN;
/** A quiet gray map, so the drivers are what stands out. */
const MAP_STYLE = "mapbox://styles/mapbox/light-v11";

const RAMALLAH_VIEW = { latitude: 31.9038, longitude: 35.2034, zoom: 13 };
const CLOSE_UP_ZOOM = 15;

/** What the rest of the app can ask the map to do. */
export interface FleetMapHandle {
  showDriver: (driver: DriverState) => void;
}

interface FleetMapProps {
  ref: Ref<FleetMapHandle>;
  drivers: DriverState[];
  serverNow: number;
  selectedId: string | undefined;
  onSelect: (driver: DriverState) => void;
}

export function FleetMap({ ref, drivers, serverNow, selectedId, onSelect }: FleetMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [tokenRefused, setTokenRefused] = useState(false);

  useImperativeHandle(ref, () => ({
    showDriver({ lat, lng }) {
      const map = mapRef.current;
      map?.flyTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), CLOSE_UP_ZOOM),
        duration: 800,
      });
    },
  }));

  const handleError = ({ error }: ErrorEvent) => {
    console.error(error);
    if ("status" in error && error.status === 401) setTokenRefused(true);
  };

  if (!TOKEN || tokenRefused) {
    return (
      <main className={styles.container}>
        <p className={styles.tokenProblem}>
          <strong>
            {tokenRefused ? "Mapbox refused the token" : "The map needs a Mapbox token"}
          </strong>
          Put your public token (it starts with "pk.") in the .env file as DASHBOARD_MAPBOX_TOKEN,
          then restart the dashboard.
        </p>
      </main>
    );
  }

  return (
    <main className={styles.container}>
      <MapboxMap
        ref={mapRef}
        mapboxAccessToken={TOKEN}
        mapStyle={MAP_STYLE}
        initialViewState={RAMALLAH_VIEW}
        onError={handleError}
      >
        <NavigationControl position="top-left" showCompass={false} />
        {drivers.map((driver) => (
          <DriverMarker
            key={driver.driverId}
            driver={driver}
            offline={isOffline(driver, serverNow)}
            selected={driver.driverId === selectedId}
            onSelect={onSelect}
          />
        ))}
        {drivers.length > 0 && <ShowAllDrivers drivers={drivers} />}
      </MapboxMap>
    </main>
  );
}

/** Shows all drivers once at the start, and again whenever the button is clicked. */
function ShowAllDrivers({ drivers }: { drivers: DriverState[] }) {
  const { current: map } = useMap();
  const shownAtStartRef = useRef(false);

  useEffect(() => {
    if (!map || shownAtStartRef.current) return;
    shownAtStartRef.current = true;
    showAll(map, drivers, { animate: false });
  }, [map, drivers]);

  return (
    <button
      type="button"
      className={styles.showAll}
      onClick={() => map && showAll(map, drivers, { animate: true })}
    >
      Show all drivers
    </button>
  );
}

function showAll(map: MapRef, drivers: DriverState[], { animate }: { animate: boolean }): void {
  const lats = drivers.map((driver) => driver.lat);
  const lngs = drivers.map((driver) => driver.lng);
  map.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    { padding: 56, maxZoom: CLOSE_UP_ZOOM, animate },
  );
}
