import type { CSSProperties } from "react";
import { driverColor, driverLabel } from "../state/driverIdentity";
import styles from "./DriverBadge.module.css";

interface DriverBadgeProps {
  driverId: string;
  offline: boolean;
}

/** The colored circle that connects a row in the list to its marker on the map. */
export function DriverBadge({ driverId, offline }: DriverBadgeProps) {
  return (
    <span
      className={offline ? `${styles.badge} ${styles.offline}` : styles.badge}
      style={{ "--driver-color": driverColor(driverId) } as CSSProperties}
      aria-hidden="true"
    >
      {driverLabel(driverId)}
    </span>
  );
}
