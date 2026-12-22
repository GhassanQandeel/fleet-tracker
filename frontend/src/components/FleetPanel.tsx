import type { DriverState } from "@fleet/shared";
import { useState } from "react";
import { filterByStatus, type StatusFilter as Filter } from "../state/driverStatus";
import type { ConnectionStatus as Connection } from "../state/fleetReducer";
import { ConnectionBadge, ConnectionNotice } from "./ConnectionStatus";
import { DriverList } from "./DriverList";
import styles from "./FleetPanel.module.css";
import { StatusFilter } from "./StatusFilter";

interface FleetPanelProps {
  connection: Connection;
  drivers: DriverState[];
  serverNow: number;
  selectedId: string | undefined;
  onSelect: (driver: DriverState) => void;
}

export function FleetPanel({ connection, drivers, serverNow, ...selection }: FleetPanelProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const visibleDrivers = filterByStatus(drivers, filter, serverNow);

  return (
    <aside className={styles.panel}>
      <header className={styles.header}>
        <h1 className={styles.title}>Fleet Tracker</h1>
        <ConnectionBadge status={connection} />
      </header>
      <ConnectionNotice status={connection} />

      {drivers.length > 0 && (
        <StatusFilter
          value={filter}
          onChange={setFilter}
          total={drivers.length}
          offline={filterByStatus(drivers, "offline", serverNow).length}
        />
      )}
      {visibleDrivers.length > 0 ? (
        <DriverList drivers={visibleDrivers} serverNow={serverNow} {...selection} />
      ) : (
        <EmptyList connection={connection} filter={filter} hasDrivers={drivers.length > 0} />
      )}
    </aside>
  );
}

interface EmptyListProps {
  connection: Connection;
  filter: Filter;
  hasDrivers: boolean;
}

function EmptyList({ connection, filter, hasDrivers }: EmptyListProps) {
  if (hasDrivers) {
    return <p className={styles.empty}>No drivers are {filter} right now.</p>;
  }
  if (connection !== "live") return null;
  return (
    <p className={styles.empty}>
      <strong>No drivers yet</strong>
      Drivers appear here when they send their first location.
    </p>
  );
}
