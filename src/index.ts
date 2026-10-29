import { OpenAPIHono } from '@hono/zod-openapi'
import { apiReference } from '@scalar/hono-api-reference'
import { cors } from 'hono/cors'
import type { AppEnv } from './config/types'

// Controllers
import { authRouter } from './controllers/auth.controller'
import { domainRouter } from './controllers/domain.controller'
import { senderRouter } from './controllers/sender.controller'
import { apiKeyRouter } from './controllers/api-key.controller'
import { emailRouter } from './controllers/email.controller'
import { trackingRouter } from './controllers/tracking.controller'
import { suppressionRouter } from './controllers/suppression.controller'
import { webhookRouter } from './controllers/webhook.controller'
import { mtaBridgeRouter } from './controllers/mta-bridge.controller'
import { analyticsRouter } from './controllers/analytics.controller'

const app = new OpenAPIHono<AppEnv>()

// Global CORS Middleware
app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Tunnel-Secret'],
  })
)

// Mount Routers
app.route('/api/v1/auth', authRouter)
app.route('/api/v1/domains', domainRouter)
app.route('/api/v1/senders', senderRouter)
app.route('/api/v1/api-keys', apiKeyRouter)
app.route('/api/v1/suppressions', suppressionRouter)
app.route('/api/v1/webhooks', webhookRouter)
app.route('/api/v1/analytics', analyticsRouter)
app.route('/v1/email', emailRouter)
app.route('/t', trackingRouter)
app.route('/internal/mta', mtaBridgeRouter)

// OpenAPI Specification Endpoint
app.doc('/openapi.json', {
  openapi: '3.1.0',
  info: {
    title: 'Email API Service (Control Plane)',
    version: '1.0.0',
    description:
      'High-performance multi-tenant Email API replicating MailerCloud. Supports domain DNS verification, dynamic DKIM, API keys, tracking, and webhooks.',
  },
  servers: [
    {
      url: 'http://localhost:8787',
      description: 'Local Development Server',
    },
  ],
})

// Interactive "Try It" API Documentation (Scalar)
app.get(
  '/docs',
  apiReference({
    theme: 'kepler',
    spec: {
      url: '/openapi.json',
    },
  })
)

// Root / Health Check
app.get('/', (c) => {
  return c.json({
    name: 'Email API Service',
    status: 'online',
    version: '1.0.0',
    docs: '/docs',
    openapi: '/openapi.json',
  })
})

// Global 404 Handler
app.notFound((c) => {
  return c.json({ success: false, error: 'Endpoint not found' }, 404)
})

// Global Error Handler
app.onError((err, c) => {
  console.error('[Unhandled Error]:', err)
  return c.json({ success: false, error: err.message || 'Internal Server Error' }, 500)
})

export default app
