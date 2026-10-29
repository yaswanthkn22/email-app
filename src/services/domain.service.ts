import { DomainRepository } from '../repositories/domain.repository'

export interface DnsCheckResult {
  isSpfVerified: boolean
  isDkimVerified: boolean
  isDmarcVerified: boolean
}

export class DomainService {
  constructor(private domainRepo: DomainRepository) {}

  /**
   * Generates a 2048-bit RSA DKIM keypair using Web Crypto API
   */
  async generateDkimKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    const keyPair = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair

    const publicKeyDer = (await crypto.subtle.exportKey('spki', keyPair.publicKey)) as ArrayBuffer
    const privateKeyDer = (await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)) as ArrayBuffer

    const publicKeyB64 = btoa(String.fromCharCode(...new Uint8Array(publicKeyDer)))
    const privateKeyB64 = btoa(String.fromCharCode(...new Uint8Array(privateKeyDer)))

    return {
      publicKey: publicKeyB64,
      privateKey: `-----BEGIN PRIVATE KEY-----\n${privateKeyB64}\n-----END PRIVATE KEY-----`,
    }
  }

  /**
   * Checks DNS TXT records via Cloudflare DNS-over-HTTPS (1.1.1.1)
   */
  async queryDnsTxt(domainName: string): Promise<string[]> {
    try {
      const response = await fetch(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domainName)}&type=TXT`,
        { headers: { Accept: 'application/dns-json' } }
      )
      if (!response.ok) return []
      const data: any = await response.json()
      if (!data.Answer) return []

      return data.Answer.map((ans: any) => ans.data.replace(/^"|"$/g, '').replace(/\\"/g, '"'))
    } catch {
      return []
    }
  }

  /**
   * Registers a new domain for a tenant with generated DKIM keys
   */
  async registerDomain(tenantId: string, domainName: string) {
    const cleanDomain = domainName.toLowerCase().trim()
    const existing = await this.domainRepo.findByName(cleanDomain)
    if (existing) {
      throw new Error(`Domain ${cleanDomain} is already registered`)
    }

    const { publicKey, privateKey } = await this.generateDkimKeyPair()
    const selector = 'mc'

    const newDomain = await this.domainRepo.create({
      id: crypto.randomUUID(),
      tenantId,
      domain: cleanDomain,
      dkimSelector: selector,
      dkimPublicKey: publicKey,
      dkimPrivateKey: privateKey,
      isSpfVerified: false,
      isDkimVerified: false,
      isDmarcVerified: false,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    return this.formatDomainResponse(newDomain)
  }

  /**
   * Verifies SPF, DKIM, and DMARC DNS records for a domain
   */
  async verifyDomain(domainId: string, tenantId: string) {
    const domainRecord = await this.domainRepo.findByIdAndTenant(domainId, tenantId)
    if (!domainRecord) {
      throw new Error('Domain not found')
    }

    const dkimHost = `${domainRecord.dkimSelector}._domainkey.${domainRecord.domain}`
    const dmarcHost = `_dmarc.${domainRecord.domain}`

    // 1. Query DKIM record
    const dkimTxtRecords = await this.queryDnsTxt(dkimHost)
    const isDkimVerified = dkimTxtRecords.some(
      (txt) => txt.includes('v=DKIM1') && txt.includes(domainRecord.dkimPublicKey)
    )

    // 2. Query SPF record
    const spfTxtRecords = await this.queryDnsTxt(domainRecord.domain)
    const isSpfVerified = spfTxtRecords.some(
      (txt) => txt.includes('v=spf1') && (txt.includes('include:_spf') || txt.includes('~all') || txt.includes('-all'))
    )

    // 3. Query DMARC record
    const dmarcTxtRecords = await this.queryDnsTxt(dmarcHost)
    const isDmarcVerified = dmarcTxtRecords.some((txt) => txt.includes('v=DMARC1'))

    const isFullyVerified = isDkimVerified && isSpfVerified
    const status = isFullyVerified ? 'verified' : 'pending'

    const updated = await this.domainRepo.updateVerification(domainId, {
      isSpfVerified,
      isDkimVerified,
      isDmarcVerified,
      status,
      verifiedAt: isFullyVerified ? new Date() : null,
    })

    return this.formatDomainResponse(updated)
  }

  /**
   * Returns domain details with required DNS instructions
   */
  formatDomainResponse(domainRecord: any) {
    const selector = domainRecord.dkimSelector || 'mc'
    return {
      id: domainRecord.id,
      domain: domainRecord.domain,
      status: domainRecord.status,
      isSpfVerified: domainRecord.isSpfVerified,
      isDkimVerified: domainRecord.isDkimVerified,
      isDmarcVerified: domainRecord.isDmarcVerified,
      createdAt: domainRecord.createdAt.toISOString(),
      verifiedAt: domainRecord.verifiedAt ? domainRecord.verifiedAt.toISOString() : null,
      dnsRecords: [
        {
          type: 'TXT',
          name: `${selector}._domainkey.${domainRecord.domain}`,
          value: `v=DKIM1; k=rsa; p=${domainRecord.dkimPublicKey}`,
          status: domainRecord.isDkimVerified ? 'verified' : 'pending',
          description: 'DKIM TXT record required for cryptographic signature',
        },
        {
          type: 'TXT',
          name: domainRecord.domain,
          value: 'v=spf1 include:_spf.yourdomain.com ~all',
          status: domainRecord.isSpfVerified ? 'verified' : 'pending',
          description: 'SPF TXT record authorising our mail servers',
        },
        {
          type: 'TXT',
          name: `_dmarc.${domainRecord.domain}`,
          value: 'v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com',
          status: domainRecord.isDmarcVerified ? 'verified' : 'pending',
          description: 'DMARC TXT record for email alignment and reporting',
        },
      ],
    }
  }
}
