# Callback desk

Takes customer callback requests and assigns each one to a suitable agent.

NestJS 12, Prisma 7 and PostgreSQL in `api/`. React 19 and Vite in `web/`, with React Query for loading
and refreshing data and React Hook Form for the form.

## Install, reset, run and test

You need Node 24.15 or newer (22.22.3 or newer also works) and a PostgreSQL server. Run everything from this folder.

**1. Install**

```bash
npm install
```

This also generates the Prisma client. You can ignore npm's warnings about install scripts. Do not
run `npm audit fix --force`: it installs Prisma 8, which breaks the project. The packages it reports
(`mysql2`, `effect`) belong to Prisma's command-line tool and are not used by the running API.

**2. Start PostgreSQL**

Use any server you have, or start one with Docker on port 5433:

```bash
docker run -d --name callback-desk-db -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:5433:5432 postgres:17-alpine
```

**3. Set the connection**

```bash
cp api/.env.example api/.env
```

The values match the Docker command above. For another server, edit the two URLs in `api/.env`.
The databases are created for you in the next step.

**4. Reset the database**

```bash
npm run db:reset
```

This creates the tables if they are missing, then leaves exactly the five agents and no callbacks.
Run it whenever you want to start again. IDs restart from 1. If it cannot reach the database, the new
container is still starting: wait a few seconds and run it again.

**5. Run**, in two terminals:

```bash
npm run dev:api   # http://localhost:3000
npm run dev:web   # http://localhost:5173  <- open this one
```

**6. Test**

```bash
npm test
```

The tests use their own database (`TEST_DATABASE_URL`), so your data is not touched.

`npm run lint` and `npm run build` check both projects.

## How the rules stay safe under simultaneous requests

The risk is "check, then write". Two requests both count one open callback for Asha, both see a free
place, and both assign to her. She now has three, over her limit of two.

The answer is **one lock per language**. Create, assign and complete each run in one transaction and take
that lock before they check anything, so requests for the same language go one at a time
([callbacks.service.ts](api/src/callbacks/callbacks.service.ts),
[agents.service.ts](api/src/agents/agents.service.ts)).

**Assign**, step by step:

1. Lock the language. A second request for that language waits here until the first one commits.
2. Read the callback's status. If it is not `WAITING`, return `ALREADY_ASSIGNED`.
3. Count open callbacks and pick the agent. Under `READ COMMITTED` (the PostgreSQL default) each query
   sees everything committed so far, so the count includes the request we just waited for.
4. Update the callback and add its history event, then commit. If anything fails, neither is saved.

**Complete** takes the same lock, checks the callback is `ASSIGNED` and marks it `DONE`, so 20 clicks
complete it once.

**Create** inserts first and relies on the unique index on `request_key`. If the key exists, the insert
fails and we return the original with 200. Looking for the key first would leave a gap in which two
requests both find nothing. It then takes the lock and assigns the new callback if an agent is free.

The lock is the row of the agent with the lowest ID for that language. Prisma has no method for
`SELECT … FOR UPDATE`, so we update that row without changing it: in PostgreSQL an updated row stays
locked until the transaction ends. That keeps raw SQL out of the services.

No request ever needs two language locks, so two requests cannot deadlock by waiting for each other.

A `CHECK` in the database also guarantees that `agent_id` is empty exactly while a callback waits.

### Why this way

| Option | Why not |
| --- | --- |
| A lock in Node | Stops working as soon as two copies of the API run |
| `SERIALIZABLE` transactions | Correct, but clashes fail and need retry code, and here clashes are the normal case |
| An `open_count` column on agents | A second copy of the truth that can drift. Counting is cheap because agents hold few open callbacks and `(status, id)` is indexed |
| Row locks (chosen) | Simple to explain, needs no retries, and works with several copies of the API |

The cost is that requests for the same language run one after another. Different languages do not wait
for each other. The transaction wait time is raised to 15 seconds so that a large burst queues rather
than fails.

## Choices where the brief was open

- A new callback is assigned straight away when an agent is free, so `POST /callbacks` can return
  `ASSIGNED`. If nobody is free it stays `WAITING`.
- Waiting callbacks are assigned by hand with the Assign button. Completing a callback frees the agent's
  place but does not assign the next one.
- A repeated `requestKey` returns the original even if the other fields differ. Invalid input is still 400.
- An ID that is not a number returns 400.
- `page` defaults to 1 and `pageSize` to 20. An unknown `status` or a page below 1 returns 400. An
  empty value (`?status=`) means "not given".
- A finished callback keeps its `agentId`, so you can see who handled it.
- Error codes the brief does not name use the HTTP name: `BAD_REQUEST`, `NOT_FOUND`.
- "Newest first" sorts by ID, which gives a stable order when two callbacks share a timestamp.
- IDs can have gaps, because PostgreSQL uses up a number when it rejects a repeated `requestKey`.
- Prisma is kept on version 7, because version 8 is a rewrite with no matching `@prisma/client` release yet.

## Left out, and what I would do next

- **Live updates.** The screen reloads after your own actions and when you return to the tab, not the
  moment someone else changes something. I would add
  polling first, then server-sent events if polling is not enough.
- **Reading the history.** Every change is saved in the events table, but no endpoint or page shows it.
- **Tests for the React screen.** The automated tests cover the API only.
- Login, deployment and rate limiting, which the brief excludes or does not ask for.
# callback-desk
