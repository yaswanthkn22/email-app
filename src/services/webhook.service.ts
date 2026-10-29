import { WebhookRepository } from '../repositories/webhook.repository'

export class WebhookService {
  constructor(private webhookRepo: WebhookRepository) {}

  async createWebhook(tenantId: string, url: string, events: string[]) {
    // Generate secure secret for HMAC-SHA256 signature
    const secretBytes = new Uint8Array(24)
    crypto.getRandomValues(secretBytes)
    const secret = Array.from(secretBytes, (b) => b.toString(16).padStart(2, '0')).join('')

    const record = await this.webhookRepo.create({
      id: crypto.randomUUID(),
      tenantId,
      url,
      secret,
      events: events.join(','),
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    return {
      id: record.id,
      url: record.url,
      secret: record.secret,
      events,
      isActive: record.isActive,
      createdAt: record.createdAt.toISOString(),
    }
  }

  async listWebhooks(tenantId: string) {
    const list = await this.webhookRepo.listByTenant(tenantId)
    return list.map((w) => ({
      id: w.id,
      url: w.url,
      secret: w.secret,
      events: w.events.split(',').map((e) => e.trim()),
      isActive: w.isActive,
      createdAt: w.createdAt.toISOString(),
    }))
  }

  async deleteWebhook(id: string, tenantId: string) {
    const deleted = await this.webhookRepo.delete(id, tenantId)
    if (!deleted) {
      throw new Error('Webhook not found')
    }
    return true
  }

  /**
   * Signs a payload with HMAC-SHA256
   */
  async signPayload(payload: string, secret: string): Promise<string> {
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
    return Array.from(new Uint8Array(signature))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }

  /**
   * Dispatches event to registered customer webhooks
   */
  async dispatchEvent(tenantId: string, eventType: string, eventData: any) {
    const subscribers = await this.webhookRepo.findActiveSubscribers(tenantId)
    const payload = JSON.stringify({
      event: eventType,
      timestamp: new Date().toISOString(),
      data: eventData,
    })

    for (const hook of subscribers) {
      const allowedEvents = hook.events.split(',').map((e) => e.trim())
      if (allowedEvents.includes(eventType) || allowedEvents.includes('*')) {
        const signature = await this.signPayload(payload, hook.secret)
        fetch(hook.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-MailerCloud-Signature': signature,
          },
          body: payload,
        }).catch((err) => console.error(`[Webhook Dispatch Failure]: ${err.message}`))
      }
    }
  }
}
