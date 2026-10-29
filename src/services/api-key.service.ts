import { ApiKeyRepository } from '../repositories/api-key.repository'
import { hashApiKey } from '../middlewares/api-key-auth.middleware'
import type { KVNamespace } from '@cloudflare/workers-types'

export class ApiKeyService {
  constructor(
    private apiKeyRepo: ApiKeyRepository,
    private kv?: KVNamespace
  ) {}

  /**
   * Generates a new API Key with mc_live_ prefix
   */
  async createApiKey(tenantId: string, name: string, scopes: string[] = ['email:send']) {
    const randomBytes = new Uint8Array(24)
    crypto.getRandomValues(randomBytes)
    const token = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('')

    const prefix = 'mc_live'
    const keyPrefix = `${prefix}_${token.slice(0, 4)}`
    const rawKey = `${prefix}_${token}`
    const keyHash = await hashApiKey(rawKey)
    const scopesStr = scopes.join(',')

    const record = await this.apiKeyRepo.create({
      id: crypto.randomUUID(),
      tenantId,
      name,
      keyPrefix,
      keyHash,
      scopes: scopesStr,
      createdAt: new Date(),
    })

    // Pre-populate KV Cache
    if (this.kv) {
      try {
        await this.kv.put(
          `key:${keyHash}`,
          JSON.stringify({ tenantId, id: record.id, scopes }),
          { expirationTtl: 300 }
        )
      } catch {
        // non-blocking
      }
    }

    return {
      id: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      rawKey,
      scopes,
      createdAt: record.createdAt.toISOString(),
      warning: 'Store this API Key securely. It will never be displayed again.',
    }
  }

  /**
   * Revokes an API Key and clears it from KV
   */
  async revokeApiKey(id: string, tenantId: string) {
    const revoked = await this.apiKeyRepo.revoke(id, tenantId)
    if (!revoked) {
      throw new Error('API key not found or already revoked')
    }

    if (this.kv) {
      try {
        await this.kv.delete(`key:${revoked.keyHash}`)
      } catch {
        // non-blocking
      }
    }

    return true
  }

  async listApiKeys(tenantId: string) {
    const list = await this.apiKeyRepo.listActiveByTenant(tenantId)
    return list.map((item) => ({
      id: item.id,
      name: item.name,
      keyPrefix: item.keyPrefix,
      scopes: item.scopes.split(',').map((s) => s.trim()),
      lastUsedAt: item.lastUsedAt ? item.lastUsedAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    }))
  }
}
