import type { DriverState } from "@fleet/shared";
import { APIProvider, ControlPosition, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { prefersReducedMotion } from "../reducedMotion";
import { isOffline } from "../state/driverStatus";
import { DriverMarker } from "./DriverMarker";
import styles from "./FleetMap.module.css";

const API_KEY: string | undefined = import.meta.env.DASHBOARD_GOOGLE_MAPS_KEY;
/** Custom markers need a map ID. Google offers this one for testing. */
const MAP_ID = "DEMO_MAP_ID";

const RAMALLAH = { lat: 31.9038, lng: 35.2034 };
const CITY_ZOOM = 14;
const CLOSE_UP_ZOOM = 16;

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

export function FleetMap(props: FleetMapProps) {
  return (
    <main className={styles.container}>
      {API_KEY ? (
        <APIProvider apiKey={API_KEY}>
          <DriversOnMap {...props} />
        </APIProvider>
      ) : (
        <p className={styles.missingKey}>
          <strong>The map needs a Google Maps key</strong>
          Add DASHBOARD_GOOGLE_MAPS_KEY to the .env file, then restart the dashboard.
        </p>
      )}
    </main>
  );
}

function DriversOnMap({ ref, drivers, serverNow, selectedId, onSelect }: FleetMapProps) {
  const map = useMap();

  useImperativeHandle(ref, () => ({
    showDriver({ lat, lng }) {
      if (!map) return;
      if (prefersReducedMotion()) map.setCenter({ lat, lng });
      else map.panTo({ lat, lng });
      map.setZoom(Math.max(map.getZoom() ?? 0, CLOSE_UP_ZOOM));
    },
  }));

  return (
    <>
      <GoogleMap
        mapId={MAP_ID}
        defaultCenter={RAMALLAH}
        defaultZoom={CITY_ZOOM}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        zoomControlOptions={{ position: ControlPosition.LEFT_TOP }}
      >
        {drivers.map((driver) => (
          <DriverMarker
            key={driver.driverId}
            driver={driver}
            offline={isOffline(driver, serverNow)}
            selected={driver.driverId === selectedId}
            onSelect={onSelect}
          />
        ))}
      </GoogleMap>
      {map && drivers.length > 0 && <ShowAllDrivers map={map} drivers={drivers} />}
    </>
  );
}

interface ShowAllDriversProps {
  map: google.maps.Map;
  drivers: DriverState[];
}

/** Shows all drivers once at the start, and again whenever the button is clicked. */
function ShowAllDrivers({ map, drivers }: ShowAllDriversProps) {
  const shownAtStartRef = useRef(false);

  useEffect(() => {
    if (shownAtStartRef.current) return;
    shownAtStartRef.current = true;
    showAll(map, drivers);
  }, [map, drivers]);

  return (
    <button type="button" className={styles.showAll} onClick={() => showAll(map, drivers)}>
      Show all drivers
    </button>
  );
}

/** About 400 meters. Without it, a single driver would be shown at the closest zoom. */
const SPACE_AROUND_DRIVER = 0.004;

function showAll(map: google.maps.Map, drivers: DriverState[]): void {
  const bounds = new google.maps.LatLngBounds();
  for (const { lat, lng } of drivers) {
    bounds.extend({ lat: lat - SPACE_AROUND_DRIVER, lng: lng - SPACE_AROUND_DRIVER });
    bounds.extend({ lat: lat + SPACE_AROUND_DRIVER, lng: lng + SPACE_AROUND_DRIVER });
  }
  map.fitBounds(bounds);
}
