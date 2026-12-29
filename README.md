# Callback desk

Takes customer callback requests and assigns each one to a suitable agent.

- `api/`: NestJS, Prisma and PostgreSQL
- `web/`: React and Vite

## Setup

You need PostgreSQL and Node 24.15+ (22.22.3+ also works). Run every command from this folder.

1. Install:

   ```bash
   npm install
   ```

2. Start PostgreSQL. Skip this if you already have a server.

   ```bash
   docker run -d --name callback-desk-db -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:5433:5432 postgres:17-alpine
   ```

3. Create the env files. If you use your own database server, edit the URLs in `api/.env`. If the API runs
   somewhere else, edit `API_URL` in `web/.env`.

   ```bash
   cp api/.env.example api/.env
   cp web/.env.example web/.env
   ```

4. Create the tables and the five agents. Run this again whenever you want to reset the database.

   ```bash
   npm run db:reset
   ```

   If it cannot connect, PostgreSQL is still starting. Wait a few seconds and try again.

## Run

Start each one in its own terminal, then open http://localhost:5173. The API runs on http://localhost:3000.

```bash
npm run dev:api
```

```bash
npm run dev:web
```

## Test

```bash
npm test
```

The tests use a separate database, so your data is not touched.

## Simultaneous requests

**Problem:** two requests can both see that Asha has one free place and both assign to her. She is then
over her limit.

**Solution:** one lock per language. Create and assign take it before they count, so requests for the same
language go one at a time. The code is in [callbacks.service.ts](api/src/callbacks/callbacks.service.ts).

1. Lock the first agent of that language. Other requests for the language wait here.
2. When assigning, check that the callback is still `WAITING`.
3. Count the open callbacks and pick the agent.
4. Save and commit, which releases the lock.

Complete does not need the lock. It is one update that only matches an `ASSIGNED` callback, so a double-click
completes it once. A unique `request_key` in the database stops a repeated request from creating a duplicate.

**Why this way:**

- It is simple, needs no retries, and still works if several copies of the API are running.
- `SERIALIZABLE` transactions would also be safe, but requests that clash fail and have to be retried.
- Prisma has no method for `SELECT … FOR UPDATE`, so the lock is an update that adds 0 to the agent's
  `max_open`. PostgreSQL holds an updated row until the transaction ends.
- The cost is that creates and assigns for the same language wait for each other. Different languages do not.

## Choices I made

- A new callback is assigned immediately if an agent is free. Otherwise it stays `WAITING`.
- Waiting callbacks are assigned with the Assign button. Completing one does not assign the next.
- A repeated `requestKey` returns the original callback, even if the other fields are different.
- `page` defaults to 1 and `pageSize` to 20.
- An ID that is not a number returns 400.

## Left out, and what I would do next

- **Callback history** and `GET /callbacks/:id/events`: add an events table and save each event in the same
  transaction as the change.
- **Live updates:** the page refreshes after your own actions, but not when someone else changes something.
  I would start with polling.
- **Tests for the React page:** the current tests cover the API only.
