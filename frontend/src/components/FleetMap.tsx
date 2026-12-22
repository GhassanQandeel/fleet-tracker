import type { DriverState, Point } from "@fleet/shared";
import { DomEvent, latLngBounds, type LatLngTuple, type Map as LeafletMap } from "leaflet";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import { prefersReducedMotion } from "../reducedMotion";
import { isOffline } from "../state/driverStatus";
import { DriverMarker } from "./DriverMarker";
import styles from "./FleetMap.module.css";

const RAMALLAH: LatLngTuple = [31.9038, 35.2034];
const CITY_ZOOM = 14;
const CLOSE_UP_ZOOM = 16;
const NO_TRAIL: Point[] = [];

/** What the rest of the app can ask the map to do. */
export interface FleetMapHandle {
  showDriver: (driver: DriverState) => void;
}

interface FleetMapProps {
  ref: Ref<FleetMapHandle>;
  drivers: DriverState[];
  trails: ReadonlyMap<string, Point[]>;
  serverNow: number;
  selectedId: string | undefined;
  onSelect: (driver: DriverState) => void;
}

export function FleetMap(props: FleetMapProps) {
  const { ref, drivers, trails, serverNow, selectedId, onSelect } = props;
  const mapRef = useRef<LeafletMap>(null);

  useImperativeHandle(ref, () => ({
    showDriver(driver) {
      const map = mapRef.current;
      map?.flyTo(driver, Math.max(map.getZoom(), CLOSE_UP_ZOOM), {
        duration: 0.8,
        animate: !prefersReducedMotion(),
      });
    },
  }));

  return (
    <main className={styles.container}>
      <MapContainer ref={mapRef} className={styles.map} center={RAMALLAH} zoom={CITY_ZOOM}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        {drivers.map((driver) => (
          <DriverMarker
            key={driver.driverId}
            driver={driver}
            trail={trails.get(driver.driverId) ?? NO_TRAIL}
            offline={isOffline(driver, serverNow)}
            selected={driver.driverId === selectedId}
            onSelect={onSelect}
          />
        ))}
        <ShowAllDrivers drivers={drivers} />
      </MapContainer>
    </main>
  );
}

/** Shows all drivers once at the start, and again whenever the button is clicked. */
function ShowAllDrivers({ drivers }: { drivers: DriverState[] }) {
  const map = useMap();
  const shownAtStartRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hasDrivers = drivers.length > 0;

  useEffect(() => {
    if (shownAtStartRef.current || !hasDrivers) return;
    shownAtStartRef.current = true;
    showAll(map, drivers);
  }, [map, drivers, hasDrivers]);

  // The button is inside the map, so a double-click on it would also zoom.
  useEffect(() => {
    if (buttonRef.current) DomEvent.disableClickPropagation(buttonRef.current);
  }, [hasDrivers]);

  if (!hasDrivers) return null;
  return (
    <button
      ref={buttonRef}
      type="button"
      className={styles.showAll}
      onClick={() => showAll(map, drivers)}
    >
      Show all drivers
    </button>
  );
}

function showAll(map: LeafletMap, drivers: DriverState[]): void {
  map.fitBounds(latLngBounds(drivers.map(({ lat, lng }) => [lat, lng])), {
    padding: [56, 56],
    maxZoom: 15,
  });
}
