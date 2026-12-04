# Library screens

Next.js 14 App Router frontend for the Libram API. The app runs on port 3001 and keeps all user-facing copy in `messages/en.json`. Currency is INR throughout, following the project decision.

## Run

Start PostgreSQL and Redis with `docker compose up -d` at the repository root. Set up and start the API from `backend/` as described in its README. Then run in `frontend/`:

```sh
npm install
npm run dev
```

`API_URL` defaults to `http://127.0.0.1:3000/api/v1`. Copy `.env.example` to `.env.local` if the API is elsewhere. Visit `http://localhost:3001/sign-in` and use a seeded account. The Next.js API route forwards the session cookie to the NestJS API, so browser requests stay on one origin.

## Page pattern

Each main dashboard page has a Server Component shell that calls `serverFetch` with the request cookie. Its client island receives that first response as SWR `fallbackData`, then handles filtering, pagination, and mutations through the API facade in `src/lib/api.ts`. The server guard checks the session; the UI hides unavailable actions using permission data from `/auth/me`. The API still enforces every permission. A role's stored `landing_screen` selects the initial screen through `src/lib/routes.ts`.

Money and dates use `src/lib/format.ts`. Navigation lives in `src/config/navigation.ts`. The small set of local controls lives in `src/components/ui.tsx`. Staff can add copies from a book detail page; members see their own borrowing history; admins see recent activity at `/activity`. `DESIGN.md` records the layout and UX-PROTO-01: the functional brief was supplied without an approved prototype.

## Checks

```sh
npx tsc --noEmit
npm run build
npm test
npm run test:e2e
```

The Playwright command needs Docker, the seeded passwords in `backend/.env`, and access to Open Library. It creates a temporary PostgreSQL database, runs migrations and seed, starts its own API and frontend ports, runs the ISBN → lend → late return journey plus a member-permission check, and drops the temporary database. The late due date is a test fixture applied only in that temporary database.

Cover upload needs the S3 bucket and AWS credentials described in the backend README. Without them the API reports `S3_NOT_CONFIGURED`.
