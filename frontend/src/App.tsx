import type { DriverState } from "@fleet/shared";
import { useCallback, useMemo, useRef, useState } from "react";
import styles from "./App.module.css";
import { FleetMap, type FleetMapHandle } from "./components/FleetMap";
import { FleetPanel } from "./components/FleetPanel";
import { useFleet } from "./hooks/useFleet";
import { useServerClock } from "./hooks/useServerClock";
import { sortDrivers } from "./state/driverIdentity";

export function App() {
  const fleet = useFleet();
  const serverNow = useServerClock(fleet.clockOffset, fleet.connection === "live");
  const drivers = useMemo(() => sortDrivers(fleet.drivers.values()), [fleet.drivers]);

  const mapRef = useRef<FleetMapHandle>(null);
  const [selectedId, setSelectedId] = useState<string>();

  const selectDriver = useCallback((driver: DriverState) => {
    setSelectedId(driver.driverId);
    mapRef.current?.showDriver(driver);
  }, []);

  return (
    <div className={styles.app}>
      <FleetMap
        ref={mapRef}
        drivers={drivers}
        trails={fleet.trails}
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
