import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import {
  CreateApiKeyRequestSchema,
  CreateApiKeyResponseSchema,
  ApiKeyListResponseSchema,
} from '../schemas/api-key.schema'
import { ErrorResponseSchema, SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { ApiKeyRepository } from '../repositories/api-key.repository'
import { ApiKeyService } from '../services/api-key.service'

export const apiKeyRouter = new OpenAPIHono<AppEnv>()

apiKeyRouter.use('*', firebaseAuth)

// 1. Create API Key
const createApiKeyRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['Dashboard - API Keys'],
  summary: 'Generate a new API Key',
  description: 'Creates a live API key with mc_live_ prefix for programmatic email sending',
  request: {
    body: {
      content: { 'application/json': { schema: CreateApiKeyRequestSchema } },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: CreateApiKeyResponseSchema } },
      description: 'API Key generated successfully',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Bad request',
    },
  },
})

apiKeyRouter.openapi(createApiKeyRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { name, scopes } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new ApiKeyService(new ApiKeyRepository(db), c.env.API_KEY_KV)

  try {
    const result = await service.createApiKey(tenantId, name, scopes)
    return c.json(result, 201)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 2. List API Keys
const listApiKeysRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Dashboard - API Keys'],
  summary: 'List active API Keys',
  responses: {
    200: {
      content: { 'application/json': { schema: ApiKeyListResponseSchema } },
      description: 'Active API Keys',
    },
  },
})

apiKeyRouter.openapi(listApiKeysRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const service = new ApiKeyService(new ApiKeyRepository(db), c.env.API_KEY_KV)

  const apiKeys = await service.listApiKeys(tenantId)
  return c.json({ apiKeys }, 200)
})

// 3. Revoke API Key
const revokeApiKeyRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['Dashboard - API Keys'],
  summary: 'Revoke an API Key',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'API Key revoked',
    },
    404: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Not found',
    },
  },
})

apiKeyRouter.openapi(revokeApiKeyRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new ApiKeyService(new ApiKeyRepository(db), c.env.API_KEY_KV)

  try {
    await service.revokeApiKey(id, tenantId)
    return c.json({ success: true as const, message: 'API key revoked successfully' }, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 404)
  }
})
