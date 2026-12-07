# Malaab API — Phase 2 back end

**Course:** CSC443 Web Programming · Fall 2026 · Section 31 · Topic 07
**Team:** 2KFC · **Brief reference:** `CSC443-F26 · T07 · rev A`

REST API for the Malaab pickup-games app. Built with **Node.js + Express**,
**MongoDB Atlas + Mongoose**, **bcrypt** password hashes and **JWT** sessions.
Deployed on the Render free web service. This is the server underneath the
React front end in `Malaab-Web-Dev-Project-2KFC`.

**Live API:** <https://malaab-api.onrender.com> (use `/api/health` or `/api/games` — there is no page at `/`)
**Live front end:** <https://malaab-web-dev-project-2-kfc.vercel.app>
**Front-end repo:** <https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC>
**Team plan:** [`PHASE2-PLAN.md`](./PHASE2-PLAN.md)

## Team → files (Phase 2)

| Member | Back end (this repo) | Front end |
| --- | --- | --- |
| Kevin Assi | `src/app.js`, `src/server.js`, `src/config/`, `src/middleware/` (`logger`, `notFound`, `errorHandler`), `src/utils/` (`AppError`, `asyncHandler`, `rosterStats`), `src/models/Venue.js`, `src/models/Game.js`, `src/routes/venues.js`, `src/routes/games.js`, `src/data/venues.js`, `src/data/games.js`, `src/data/signups.js`, `src/scripts/seed.js`, `tests/api.test.js`, `render.yaml` | `src/api/public.ts`, `src/hooks/usePublicGames.ts`, `src/components/ApiGameCard.tsx`, `src/components/AsyncState.tsx`, `src/pages/Home.tsx`, `src/pages/Browse.tsx` |
| Keven Abi Frem | `src/models/User.js`, `src/middleware/auth.js`, `src/routes/auth.js`, `src/routes/me.js`, `src/utils/tokens.js`, `src/utils/validateUser.js`, `src/data/users.js`, `tests/auth.test.js` | `src/pages/Auth.tsx`, `src/pages/Playing.tsx`, `src/context/AuthContext.tsx`, `src/api/client.ts` |
| Christian Nehman | `src/routes/gameWrites.js`, `src/middleware/requireGameOwner.js`, `tests/gameWrites.test.js` | `src/pages/CreateGame.tsx`, `src/pages/Organising.tsx` |
| Francois Seif | `src/models/Signup.js`, `src/routes/signups.js`, `tests/signups.test.js` (house rule) | `src/pages/GameDetail.tsx`, `src/pages/Venue.tsx`, `src/components/ApiRoster.tsx` |

Every member commits their own work from their own GitHub account.

## How to run the whole thing locally

You need Node.js 22 LTS (20.19+ works), npm 10+, Git, and a MongoDB Atlas
cluster. A local MongoDB also works for development.

### 1. Clone and configure the API

```powershell
git clone https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC-API.git
cd Malaab-Web-Dev-Project-2KFC-API
npm install
Copy-Item .env.example .env     # then fill in the values
npm run seed                    # loads venues, games, users and 54 signups
npm run dev                     # http://localhost:4000/api/health
```

### 2. Clone and configure the front end — in a second terminal

```powershell
git clone https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC.git
cd Malaab-Web-Dev-Project-2KFC
npm install
Copy-Item .env.example .env.local
# set VITE_API_URL=http://127.0.0.1:4000 in .env.local
npx vite --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173/>. Both origins must be allowed by the API's
`CLIENT_ORIGIN`.

### Environment variables (names only — never commit values)

| Name | Where | What it is for |
| --- | --- | --- |
| `PORT` | API `.env` / Render | Port to listen on; Render injects its own |
| `MONGODB_URI` | API `.env` / Render | MongoDB Atlas SRV connection string (or local `mongodb://127.0.0.1:27017/malaab`) |
| `CLIENT_ORIGIN` | API `.env` / Render | Comma-separated exact browser origins allowed by CORS |
| `JWT_SECRET` | API `.env` / Render | Signs and verifies JWTs; changing it signs everyone out |
| `SEED_PASSWORD` | API `.env` (optional) | Password given to seeded users by `npm run seed`; default `malaab2026` |
| `VITE_API_URL` | front-end `.env.local` / Vercel Config variable | API origin the browser calls; baked into the build at build time |

`.env`, `.env.*` and `.env.local` are gitignored and excluded from Vercel
uploads. Secrets live only in local env files and the Render/Vercel dashboards.

## Full API documentation

All URLs are relative to `https://malaab-api.onrender.com`. All errors use one
JSON shape and these codes:

```json
{ "status": 403, "message": "Only the organiser can change this game", "details": { "field": "message" } }
```

`400` validation · `401` missing/invalid/expired token · `403` not allowed ·
`404` not found · `409` conflict · `413` body too large · `429` rate limited ·
`500` unexpected. No HTML, no stack traces.

**Authentication:** send `Authorization: Bearer <jwt>`. "Yes" means the route
calls `requireAuth`; "owner" means the route additionally loads the record and
compares its owner with `req.user._id`.

### Public reads

| Method | Path | Token | Request | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/health` | no | — | `200 { status, service, uptimeSeconds, time }` | — |
| GET | `/api/venues` | no | `?sport=`, `?area=` (case-insensitive, escaped) | `200 [Venue]` | — |
| GET | `/api/venues/:id` | no | — | `200 Venue` | 404 |
| GET | `/api/games` | no | `?q=`, `?sport=`, `?level=`, `?when=tonight\|next7\|weekend`, `?venueId=` | `200 [GameCard]` — only open games; each includes `venue`, `organiser`, `confirmed`, `waiting`, `spotsLeft` | — |
| GET | `/api/games/:id` | no | — | `200 GameCard + confirmedRoster[] + waitlist[]` (queue `position` derived) | 404 |
| GET | `/api/games/:id/signups` | no | — | `200 { confirmed[], waiting[], spotsLeft }`; positions derived from `signedUpAt` | 404 |

### Accounts and session

| Method | Path | Token | Request body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | no | `{ name, email, password, preferredSports, phone? }` — `email` must end in `@lau.edu`; `password` 8–72 chars; `name` needs first and last | `201 { token, user }` | 400 per-field `details`, 409 email used |
| POST | `/api/auth/login` | no | `{ email, password }` | `200 { token, user }` | 400 missing field, 401 wrong details (same message for both), 429 after 10 tries / 15 min |
| GET | `/api/me` | yes | — | `200 user` | 401 |
| PATCH | `/api/me` | yes | any of `{ name, phone, preferredSports }` | `200 user` | 400 if `email`/`password` sent or field invalid, 401 |
| DELETE | `/api/me` | yes | — | `204` | 401, 409 if still organising an upcoming game or in a game/queue |
| GET | `/api/me/signups` | yes | — | `200 [{ _id, status, signedUpAt, queuePosition, game }]` | 401 |

`user` is `{ _id, name, email, phone, preferredSports, createdAt }` — never a
hash. `queuePosition` is `null` when confirmed and 1, 2, 3… when waitlisted.

### Game writes

| Method | Path | Token | Request body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/games` | yes | `{ venueId, level, startsAt, durationMinutes?, playersNeeded, costPerPlayer, notes? }` | `201 GameCard`; organiser and `open` status set by server, sport derived from venue, organiser added as a confirmed signup | 400 invalid/past/capacity, 401, 404 venue |
| PATCH | `/api/games/:id` | yes, owner | any editable field above | `200 GameCard` | 400, 401, 403 other organiser, 404, 409 limit below confirmed roster |
| DELETE | `/api/games/:id` | yes, owner | — | `204`; sets `status: cancelled` (record retained) | 401, 403, 404, 409 played game |

### Signups and the house rule

| Method | Path | Token | Request | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/signups/games/:id` | yes | — | `201 signup` — `confirmed` while a spot remains, otherwise `waitlisted` with derived position | 400 game not open, 401, 404, 409 duplicate |
| POST | `/api/games/:id/signups` | yes | — | same as above (client-compatible alias) | same |
| DELETE | `/api/signups/games/:id/me` | yes | — | `200 { cancelled, promoted }` | 401, 404 |
| DELETE | `/api/signups/games/:id/:userId` | yes, organiser | — | `200 { cancelled, promoted }` — organiser removes a player | 401, 403, 404 |
| DELETE | `/api/signups/:id` | yes, owner or organiser | — | `200 { cancelled, promoted }` | 401, 403, 404 |

Cancelling a **confirmed** signup promotes the earliest waitlisted player
(sorted by `signedUpAt`) to `confirmed` in the same request. Confirmed signups
never exceed `playersNeeded`. Queue positions are computed, never stored.

## Database schema and relationships

All collections use **string `_id`s** matching the Phase 1 ids (`v1`, `g5`,
`u1`, `s_…`) so existing front-end URLs keep working.

```
users ──1───────< games.organiserId      (one organiser has many games)
  │                    │
  │                    └──1──< signups.gameId   (one game has many signups)
  └──1───────< signups.playerId          (one player has many signups)

venues ──1───────< games.venueId          (one venue hosts many games)
```

| Collection | Fields | Notes |
| --- | --- | --- |
| `users` | `_id` String, `name`, `email` (unique, lowercased, `@lau.edu`), `phone`, `preferredSports [String]`, `passwordHash` (`select: false`), `createdAt`, `updatedAt` | bcrypt hash only; `toJSON` strips the hash |
| `venues` | `_id`, `name`, `area`, `sport` enum, `maxPlayers`, `surface`, `floodlights`, `pricePerHour`, `format`, `amenities [String]`, `hours`, `pitches` | Reference data — no create/update/delete routes |
| `games` | `_id`, `venueId` → venues, `organiserId` → users, `sport`, `level`, `startsAt`, `durationMinutes`, `playersNeeded`, `costPerPlayer`, `notes`, `status` enum, timestamps | `status` = open / cancelled / played |
| `signups` | `_id`, `gameId` → games, `playerId` → users, `status` enum, `signedUpAt`, timestamps | `status` = confirmed / waitlisted / cancelled; **no stored position or spots count** |

Indexes: unique `users.email`; `games` on `startsAt + status`; `signups` on
`gameId + status + signedUpAt` and `gameId + playerId`.

`spotsLeft` and queue positions are derived in `src/utils/rosterStats.js` and
`src/routes/signups.js` from `signups`. They are never written to a game or
signup document.

## Security

- `helmet()` — `nosniff`, `X-Frame-Options: DENY`, HSTS, referrer policy; CORP
  set to `cross-origin` so the Vercel client can fetch JSON.
- CORS allows only exact origins from `CLIENT_ORIGIN`; others get JSON 403.
- `express.json({ limit: '1mb' })` → JSON 413 for oversized bodies.
- Rate limits: 300 requests / 15 min globally (health excluded), 10 sign-ins /
  15 min on login.
- Flat query parser and escaped regex input prevent nested-operator injection
  and ReDoS.
- bcrypt cost 12, `select: false`, dummy hash for unknown emails (timing),
  JWT with only `sub`, 7-day expiry, server-side ownership checks (403).
- No secrets in git. Error handler never returns a stack trace.

## Significant problems and how they were solved

1. **Deep links returned 404 on Vercel.** The SPA rewrite needed the canonical
   `/(.*)` → `/index.html` form, and `cleanUrls: true` silently stripped `.html`
   from the destination. Removed `cleanUrls`; deep links now refresh correctly.
2. **`VITE_API_URL` never reached the browser.** It was first named
   `VITEAPIURL` and added as a private Config variable. Vite only injects
   `VITE_`-prefixed variables at build time, so it must be a Config environment
   variable named exactly `VITE_API_URL`, followed by a rebuild without cache.
3. **CSP blocked the API.** `connect-src 'self'` refused cross-origin calls;
   added the deployed Render origin to `connect-src` in `vercel.json`.
4. **CORS would not allow the browser.** `localhost` and `127.0.0.1` are
   different origins; both are now listed in `CLIENT_ORIGIN`. Disallowed origins
   get JSON 403.
5. **Signup routes trusted client ids.** An early version fell back to reading
   the user id from `Bearer <id>` or `req.body.playerId`, which anyone could
   forge. Replaced with `requireAuth` and `req.user._id` on every route.
6. **Queue position was stored.** It is now derived from `signedUpAt` ordering,
   so promotion shifts everyone automatically and the rule cannot be bypassed.
7. **Client and API paths disagreed** (`/api/games/:id/signups` vs
   `/api/signups/games/:id`). Added aliases so both paths work.
8. **Organiser check failed after population.** `organiserId` became an object
   via `populate`, so `"[object Object]" !== userId`. The client now reads
   `organiserId._id` when it is an object.
9. **Seeded dates went stale.** Seed timestamps are relative to the day
   `npm run seed` runs; reseed before a demonstration.
10. **Merge conflict in `src/routes/index.js`.** Francois's branch was based on
    an older `main`. Merging `main` into the branch and keeping every
    `router.use(...)` mount resolved it; all tests passed afterwards.
11. **Render free-tier cold start.** The service sleeps after ~15 minutes and
    takes about a minute to wake. Hit `/api/health` before a demonstration.
12. **No plain-text passwords.** Passwords are bcrypt-hashed in the database;
    the Phase 1 mock password constants are not used by the API.

## Tests

```powershell
npm test
```

17 tests: health, JSON 404, malformed JSON, security headers, oversized body,
CORS 403, auth/401/expired token, registration validation, login validation,
signup route aliases with forged tokens, and roster-route mounting. `npm audit`
reports 0 vulnerabilities.
