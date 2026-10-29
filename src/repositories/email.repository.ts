import type { Database } from '../db'
import { messages } from '../db/schema'
import { eq, and } from 'drizzle-orm'

export class EmailRepository {
  constructor(private db: Database) {}

  async findById(id: string, tenantId?: string) {
    if (tenantId) {
      return await this.db
        .select()
        .from(messages)
        .where(and(eq(messages.id, id), eq(messages.tenantId, tenantId)))
        .get()
    }
    return await this.db.select().from(messages).where(eq(messages.id, id)).get()
  }

  async create(data: typeof messages.$inferInsert) {
    return await this.db.insert(messages).values(data).returning().get()
  }

  async updateStatus(id: string, status: 'queued' | 'delivered' | 'bounced' | 'failed', errorMessage?: string) {
    return await this.db
      .update(messages)
      .set({
        status,
        errorMessage: errorMessage || null,
        updatedAt: new Date(),
      })
      .where(eq(messages.id, id))
      .returning()
      .get()
  }
}
