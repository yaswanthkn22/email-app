import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../config/types'

/**
 * Validates internal requests from ZoneMTA over Cloudflare Tunnel
 */
export const mtaTunnelAuth = createMiddleware<AppEnv>(async (c, next) => {
  const secretHeader = c.req.header('X-Tunnel-Secret')
  const configuredSecret = c.env.INTERNAL_MTA_SECRET

  if (!secretHeader || !configuredSecret || secretHeader !== configuredSecret) {
    return c.json({ success: false, error: 'Forbidden: Invalid internal bridge secret' }, 403)
  }

  await next()
})
