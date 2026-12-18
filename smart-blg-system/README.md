# Smart Blog Platform

A full-stack editorial publishing platform with role-based dashboards, a moderated writing workflow, reader engagement, author applications, and a lightweight writing assistant.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Node.js, Express, JWT, bcryptjs, Multer
- **Database:** MySQL 8+
- **Testing:** Node.js built-in test runner

## Current capabilities

- Five roles: Admin, Editor, Author, Contributor, Subscriber
- Editorial statuses: Draft, Pending, Approved, Rejected, Published
- Role-checked post creation, editing, moderation and publishing
- Markdown writing and safe formatted article rendering (raw HTML is not rendered)
- Public article feed, search, category filters, pagination and related articles
- Public author profile pages
- Reader likes and bookmarks, with a saved-articles page
- Comments and administrator-controlled comment availability
- Notifications for review, moderation, publishing and comments
- Subscriber applications to become Authors, with Admin review
- Admin dashboards, user/role management and reports
- Dark mode, responsive navigation, article metadata and favicon
- Rule-based writing checks, summaries, keywords, title suggestions and category suggestions

## Important scope notes

The writing assistant is **rule-based**, not a generative AI model. It uses a small English spelling dictionary and general punctuation/structure checks. It is not a substitute for professional editing and does not provide full Amharic grammar analysis.

Uploads are validated using file signatures and stored on the server's local disk. For horizontally scaled or ephemeral cloud deployments, configure durable object storage (for example, S3-compatible storage) before production use.

The login/register rate limiter is process-local. Use a shared Redis-backed limiter when running multiple server instances. Article metadata is updated client-side; reliable social-preview metadata for crawlers that do not execute JavaScript requires server-side rendering or prerendering.

This repository does not include an SMTP provider, so email verification and password-reset email delivery are not implemented. Production deployment also requires a tested database backup/restore process, HTTPS, monitoring, and environment-specific deployment configuration.

## Requirements

- Node.js **20.19+** or **22.12+**
- MySQL 8+ (MAMP is supported)
- npm

## Setup

### 1. Database and server

Start MySQL. Copy `server/.env.example` to `server/.env` and update the values.

```bash
cd smart-blg-system/server
cp .env.example .env
npm ci
npm run dev
```

For MAMP, the sample defaults use `127.0.0.1:8889`, `root` / `root`. Change these to match your local MySQL configuration.

For a managed database such as Aiven, set `DB_SSL=true`. Certificate verification is enabled by default; only disable it if your provider explicitly requires that and you understand the security trade-off.

The server creates the required tables and seed records at startup. Existing installations receive a forward-only `published_at` column migration. Always back up your database before deploying schema changes.

### 2. Frontend

In a second terminal:

```bash
cd smart-blg-system/client
cp .env.example .env
npm ci
npm run dev
```

The default frontend URL is `http://localhost:5173`; the API default is `http://localhost:5000`.

Set `CORS_ORIGINS` in `server/.env` to a comma-separated list of exact frontend origins. Do not use `*` in production.

### 3. Initial administrator

The first server startup creates the administrator configured in `server/.env`:

```env
ADMIN_NAME=System Admin
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@smartblog.com
ADMIN_PASSWORD=use-a-unique-strong-password
```

Choose a unique password. Do not deploy with example credentials. Public registration creates Subscriber accounts only.

## Environment variables

See `server/.env.example` and `client/.env.example`. At minimum configure:

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET` (at least 32 characters)
- `ADMIN_NAME`, `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- `CORS_ORIGINS`
- `VITE_API_URL`

## Tests and build checks

Backend unit tests:

```bash
cd smart-blg-system/server
npm test
```

Frontend production build:

```bash
cd smart-blg-system/client
npm run build
```

The backend tests cover shared validation helpers. They do not replace integration tests against a real MySQL database or end-to-end browser tests.

## Editorial workflow

1. Authors can save drafts, submit for review, or publish directly.
2. Contributors can save drafts and submit for review, but cannot publish directly.
3. Editors/Admins can approve, reject with a reason, or publish submitted posts.
4. The author receives an in-app notification when a review decision is made.
5. A first publication sets `published_at`; public feeds sort by publication time rather than original draft creation time.
6. A post that is already published cannot be published again through the review action, preventing duplicate publication notifications.

## Project structure

```text
smart-blg-system/
├── client/
│   ├── public/
│   └── src/
│       ├── api/ components/ context/ hooks/
│       ├── layouts/ pages/ routes/ utils/
│       └── main.jsx
└── server/
    ├── config/
    ├── controllers/
    ├── middleware/
    ├── routes/
    ├── tests/
    ├── utils/
    └── uploads/
```

## Operational checklist before public production use

- [ ] Use HTTPS and secure hosting for both frontend and API.
- [ ] Set a unique JWT secret and strong administrator credentials.
- [ ] Restrict CORS to production frontend origins.
- [ ] Use managed object storage for uploads on ephemeral/multi-instance hosts.
- [ ] Configure shared rate limiting if more than one API instance is used.
- [ ] Configure scheduled MySQL backups and test restoration.
- [ ] Add SMTP-based verification and password reset before relying on account email addresses.
- [ ] Run MySQL integration and browser end-to-end tests with production-like data.
- [ ] Add centralized logs, uptime monitoring and error reporting.
- [ ] Review privacy, retention and moderation policies.

