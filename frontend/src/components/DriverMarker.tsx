import type { DriverState, Point } from "@fleet/shared";
import { divIcon, type DivIcon } from "leaflet";
import { memo, useMemo, useState } from "react";
import { Marker } from "react-leaflet";
import { useSlidingMarker } from "../hooks/useSlidingMarker";
import { driverColor, driverLabel } from "../state/driverIdentity";
import badgeStyles from "./DriverBadge.module.css";
import styles from "./DriverMarker.module.css";
import { DriverTrail } from "./DriverTrail";

const ICON_SIZE = 32;

interface DriverMarkerProps {
  driver: DriverState;
  trail: Point[];
  offline: boolean;
  selected: boolean;
  onSelect: (driver: DriverState) => void;
}

/** A driver on the map, with the trail behind it. */
export const DriverMarker = memo(function DriverMarker(props: DriverMarkerProps) {
  const { driver, trail, offline, selected, onSelect } = props;
  const { driverId } = driver;

  // React sets only the first position. After that, the hook moves the marker.
  const [firstPosition] = useState(driver);
  const markerRef = useSlidingMarker(driver);

  const icon = useMemo(
    () => createIcon(driverId, offline, selected),
    [driverId, offline, selected],
  );

  return (
    <>
      <DriverTrail
        driver={driver}
        points={trail}
        markerRef={markerRef}
        offline={offline}
        selected={selected}
      />
      <Marker
        ref={markerRef}
        position={firstPosition}
        icon={icon}
        title={driverId}
        zIndexOffset={selected ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(driver) }}
      />
    </>
  );
});

function createIcon(driverId: string, offline: boolean, selected: boolean): DivIcon {
  const element = document.createElement("span");
  element.classList.add(badgeStyles.badge!, styles.marker!);
  element.classList.toggle(badgeStyles.offline!, offline);
  element.classList.toggle(styles.selected!, selected);
  element.style.setProperty("--driver-color", driverColor(driverId));
  // Text, not HTML: driver names come from outside and could contain code.
  element.textContent = driverLabel(driverId);

  return divIcon({ html: element, className: "", iconSize: [ICON_SIZE, ICON_SIZE] });
}
