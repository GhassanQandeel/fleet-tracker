import type { UserConfig } from "vite";
import { describe, expect, it, vi } from "vitest";
import viteConfig from "../vite.config";

function backendAddress(port: string): unknown {
  vi.stubEnv("PORT", port);
  const config: UserConfig = viteConfig({ command: "serve", mode: "development" });
  return config.server?.proxy?.["/ws"];
}

describe("vite config", () => {
  it("finds the backend on its port, also when PORT is empty", () => {
    expect(backendAddress("4000")).toMatchObject({ target: "http://localhost:4000" });
    expect(backendAddress("")).toMatchObject({ target: "http://localhost:3000" });
  });
});
