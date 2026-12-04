# Library API

Small NestJS API for books, members, and physical-copy loans. It uses PostgreSQL through Prisma, Redis cookie sessions, Open Library for ISBN lookup, and S3 for book covers.

## Run locally

From the repository root, start PostgreSQL and Redis with `docker compose up -d`. In `backend/`, copy `.env.example` to `.env`, set the database URL, session secret, and three seed passwords, then run:

```sh
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev
```

The API starts at `http://localhost:3000/api/v1`. The seed adds 200 sample books, three members, a librarian, and an admin. Sign in with `POST /auth/sign-in` using a seeded email such as `admin@library.local` and the corresponding password from your local `.env`. The response sets an HTTP-only session cookie. Send that cookie with later requests. `POST /auth/logout` destroys the session.

## Routes

| Resource | Routes |
| --- | --- |
| Auth | `POST /auth/sign-in`, `GET /auth/me`, `POST /auth/logout` |
| Books | `GET /books`, `GET /books/:id`, `POST /books`, `PATCH /books/:id`, `POST /books/:id/copies`, `DELETE /books/:id`, `GET /books/lookup/:isbn` |
| Covers | `POST /books/:id/cover` (multipart field `file`), `GET /books/:id/cover` |
| Members | `GET /members`, `GET /members/:id`, `POST /members`, `PATCH /members/:id`, `DELETE /members/:id` |
| Loans | `GET /loans`, `GET /loans/:id`, `POST /loans`, `PATCH /loans/:id/status`, `GET /loans/export` |
| Settings | `GET /settings`, `GET /settings/:key`, `GET /settings/:key/versions`, `POST /settings/:key/versions` |
| Audit | `GET /audit-logs` (admin) |

All routes except `GET /health` and sign-in require a session. Admin and librarian manage books, members, and loans. Members can read the catalogue and their own member and loan records. List routes accept `page` and `limit`; the default limit is 20 and the maximum is 100. Loan status can change only from `BORROWED` to `RETURNED` or `LOST`.

Example book body: `{"title":"Example","authors":["Author"],"category":"Fiction","total_copies":2}`. To use ISBN metadata, send `isbn` instead of title and authors. Example loan body: `{"member_id":"<uuid>","book_id":"<uuid>"}`. Close with `{"status":"RETURNED"}` or `{"status":"LOST"}`.

To buy more copies of an existing book, send `{"count":3}` to `POST /books/:id/copies`. New copies are available immediately; borrowed and lost copies keep their status and history. Duplicate ISBN creation returns `BOOK_EXISTS`.

JSON responses use `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code": "...", "message": "..." } }`. Cover retrieval and Excel export return files. Deletes mark books and members as deleted; active loans block those deletes. Loan creation, status changes, events, and audit entries use database transactions.

## S3 covers

Set `AWS_REGION` and `S3_BUCKET` in `backend/.env`. The AWS SDK uses its normal credential chain, so configure a local AWS profile or local environment credentials with `s3:PutObject` and `s3:GetObject` on the cover prefix. The bucket can stay private because the API reads objects and serves them to signed-in users. Uploads accept JPEG, PNG, or WebP up to 2 MB, checked from file bytes. Without a bucket setting, upload and retrieval return `S3_NOT_CONFIGURED`.

## Checks

```sh
npx tsc --noEmit
npm run build
npm test -- --runInBand
npm run test:e2e -- --runInBand
```

The small automated suite covers fine and status rules plus the HTTP envelope and access gate. Manual API checks cover book/member CRUD, borrow and return, duplicate borrow rejection, own-loan access, IDOR rejection, ISBN lookup, export, and audit records. A real S3 upload requires a configured bucket and credentials.
