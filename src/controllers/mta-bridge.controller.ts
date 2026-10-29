import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { mtaTunnelAuth } from '../middlewares/mta-auth.middleware'
import {
  MtaSenderConfigRequestSchema,
  MtaSenderConfigResponseSchema,
  MtaSmtpAuthRequestSchema,
  MtaSmtpAuthResponseSchema,
  MtaEventRequestSchema,
} from '../schemas/mta-bridge.schema'
import { SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { DomainRepository } from '../repositories/domain.repository'
import { ApiKeyRepository } from '../repositories/api-key.repository'
import { EmailRepository } from '../repositories/email.repository'
import { SuppressionRepository } from '../repositories/suppression.repository'
import { WebhookRepository } from '../repositories/webhook.repository'
import { WebhookService } from '../services/webhook.service'
import { MtaBridgeService } from '../services/mta-bridge.service'

export const mtaBridgeRouter = new OpenAPIHono<AppEnv>()

mtaBridgeRouter.use('*', mtaTunnelAuth)

// 1. Dynamic DKIM Config Lookup
const senderConfigRoute = createRoute({
  method: 'post',
  path: '/sender-config',
  tags: ['Internal - ZoneMTA Bridge'],
  summary: 'ZoneMTA dynamic DKIM configuration hook',
  description: 'Called by ZoneMTA to fetch customer private DKIM keys dynamically',
  request: {
    body: {
      content: { 'application/json': { schema: MtaSenderConfigRequestSchema } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MtaSenderConfigResponseSchema } },
      description: 'DKIM credentials',
    },
  },
})

mtaBridgeRouter.openapi(senderConfigRoute, async (c) => {
  const { domain } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new MtaBridgeService(
    new DomainRepository(db),
    new ApiKeyRepository(db),
    new EmailRepository(db),
    new SuppressionRepository(db),
    new WebhookService(new WebhookRepository(db))
  )

  const config = await service.getSenderConfig(domain)
  return c.json(config, 200)
})

// 2. SMTP Relay Authentication Hook
const smtpAuthRoute = createRoute({
  method: 'post',
  path: '/smtp-auth',
  tags: ['Internal - ZoneMTA Bridge'],
  summary: 'ZoneMTA SMTP Relay authentication hook',
  description: 'Called by ZoneMTA smtp:auth to authenticate API keys over port 587',
  request: {
    body: {
      content: { 'application/json': { schema: MtaSmtpAuthRequestSchema } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MtaSmtpAuthResponseSchema } },
      description: 'Authentication result',
    },
  },
})

mtaBridgeRouter.openapi(smtpAuthRoute, async (c) => {
  const { password } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new MtaBridgeService(
    new DomainRepository(db),
    new ApiKeyRepository(db),
    new EmailRepository(db),
    new SuppressionRepository(db),
    new WebhookService(new WebhookRepository(db))
  )

  const result = await service.authenticateSmtp(password)
  return c.json(result, 200)
})

// 3. ZoneMTA Delivery / Bounce Reports
const mtaEventsRoute = createRoute({
  method: 'post',
  path: '/events',
  tags: ['Internal - ZoneMTA Bridge'],
  summary: 'ZoneMTA delivery reports & bounce ingest',
  description: 'ZoneMTA posts delivery and bounce events to update suppressions and trigger customer webhooks',
  request: {
    body: {
      content: { 'application/json': { schema: MtaEventRequestSchema } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'Event processed',
    },
  },
})

mtaBridgeRouter.openapi(mtaEventsRoute, async (c) => {
  const { id, to, status, response } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new MtaBridgeService(
    new DomainRepository(db),
    new ApiKeyRepository(db),
    new EmailRepository(db),
    new SuppressionRepository(db),
    new WebhookService(new WebhookRepository(db))
  )

  await service.processMtaEvent(id, to, status, response)
  return c.json({ success: true as const, message: 'Event ingested successfully' }, 200)
})
