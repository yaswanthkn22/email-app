import React, { useEffect, useState } from 'react'
import { Globe, Plus, Copy, RefreshCw, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { DomainItem } from '../types'

export const DomainsPage: React.FC = () => {
  const { token } = useAuth()
  const { success, error } = useToast()

  const [domains, setDomains] = useState<DomainItem[]>([])
  const [loading, setLoading] = useState(true)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newDomainName, setNewDomainName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [verifyingId, setVerifyingId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const fetchDomains = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<{ domains: DomainItem[] }>('/api/v1/domains', {}, token)
      setDomains(data.domains || [])
      if (data.domains?.length > 0 && !expandedId) {
        setExpandedId(data.domains[0].id)
      }
    } catch (err: any) {
      error(err.message || 'Failed to fetch domains')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDomains()
  }, [])

  const handleAddDomain = async () => {
    if (!newDomainName) return
    setIsSubmitting(true)
    try {
      const created = await apiRequest<DomainItem>(
        '/api/v1/domains',
        {
          method: 'POST',
          body: JSON.stringify({ domain: newDomainName }),
        },
        token
      )
      success(`Domain ${created.domain} added successfully!`)
      setDomains((prev) => [created, ...prev])
      setExpandedId(created.id)
      setNewDomainName('')
      setIsAddModalOpen(false)
    } catch (err: any) {
      error(err.message || 'Failed to add domain')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerifyDns = async (domainId: string) => {
    setVerifyingId(domainId)
    try {
      const verified = await apiRequest<DomainItem>(
        `/api/v1/domains/${domainId}/verify`,
        { method: 'POST' },
        token
      )
      setDomains((prev) => prev.map((d) => (d.id === domainId ? verified : d)))
      if (verified.status === 'verified') {
        success('Domain verified successfully!')
      } else {
        error('DNS records not detected yet. Propagation can take a few minutes.')
      }
    } catch (err: any) {
      error(err.message || 'Verification check failed')
    } finally {
      setVerifyingId(null)
    }
  }

  const handleDeleteDomain = async (domainId: string) => {
    if (!confirm('Are you sure you want to remove this domain?')) return
    try {
      await apiRequest(`/api/v1/domains/${domainId}`, { method: 'DELETE' }, token)
      setDomains((prev) => prev.filter((d) => d.id !== domainId))
      success('Domain removed')
    } catch (err: any) {
      error(err.message || 'Failed to delete domain')
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    success(`Copied ${label} to clipboard`)
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      {/* Header & Add Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Sending Domains</h2>
          <p className="text-xs text-slate-500 mt-1">
            Authenticate your custom domains with SPF and DKIM to guarantee maximum inbox deliverability.
          </p>
        </div>
        <Button size="sm" onClick={() => setIsAddModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Domain</span>
        </Button>
      </div>

      {/* Domain List */}
      {loading ? (
        <Card className="text-center py-16 text-slate-400">Loading domains...</Card>
      ) : domains.length === 0 ? (
        <Card className="text-center py-16 space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0084FF] flex items-center justify-center mx-auto">
            <Globe className="w-6 h-6" />
          </div>
          <h4 className="font-semibold text-slate-800">No sending domains yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Add your domain (e.g. targetqa.com) to generate DKIM signing keys and begin sending emails.
          </p>
          <Button size="sm" onClick={() => setIsAddModalOpen(true)} className="mt-2">
            <Plus className="w-4 h-4" />
            <span>Add First Domain</span>
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {domains.map((dom) => {
            const isExpanded = expandedId === dom.id
            const isVerified = dom.status === 'verified'

            return (
              <Card key={dom.id} className="p-0 overflow-hidden border-slate-200">
                {/* Domain Header Row */}
                <div className="p-5 flex items-center justify-between bg-white cursor-pointer hover:bg-slate-50/50 transition-colors">
                  <div
                    className="flex items-center gap-3.5 flex-1"
                    onClick={() => setExpandedId(isExpanded ? null : dom.id)}
                  >
                    <div className="p-2 rounded-xl bg-slate-100 text-slate-600">
                      <Globe className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{dom.domain}</h3>
                      <p className="text-xs text-slate-400">
                        Added on {new Date(dom.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={isVerified ? 'success' : 'warning'}>
                      {dom.status}
                    </Badge>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleVerifyDns(dom.id)}
                      isLoading={verifyingId === dom.id}
                      className="text-xs font-semibold py-1.5 px-3"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                      <span>Verify DNS</span>
                    </Button>

                    <button
                      onClick={() => handleDeleteDomain(dom.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
                      title="Delete domain"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : dom.id)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* DNS Records Checklist Drawer */}
                {isExpanded && (
                  <div className="p-6 bg-slate-50/80 border-t border-slate-100 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Required DNS Records
                      </p>
                      <span className="text-xs text-slate-500">
                        Add these TXT records to your domain DNS provider (Cloudflare, GoDaddy, Route53)
                      </span>
                    </div>

                    <div className="space-y-3">
                      {dom.dnsRecords?.map((record, idx) => (
                        <div
                          key={idx}
                          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Badge variant="blue">{record.type}</Badge>
                              <span className="font-semibold text-xs text-slate-800">
                                {record.description}
                              </span>
                            </div>
                            <Badge variant={record.status === 'verified' ? 'success' : 'warning'}>
                              {record.status}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1 font-mono">
                            {/* Record Host / Name */}
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between">
                              <div className="truncate mr-2">
                                <span className="text-slate-400 select-none">Host: </span>
                                <span className="text-slate-800 font-semibold">{record.name}</span>
                              </div>
                              <button
                                onClick={() => copyToClipboard(record.name, 'Host')}
                                className="text-slate-400 hover:text-slate-700 shrink-0"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Record Value */}
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between">
                              <div className="truncate mr-2">
                                <span className="text-slate-400 select-none">Value: </span>
                                <span className="text-slate-800">{record.value}</span>
                              </div>
                              <button
                                onClick={() => copyToClipboard(record.value, 'Value')}
                                className="text-slate-400 hover:text-slate-700 shrink-0"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {/* Add Domain Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Sending Domain"
        description="Enter the root domain you want to send emails from (e.g., targetqa.com)."
      >
        <div className="space-y-4">
          <Input
            label="Domain Name"
            placeholder="targetqa.com"
            value={newDomainName}
            onChange={(e) => setNewDomainName(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleAddDomain}
              isLoading={isSubmitting}
            >
              Generate DKIM Keys
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
