import { SuppressionRepository } from '../repositories/suppression.repository'

export class SuppressionService {
  constructor(private suppressionRepo: SuppressionRepository) {}

  async listSuppressions(tenantId: string) {
    const records = await this.suppressionRepo.listByTenant(tenantId)
    return records.map((r) => ({
      id: r.id,
      email: r.email,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    }))
  }

  async addSuppression(tenantId: string, email: string, reason: string = 'manual') {
    const cleanEmail = email.toLowerCase().trim()
    const record = await this.suppressionRepo.add({
      id: crypto.randomUUID(),
      tenantId,
      email: cleanEmail,
      reason,
      createdAt: new Date(),
    })

    return {
      id: record.id,
      email: record.email,
      reason: record.reason,
      createdAt: record.createdAt.toISOString(),
    }
  }

  async removeSuppression(id: string, tenantId: string) {
    const deleted = await this.suppressionRepo.remove(id, tenantId)
    if (!deleted) {
      throw new Error('Suppression entry not found')
    }
    return true
  }
}
