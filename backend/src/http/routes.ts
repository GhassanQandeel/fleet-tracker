import express, { type Express } from "express";
import type { DriverStore } from "../store/driverStore.js";

export function createHttpApp(store: DriverStore): Express {
  const app = express();
  app.disable("x-powered-by");

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/drivers", async (_req, res) => {
    res.json(await store.getAll());
  });

  return app;
}
