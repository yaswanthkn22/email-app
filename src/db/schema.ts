import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core'

/**
 * 1. Tenants (Accounts mapped to Firebase Auth Users)
 */
export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(), // UUID v4
  firebaseUid: text('firebase_uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  plan: text('plan').notNull().default('free'), // free, pro, enterprise
  rateLimitPerMin: integer('rate_limit_per_min').notNull().default(60),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  firebaseUidIdx: index('idx_tenants_firebase_uid').on(table.firebaseUid),
}))

/**
 * 2. API Keys for programmatic access (mc_live_...)
 */
export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  keyPrefix: text('key_prefix').notNull(), // e.g. mc_live_a1b2
  keyHash: text('key_hash').notNull().unique(), // SHA-256 of the secret token
  scopes: text('scopes').notNull().default('email:send'), // comma-separated
  lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
  revokedAt: integer('revoked_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  hashIdx: index('idx_api_keys_hash').on(table.keyHash),
  tenantIdx: index('idx_api_keys_tenant').on(table.tenantId),
}))

/**
 * 3. Customer Sending Domains (SPF, DKIM, DMARC)
 */
export const domains = sqliteTable('domains', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  domain: text('domain').notNull(), // e.g. targetqa.com
  dkimSelector: text('dkim_selector').notNull().default('mc'),
  dkimPublicKey: text('dkim_public_key').notNull(),
  dkimPrivateKey: text('dkim_private_key').notNull(),
  isSpfVerified: integer('is_spf_verified', { mode: 'boolean' }).notNull().default(false),
  isDkimVerified: integer('is_dkim_verified', { mode: 'boolean' }).notNull().default(false),
  isDmarcVerified: integer('is_dmarc_verified', { mode: 'boolean' }).notNull().default(false),
  status: text('status').notNull().default('pending'), // pending, verified, failed
  verifiedAt: integer('verified_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantDomainIdx: index('idx_tenant_domain').on(table.tenantId, table.domain),
  domainIdx: index('idx_domain').on(table.domain),
}))

/**
 * 4. Sender Identities (From Addresses)
 */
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

/**
 * 5. Outbound Message Delivery Logs
 */
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(), // UUID message_id
  tenantId: text('tenant_id').notNull().references(() => tenants.id),
  fromEmail: text('from_email').notNull(),
  toRecipients: text('to_recipients').notNull(), // JSON string array
  subject: text('subject').notNull(),
  status: text('status').notNull().default('queued'), // queued, delivered, bounced, failed
  tags: text('tags'), // JSON string array
  errorMessage: text('error_message'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantMsgIdx: index('idx_messages_tenant').on(table.tenantId, table.createdAt),
}))

/**
 * 6. Suppression List (Hard Bounces, Unsubscribes, Complaints)
 */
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

/**
 * 7. Customer Webhooks Subscriptions
 */
export const webhooks = sqliteTable('webhooks', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  secret: text('secret').notNull(), // Secret for HMAC-SHA256 signature
  events: text('events').notNull(), // Comma-separated: delivered,opened,clicked,bounced
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  tenantWebhookIdx: index('idx_webhooks_tenant').on(table.tenantId),
}))
