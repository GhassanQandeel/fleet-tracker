import type { DriverState } from "@fleet/shared";
import type { Map as LeafletMap } from "leaflet";
import { useCallback, useMemo, useRef, useState } from "react";
import styles from "./App.module.css";
import { FleetMap } from "./components/FleetMap";
import { FleetPanel } from "./components/FleetPanel";
import { useFleet } from "./hooks/useFleet";
import { useServerClock } from "./hooks/useServerClock";
import { prefersReducedMotion } from "./reducedMotion";
import { sortDrivers } from "./state/driverIdentity";

const CLOSE_UP_ZOOM = 16;

export function App() {
  const fleet = useFleet();
  const serverNow = useServerClock(fleet.clockOffset, fleet.connection === "live");
  const drivers = useMemo(() => sortDrivers(fleet.drivers.values()), [fleet.drivers]);

  const mapRef = useRef<LeafletMap>(null);
  const [selectedId, setSelectedId] = useState<string>();

  const selectDriver = useCallback((driver: DriverState) => {
    setSelectedId(driver.driverId);
    const map = mapRef.current;
    map?.flyTo(driver, Math.max(map.getZoom(), CLOSE_UP_ZOOM), {
      duration: 0.8,
      animate: !prefersReducedMotion(),
    });
  }, []);

  return (
    <div className={styles.app}>
      <FleetMap
        ref={mapRef}
        drivers={drivers}
        serverNow={serverNow}
        selectedId={selectedId}
        onSelect={selectDriver}
      />
      <FleetPanel
        connection={fleet.connection}
        drivers={drivers}
        serverNow={serverNow}
        selectedId={selectedId}
        onSelect={selectDriver}
      />
    </div>
  );
}
