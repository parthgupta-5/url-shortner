import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { create, stats, remove } from "../controllers/links.js";

export const api = Router();
const limit = (count) =>
  rateLimit({
    windowMs: 60000,
    limit: count,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again in a minute." },
  });
api.get("/health", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});
api.use(limit(180));
api.post("/urls", limit(20), create);
api.get("/urls/:shortCode/stats", stats);
api.delete("/urls/:shortCode", remove);
