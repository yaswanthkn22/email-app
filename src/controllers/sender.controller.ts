import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import {
  CreateSenderRequestSchema,
  SenderResponseSchema,
  SenderListResponseSchema,
} from '../schemas/sender.schema'
import { ErrorResponseSchema, SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { SenderRepository } from '../repositories/sender.repository'
import { DomainRepository } from '../repositories/domain.repository'
import { SenderService } from '../services/sender.service'

export const senderRouter = new OpenAPIHono<AppEnv>()

// 1. Verify Sender via Email Link Token (Public endpoint)
const verifySenderTokenRoute = createRoute({
  method: 'get',
  path: '/verify',
  tags: ['Dashboard - Senders'],
  summary: 'Verify sender email via token link',
  request: {
    query: z.object({ token: z.string().min(1) }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SenderResponseSchema } },
      description: 'Sender successfully verified',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Invalid or expired token',
    },
  },
})

senderRouter.openapi(verifySenderTokenRoute, async (c) => {
  const { token } = c.req.valid('query')
  const db = createDb(c.env.DB)
  const service = new SenderService(new SenderRepository(db), new DomainRepository(db))

  try {
    const verified = await service.verifySenderByToken(token)
    return c.json(verified, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// Apply Firebase auth for the remaining dashboard endpoints
senderRouter.use('/', firebaseAuth)
senderRouter.use('/:id', firebaseAuth)

// 2. Create Sender
const createSenderRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['Dashboard - Senders'],
  summary: 'Create and verify a sender email address',
  request: {
    body: {
      content: { 'application/json': { schema: CreateSenderRequestSchema } },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: SenderResponseSchema } },
      description: 'Sender created',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Error registering sender',
    },
  },
})

senderRouter.openapi(createSenderRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { email, name } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new SenderService(new SenderRepository(db), new DomainRepository(db))

  try {
    const result = await service.createSender(tenantId, email, name)
    return c.json(result, 201)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 3. List Senders
const listSendersRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Dashboard - Senders'],
  summary: 'List all sender email addresses for this account',
  responses: {
    200: {
      content: { 'application/json': { schema: SenderListResponseSchema } },
      description: 'List of sender addresses',
    },
  },
})

senderRouter.openapi(listSendersRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const service = new SenderService(new SenderRepository(db), new DomainRepository(db))

  const list = await service.listSenders(tenantId)
  return c.json({ senders: list }, 200)
})

// 4. Delete Sender
const deleteSenderRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['Dashboard - Senders'],
  summary: 'Delete a sender email address',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'Sender deleted',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Not found',
    },
  },
})

senderRouter.openapi(deleteSenderRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new SenderService(new SenderRepository(db), new DomainRepository(db))

  try {
    await service.deleteSender(id, tenantId)
    return c.json({ success: true as const, message: 'Sender deleted successfully' }, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 404)
  }
})
