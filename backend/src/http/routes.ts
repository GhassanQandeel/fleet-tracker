import express, { type Express } from "express";
import type { DriverStore } from "../store/driverStore.js";
import { requireToken } from "./requireToken.js";

export function createHttpApp(store: DriverStore, dashboardToken: string): Express {
  const app = express();
  app.disable("x-powered-by");

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/drivers", requireToken(dashboardToken), async (_req, res) => {
    res.json(await store.getAll());
  });

  return app;
}
