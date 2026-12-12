import express from "express";
import cors from "cors";
import helmet from "helmet";
import { api } from "./routes/api.js";
import { redirect } from "./controllers/links.js";
import { errors, HttpError } from "./middleware/errors.js";

export function makeApp({ base, origin, proxy = 0 }) {
  const app = express();
  app.locals.base = new URL(base).origin;
  app.set("trust proxy", proxy);
  app.disable("x-powered-by");
  app.use(helmet(), (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(
    cors({
      origin(incoming, done) {
        if (incoming && incoming !== origin)
          return done(new HttpError(403, "Origin is not allowed."));
        done(null, origin);
      },
      methods: ["GET", "HEAD", "POST", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(express.json({ limit: "12kb" }));
  app.use("/api", api, (_req, _res, next) =>
    next(new HttpError(404, "API endpoint not found.")),
  );
  app.get("/:shortCode", redirect);
  app.use((_req, _res, next) => next(new HttpError(404, "Page not found.")));
  app.use(errors);
  return app;
}
