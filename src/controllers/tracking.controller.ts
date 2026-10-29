import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { createDb } from '../db'
import { EmailRepository } from '../repositories/email.repository'
import { TrackingService, TRANSPARENT_1X1_GIF } from '../services/tracking.service'

export const trackingRouter = new OpenAPIHono<AppEnv>()

// 1. Open Tracking Pixel
const openTrackingRoute = createRoute({
  method: 'get',
  path: '/o/{id}',
  tags: ['Tracking'],
  summary: '1x1 Open Tracking Pixel',
  description: 'Returns a 1x1 transparent GIF and records an open event',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      description: 'Transparent 1x1 GIF',
    },
  },
})

trackingRouter.openapi(openTrackingRoute, async (c) => {
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new TrackingService(new EmailRepository(db))

  // Non-blocking open logging
  c.executionCtx?.waitUntil(service.handleOpen(id))

  return new Response(TRANSPARENT_1X1_GIF, {
    status: 200,
    headers: {
      'Content-Type': 'image/gif',
      'Content-Length': TRANSPARENT_1X1_GIF.length.toString(),
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      Pragma: 'no-cache',
      Expires: '0',
    },
  })
})

// 2. Click Tracking Proxy
const clickTrackingRoute = createRoute({
  method: 'get',
  path: '/c/{id}',
  tags: ['Tracking'],
  summary: 'Click Tracking Redirect Proxy',
  description: 'Logs click event and redirects to destination URL',
  request: {
    params: z.object({ id: z.string().uuid() }),
    query: z.object({ url: z.string().url() }),
  },
  responses: {
    302: {
      description: 'Redirect to target URL',
    },
    400: {
      description: 'Invalid redirect URL',
    },
  },
})

trackingRouter.openapi(clickTrackingRoute, async (c) => {
  const { id } = c.req.valid('param')
  const { url: targetUrl } = c.req.valid('query')

  const db = createDb(c.env.DB)
  const service = new TrackingService(new EmailRepository(db))

  // Non-blocking click logging
  c.executionCtx?.waitUntil(service.handleClick(id, targetUrl))

  return c.redirect(targetUrl, 302)
})
