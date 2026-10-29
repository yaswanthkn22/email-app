import { z } from '@hono/zod-openapi'

export const AddSuppressionRequestSchema = z.object({
  email: z.string().email().openapi({ example: 'bounced-user@example.com' }),
  reason: z.enum(['hard_bounce', 'spam_complaint', 'manual', 'unsubscribe']).default('manual').openapi({ example: 'manual' }),
}).openapi('AddSuppressionRequest')

export const SuppressionItemSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  reason: z.string(),
  createdAt: z.string(),
}).openapi('SuppressionItem')

export const SuppressionListResponseSchema = z.object({
  suppressions: z.array(SuppressionItemSchema),
}).openapi('SuppressionListResponse')
