import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import supertest from "supertest";
import { makeApp } from "../src/app.js";
import { Link } from "../src/models/Link.js";

const base = "https://short.example";
const http = supertest(makeApp({ base, origin: "https://client.example" }));
const owner = "Bearer " + randomBytes(32).toString("base64url");
const originalUrl = "https://example.org/a?x=1#details";
const create = (fields) =>
  http
    .post("/api/urls")
    .set("Authorization", owner)
    .send({ originalUrl, ...fields });
let db;
before(async () => {
  db = await MongoMemoryServer.create({ binary: { version: "8.0.16" } });
  await mongoose.connect(db.getUri());
  await Link.init();
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

test("create, redirect, count concurrent visits, inspect stats and authorize deletion", async () => {
  await http.get("/api/health").expect(200);
  const { body: link } = await create({}).expect(201);
  assert.equal(link.shortUrl, base + "/" + link.shortCode);
  await Promise.all(
    Array.from({ length: 8 }, () =>
      http
        .get("/" + link.shortCode)
        .expect(302)
        .expect("Location", originalUrl),
    ),
  );
  await http.head("/" + link.shortCode).expect(302);
  const { body } = await http
    .get("/api/urls/" + link.shortCode + "/stats")
    .expect(200);
  assert.equal(body.clicks, 8);
  assert.deepEqual(
    Object.keys(body).sort(),
    [
      "originalUrl",
      "shortCode",
      "clicks",
      "createdAt",
      "expiresAt",
      "shortUrl",
    ].sort(),
  );
  const path = "/api/urls/" + link.shortCode;
  await http.delete(path).expect(401);
  await http
    .delete(path)
    .set("Authorization", "Bearer " + randomBytes(32).toString("base64url"))
    .expect(403);
  await http.delete(path).set("Authorization", owner).expect(204);
  await http.get("/" + link.shortCode).expect(404);
});
test("alias uniqueness is enforced for simultaneous requests", async () => {
  const responses = await Promise.all([
    create({ alias: "portfolio" }),
    create({ alias: "portfolio" }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
});
test("rejects unsupported URLs, bad aliases, expired dates and disallowed origins", async () => {
  for (const fields of [
    { originalUrl: "javascript:alert(1)" },
    { originalUrl: "ftp://example.org" },
    { originalUrl: "https://" },
    { originalUrl: "https://u:p@example.org" },
    { alias: "a b" },
    { alias: "api" },
    { expiresAt: "2000-01-01" },
  ])
    await create(fields).expect(400);
  await http
    .post("/api/urls")
    .set("Origin", "https://different.example")
    .expect(403);
});
test("expired URLs stop redirecting and counting clicks", async () => {
  const { body } = await create({
    expiresAt: new Date(Date.now() + 60000).toISOString(),
  }).expect(201);
  await Link.updateOne(
    { shortCode: body.shortCode },
    { expiresAt: new Date(Date.now() - 1) },
  );
  await http.get("/" + body.shortCode).expect(410);
  assert.equal((await Link.findOne({ shortCode: body.shortCode })).clicks, 0);
});
test("limits link creation", async () => {
  let status;
  for (let i = 0; i < 21 && status !== 429; i++)
    status = (await create({})).status;
  assert.equal(status, 429);
});
