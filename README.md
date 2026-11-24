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
| `JWT_SECRET` | Signs JWTs (used by Keven's auth routes) |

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
