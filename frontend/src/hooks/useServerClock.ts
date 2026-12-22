import { useEffect, useState } from "react";

const TICK_MS = 1_000;

/**
 * The server's current time, updated every second. A silent driver sends
 * nothing, so this tick is what makes the page notice it. While `running` is
 * false the clock stands still: without a connection we cannot know who is
 * offline.
 */
export function useServerClock(clockOffset: number, running: boolean): number {
  const [browserNow, setBrowserNow] = useState(Date.now);

  useEffect(() => {
    if (!running) return;
    const tick = () => setBrowserNow(Date.now());
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [running]);

  return browserNow + clockOffset;
}
