import type { Database } from '../db'
import { webhooks } from '../db/schema'
import { eq, and } from 'drizzle-orm'

export class WebhookRepository {
  constructor(private db: Database) {}

  async listByTenant(tenantId: string) {
    return await this.db.select().from(webhooks).where(eq(webhooks.tenantId, tenantId)).all()
  }

  async findActiveSubscribers(tenantId: string) {
    return await this.db
      .select()
      .from(webhooks)
      .where(and(eq(webhooks.tenantId, tenantId), eq(webhooks.isActive, true)))
      .all()
  }

  async create(data: typeof webhooks.$inferInsert) {
    return await this.db.insert(webhooks).values(data).returning().get()
  }

  async delete(id: string, tenantId: string) {
    return await this.db
      .delete(webhooks)
      .where(and(eq(webhooks.id, id), eq(webhooks.tenantId, tenantId)))
      .returning()
      .get()
  }
}
