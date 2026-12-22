import type { CSSProperties } from "react";
import { driverColor, driverLabel } from "../state/driverIdentity";
import styles from "./DriverBadge.module.css";

interface DriverBadgeProps {
  driverId: string;
  offline: boolean;
  className?: string;
}

/** The colored circle that connects a row in the list to its marker on the map. */
export function DriverBadge({ driverId, offline, className }: DriverBadgeProps) {
  const classNames = [styles.badge, offline && styles.offline, className];
  return (
    <span
      className={classNames.filter(Boolean).join(" ")}
      style={{ "--driver-color": driverColor(driverId) } as CSSProperties}
      aria-hidden="true"
    >
      {driverLabel(driverId)}
    </span>
  );
}
