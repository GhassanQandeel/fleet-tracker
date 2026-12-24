// Used when DRIVER_TOKEN or DASHBOARD_TOKEN is not set, so the backend is never
// open to everyone. They are public in this code, so real use needs its own tokens.

/** Allows sending locations. */
export const DEFAULT_DRIVER_TOKEN = "driver-demo";

/** Allows only watching, because anyone who opens the page can read this token. */
export const DEFAULT_DASHBOARD_TOKEN = "fleet-demo";
