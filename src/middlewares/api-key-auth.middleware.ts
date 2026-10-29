import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../config/types'
import { createDb } from '../db'
import { apiKeys } from '../db/schema'
import { eq, and, isNull } from 'drizzle-orm'

/**
 * Computes SHA-256 hash of a string using Web Crypto API
 */
export async function hashApiKey(key: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Validates public API requests carrying Authorization: Bearer mc_live_...
 * Checks Cloudflare KV edge cache first, falls back to D1 database.
 */
export const apiKeyAuth = createMiddleware<AppEnv>(async (c, next) => {
  const authHeader = c.req.header('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ success: false, error: 'Unauthorized: Missing or invalid API key' }, 401)
  }

  const rawKey = authHeader.replace('Bearer ', '').trim()
  if (!rawKey.startsWith('mc_live_')) {
    return c.json({ success: false, error: 'Invalid API key format. Expected prefix mc_live_' }, 401)
  }

  const keyHash = await hashApiKey(rawKey)

  // 1. Check Cloudflare KV Edge Cache
  let cachedData: string | null = null
  if (c.env.API_KEY_KV) {
    try {
      cachedData = await c.env.API_KEY_KV.get(`key:${keyHash}`)
    } catch {
      // Ignore KV error and fall back to D1
    }
  }

  if (cachedData) {
    const parsed = JSON.parse(cachedData)
    c.set('tenantId', parsed.tenantId)
    c.set('apiKeyId', parsed.id)
    c.set('apiKeyScopes', parsed.scopes)
    return await next()
  }

  // 2. Query D1 Database
  const db = createDb(c.env.DB)
  const apiKeyRecord = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
    .get()

  if (!apiKeyRecord) {
    return c.json({ success: false, error: 'Unauthorized: API key is invalid or revoked' }, 401)
  }

  const scopes = apiKeyRecord.scopes.split(',').map((s) => s.trim())

  // 3. Populate KV Cache (TTL 5 minutes)
  if (c.env.API_KEY_KV) {
    try {
      await c.env.API_KEY_KV.put(
        `key:${keyHash}`,
        JSON.stringify({ tenantId: apiKeyRecord.tenantId, id: apiKeyRecord.id, scopes }),
        { expirationTtl: 300 }
      )
    } catch {
      // KV write failure should not block the request
    }
  }

  // 4. Update lastUsedAt asynchronously without blocking execution
  c.executionCtx?.waitUntil(
    db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, apiKeyRecord.id))
  )

  c.set('tenantId', apiKeyRecord.tenantId)
  c.set('apiKeyId', apiKeyRecord.id)
  c.set('apiKeyScopes', scopes)

  await next()
})
