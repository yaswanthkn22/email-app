import { z } from '@hono/zod-openapi'

/**
 * ZoneMTA calls getSenderConfig to fetch dynamic DKIM private key
 */
export const MtaSenderConfigRequestSchema = z.object({
  domain: z.string().openapi({ example: 'targetqa.com' }),
}).openapi('MtaSenderConfigRequest')

export const MtaSenderConfigResponseSchema = z.object({
  dkim: z.object({
    domainName: z.string(),
    keySelector: z.string(),
    privateKey: z.string(),
  }).nullable(),
}).openapi('MtaSenderConfigResponse')

/**
 * ZoneMTA calls smtp:auth to verify customer SMTP credentials (API Key)
 */
export const MtaSmtpAuthRequestSchema = z.object({
  username: z.string().openapi({ example: 'api' }),
  password: z.string().openapi({ example: 'mc_live_a1b2c3d4...' }),
}).openapi('MtaSmtpAuthRequest')

export const MtaSmtpAuthResponseSchema = z.object({
  success: z.boolean(),
  tenantId: z.string().optional(),
}).openapi('MtaSmtpAuthResponse')

/**
 * ZoneMTA delivery / bounce reports
 */
export const MtaEventRequestSchema = z.object({
  id: z.string().openapi({ example: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d' }),
  to: z.string().email().openapi({ example: 'recipient@example.com' }),
  status: z.enum(['delivered', 'deferred', 'bounced', 'failed']),
  category: z.string().optional().openapi({ example: 'mailbox_full' }),
  response: z.string().optional().openapi({ example: '550 5.1.1 User unknown' }),
}).openapi('MtaEventRequest')
