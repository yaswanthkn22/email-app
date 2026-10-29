import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import {
  AddSuppressionRequestSchema,
  SuppressionListResponseSchema,
  SuppressionItemSchema,
} from '../schemas/suppression.schema'
import { ErrorResponseSchema, SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { SuppressionRepository } from '../repositories/suppression.repository'
import { SuppressionService } from '../services/suppression.service'

export const suppressionRouter = new OpenAPIHono<AppEnv>()

suppressionRouter.use('*', firebaseAuth)

// 1. List Suppressed Emails
const listSuppressionsRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Dashboard - Suppressions'],
  summary: 'List all suppressed email addresses',
  responses: {
    200: {
      content: { 'application/json': { schema: SuppressionListResponseSchema } },
      description: 'Suppression list',
    },
  },
})

suppressionRouter.openapi(listSuppressionsRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const service = new SuppressionService(new SuppressionRepository(db))

  const list = await service.listSuppressions(tenantId)
  return c.json({ suppressions: list }, 200)
})

// 2. Add Email to Suppression
const addSuppressionRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['Dashboard - Suppressions'],
  summary: 'Manually add an email to suppression',
  request: {
    body: {
      content: { 'application/json': { schema: AddSuppressionRequestSchema } },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: SuppressionItemSchema } },
      description: 'Email added to suppression',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Error adding suppression',
    },
  },
})

suppressionRouter.openapi(addSuppressionRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { email, reason } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new SuppressionService(new SuppressionRepository(db))

  try {
    const result = await service.addSuppression(tenantId, email, reason)
    return c.json(result, 201)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 3. Remove Email from Suppression
const removeSuppressionRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['Dashboard - Suppressions'],
  summary: 'Remove email from suppression',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'Suppression removed',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Not found',
    },
  },
})

suppressionRouter.openapi(removeSuppressionRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new SuppressionService(new SuppressionRepository(db))

  try {
    await service.removeSuppression(id, tenantId)
    return c.json({ success: true as const, message: 'Email removed from suppression' }, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 404)
  }
})
