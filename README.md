# Email API Service (Control Plane)

Production-grade, multi-tenant transactional Email API platform modeled after **MailerCloud's Email API**, built on **Cloudflare Workers**, **Hono (`@hono/zod-openapi`)**, **Drizzle ORM**, and **Cloudflare D1**.

---

## 🏗️ Architecture & Segregation of Concerns

The codebase follows the strict enterprise **Controller $\rightarrow$ Service $\rightarrow$ Repository $\rightarrow$ Database** pattern for maximum readability, testability, and separation of concerns:

```
src/
├── config/              # Bindings, context variables (AppEnv)
├── db/                  # Drizzle ORM schemas and D1 connection factory
│   ├── schema.ts        # Tables: tenants, api_keys, domains, senders, messages, suppressions, webhooks
│   └── index.ts         # createDb(c.env.DB)
├── schemas/             # Typed Zod DTOs / Request & Response Contracts (Pydantic equivalent)
├── repositories/        # Pure data access layer (Drizzle queries)
├── services/            # Pure business logic (DKIM generation, DoH DNS checking, tracking injection)
├── controllers/         # OpenAPI route definitions and request/response handlers
├── middlewares/         # Edge middlewares (Firebase JWT auth, API key auth, ZoneMTA secret)
└── index.ts             # Application entrypoint & router mounting
```

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```
Key variables to set:
* `FIREBASE_PROJECT_ID`: Your Firebase project ID (for verifying Google Login ID tokens).
* `ZONE_MTA_URL`: URL of the downstream ZoneMTA delivery engine (e.g. over Cloudflare Tunnel).
* `INTERNAL_MTA_SECRET`: Shared secret header between Cloudflare Workers and ZoneMTA.
* `TRACKING_DOMAIN`: Base domain where 1x1 open pixels and click redirects point.

### 3. Run Database Migrations (Local D1)
```bash
# Generate SQL migrations if schema changed:
npm run db:generate

# Apply migrations to your local Cloudflare D1 SQLite database:
npm run db:migrate:local
```

### 4. Start Local Development Server

In one terminal, start the Cloudflare Workers Backend API:
```bash
npm run dev
```
*(Backend runs at `http://localhost:8787`)*

In a second terminal, start the MailForge React Frontend:
```bash
npm run dev:frontend
```
*(Frontend runs at `http://localhost:5173` with automatic API proxying to `:8787`)*

---

## 📖 API Documentation & "Try It" Console

* **Interactive "Try It" API Sandbox (Scalar)**: [`http://localhost:8787/docs`](http://localhost:8787/docs)
* **OpenAPI 3.1 JSON Specification**: [`http://localhost:8787/openapi.json`](http://localhost:8787/openapi.json)
* **Health Check**: [`http://localhost:8787/`](http://localhost:8787/)

---

## 📡 API Endpoint Overview

### 1. Public Ingestion API (`Authorization: Bearer mc_live_...`)
* `POST /v1/email/send`: Send a single email with HTML, open/click tracking, and suppression checks.
* `POST /v1/email/batch`: Send up to 100 emails in batch.
* `GET /v1/email/:id`: Get status timeline of a sent message.

### 2. Customer Dashboard API (`Authorization: Bearer <Firebase_ID_Token>`)
* `GET /api/v1/auth/me`: Current tenant profile.
* `GET /api/v1/analytics/overview`: Real-time aggregated metrics (messages, delivered, bounced, suppressions).
* `POST /api/v1/domains`: Register domain (generates 2048-bit RSA DKIM keys).
* `GET /api/v1/domains`: List domains with required DNS records.
* `POST /api/v1/domains/:id/verify`: Check live SPF, DKIM, DMARC via Cloudflare DoH (`1.1.1.1`).
* `DELETE /api/v1/domains/:id`: Remove domain.
* `POST /api/v1/senders`: Register sender email address.
* `GET /api/v1/senders`: List sender identities.
* `GET /api/v1/senders/verify?token=...`: Public link verification for individual sender emails.
* `DELETE /api/v1/senders/:id`: Remove a sender address.
* `POST /api/v1/api-keys`: Create a new `mc_live_...` API key.
* `GET /api/v1/api-keys`: List active API keys.
* `DELETE /api/v1/api-keys/:id`: Revoke an API key.
* `GET /api/v1/suppressions`: List suppressed email addresses.
* `POST /api/v1/suppressions`: Manually add an email to suppression.
* `DELETE /api/v1/suppressions/:id`: Remove email from suppression.
* `POST /api/v1/webhooks`: Register customer webhook endpoint.
* `GET /api/v1/webhooks`: List webhooks.
* `DELETE /api/v1/webhooks/:id`: Remove a webhook.

### 3. Edge Tracking Routes (Public, High-Throughput)
* `GET /t/o/:id`: 1x1 transparent GIF open tracking pixel.
* `GET /t/c/:id?url=<target>`: 302 redirect click tracking proxy.

### 4. Internal ZoneMTA Bridge (`X-Tunnel-Secret: <secret>`)
* `POST /internal/mta/sender-config`: Dynamic DKIM private key provider for ZoneMTA.
* `POST /internal/mta/smtp-auth`: Dynamic SMTP relay authentication hook for ZoneMTA.
* `POST /internal/mta/events`: ZoneMTA delivery reports and bounce ingestion.

---

## 🛡️ Production Deployment

```bash
# Apply migrations to remote Cloudflare D1:
npm run db:migrate:remote

# Deploy to Cloudflare Workers edge network:
npm run deploy
```
