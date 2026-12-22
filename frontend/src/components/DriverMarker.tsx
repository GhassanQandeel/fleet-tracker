import type { DriverState } from "@fleet/shared";
import { AdvancedMarker } from "@vis.gl/react-google-maps";
import { memo, useState } from "react";
import { useSlidingMarker } from "../hooks/useSlidingMarker";
import { DriverBadge } from "./DriverBadge";
import styles from "./DriverMarker.module.css";

interface DriverMarkerProps {
  driver: DriverState;
  offline: boolean;
  selected: boolean;
  onSelect: (driver: DriverState) => void;
}

export const DriverMarker = memo(function DriverMarker(props: DriverMarkerProps) {
  const { driver, offline, selected, onSelect } = props;

  // React sets only the first position. After that, the hook moves the marker.
  const [firstPosition] = useState({ lat: driver.lat, lng: driver.lng });
  const markerRef = useSlidingMarker(driver);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={firstPosition}
      anchorLeft="-50%"
      anchorTop="-50%"
      title={driver.driverId}
      zIndex={selected ? 1 : 0}
      onClick={() => onSelect(driver)}
    >
      <DriverBadge
        driverId={driver.driverId}
        offline={offline}
        className={selected ? `${styles.marker} ${styles.selected}` : styles.marker}
      />
    </AdvancedMarker>
  );
});
