import { loadConfig } from "./config.js";
import { Fleet } from "./fleet.js";

const config = loadConfig(process.env);

const fleet = new Fleet(config, () => {
  if (process.exitCode === 1) return;
  console.error("The backend refused the token. Check DRIVER_TOKEN.");
  process.exitCode = 1;
  fleet.stop();
});

console.log(`Starting ${config.driverCount} drivers, sending to ${config.url}`);
fleet.start();

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    console.log(`${signal} received, stopping`);
    fleet.stop();
  });
}
