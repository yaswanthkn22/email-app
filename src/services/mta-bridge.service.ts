import { DomainRepository } from '../repositories/domain.repository'
import { ApiKeyRepository } from '../repositories/api-key.repository'
import { EmailRepository } from '../repositories/email.repository'
import { SuppressionRepository } from '../repositories/suppression.repository'
import { WebhookService } from './webhook.service'
import { hashApiKey } from '../middlewares/api-key-auth.middleware'

export class MtaBridgeService {
  constructor(
    private domainRepo: DomainRepository,
    private apiKeyRepo: ApiKeyRepository,
    private emailRepo: EmailRepository,
    private suppressionRepo: SuppressionRepository,
    private webhookService: WebhookService
  ) {}

  /**
   * Called dynamically by ZoneMTA to get the DKIM private key for signing
   */
  async getSenderConfig(domainName: string) {
    const domainRecord = await this.domainRepo.findByName(domainName)
    if (!domainRecord || domainRecord.status !== 'verified') {
      return { dkim: null }
    }

    return {
      dkim: {
        domainName: domainRecord.domain,
        keySelector: domainRecord.dkimSelector,
        privateKey: domainRecord.dkimPrivateKey,
      },
    }
  }

  /**
   * Called dynamically by ZoneMTA smtp:auth hook to verify customer API keys over SMTP
   */
  async authenticateSmtp(passwordKey: string) {
    if (!passwordKey.startsWith('mc_live_')) {
      return { success: false }
    }

    const keyHash = await hashApiKey(passwordKey)
    const apiKeyRecord = await this.apiKeyRepo.findActiveByHash(keyHash)

    if (!apiKeyRecord) {
      return { success: false }
    }

    return { success: true, tenantId: apiKeyRecord.tenantId }
  }

  /**
   * Ingests delivery, deferral, and bounce events from ZoneMTA
   */
  async processMtaEvent(messageId: string, recipient: string, status: string, response?: string) {
    const msg = await this.emailRepo.findById(messageId)
    if (!msg) return

    const normalizedStatus = status === 'bounced' ? 'bounced' : status === 'delivered' ? 'delivered' : 'failed'
    await this.emailRepo.updateStatus(messageId, normalizedStatus, response)

    // Automatically add to Suppression List on Hard Bounce
    if (status === 'bounced') {
      await this.suppressionRepo.add({
        id: crypto.randomUUID(),
        tenantId: msg.tenantId,
        email: recipient.toLowerCase().trim(),
        reason: 'hard_bounce',
        sourceMessageId: messageId,
        createdAt: new Date(),
      })
    }

    // Dispatch webhook to customer
    await this.webhookService.dispatchEvent(msg.tenantId, normalizedStatus, {
      messageId,
      recipient,
      status: normalizedStatus,
      response,
    })
  }
}
