import { createHash, randomBytes } from "node:crypto";
import { Link } from "../models/Link.js";
import { HttpError } from "../middleware/errors.js";

const codePattern = /^[A-Za-z0-9_-]{3,40}$/;
function ownerHash(req) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
    req.get("Authorization") || "",
  );
  if (!match) throw new HttpError(401, "A valid ownership key is required.");
  return createHash("sha256").update(match[1]).digest("hex");
}

function details(link, base) {
  const { originalUrl, shortCode, clicks, createdAt, expiresAt } = link;
  return {
    originalUrl,
    shortCode,
    clicks,
    createdAt,
    expiresAt,
    shortUrl: base + "/" + shortCode,
  };
}

export async function create(req, res) {
  const hash = ownerHash(req);
  const { originalUrl, alias, expiresAt } = req.body || {};
  if (
    typeof originalUrl !== "string" ||
    originalUrl.length > 4096 ||
    !/^https?:\/\//i.test(originalUrl) ||
    /[\s\\]/.test(originalUrl)
  )
    throw new HttpError(400, "Enter a complete HTTP or HTTPS URL.");
  let url;
  try {
    url = new URL(originalUrl);
  } catch {
    throw new HttpError(400, "Enter a valid URL.");
  }
  if (url.username || url.password)
    throw new HttpError(400, "Remove embedded credentials from the URL.");
  if (
    alias !== undefined &&
    (typeof alias !== "string" ||
      !codePattern.test(alias) ||
      alias.toLowerCase() === "api")
  )
    throw new HttpError(
      400,
      "Choose 3–40 letters, digits, hyphens or underscores. The alias api is reserved.",
    );
  let expiry = null;
  if (expiresAt !== undefined) {
    expiry = new Date(typeof expiresAt === "string" ? expiresAt : NaN);
    if (!(expiry.getTime() > Date.now()))
      throw new HttpError(400, "Expiration must be a future date.");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const link = await Link.create({
        shortCode: alias ?? randomBytes(6).toString("base64url"),
        originalUrl: url.href,
        expiresAt: expiry,
        ownerHash: hash,
      });
      return res.status(201).json(details(link, req.app.locals.base));
    } catch (error) {
      if (error.code !== 11000) throw error;
      if (alias)
        throw new HttpError(409, "That alias is already taken. Try another.");
    }
  }
  throw new HttpError(503, "Please try creating your link again.");
}

export async function stats(req, res) {
  const link = await Link.findOne({ shortCode: req.params.shortCode }).lean();
  if (!link) throw new HttpError(404, "Link not found.");
  res.json(details(link, req.app.locals.base));
}

export async function remove(req, res) {
  const result = await Link.deleteOne({
    shortCode: req.params.shortCode,
    ownerHash: ownerHash(req),
  });
  if (!result.deletedCount)
    throw new HttpError(403, "This key cannot delete that link.");
  res.sendStatus(204);
}

export async function redirect(req, res) {
  const shortCode = req.params.shortCode;
  const active = {
    shortCode,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  };
  const link =
    req.method === "HEAD"
      ? await Link.findOne(active)
      : await Link.findOneAndUpdate(active, { $inc: { clicks: 1 } });
  if (link) return res.redirect(302, link.originalUrl);
  const expired = await Link.exists({ shortCode });
  const title = expired ? "This link has expired." : "Link not found.";
  res
    .status(expired ? 410 : 404)
    .type("html")
    .send(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>' +
        title +
        " | Shorten.</title><main><p>Shorten.</p><h1>" +
        title +
        "</h1><p>Ask the sender for a new link.</p></main></html>",
    );
}
