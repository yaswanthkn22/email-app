import type { Database } from '../db'
import { senders } from '../db/schema'
import { eq, and } from 'drizzle-orm'

export class SenderRepository {
  constructor(private db: Database) {}

  async listByTenant(tenantId: string) {
    return await this.db.select().from(senders).where(eq(senders.tenantId, tenantId)).all()
  }

  async findByEmail(tenantId: string, email: string) {
    return await this.db
      .select()
      .from(senders)
      .where(and(eq(senders.tenantId, tenantId), eq(senders.email, email)))
      .get()
  }

  async create(data: typeof senders.$inferInsert) {
    return await this.db.insert(senders).values(data).returning().get()
  }

  async findByVerificationToken(token: string) {
    return await this.db
      .select()
      .from(senders)
      .where(eq(senders.verificationToken, token))
      .get()
  }

  async markVerified(id: string) {
    return await this.db
      .update(senders)
      .set({ isVerified: true, verificationToken: null })
      .where(eq(senders.id, id))
      .returning()
      .get()
  }

  async delete(id: string, tenantId: string) {
    return await this.db
      .delete(senders)
      .where(and(eq(senders.id, id), eq(senders.tenantId, tenantId)))
      .returning()
      .get()
  }
}
