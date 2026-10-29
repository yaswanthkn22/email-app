import { OpenAPIHono, createRoute } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import { AnalyticsOverviewResponseSchema } from '../schemas/analytics.schema'
import { createDb } from '../db'
import { messages, suppressions, domains, senders } from '../db/schema'
import { eq, sql } from 'drizzle-orm'

export const analyticsRouter = new OpenAPIHono<AppEnv>()

analyticsRouter.use('*', firebaseAuth)

const getAnalyticsOverviewRoute = createRoute({
  method: 'get',
  path: '/overview',
  tags: ['Dashboard - Analytics'],
  summary: 'Get dashboard delivery and account analytics overview',
  description: 'Returns real-time aggregated metrics for emails sent, delivered, bounced, and suppressions',
  responses: {
    200: {
      content: { 'application/json': { schema: AnalyticsOverviewResponseSchema } },
      description: 'Analytics overview statistics',
    },
  },
})

analyticsRouter.openapi(getAnalyticsOverviewRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)

  // 1. Message status counts
  const messageStats = await db
    .select({
      status: messages.status,
      count: sql<number>`count(*)`,
    })
    .from(messages)
    .where(eq(messages.tenantId, tenantId))
    .groupBy(messages.status)
    .all()

  let totalMessages = 0
  let queued = 0
  let delivered = 0
  let bounced = 0
  let failed = 0

  for (const stat of messageStats) {
    const cnt = Number(stat.count) || 0
    totalMessages += cnt
    if (stat.status === 'queued') queued = cnt
    else if (stat.status === 'delivered') delivered = cnt
    else if (stat.status === 'bounced') bounced = cnt
    else if (stat.status === 'failed') failed = cnt
  }

  // 2. Suppressions count
  const suppressionRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(suppressions)
    .where(eq(suppressions.tenantId, tenantId))
    .get()
  const suppressionsCount = Number(suppressionRow?.count) || 0

  // 3. Domains count
  const domainRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(domains)
    .where(eq(domains.tenantId, tenantId))
    .get()
  const domainsCount = Number(domainRow?.count) || 0

  // 4. Senders count
  const senderRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(senders)
    .where(eq(senders.tenantId, tenantId))
    .get()
  const sendersCount = Number(senderRow?.count) || 0

  return c.json(
    {
      totalMessages,
      queued,
      delivered,
      bounced,
      failed,
      suppressionsCount,
      domainsCount,
      sendersCount,
    },
    200
  )
})
