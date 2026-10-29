import { z } from '@hono/zod-openapi'

export const CreateApiKeyRequestSchema = z.object({
  name: z.string().min(1).max(50).openapi({ example: 'Production Web Backend' }),
  scopes: z.array(z.string()).default(['email:send']).openapi({ example: ['email:send', 'reports:read'] }),
}).openapi('CreateApiKeyRequest')

export const CreateApiKeyResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string().openapi({ example: 'Production Web Backend' }),
  keyPrefix: z.string().openapi({ example: 'mc_live_a1b2' }),
  rawKey: z.string().openapi({ example: 'mc_live_a1b2c3d4e5f67890abcdef1234567890' }),
  scopes: z.array(z.string()),
  createdAt: z.string(),
  warning: z.string().openapi({ example: 'Store this key safely. You will not be able to view it again.' }),
}).openapi('CreateApiKeyResponse')

export const ApiKeyItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string().openapi({ example: 'Production Web Backend' }),
  keyPrefix: z.string().openapi({ example: 'mc_live_a1b2' }),
  scopes: z.array(z.string()),
  lastUsedAt: z.string().nullable(),
  createdAt: z.string(),
}).openapi('ApiKeyItem')

export const ApiKeyListResponseSchema = z.object({
  apiKeys: z.array(ApiKeyItemSchema),
}).openapi('ApiKeyListResponse')
