import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { apiKeyAuth } from '../middlewares/api-key-auth.middleware'
import {
  SendEmailRequestSchema,
  SendEmailResponseSchema,
  BatchSendEmailRequestSchema,
  BatchSendEmailResponseSchema,
  MessageDetailsResponseSchema,
} from '../schemas/email.schema'
import { ErrorResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { EmailRepository } from '../repositories/email.repository'
import { DomainRepository } from '../repositories/domain.repository'
import { SuppressionRepository } from '../repositories/suppression.repository'
import { EmailService } from '../services/email.service'

export const emailRouter = new OpenAPIHono<AppEnv>()

emailRouter.use('*', apiKeyAuth)

// 1. Single Send Email
const sendEmailRoute = createRoute({
  method: 'post',
  path: '/send',
  tags: ['Email API'],
  summary: 'Send a single transactional email',
  description: 'Ingests, validates, injects open/click tracking, and dispatches an email to the delivery engine',
  security: [{ BearerAuth: [] }],
  request: {
    body: {
      content: { 'application/json': { schema: SendEmailRequestSchema } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SendEmailResponseSchema } },
      description: 'Email queued for delivery',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Validation or verification failure',
    },
    401: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Invalid API Key',
    },
  },
})

emailRouter.openapi(sendEmailRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const body = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new EmailService(
    new EmailRepository(db),
    new DomainRepository(db),
    new SuppressionRepository(db),
    c.env.ZONE_MTA_URL || 'http://127.0.0.1:12080',
    c.env.INTERNAL_MTA_SECRET || '',
    c.env.TRACKING_DOMAIN || 'http://localhost:8787'
  )

  try {
    const result = await service.sendEmail(tenantId, body)
    return c.json(result, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 2. Batch Send Email
const batchSendEmailRoute = createRoute({
  method: 'post',
  path: '/batch',
  tags: ['Email API'],
  summary: 'Send up to 100 emails in batch',
  security: [{ BearerAuth: [] }],
  request: {
    body: {
      content: { 'application/json': { schema: BatchSendEmailRequestSchema } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: BatchSendEmailResponseSchema } },
      description: 'Batch results',
    },
  },
})

emailRouter.openapi(batchSendEmailRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { messages } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new EmailService(
    new EmailRepository(db),
    new DomainRepository(db),
    new SuppressionRepository(db),
    c.env.ZONE_MTA_URL || 'http://127.0.0.1:12080',
    c.env.INTERNAL_MTA_SECRET || '',
    c.env.TRACKING_DOMAIN || 'http://localhost:8787'
  )

  const results = []
  for (const msg of messages) {
    try {
      const res = await service.sendEmail(tenantId, msg)
      results.push(res)
    } catch (err: any) {
      results.push({
        messageId: crypto.randomUUID(),
        status: 'rejected' as const,
        rejectedRecipients: msg.to,
      })
    }
  }

  return c.json({ results }, 200)
})

// 3. Get Email Status
const getEmailDetailsRoute = createRoute({
  method: 'get',
  path: '/{id}',
  tags: ['Email API'],
  summary: 'Get message status and delivery timeline',
  security: [{ BearerAuth: [] }],
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MessageDetailsResponseSchema } },
      description: 'Message details',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Not found',
    },
  },
})

emailRouter.openapi(getEmailDetailsRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new EmailService(
    new EmailRepository(db),
    new DomainRepository(db),
    new SuppressionRepository(db),
    '',
    '',
    ''
  )

  try {
    const details = await service.getMessageDetails(id, tenantId)
    return c.json(details, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 404)
  }
})
