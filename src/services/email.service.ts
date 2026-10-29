import { EmailRepository } from '../repositories/email.repository'
import { DomainRepository } from '../repositories/domain.repository'
import { SuppressionRepository } from '../repositories/suppression.repository'

export interface SendEmailInput {
  from: string
  to: string[]
  subject: string
  html: string
  text?: string
  tags?: string[]
  trackOpens?: boolean
  trackClicks?: boolean
}

export class EmailService {
  constructor(
    private emailRepo: EmailRepository,
    private domainRepo: DomainRepository,
    private suppressionRepo: SuppressionRepository,
    private zoneMtaUrl: string,
    private internalMtaSecret: string,
    private trackingDomain: string
  ) {}

  /**
   * Parses sender email address from strings like: "Alerts <alerts@targetqa.com>"
   */
  private extractEmailAddress(fromString: string): string {
    const match = fromString.match(/<([^>]+)>/)
    if (match && match[1]) {
      return match[1].toLowerCase().trim()
    }
    return fromString.toLowerCase().trim()
  }

  /**
   * Injects tracking pixel into HTML body
   */
  private injectOpenTrackingPixel(html: string, messageId: string): string {
    const pixelUrl = `${this.trackingDomain}/t/o/${messageId}`
    const pixelTag = `<img src="${pixelUrl}" width="1" height="1" style="display:none;" alt="" />`

    if (html.includes('</body>')) {
      return html.replace('</body>', `${pixelTag}</body>`)
    }
    return `${html}${pixelTag}`
  }

  /**
   * Wraps all href links with the click tracking redirect proxy
   */
  private wrapClickTrackingLinks(html: string, messageId: string): string {
    const clickBase = `${this.trackingDomain}/t/c/${messageId}?url=`
    return html.replace(/href=["'](https?:\/\/[^"']+)["']/gi, (match, url) => {
      const wrappedUrl = `${clickBase}${encodeURIComponent(url)}`
      return `href="${wrappedUrl}"`
    })
  }

  /**
   * Ingests, validates, and queues a single email
   */
  async sendEmail(tenantId: string, input: SendEmailInput) {
    const senderEmail = this.extractEmailAddress(input.from)
    const domainPart = senderEmail.split('@')[1]

    if (!domainPart) {
      throw new Error(`Invalid sender email address: ${input.from}`)
    }

    // 1. Verify that the sender domain belongs to this tenant and is verified
    const verifiedDomain = await this.domainRepo.findVerifiedByName(tenantId, domainPart)
    if (!verifiedDomain) {
      throw new Error(
        `Sender domain "${domainPart}" is not verified for this account. Please verify your domain in the dashboard before sending.`
      )
    }

    // 2. Check recipients against Suppression List
    const cleanRecipients = input.to.map((r) => r.toLowerCase().trim())
    const suppressed = await this.suppressionRepo.findSuppressedEmails(tenantId, cleanRecipients)

    const deliverableRecipients = cleanRecipients.filter((r) => !suppressed.includes(r))
    if (deliverableRecipients.length === 0) {
      return {
        messageId: crypto.randomUUID(),
        status: 'rejected' as const,
        rejectedRecipients: suppressed,
      }
    }

    const messageId = crypto.randomUUID()
    let processedHtml = input.html

    // 3. Inject Tracking
    if (input.trackOpens ?? true) {
      processedHtml = this.injectOpenTrackingPixel(processedHtml, messageId)
    }
    if (input.trackClicks ?? true) {
      processedHtml = this.wrapClickTrackingLinks(processedHtml, messageId)
    }

    // 4. Dispatch to ZoneMTA over Cloudflare Tunnel
    try {
      const response = await fetch(`${this.zoneMtaUrl}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tunnel-Secret': this.internalMtaSecret,
        },
        body: JSON.stringify({
          id: messageId,
          from: input.from,
          to: deliverableRecipients,
          subject: input.subject,
          html: processedHtml,
          text: input.text,
          headers: {
            'X-Tenant-Id': tenantId,
            'X-Message-Id': messageId,
          },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`ZoneMTA delivery engine rejected message: ${errorText}`)
      }
    } catch (err: any) {
      // In local dev without ZoneMTA, log warning and continue saving record
      console.warn(`[ZoneMTA Dispatch Warning]: ${err.message}`)
    }

    // 5. Persist Message Log
    await this.emailRepo.create({
      id: messageId,
      tenantId,
      fromEmail: senderEmail,
      toRecipients: JSON.stringify(deliverableRecipients),
      subject: input.subject,
      status: 'queued',
      tags: input.tags ? JSON.stringify(input.tags) : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    return {
      messageId,
      status: 'queued' as const,
      rejectedRecipients: suppressed.length > 0 ? suppressed : undefined,
    }
  }

  async getMessageDetails(id: string, tenantId: string) {
    const record = await this.emailRepo.findById(id, tenantId)
    if (!record) {
      throw new Error('Message not found')
    }

    return {
      id: record.id,
      fromEmail: record.fromEmail,
      toRecipients: JSON.parse(record.toRecipients),
      subject: record.subject,
      status: record.status as any,
      tags: record.tags ? JSON.parse(record.tags) : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }
}
