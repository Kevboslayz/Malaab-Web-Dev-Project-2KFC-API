# Malaab API — Phase 2 back end

REST API for the Malaab pickup-games app (CSC443 Topic 07, team 2KFC).
Express + MongoDB Atlas/Mongoose. Deployed on Render free web service.

**Team plan:** see [`PHASE2-PLAN.md`](./PHASE2-PLAN.md).

## What is implemented here (Kevin Assi's slice)

- Express bootstrap with `express.json()`, request logging (`morgan`), CORS and
  a **single error handler** that always answers with
  `{ "status": <number>, "message": "…", "details": … }` — never HTML, never a
  stack trace.
- MongoDB connection via Mongoose; `Venue` and `Game` schemas with the same
  string IDs as Phase 1 (`v1`, `g5`, …) so front-end URLs keep working.
- Public read routes: `GET /api/health`, `GET /api/venues`,
  `GET /api/venues/:id`, `GET /api/games`, `GET /api/games/:id`.
- Idempotent seed script for venues and games (migrated from Phase 1 mock data).

The remaining routes are owned by teammates and mount in
`src/routes/index.js`: auth/me (Keven), game writes + ownership middleware
(Christian), signups + house rule (Francois).

## Run locally

```powershell
git clone https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC-API.git
cd Malaab-Web-Dev-Project-2KFC-API
npm install
Copy-Item .env.example .env   # then fill in the values
npm run seed                  # needs MONGODB_URI
npm run dev                   # http://localhost:4000/api/health
```

Environment variables (**names only here — never commit values**):

| Name | Purpose |
| --- | --- |
| `PORT` | Port to listen on (Render supplies its own) |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `CLIENT_ORIGIN` | Comma-separated allowed front-end origins for CORS |
| `JWT_SECRET` | Signs and verifies sign-in tokens (JWTs). Any long random string; changing it signs everyone out |
| `SEED_PASSWORD` | Optional. Password given to every seeded user by `npm run seed` (default `malaab2026`) |

## Local MongoDB vs Atlas

MongoDB Server 9.0 is installed on this machine. A local instance is running on
`127.0.0.1:27017` with data in `%LOCALAPPDATA%\Temp\malaab-mongo-data`, so you
can develop without Atlas:

```powershell
MONGODB_URI=mongodb://127.0.0.1:27017/malaab
```

`mongosh` and the Atlas CLI are also installed (open a **new terminal** so PATH
refreshes). For deployment, replace `MONGODB_URI` with the Atlas SRV string in
both `.env` and the Render dashboard. `CLIENT_ORIGIN` must contain the exact
origin the browser uses — `localhost` and `127.0.0.1` are different origins.

## Security notes

- `helmet()` sets `nosniff`, `X-Frame-Options: DENY`, HSTS, referrer policy and
  others. CORP is set to `cross-origin` so the Vercel front end can fetch JSON.
- CORS accepts only exact origins from `CLIENT_ORIGIN`; anything else gets a
  JSON **403**. `localhost` and `127.0.0.1` are different origins — include both.
- `express.json({ limit: '1mb' })` rejects oversized bodies with JSON **413**.
- A rate limiter (300 requests / 15 min per IP) protects all routes except
  `/api/health`; abuse receives JSON **429**. Keven should add a stricter one on
  `/api/auth/login` when auth lands.
- The query parser is flat (`simple`), so `?field[$ne]=…` cannot become an
  operator object. User-supplied text used in a regex (the `area` filter) is
  escaped to prevent ReDoS.
- `x-powered-by` is disabled; errors never expose stack traces.
- Secrets live only in `.env` / Render dashboard and are gitignored. Rotate the
  Atlas password before final submission if it was shared in chat.

**Not yet covered:** Keven's auth/JWT, Christian's ownership checks and
Francois's house-rule routes do not exist yet. Their security cannot be
certified until they are implemented and tested (especially the 403 test: user
A modifying user B's record).

## Tests

```powershell
npm test
```

The current tests cover the error contract and routing without a database.
Each member adds tests for their own endpoints.

## Endpoints implemented so far

| Method | Path | Auth | Success | Notes |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | no | 200 | Liveness + uptime |
| GET | `/api/venues` | no | 200 | Optional `?sport=`, `?area=` |
| GET | `/api/venues/:id` | no | 200 / 404 | Reference data |
| GET | `/api/games` | no | 200 | Filters `q`, `sport`, `level`, `when`; each game includes `confirmed`, `waiting`, `spotsLeft` |
| GET | `/api/games/:id` | no | 200 / 404 | Includes roster counts |

All failures use the same JSON shape and these codes: 400 validation, 401
unauthenticated, 403 not allowed, 404 not found, 409 conflict, 500 unexpected.

## Accounts and authentication (Keven Abi Frem's slice)

Files: `src/models/User.js`, `src/middleware/auth.js`, `src/routes/auth.js`,
`src/routes/me.js`, `src/utils/tokens.js`, `src/utils/validateUser.js`,
`src/data/users.js`, the users part of `src/scripts/seed.js`, `tests/auth.test.js`.

- **Passwords** are hashed with **bcrypt** (cost 12) before they are stored, in
  the `passwordHash` field. The field is `select: false`, so it is left out of
  every query unless login asks for it, and it is stripped from every response.
- **Login** returns a **JWT** signed with `JWT_SECRET`. It holds only the user's
  id (`sub`) and expires after **7 days**.
- **`requireAuth`** (`src/middleware/auth.js`) protects routes. It reads
  `Authorization: Bearer <token>`, verifies the token, loads the user from the
  database and sets **`req.user`**. Missing, forged or expired token, or a
  deleted account → **401**.
- **401 vs 403.** `requireAuth` only answers *who are you* (401). Whether that
  user may change a record is decided in the route that owns the record, by
  loading it and comparing its owner with `req.user._id` (403).
- **Using it in another route:**

  ```js
  import { requireAuth } from '../middleware/auth.js'
  router.post('/', requireAuth, asyncHandler(async (req, res) => {
    // req.user._id is the signed-in user — never trust an id from req.body
  }))
  ```

### Auth endpoints

Every error has the shared shape `{ "status": 400, "message": "…", "details": { "field": "message" } }`.

| Method | Path | Token | Request body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | no | `{ name, email, password, preferredSports, phone? }` — `email` must end in `@lau.edu`, `password` 8–72 characters, `name` first and last, `preferredSports` an array or comma-separated string | **201** `{ token, user }` | 400 invalid fields (`details` per field) · 409 email already used |
| POST | `/api/auth/login` | no | `{ email, password }` | **200** `{ token, user }` | 400 missing field · 401 email and password do not match (same message for both) · 429 more than 10 attempts in 15 min |
| GET | `/api/me` | yes | — | **200** `user` | 401 |
| PATCH | `/api/me` | yes | any of `{ name, phone, preferredSports }` | **200** `user` | 400 invalid field, or `email`/`password` sent · 401 |
| DELETE | `/api/me` | yes | — | **204** | 401 · 409 still organising an upcoming game or still in a game/queue |
| GET | `/api/me/signups` | yes | — | **200** array of `{ _id, status, signedUpAt, queuePosition, game: { _id, sport, level, startsAt, durationMinutes, status, venue { _id, name, area }, organiser { _id, name } } }` | 401 |

`user` is `{ _id, name, email, phone, preferredSports, createdAt }` — never the hash.
`queuePosition` is `null` for a confirmed place and 1, 2, 3… for a waitlisted one;
it is computed from arrival order, never stored.

### The `users` collection

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | String | `u1`…`u19` for seeded users, `u<ObjectId>` for new accounts |
| `name` | String | required |
| `email` | String | required, **unique**, lowercased, must end in `@lau.edu` |
| `phone` | String | optional |
| `preferredSports` | [String] | at least one |
| `passwordHash` | String | bcrypt hash, `select: false` |
| `createdAt`, `updatedAt` | Date | added by Mongoose |

Relationships: `games.organiserId` → `users._id`, `signups.playerId` → `users._id`.
