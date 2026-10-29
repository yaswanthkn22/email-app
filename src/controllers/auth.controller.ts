import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import { TenantMeResponseSchema } from '../schemas/auth.schema'
import { ErrorResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { TenantRepository } from '../repositories/tenant.repository'

export const authRouter = new OpenAPIHono<AppEnv>()

authRouter.use('*', firebaseAuth)

const getTenantMeRoute = createRoute({
  method: 'get',
  path: '/me',
  tags: ['Dashboard - Account'],
  summary: 'Get current tenant details',
  description: 'Returns profile and plan details of the authenticated dashboard user',
  responses: {
    200: {
      content: { 'application/json': { schema: TenantMeResponseSchema } },
      description: 'Current tenant details',
    },
    401: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Unauthorized',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Tenant profile not found',
    },
  },
})

authRouter.openapi(getTenantMeRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const repo = new TenantRepository(db)

  const tenant = await repo.findById(tenantId)
  if (!tenant) {
    return c.json({ success: false as const, error: 'Tenant profile not found' }, 404)
  }

  return c.json(
    {
      id: tenant.id,
      email: tenant.email,
      name: tenant.name,
      plan: tenant.plan,
      rateLimitPerMin: tenant.rateLimitPerMin,
      createdAt: tenant.createdAt.toISOString(),
    },
    200
  )
})
