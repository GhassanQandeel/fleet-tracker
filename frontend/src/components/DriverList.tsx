import type { DriverState } from "@fleet/shared";
import { useEffect, useRef } from "react";
import { formatLastSeen, isOffline } from "../state/driverStatus";
import { DriverBadge } from "./DriverBadge";
import styles from "./DriverList.module.css";

interface DriverListProps {
  drivers: DriverState[];
  serverNow: number;
  selectedId: string | undefined;
  onSelect: (driver: DriverState) => void;
}

export function DriverList({ drivers, serverNow, selectedId, onSelect }: DriverListProps) {
  return (
    <ul className={styles.list} aria-label="Drivers">
      {drivers.map((driver) => (
        <li key={driver.driverId}>
          <DriverRow
            driver={driver}
            serverNow={serverNow}
            selected={driver.driverId === selectedId}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
}

interface DriverRowProps {
  driver: DriverState;
  serverNow: number;
  selected: boolean;
  onSelect: (driver: DriverState) => void;
}

function DriverRow({ driver, serverNow, selected, onSelect }: DriverRowProps) {
  const offline = isOffline(driver, serverNow);
  const rowRef = useRef<HTMLButtonElement>(null);

  // After a click on the map, the row may be out of view in a long list.
  useEffect(() => {
    if (selected) rowRef.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <button
      ref={rowRef}
      type="button"
      className={styles.row}
      aria-pressed={selected}
      onClick={() => onSelect(driver)}
    >
      <DriverBadge driverId={driver.driverId} offline={offline} />
      <span className={styles.name}>{driver.driverId}</span>
      {offline && <span className={styles.offline}>Offline</span>}
      <span className={styles.lastSeen}>{formatLastSeen(driver, serverNow)}</span>
    </button>
  );
}
