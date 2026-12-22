import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it.each([[{}], [{ PORT: "", DRIVER_TOKEN: "", DASHBOARD_TOKEN: "" }]])(
    "uses port 3000 and no authentication for %o",
    (env) => {
      expect(loadConfig(env)).toEqual({ port: 3000, driverToken: "", dashboardToken: "" });
    },
  );

  it("reads values from the environment", () => {
    const env = { PORT: "8080", DRIVER_TOKEN: "a", DASHBOARD_TOKEN: "b" };
    expect(loadConfig(env)).toEqual({ port: 8080, driverToken: "a", dashboardToken: "b" });
  });

  it.each(["abc", "-1", "70000", "80.5"])("rejects PORT=%s", (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow("PORT");
  });
});
