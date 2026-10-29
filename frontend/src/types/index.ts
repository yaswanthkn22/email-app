export interface TenantProfile {
  id: string
  email: string
  name: string
  plan: string
  rateLimitPerMin: number
  createdAt: string
}

export interface DnsRecord {
  type: 'TXT' | 'CNAME' | 'MX'
  name: string
  value: string
  status: 'verified' | 'pending' | 'failed'
  description: string
}

export interface DomainItem {
  id: string
  domain: string
  status: 'pending' | 'verified' | 'failed'
  isSpfVerified: boolean
  isDkimVerified: boolean
  isDmarcVerified: boolean
  createdAt: string
  verifiedAt: string | null
  dnsRecords: DnsRecord[]
}

export interface SenderItem {
  id: string
  email: string
  name: string
  isVerified: boolean
  domainId: string | null
  createdAt: string
}

export interface ApiKeyItem {
  id: string
  name: string
  keyPrefix: string
  scopes: string[]
  lastUsedAt: string | null
  createdAt: string
}

export interface ApiKeyCreatedResponse {
  id: string
  name: string
  keyPrefix: string
  rawKey: string
  scopes: string[]
  createdAt: string
  warning: string
}

export interface MessageLogItem {
  id: string
  fromEmail: string
  toRecipients: string[]
  subject: string
  status: 'queued' | 'delivered' | 'bounced' | 'failed'
  tags: string[] | null
  createdAt: string
  updatedAt: string
}

export interface SuppressionItem {
  id: string
  email: string
  reason: string
  createdAt: string
}

export interface AnalyticsOverview {
  totalMessages: number
  queued: number
  delivered: number
  bounced: number
  failed: number
  suppressionsCount: number
  domainsCount: number
  sendersCount: number
}
