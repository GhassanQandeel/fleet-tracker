import type { ConnectionStatus } from "../state/fleetReducer";
import styles from "./ConnectionStatus.module.css";

const LABELS: Record<ConnectionStatus, string> = {
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  refused: "Wrong token",
};

const NOTICES: Partial<Record<ConnectionStatus, string>> = {
  reconnecting: "Connection lost. The map shows the last known positions.",
  refused: "The server refused this page. Check DASHBOARD_TOKEN, then restart.",
};

interface ConnectionProps {
  status: ConnectionStatus;
}

export function ConnectionBadge({ status }: ConnectionProps) {
  return (
    <span className={styles.badge} data-status={status} role="status">
      {LABELS[status]}
    </span>
  );
}

/** Explains a connection problem. Shows nothing while everything works. */
export function ConnectionNotice({ status }: ConnectionProps) {
  const notice = NOTICES[status];
  if (!notice) return null;
  return (
    <p className={styles.notice} data-status={status}>
      {notice}
    </p>
  );
}
