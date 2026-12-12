# Shorten.

Live demo: https://url-shortner-azure-kappa.vercel.app/

A personal link shortener with custom aliases, optional expiration, QR downloads and click counts. A browser can manage the links it creates without signing in.

![Shorten desktop homepage in light mode](docs/desktop.png)

<details><summary>Mobile in dark mode</summary>

<img src="docs/mobile-dark.png" width="310" alt="Shorten mobile history in dark mode">

</details>

## How it works

Paste an HTTP or HTTPS destination and choose **Shorten URL**. Expand **Link options** to choose an alias or an expiration date. Copy the result, open it, or download its QR code as a PNG. Recent links shows destinations, creation dates and click totals. Counts refresh on page load, when the window regains focus, and on demand.

The browser generates a fresh 256-bit ownership key for each link. It keeps this key in local storage and sends it in the Authorization header when creating or deleting the link. MongoDB stores only a SHA-256 hash. Clearing browser storage removes the ability to manage those links. Anyone who knows a short code can view its destination and statistics. A click counts one successful GET redirect, including automated visits.

## Project layout

| Path | Contents |
| --- | --- |
| client/src | React, TypeScript, Tailwind CSS, Lucide icons and browser history |
| server/src | Express routes, controllers, error middleware and Mongoose model |
| server/test | HTTP integration tests backed by a temporary MongoDB process |
| e2e | Chrome tests for the full browser workflow |
| docs | Screenshots from the running app |
| render.yaml / client/vercel.json | Backend and frontend deployment settings |

## Run locally

Use Node 22.20 or later in the Node 22 series, npm, and a running MongoDB instance or Atlas cluster. From the repository root:

```sh
npm ci
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default API is [localhost:4000](http://localhost:4000/api/health).

| Setting | Purpose |
| --- | --- |
| MONGODB_URI | Server-only connection string, including the database name |
| PORT | API listen port, defaults to 4000 locally |
| CLIENT_ORIGIN | Exact frontend origin including scheme, without a trailing slash |
| PUBLIC_BASE_URL | Public redirect origin. Defaults to Render's external URL on Render |
| TRUST_PROXY_HOPS | Trusted reverse proxy hops. Use 0 locally and match the hosting topology in production |
| VITE_API_URL | Public API origin embedded in the frontend at build time |

## API

| Method and path | Behavior |
| --- | --- |
| POST /api/urls | Creates a link and returns 201 with its public details |
| GET /:shortCode | Redirects with 302 and atomically increments clicks. HEAD does not increment |
| GET /api/urls/:shortCode/stats | Returns public details including clicks and expiration |
| DELETE /api/urls/:shortCode | Requires the matching ownership key and returns 204 |
| GET /api/health | Returns 200 when MongoDB is connected, otherwise 503 |

Send JSON to create. The required field is `originalUrl`. Optional fields are `alias` (3–40 case-sensitive letters, digits, underscores or hyphens) and `expiresAt` (a future ISO timestamp). The alias `api` is reserved. Generate a new key per creation and keep it for deletion.

```sh
key=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))")
curl http://localhost:4000/api/urls \
  -H "Authorization: Bearer $key" -H 'Content-Type: application/json' \
  -d '{"originalUrl":"https://example.org/portfolio","alias":"portfolio"}'
curl http://localhost:4000/api/urls/portfolio/stats
curl -X DELETE http://localhost:4000/api/urls/portfolio -H "Authorization: Bearer $key"
```

Creation and stats return `originalUrl`, `shortCode`, `shortUrl`, `clicks`, `createdAt` and `expiresAt`. API errors use `{"error":"message"}`. Invalid input returns 400, missing or malformed keys 401, unauthorized deletion 403, missing links 404, and duplicate aliases 409. Expired redirects return 410. Their records remain available for stats and owner deletion. API limits are 180 requests and 20 creations per IP per minute per process, with 429 on excess.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The integration suite downloads a MongoDB binary on first use and creates a disposable database. To run the browser test, start the app with the default HTTP ports, install Chrome, then run `npx playwright test`. Set `CAPTURE_SCREENS=1` to update both screenshots.

## Deployment

1. In Atlas, create a free cluster, a database user with read/write access to the **shorten** database, and a network access list covering the Render service's outbound addresses. Use the driver's connection string with `/shorten` before the query string.
2. Import this repository into Render as a Blueprint. The root `render.yaml` provisions the Node web service. Set `MONGODB_URI` as a secret and `CLIENT_ORIGIN` to the Vercel production origin. Copy the assigned HTTPS Render origin.
3. Import the repository into Vercel on the Hobby plan, select **client** as the root directory and the Vite preset. Set `VITE_API_URL` to the Render origin before building. Redeploy after changing this value.
4. Verify Render's `/api/health`, create a link from the production frontend, follow it, refresh the click count, then delete it. If the Vercel origin changes, update Render's CORS setting.

Free hosting can take longer to respond after inactivity. Keep the API on one instance with the included in-process rate limiter.
