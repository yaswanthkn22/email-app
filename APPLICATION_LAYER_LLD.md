# Low-Level Design (LLD): Email API Application Layer (Control Plane)

## 1. System Overview & Boundaries

This document specifies the **Application Layer (Control Plane)** of a multi-tenant Email API platform replicating MailerCloud's Email API service.

### 1.1 Architectural Boundary
* **Application Layer (Scope of this document)**: Hosted on **Cloudflare Workers / Pages**. Handles customer identity, domain DNS verification, API keys, email ingestion validation, open/click tracking, suppression lists, event webhooks, and the interactive "Try It" console.
* **Delivery Engine (External Context)**: Hosted separately on a dedicated Linux VM running **ZoneMTA + Redis + MongoDB**. Communication between the Application Layer and the Delivery Engine is isolated through a private **Cloudflare Tunnel (`cloudflared`)** with mutual HMAC/shared secret authentication.

```mermaid
flowchart TD
    subgraph Clients["Clients"]
        User["Dashboard User"]
        APIClient["API Client / TargetQA"]
        Mailbox["Recipient Email Client"]
    end

    subgraph AppLayer["Application Layer (Cloudflare Workers / Edge)"]
        Pages["Cloudflare Pages: Dashboard (React + shadcn/ui)"]
        Scalar["Scalar: 'Try It' API Console (/docs)"]
        
        Router["Hono API Router (OpenAPI / Zod)"]
        AuthMiddleware["Auth Middleware (Firebase JWT / API Key)"]
        
        subgraph Services["Layered Business Logic"]
            AuthService["Auth & Tenant Service"]
            DomainService["Domain & DKIM Service (DoH 1.1.1.1)"]
            EmailService["Email Ingestion & Tracking Service"]
            SuppressionService["Suppression List Service"]
            MtaBridgeService["ZoneMTA Bridge Service"]
        end
        
        subgraph Data["Storage Layer"]
            D1[("Cloudflare D1 (SQLite)")]
            KV[("Cloudflare KV (API Key Cache)")]
        end
    end

    subgraph DeliveryEngine["Delivery Engine (Separate VM - Out of Scope)"]
        ZoneMTA["ZoneMTA Outbound Engine"]
    end

    User -->|Google Login| Pages
    Pages --> Router
    Scalar --> Router
    APIClient -->|POST /v1/email/send| Router
    
    Router --> AuthMiddleware --> Services
    Services --> D1
    Services --> KV
    
    EmailService -->|Encrypted POST via CF Tunnel| ZoneMTA
    ZoneMTA -->|Dynamic DKIM / Auth Webhooks| MtaBridgeService
    Mailbox -->|Open / Click Tracking| Router
```

---

## 2. Technology Stack

| Component | Technology | Rationale |
| :--- | :--- | :--- |
| **Edge Runtime** | Cloudflare Workers | Cold-start < 1ms, globally distributed, zero-cost base tier. |
| **API Framework** | Hono v4 (`@hono/zod-openapi`) | Fast, type-safe, built-in OpenAPI 3.1 & Zod schema validation. |
| **Database** | Cloudflare D1 (Serverless SQLite) | Edge-native SQL, zero connection pooling overhead. |
| **ORM** | Drizzle ORM | Edge-compatible, type-safe, zero query overhead. |
| **Edge Cache** | Cloudflare KV | Sub-millisecond read latency for API Key validation. |
| **User Authentication** | Firebase Auth (Google Sign-In) | Managed customer login; verified via Firebase JWT decode at Worker edge. |
| **DNS Verification** | Cloudflare DoH (`1.1.1.1`) | Fast DNS-over-HTTPS queries to verify SPF, DKIM, and DMARC. |
| **Crypto Engine** | Web Crypto API (`crypto.subtle`) | Zero-dependency 2048-bit RSA key generation and SHA-256 key hashing. |
| **Interactive Docs** | Scalar (`@scalar/hono-api-reference`) | Modern, embeddable "Try It" documentation portal. |

---

## 3. Database Schema (Drizzle ORM / D1)

```typescript
// src/db/schema.ts
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

// 1. Tenants / Accounts (Mapped to Firebase User)
export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(), // UUID
  firebaseUid: text('firebase_uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  plan: text('plan').notNull().default('free'), // free, pro, enterprise
  rateLimitPerMin: integer('rate_limit_per_min').notNull().default(60),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
})

// 2. API Keys
export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull(), // e.g., mc_live_a1b2
  keyHash: text('key_hash').notNull().unique(), // SHA-256 hash of secret key
  scopes: text('scopes').notNull().default('email:send'), // comma-separated
  lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
  revokedAt: integer('revoked_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  hashIdx: index('idx_api_keys_hash').on(table.keyHash),
  tenantIdx: index('idx_api_keys_tenant').on(table.tenantId),
}))

// 3. Sender Domains (SPF, DKIM, DMARC)
export const domains = sqliteTable('domains', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  domain: text('domain').notNull(), // e.g., targetqa.com
  dkimSelector: text('dkim_selector').notNull().default('mc'),
  dkimPublicKey: text('dkim_public_key').notNull(),
  dkimPrivateKey: text('dkim_private_key').notNull(), // Encrypted or stored securely
  isSpfVerified: integer('is_spf_verified', { mode: 'boolean' }).notNull().default(false),
  isDkimVerified: integer('is_dkim_verified', { mode: 'boolean' }).notNull().default(false),
  isDmarcVerified: integer('is_dmarc_verified', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('pending'), // pending, verified, failed
  verifiedAt: integer('verified_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantDomainIdx: index('idx_tenant_domain').on(table.tenantId, table.domain),
  domainIdx: index('idx_domain').on(table.domain),
}))

// 4. Sender Identities (Individual Email Senders)
export const senders = sqliteTable('senders', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  domainId: text('domain_id').references(() => domains.id, { onDelete: 'set null' }),
  email: text('email').notNull(),
  name: text('name').notNull(),
  isVerified: integer('is_verified', { mode: 'boolean' }).notNull().default(false),
  verificationToken: text('verification_token'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantSenderIdx: index('idx_tenant_sender').on(table.tenantId, table.email),
}))

// 5. Message Logs
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(), // UUID message_id
  tenantId: text('tenant_id').notNull().references(() => tenants.id),
  fromEmail: text('from_email').notNull(),
  toRecipients: text('to_recipients').notNull(), // JSON array
  subject: text('subject').notNull(),
  status: text('status').notNull().default('queued'), // queued, delivered, bounced, failed
  tags: text('tags'), // JSON array
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantMsgIdx: index('idx_messages_tenant').on(table.tenantId, table.createdAt),
}))

// 6. Suppression List (Bounces, Unsubscribes, Complaints)
export const suppressions = sqliteTable('suppressions', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  reason: text('reason').notNull(), // hard_bounce, spam_complaint, manual, unsubscribe
  sourceMessageId: text('source_message_id'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantEmailIdx: index('idx_suppressions_tenant_email').on(table.tenantId, table.email),
}))

// 7. Event Webhooks Subscriptions
export const webhooks = sqliteTable('webhooks', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  secret: text('secret').notNull(), // For HMAC-SHA256 signature
  events: text('events').notNull(), // Comma-separated: delivered,opened,clicked,bounced
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
})
```

---

## 4. Layered Component Architecture

Following the **Controller $\rightarrow$ Service $\rightarrow$ Repository** enterprise pattern:

```text
src/
├── config/              # Bindings, environment variables
├── db/                  # Drizzle ORM schema and migrations
├── schemas/             # Zod DTOs / Request & Response Contracts
│   ├── auth.schema.ts
│   ├── domain.schema.ts
│   ├── sender.schema.ts
│   ├── email.schema.ts
│   ├── webhook.schema.ts
│   └── suppression.schema.ts
├── repositories/        # Database access layer (Drizzle queries)
│   ├── tenant.repository.ts
│   ├── api-key.repository.ts
│   ├── domain.repository.ts
│   ├── sender.repository.ts
│   ├── email.repository.ts
│   └── suppression.repository.ts
├── services/            # Pure business logic
│   ├── auth.service.ts
│   ├── domain.service.ts      # DKIM key generation, DoH validation
│   ├── api-key.service.ts     # Generation, hashing, KV syncing
│   ├── email.service.ts       # Tracking injection, ZoneMTA dispatch
│   ├── tracking.service.ts    # 1x1 GIF & Click redirect handling
│   └── mta-bridge.service.ts  # ZoneMTA callbacks (DKIM, SMTP auth, Bounces)
├── controllers/         # OpenAPI route definitions and HTTP handlers
│   ├── auth.controller.ts
│   ├── domain.controller.ts
│   ├── sender.controller.ts
│   ├── email.controller.ts
│   ├── tracking.controller.ts
│   ├── mta-bridge.controller.ts
│   └── analytics.controller.ts
├── middlewares/         # Edge middlewares
│   ├── firebase-auth.middleware.ts  # Dashboard user auth
│   ├── api-key-auth.middleware.ts   # Public API client auth
│   ├── mta-secret-auth.middleware.ts# Internal ZoneMTA auth
│   └── rate-limiter.middleware.ts   # Edge token bucket
└── index.ts             # App bootstrap & route mounting
```

---

## 5. API Endpoints Specification

### 5.1 Public Ingestion API (Protected by `Authorization: Bearer <API_KEY>`)

#### `POST /v1/email/send`
Queues a single transactional email.
* **Request Body**:
  ```json
  {
    "from": "Support <support@targetqa.com>",
    "to": ["user@example.com"],
    "subject": "Your test report is ready",
    "html": "<h1>Test Passed</h1><a href=\"https://targetqa.com/reports/123\">View Report</a>",
    "text": "Test Passed. View: https://targetqa.com/reports/123",
    "tags": ["qa", "reports"],
    "track_opens": true,
    "track_clicks": true
  }
  ```
* **Execution Flow**:
  1. Validate API Key from KV.
  2. Extract sender domain (`targetqa.com`). Verify that the domain is verified in D1.
  3. Validate that recipients are **not** present in the `suppressions` table.
  4. If `track_opens` is true: append `<img src="https://api.yourdomain.com/t/o/<message_id>" .../>`.
  5. If `track_clicks` is true: rewrite all `href="..."` to `https://api.yourdomain.com/t/c/<message_id>?url=<encoded_original>`.
  6. Forward payload over Cloudflare Tunnel to ZoneMTA injection port.
  7. Insert record into `messages` table.
* **Response `200 OK`**:
  ```json
  {
    "message_id": "7f3b8b1a-8e2b-42e1-a0c5-5a1d7f6b9012",
    "status": "queued"
  }
  ```

#### `POST /v1/email/batch`
Queues up to 500 emails in a single request.
* **Response `200 OK`**: Array of `{ recipient, message_id, status }`.

#### `GET /v1/email/:message_id`
Retrieves message delivery status and timeline (queued, delivered, opened, clicked, bounced).

---

### 5.2 Customer Dashboard API (Protected by Firebase Auth JWT)

#### Domain Management
* `POST /api/v1/domains`: Adds a new domain.
  * **Action**: Generates a 2048-bit RSA keypair via `crypto.subtle`. Stores private key in DB, returns required DNS records:
    * `TXT` record: `mc._domainkey.customer.com` $\rightarrow$ `v=DKIM1; k=rsa; p=<public_key>`
    * `TXT` record: `customer.com` $\rightarrow$ `v=spf1 include:_spf.yourdomain.com ~all`
    * `TXT` record: `_dmarc.customer.com` $\rightarrow$ `v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com`
* `GET /api/v1/domains`: Lists all domains and verification status.
* `POST /api/v1/domains/:id/verify`:
  * **Action**: Queries Cloudflare DoH (`https://cloudflare-dns.com/dns-query`) for SPF, DKIM, and DMARC TXT records. Updates verification flags and sets `status = 'verified'` if requirements pass.
* `DELETE /api/v1/domains/:id`: Removes a domain.

#### Sender Identity Management
* `POST /api/v1/senders`: Adds a sender email (e.g. `alerts@targetqa.com`).
  * If the parent domain is already verified, marks `isVerified = true` immediately.
  * If the domain is unverified, dispatches a verification email with a timed token link (`/verify-sender?token=...`).
* `GET /api/v1/senders`: Lists all configured senders.

#### API Key Management
* `POST /api/v1/api-keys`: Creates a new API key.
  * Generates a secret: `mc_live_` + 32 random alphanumeric characters.
  * Computes SHA-256 hash $\rightarrow$ stores in D1 + sets in Cloudflare KV: `key:<hash> -> { tenantId, scopes }`.
  * Returns the unhashed key **once** to the customer.
* `GET /api/v1/api-keys`: Lists active API keys (only displays name, prefix, created date, and last used).
* `DELETE /api/v1/api-keys/:id`: Revokes key and evicts from KV cache.

#### Suppression Management
* `GET /api/v1/suppressions`: Lists suppressed emails with reason and timestamp.
* `POST /api/v1/suppressions`: Manually add an email to suppression.
* `DELETE /api/v1/suppressions/:id`: Remove an email from suppression.

#### Webhooks Management
* `POST /api/v1/webhooks`: Register customer webhook URL and event filters (`delivered`, `opened`, `clicked`, `bounced`).
* `GET /api/v1/webhooks`: List webhooks and test delivery.

---

### 5.3 Public Edge Tracking Routes (High Throughput, Global Edge)

#### `GET /t/o/:message_id` (Open Tracking Pixel)
* Intercepts tracking request.
* Asynchronously writes an `opened` event to D1 (or emits to Cloudflare Analytics Engine).
* Returns `200 OK` with `Content-Type: image/gif` and a 43-byte base64 transparent GIF:
  ```
  R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7
  ```
* Sets headers: `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`.

#### `GET /t/c/:message_id?url=<encoded_url>` (Click Tracking Proxy)
* Extracts destination URL.
* Asynchronously logs `clicked` event with recipient IP and user agent.
* Returns `302 Found` with `Location: <decoded_original_url>`.

---

### 5.4 Internal ZoneMTA Bridge API (Protected via Cloudflare Tunnel Secret)

These internal routes allow ZoneMTA on the 1GB VM to dynamically query the Application Layer:

#### `POST /internal/mta/sender-config` (ZoneMTA Dynamic DKIM Hook)
* ZoneMTA calls this hook before sending each message.
* Payload contains sender domain (`targetqa.com`).
* Worker looks up the domain's private DKIM key in D1.
* Returns:
  ```json
  {
    "dkim": {
      "domainName": "targetqa.com",
      "keySelector": "mc",
      "privateKey": "-----BEGIN RSA PRIVATE KEY-----\n..."
    }
  }
  ```

#### `POST /internal/mta/smtp-auth` (ZoneMTA SMTP Relay Auth)
* Called when a customer connects directly to ZoneMTA port 587 using SMTP.
* Payload contains `username` and `password` (API Key).
* Worker validates key hash. Returns `200 OK` (Authorized) or `401 Unauthorized`.

#### `POST /internal/mta/events` (ZoneMTA Delivery & Bounce Ingestion)
* ZoneMTA posts delivery results (hard bounce, delivery confirmation, deferral).
* If event is `bounce`:
  * Add recipient to `suppressions` table.
* If customer configured a webhook for this event:
  * Trigger outbound dispatch signed with HMAC-SHA256 (`X-MailerCloud-Signature`).

---

### 5.5 Developer Experience
* `GET /openapi.json`: OpenAPI 3.1 specification generated dynamically from Zod schemas.
* `GET /docs`: Embedded **Scalar** documentation portal featuring live "Try It" testing console.

---

## 6. Implementation Guide for Core Logic

### 6.1 DKIM 2048-bit RSA Key Generation (Web Crypto)
```typescript
export async function generateDkimKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  )

  const publicKeyDer = await crypto.subtle.exportKey('spki', keyPair.publicKey)
  const privateKeyDer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)

  const publicKeyB64 = btoa(String.fromCharCode(...new Uint8Array(publicKeyDer)))
  const privateKeyB64 = btoa(String.fromCharCode(...new Uint8Array(privateKeyDer)))

  return {
    publicKey: publicKeyB64,
    privateKey: `-----BEGIN PRIVATE KEY-----\n${privateKeyB64}\n-----END PRIVATE KEY-----`,
  }
}
```

### 6.2 DNS Verification via Cloudflare DoH
```typescript
export async function verifyDnsTxtRecord(domain: string, expectedRecord: string): Promise<boolean> {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${domain}&type=TXT`, {
    headers: { Accept: 'application/dns-json' },
  })
  
  if (!response.ok) return false
  const json: any = await response.json()
  
  if (!json.Answer) return false
  return json.Answer.some((ans: any) => ans.data.replace(/"/g, '').includes(expectedRecord))
}
```

### 6.3 Secure API Key Generation & Hashing
```typescript
export async function generateApiKey(prefix = 'mc_live') {
  const randomBytes = new Uint8Array(24)
  crypto.getRandomValues(randomBytes)
  const token = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('')
  
  const rawKey = `${prefix}_${token}`
  
  // SHA-256 Hash for storage
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawKey))
  const keyHash = Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('')
  
  return { rawKey, keyHash, keyPrefix: `${prefix}_${token.slice(0, 6)}` }
}
```

---

## 7. Deliverables Checklist for the Implementing Agent

1. **Database Setup**: Initialize Drizzle schema with tables: `tenants`, `api_keys`, `domains`, `senders`, `messages`, `suppressions`, `webhooks`.
2. **Auth Layer**: Implement Firebase Google Auth JWT verification middleware for `/api/v1/*` routes.
3. **API Key Middleware**: Implement token validation for `/v1/*` routes using Cloudflare KV with D1 fallback.
4. **Domain Services**: Implement DKIM keypair generation and Cloudflare DoH verification checks.
5. **Ingestion Controller**: Implement `/v1/email/send` validating against verified domains, checking suppression lists, injecting tracking pixel, and dispatching to ZoneMTA over Cloudflare Tunnel.
6. **Tracking Controller**: Implement `/t/o/:message_id` and `/t/c/:message_id`.
7. **ZoneMTA Bridge**: Implement `/internal/mta/*` endpoints for dynamic DKIM signing and bounce webhook processing.
8. **Interactive Docs**: Expose `/docs` using `@scalar/hono-api-reference`.
