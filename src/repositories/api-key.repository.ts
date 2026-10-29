import type { Database } from '../db'
import { apiKeys } from '../db/schema'
import { eq, and, isNull } from 'drizzle-orm'

export class ApiKeyRepository {
  constructor(private db: Database) {}

  async listActiveByTenant(tenantId: string) {
    return await this.db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        keyPrefix: apiKeys.keyPrefix,
        scopes: apiKeys.scopes,
        lastUsedAt: apiKeys.lastUsedAt,
        createdAt: apiKeys.createdAt,
      })
      .from(apiKeys)
      .where(and(eq(apiKeys.tenantId, tenantId), isNull(apiKeys.revokedAt)))
      .all()
  }

  async findActiveByHash(keyHash: string) {
    return await this.db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
      .get()
  }

  async create(data: typeof apiKeys.$inferInsert) {
    return await this.db.insert(apiKeys).values(data).returning().get()
  }

  async revoke(id: string, tenantId: string) {
    return await this.db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiKeys.id, id), eq(apiKeys.tenantId, tenantId)))
      .returning()
      .get()
  }
}
