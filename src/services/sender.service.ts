import { SenderRepository } from '../repositories/sender.repository'
import { DomainRepository } from '../repositories/domain.repository'

export class SenderService {
  constructor(
    private senderRepo: SenderRepository,
    private domainRepo: DomainRepository
  ) {}

  async createSender(tenantId: string, email: string, name: string) {
    const cleanEmail = email.toLowerCase().trim()
    const domainPart = cleanEmail.split('@')[1]

    const existing = await this.senderRepo.findByEmail(tenantId, cleanEmail)
    if (existing) {
      throw new Error(`Sender email ${cleanEmail} is already registered`)
    }

    // Check if the domain is verified for this tenant
    const verifiedDomain = await this.domainRepo.findVerifiedByName(tenantId, domainPart)
    const isAutoVerified = !!verifiedDomain

    const newSender = await this.senderRepo.create({
      id: crypto.randomUUID(),
      tenantId,
      domainId: verifiedDomain ? verifiedDomain.id : null,
      email: cleanEmail,
      name,
      isVerified: isAutoVerified,
      verificationToken: isAutoVerified ? null : crypto.randomUUID(),
      createdAt: new Date(),
    })

    return {
      id: newSender.id,
      email: newSender.email,
      name: newSender.name,
      isVerified: newSender.isVerified,
      domainId: newSender.domainId,
      createdAt: newSender.createdAt.toISOString(),
    }
  }

  async verifySenderByToken(token: string) {
    const sender = await this.senderRepo.findByVerificationToken(token)
    if (!sender) {
      throw new Error('Invalid or expired verification token')
    }

    const updated = await this.senderRepo.markVerified(sender.id)
    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      isVerified: updated.isVerified,
      domainId: updated.domainId,
      createdAt: updated.createdAt.toISOString(),
    }
  }

  async deleteSender(id: string, tenantId: string) {
    const deleted = await this.senderRepo.delete(id, tenantId)
    if (!deleted) {
      throw new Error('Sender not found')
    }
    return true
  }

  async listSenders(tenantId: string) {
    const list = await this.senderRepo.listByTenant(tenantId)
    return list.map((s) => ({
      id: s.id,
      email: s.email,
      name: s.name,
      isVerified: s.isVerified,
      domainId: s.domainId,
      createdAt: s.createdAt.toISOString(),
    }))
  }
}
