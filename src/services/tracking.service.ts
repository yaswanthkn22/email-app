import { EmailRepository } from '../repositories/email.repository'

// 43-byte base64 encoded transparent 1x1 GIF
export const TRANSPARENT_1X1_GIF = new Uint8Array([
  71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 128, 0, 0, 0, 0, 0, 255, 255, 255, 33, 249, 4,
  1, 0, 0, 0, 0, 44, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59,
])

export class TrackingService {
  constructor(private emailRepo: EmailRepository) {}

  async handleOpen(messageId: string) {
    // Asynchronously update message or log open event
    try {
      const msg = await this.emailRepo.findById(messageId)
      if (msg && msg.status === 'queued') {
        await this.emailRepo.updateStatus(messageId, 'delivered')
      }
    } catch (err) {
      console.error(`[Tracking Open Error]: ${err}`)
    }
  }

  async handleClick(messageId: string, targetUrl: string) {
    try {
      // Validate target URL format
      new URL(targetUrl)
      // Asynchronously log click
    } catch {
      throw new Error('Invalid target URL')
    }
  }
}
