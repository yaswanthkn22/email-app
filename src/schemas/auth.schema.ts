import { z } from '@hono/zod-openapi'

export const TenantMeResponseSchema = z.object({
  id: z.string().uuid().openapi({ example: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d' }),
  email: z.string().email().openapi({ example: 'founder@targetqa.com' }),
  name: z.string().openapi({ example: 'TargetQA Team' }),
  plan: z.string().openapi({ example: 'pro' }),
  rateLimitPerMin: z.number().openapi({ example: 120 }),
  createdAt: z.string().openapi({ example: '2026-10-29T10:00:00.000Z' }),
}).openapi('TenantMeResponse')
