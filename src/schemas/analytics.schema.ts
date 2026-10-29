import { z } from '@hono/zod-openapi'

export const AnalyticsOverviewResponseSchema = z.object({
  totalMessages: z.number().openapi({ example: 1250 }),
  queued: z.number().openapi({ example: 12 }),
  delivered: z.number().openapi({ example: 1210 }),
  bounced: z.number().openapi({ example: 25 }),
  failed: z.number().openapi({ example: 3 }),
  suppressionsCount: z.number().openapi({ example: 25 }),
  domainsCount: z.number().openapi({ example: 2 }),
  sendersCount: z.number().openapi({ example: 4 }),
}).openapi('AnalyticsOverviewResponse')
