import { z } from '@hono/zod-openapi'

export const CreateDomainRequestSchema = z.object({
  domain: z.string().min(3).max(255).regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Invalid domain format').openapi({ example: 'targetqa.com' }),
}).openapi('CreateDomainRequest')

export const DnsRecordSchema = z.object({
  type: z.enum(['TXT', 'CNAME', 'MX']).openapi({ example: 'TXT' }),
  name: z.string().openapi({ example: 'mc._domainkey.targetqa.com' }),
  value: z.string().openapi({ example: 'v=DKIM1; k=rsa; p=MIIBIjANBg...' }),
  status: z.enum(['verified', 'pending', 'failed']).openapi({ example: 'pending' }),
  description: z.string().openapi({ example: 'DKIM TXT record for cryptographic email signing' }),
}).openapi('DnsRecord')

export const DomainResponseSchema = z.object({
  id: z.string().uuid(),
  domain: z.string().openapi({ example: 'targetqa.com' }),
  status: z.enum(['pending', 'verified', 'failed']).openapi({ example: 'pending' }),
  isSpfVerified: z.boolean().openapi({ example: false }),
  isDkimVerified: z.boolean().openapi({ example: false }),
  isDmarcVerified: z.boolean().openapi({ example: false }),
  dnsRecords: z.array(DnsRecordSchema),
  createdAt: z.string(),
  verifiedAt: z.string().nullable(),
}).openapi('DomainResponse')

export const DomainListResponseSchema = z.object({
  domains: z.array(DomainResponseSchema),
}).openapi('DomainListResponse')
