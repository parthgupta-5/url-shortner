import mongoose from "mongoose";
import { makeApp } from "./app.js";
import { Link } from "./models/Link.js";

const port = Number(process.env.PORT || 4000);
const base =
  process.env.PUBLIC_BASE_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:" + port;
const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
if (!process.env.MONGODB_URI)
  throw new Error("Set MONGODB_URI before starting the API.");
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await Link.init();
} catch {
  console.error(
    "Database initialization failed. Check connectivity, credentials and index permissions.",
  );
  process.exit(1);
}
const server = makeApp({
  base,
  origin,
  proxy: Number(process.env.TRUST_PROXY_HOPS || 0),
}).listen(port, () => console.log("API listening on port", port));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () =>
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    }),
  );
