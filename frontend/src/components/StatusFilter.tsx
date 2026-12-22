import type { StatusFilter as Filter } from "../state/driverStatus";
import styles from "./StatusFilter.module.css";

interface StatusFilterProps {
  value: Filter;
  onChange: (filter: Filter) => void;
  total: number;
  offline: number;
}

/** Shows how many drivers are online and offline, and filters the list. */
export function StatusFilter({ value, onChange, total, offline }: StatusFilterProps) {
  const options: { filter: Filter; label: string; count: number }[] = [
    { filter: "all", label: "All", count: total },
    { filter: "online", label: "Online", count: total - offline },
    { filter: "offline", label: "Offline", count: offline },
  ];

  return (
    <div className={styles.filter} role="group" aria-label="Filter drivers by status">
      {options.map(({ filter, label, count }) => (
        <button
          key={filter}
          type="button"
          className={styles.option}
          aria-pressed={filter === value}
          onClick={() => onChange(filter)}
        >
          <span className={styles.count}>{count}</span>
          {label}
        </button>
      ))}
    </div>
  );
}
