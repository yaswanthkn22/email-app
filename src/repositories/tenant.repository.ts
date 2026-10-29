import type { Database } from '../db'
import { tenants } from '../db/schema'
import { eq } from 'drizzle-orm'

export class TenantRepository {
  constructor(private db: Database) {}

  async findById(id: string) {
    return await this.db.select().from(tenants).where(eq(tenants.id, id)).get()
  }

  async findByFirebaseUid(uid: string) {
    return await this.db.select().from(tenants).where(eq(tenants.firebaseUid, uid)).get()
  }

  async updatePlan(id: string, plan: string, rateLimitPerMin: number) {
    return await this.db
      .update(tenants)
      .set({ plan, rateLimitPerMin, updatedAt: new Date() })
      .where(eq(tenants.id, id))
      .returning()
      .get()
  }
}
