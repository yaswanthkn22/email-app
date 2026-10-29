import { z } from '@hono/zod-openapi'

export const CreateSenderRequestSchema = z.object({
  email: z.string().email().openapi({ example: 'alerts@targetqa.com' }),
  name: z.string().min(1).max(100).openapi({ example: 'TargetQA Alerts' }),
}).openapi('CreateSenderRequest')

export const SenderResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email().openapi({ example: 'alerts@targetqa.com' }),
  name: z.string().openapi({ example: 'TargetQA Alerts' }),
  isVerified: z.boolean().openapi({ example: true }),
  domainId: z.string().uuid().nullable(),
  createdAt: z.string(),
}).openapi('SenderResponse')

export const SenderListResponseSchema = z.object({
  senders: z.array(SenderResponseSchema),
}).openapi('SenderListResponse')
