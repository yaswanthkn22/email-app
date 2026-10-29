import type { Database } from '../db'
import { suppressions } from '../db/schema'
import { eq, and, inArray } from 'drizzle-orm'

export class SuppressionRepository {
  constructor(private db: Database) {}

  async listByTenant(tenantId: string) {
    return await this.db
      .select()
      .from(suppressions)
      .where(eq(suppressions.tenantId, tenantId))
      .all()
  }

  async findSuppressedEmails(tenantId: string, emailList: string[]) {
    if (emailList.length === 0) return []
    const results = await this.db
      .select({ email: suppressions.email })
      .from(suppressions)
      .where(
        and(
          eq(suppressions.tenantId, tenantId),
          inArray(suppressions.email, emailList)
        )
      )
      .all()
    return results.map((r) => r.email)
  }

  async add(data: typeof suppressions.$inferInsert) {
    return await this.db.insert(suppressions).values(data).returning().get()
  }

  async remove(id: string, tenantId: string) {
    return await this.db
      .delete(suppressions)
      .where(and(eq(suppressions.id, id), eq(suppressions.tenantId, tenantId)))
      .returning()
      .get()
  }
}
