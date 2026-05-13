# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server with hot reload (ts-node-dev)
npm run build        # Compile TypeScript → dist/ (tsconfig.build.json)
npm start            # Run compiled output from dist/server.js
npm run seed         # Create the initial admin account from .env credentials
npm test             # Run all tests (jest)
npm run test:watch   # Run tests in watch mode

# Run a single test file
npx jest tests/auth.service.test.ts
```

## Environment

Copy `.env.example` to `.env`. Required variables:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_ACCESS_SECRET` | Signs short-lived access tokens (15m) |
| `JWT_REFRESH_SECRET` | Signs long-lived refresh tokens (7d) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Used by `npm run seed` to bootstrap the admin |
| `FRONTEND_URL` | CORS origin allowed (default `http://localhost:3000`) |

## Architecture

This is an **Express 5 / TypeScript / MongoDB (Mongoose)** REST API for the SilentSleep admin backend.

### Request lifecycle

```
Request
  → helmet / cors / cookieParser / express.json
  → route (src/routes/)
      → validate(zodSchema)  ← validate.middleware: strips/coerces body via Zod
      → protect              ← auth.middleware: verifies Bearer access token, sets req.admin
      → controller (src/controllers/)
          → service (src/services/)  ← all DB logic lives here
              → model (src/models/)
  → errorMiddleware          ← catches AppError (known) and generic Error (500)
```

### Auth token strategy

- **Access token** — returned in JSON body, short-lived (15m). Client stores in memory.
- **Refresh token** — set as `httpOnly; sameSite=strict` cookie, 7d. Also persisted on the `Admin` document for server-side revocation. `logout` nulls the stored token so a stolen cookie cannot be replayed.
- `protect` middleware verifies the access token and attaches `req.admin: JwtPayload`.

### Error handling

Throw `new AppError(message, statusCode)` anywhere in service/controller code. `errorMiddleware` catches it and returns `{ success: false, message }` with the correct HTTP status. Unrecognised errors become 500 with the message hidden from the client.

### Validation

`validate(schema)` middleware factory accepts any `ZodSchema`, runs `safeParse` on `req.body`, and forwards the first issue message as a 400 `AppError`. On success it replaces `req.body` with the parsed (coerced) data.

### API docs

Swagger UI auto-generated from JSDoc annotations in `src/routes/`. Available at `/api/docs` while the server is running. Spec built in `src/config/swagger.ts`.

## Testing

Tests live in `tests/` and use **Jest + ts-jest + mongodb-memory-server** — no real DB connection is needed.

- `tests/helpers/env.ts` — sets JWT secrets; **must be imported first** in every test file that calls auth logic.
- `tests/helpers/db.ts` — exports `connectTestDB` / `disconnectTestDB` / `clearTestDB`. Use `beforeAll/afterAll` for connect/disconnect and `afterEach(clearTestDB)` to isolate tests.
- Route-level tests use `supertest` against the Express `app` instance directly.

## Key type: `AuthRequest`

`src/types/index.ts` extends Express `Request` with `admin?: JwtPayload`. Controllers that require authentication should type their `req` as `AuthRequest` and access `req.admin!`.
