import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import type { AppEnv } from '../config/types'
import { firebaseAuth } from '../middlewares/firebase-auth.middleware'
import {
  CreateDomainRequestSchema,
  DomainResponseSchema,
  DomainListResponseSchema,
} from '../schemas/domain.schema'
import { ErrorResponseSchema, SuccessResponseSchema } from '../schemas/common.schema'
import { createDb } from '../db'
import { DomainRepository } from '../repositories/domain.repository'
import { DomainService } from '../services/domain.service'

export const domainRouter = new OpenAPIHono<AppEnv>()

domainRouter.use('*', firebaseAuth)

// 1. Register Domain
const createDomainRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['Dashboard - Domains'],
  summary: 'Add a new sending domain',
  request: {
    body: {
      content: { 'application/json': { schema: CreateDomainRequestSchema } },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: DomainResponseSchema } },
      description: 'Domain registered with generated DKIM keys and DNS instructions',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Invalid input or already registered',
    },
  },
})

domainRouter.openapi(createDomainRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { domain } = c.req.valid('json')

  const db = createDb(c.env.DB)
  const service = new DomainService(new DomainRepository(db))

  try {
    const result = await service.registerDomain(tenantId, domain)
    return c.json(result as any, 201)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 2. List Domains
const listDomainsRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['Dashboard - Domains'],
  summary: 'List all sending domains for this account',
  responses: {
    200: {
      content: { 'application/json': { schema: DomainListResponseSchema } },
      description: 'List of domains with DNS verification statuses',
    },
  },
})

domainRouter.openapi(listDomainsRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const db = createDb(c.env.DB)
  const service = new DomainService(new DomainRepository(db))

  const repo = new DomainRepository(db)
  const list = await repo.listByTenant(tenantId)
  const formatted = list.map((d) => service.formatDomainResponse(d))

  return c.json({ domains: formatted as any }, 200)
})

// 3. Verify Domain DNS Records
const verifyDomainRoute = createRoute({
  method: 'post',
  path: '/{id}/verify',
  tags: ['Dashboard - Domains'],
  summary: 'Verify DNS records for a domain (SPF, DKIM, DMARC)',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: DomainResponseSchema } },
      description: 'Verification check results',
    },
    400: {
      content: { 'application/json': { schema: ErrorResponseSchema } },
      description: 'Verification error',
    },
  },
})

domainRouter.openapi(verifyDomainRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const service = new DomainService(new DomainRepository(db))

  try {
    const result = await service.verifyDomain(id, tenantId)
    return c.json(result as any, 200)
  } catch (err: any) {
    return c.json({ success: false as const, error: err.message }, 400)
  }
})

// 4. Delete Domain
const deleteDomainRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['Dashboard - Domains'],
  summary: 'Delete a sending domain',
  request: {
    params: z.object({ id: z.string().uuid() }),
  },
  responses: {
    200: {
      content: { 'application/json': { schema: SuccessResponseSchema } },
      description: 'Domain deleted',
    },
  },
})

domainRouter.openapi(deleteDomainRoute, async (c) => {
  const tenantId = c.var.tenantId!
  const { id } = c.req.valid('param')

  const db = createDb(c.env.DB)
  const repo = new DomainRepository(db)
  await repo.delete(id, tenantId)

  return c.json({ success: true as const, message: 'Domain deleted successfully' }, 200)
})
