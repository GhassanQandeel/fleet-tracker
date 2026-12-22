import type { DriverState } from "@fleet/shared";
import { memo } from "react";
import { Marker } from "react-map-gl/mapbox";
import { useSlidingPosition } from "../hooks/useSlidingPosition";
import { DriverBadge } from "./DriverBadge";
import styles from "./DriverMarker.module.css";

interface DriverMarkerProps {
  driver: DriverState;
  offline: boolean;
  selected: boolean;
  onSelect: (driver: DriverState) => void;
}

const IN_FRONT = { zIndex: 1 };

export const DriverMarker = memo(function DriverMarker(props: DriverMarkerProps) {
  const { driver, offline, selected, onSelect } = props;
  const { lat, lng } = useSlidingPosition(driver);

  return (
    <Marker latitude={lat} longitude={lng} style={selected ? IN_FRONT : undefined}>
      <button
        type="button"
        className={styles.button}
        title={driver.driverId}
        onClick={() => onSelect(driver)}
      >
        <DriverBadge
          driverId={driver.driverId}
          offline={offline}
          className={selected ? `${styles.marker} ${styles.selected}` : styles.marker}
        />
      </button>
    </Marker>
  );
});
