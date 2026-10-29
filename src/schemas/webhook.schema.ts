import { z } from '@hono/zod-openapi'

export const CreateWebhookRequestSchema = z.object({
  url: z.string().url().openapi({ example: 'https://targetqa.com/api/webhooks/mailer' }),
  events: z.array(z.enum(['delivered', 'opened', 'clicked', 'bounced', 'failed'])).min(1).openapi({ example: ['delivered', 'bounced'] }),
}).openapi('CreateWebhookRequest')

export const WebhookItemSchema = z.object({
  id: z.string().uuid(),
  url: z.string(),
  secret: z.string(),
  events: z.array(z.string()),
  isActive: z.boolean(),
  createdAt: z.string(),
}).openapi('WebhookItem')

export const WebhookListResponseSchema = z.object({
  webhooks: z.array(WebhookItemSchema),
}).openapi('WebhookListResponse')
