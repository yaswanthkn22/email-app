import type { Database } from '../db'
import { domains } from '../db/schema'
import { eq, and } from 'drizzle-orm'

export class DomainRepository {
  constructor(private db: Database) {}

  async listByTenant(tenantId: string) {
    return await this.db.select().from(domains).where(eq(domains.tenantId, tenantId)).all()
  }

  async findByIdAndTenant(id: string, tenantId: string) {
    return await this.db
      .select()
      .from(domains)
      .where(and(eq(domains.id, id), eq(domains.tenantId, tenantId)))
      .get()
  }

  async findByName(domainName: string) {
    return await this.db.select().from(domains).where(eq(domains.domain, domainName)).get()
  }

  async findVerifiedByName(tenantId: string, domainName: string) {
    return await this.db
      .select()
      .from(domains)
      .where(
        and(
          eq(domains.tenantId, tenantId),
          eq(domains.domain, domainName),
          eq(domains.status, 'verified')
        )
      )
      .get()
  }

  async create(data: typeof domains.$inferInsert) {
    return await this.db.insert(domains).values(data).returning().get()
  }

  async updateVerification(
    id: string,
    updates: {
      isSpfVerified: boolean
      isDkimVerified: boolean
      isDmarcVerified: boolean
      status: 'pending' | 'verified' | 'failed'
      verifiedAt: Date | null
    }
  ) {
    return await this.db
      .update(domains)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(domains.id, id))
      .returning()
      .get()
  }

  async delete(id: string, tenantId: string) {
    return await this.db
      .delete(domains)
      .where(and(eq(domains.id, id), eq(domains.tenantId, tenantId)))
      .returning()
      .get()
  }
}
