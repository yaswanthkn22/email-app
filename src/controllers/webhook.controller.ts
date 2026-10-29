import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import {
  CreateWebhookRequestSchema,
  WebhookListResponseSchema,
  WebhookItemSchema,
} from '../schemas/webhook.schema'
import { ErrorResponseSchema, SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { WebhookRepository } from '../repositories/webhook.repository'
import { WebhookService } from '../services/webhook.service'

export const webhookRouter = new OpenAPIHono<AppEnv>()

webhookRouter.use('*', firebaseAuth)

// 1. Create Webhook
const createWebhookRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['Dashboard - Webhooks'],
  summary: 'Register a webhook destination for delivery events',
  request: {
    body: {
      content: { 'application/json': { schema: CreateWebhookRequestSchema } },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: WebhookItemSchema } },
      description: 'Webhook registered',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Error registering webhook',
    },
  },
})

webhookRouter.openapi(createWebhookRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { url, events } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new WebhookService(new WebhookRepository(db))

  try {
    const result = await service.createWebhook(tenantId, url, events)
    return c.json(result, 201)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 2. List Webhooks
const listWebhooksRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Dashboard - Webhooks'],
  summary: 'List configured webhooks',
  responses: {
    200: {
      content: { 'application/json': { schema: WebhookListResponseSchema } },
      description: 'List of webhooks',
    },
  },
})

webhookRouter.openapi(listWebhooksRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const service = new WebhookService(new WebhookRepository(db))

  const list = await service.listWebhooks(tenantId)
  return c.json({ webhooks: list }, 200)
})

// 3. Delete Webhook
const deleteWebhookRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['Dashboard - Webhooks'],
  summary: 'Delete a webhook',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'Webhook deleted',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Not found',
    },
  },
})

webhookRouter.openapi(deleteWebhookRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new WebhookService(new WebhookRepository(db))

  try {
    await service.deleteWebhook(id, tenantId)
    return c.json({ success: true as const, message: 'Webhook deleted successfully' }, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 404)
  }
})
