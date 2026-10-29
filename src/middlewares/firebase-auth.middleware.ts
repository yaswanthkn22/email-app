import { createMiddleware } from 'hono/factory'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { AppEnv } from '../config/types'
import { createDb } from '../db'
import { tenants } from '../db/schema'
import { eq } from 'drizzle-orm'

// Google Firebase Public JWKS Endpoint
const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
)
const JWKS = createRemoteJWKSet(FIREBASE_JWKS_URL)

/**
 * Validates Firebase ID Token (Google Sign-In) and ensures tenant exists in D1
 */
export const firebaseAuth = createMiddleware<AppEnv>(async (c, next) => {
  const authHeader = c.req.header('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ success: false, error: 'Unauthorized: Missing or invalid Bearer token' }, 401)
  }

  const token = authHeader.replace('Bearer ', '').trim()
  const projectId = c.env.FIREBASE_PROJECT_ID

  try {
    // 1. Verify token signature against Google JWKS (with fallback in test/mock)
    let uid = ''
    let email = ''
    let name = ''

    if (c.env.ENVIRONMENT === 'development' && token.startsWith('mock_')) {
      // Allow mock tokens for local testing if needed
      uid = token
      email = `${token}@mock.local`
      name = 'Mock User'
    } else {
      if (!projectId || projectId === 'your-firebase-project-id') {
        return c.json({
          success: false,
          error: 'Server misconfiguration: FIREBASE_PROJECT_ID is not configured in .env',
        }, 500)
      }

      const { payload } = await jwtVerify(token, JWKS, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
      })

      uid = payload.sub || ''
      email = (payload.email as string) || ''
      name = (payload.name as string) || email.split('@')[0]
    }

    if (!uid || !email) {
      return c.json({ success: false, error: 'Invalid token payload: missing email or sub' }, 401)
    }

    // 2. Ensure Tenant exists in D1 Database (Auto-provision on first Google Login)
    const db = createDb(c.env.DB)
    let tenant = await db.select().from(tenants).where(eq(tenants.firebaseUid, uid)).get()

    if (!tenant) {
      const newTenant = {
        id: crypto.randomUUID(),
        firebaseUid: uid,
        email,
        name,
        plan: 'free',
        rateLimitPerMin: 60,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      await db.insert(tenants).values(newTenant)
      tenant = newTenant
    }

    // 3. Inject context variables
    c.set('tenantId', tenant.id)
    c.set('firebaseUser', { uid, email, name })

    await next()
  } catch (err: any) {
    return c.json({
      success: false,
      error: `Authentication failed: ${err.message || 'Invalid or expired token'}`,
    }, 401)
  }
})
