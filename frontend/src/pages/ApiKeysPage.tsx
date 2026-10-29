import React, { useEffect, useState } from 'react'
import { Key, Plus, Copy, Trash2, AlertTriangle } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { ApiKeyItem, ApiKeyCreatedResponse } from '../types'

export const ApiKeysPage: React.FC = () => {
  const { token } = useAuth()
  const { success, error } = useToast()

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [newKeyResult, setNewKeyResult] = useState<ApiKeyCreatedResponse | null>(null)

  const fetchApiKeys = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<{ apiKeys: ApiKeyItem[] }>('/api/v1/api-keys', {}, token)
      setApiKeys(data.apiKeys || [])
    } catch (err: any) {
      error(err.message || 'Failed to fetch API keys')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchApiKeys()
  }, [])

  const handleCreateKey = async () => {
    if (!keyName) return
    setIsSubmitting(true)
    try {
      const created = await apiRequest<ApiKeyCreatedResponse>(
        '/api/v1/api-keys',
        {
          method: 'POST',
          body: JSON.stringify({ name: keyName, scopes: ['email:send'] }),
        },
        token
      )
      setNewKeyResult(created)
      setApiKeys((prev) => [
        {
          id: created.id,
          name: created.name,
          keyPrefix: created.keyPrefix,
          scopes: created.scopes,
          lastUsedAt: null,
          createdAt: created.createdAt,
        },
        ...prev,
      ])
      success('API Key generated successfully!')
      setKeyName('')
    } catch (err: any) {
      error(err.message || 'Failed to create API key')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRevokeKey = async (id: string) => {
    if (!confirm('Are you sure you want to revoke this API key? This action is immediate and cannot be undone.'))
      return
    try {
      await apiRequest(`/api/v1/api-keys/${id}`, { method: 'DELETE' }, token)
      setApiKeys((prev) => prev.filter((k) => k.id !== id))
      success('API key revoked')
    } catch (err: any) {
      error(err.message || 'Failed to revoke API key')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    success('API Key copied to clipboard')
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">API Keys & Integrations</h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage live authentication keys to dispatch emails programmatically via REST API or SMTP Relay.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setNewKeyResult(null)
            setIsCreateModalOpen(true)
          }}
        >
          <Plus className="w-4 h-4" />
          <span>Create API Key</span>
        </Button>
      </div>

      {/* Keys Table */}
      {loading ? (
        <Card className="text-center py-16 text-slate-400">Loading API keys...</Card>
      ) : apiKeys.length === 0 ? (
        <Card className="text-center py-16 space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0084FF] flex items-center justify-center mx-auto">
            <Key className="w-6 h-6" />
          </div>
          <h4 className="font-semibold text-slate-800">No active API keys</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Create an API key to send emails programmatically from TargetQA or any other backend.
          </p>
          <Button
            size="sm"
            onClick={() => {
              setNewKeyResult(null)
              setIsCreateModalOpen(true)
            }}
            className="mt-2"
          >
            <Plus className="w-4 h-4" />
            <span>Generate First Key</span>
          </Button>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-6">Name</th>
                  <th className="py-3.5 px-6">Key Prefix</th>
                  <th className="py-3.5 px-6">Permissions</th>
                  <th className="py-3.5 px-6">Last Used</th>
                  <th className="py-3.5 px-6">Created</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apiKeys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-900">{k.name}</td>
                    <td className="py-4 px-6 font-mono text-xs text-slate-600">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {k.keyPrefix}••••••••
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex gap-1 flex-wrap">
                        {k.scopes.map((s, idx) => (
                          <Badge key={idx} variant="blue" className="text-[10px]">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-slate-400 text-xs">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="py-4 px-6 text-slate-400 text-xs">
                      {new Date(k.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleRevokeKey(k.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
                        title="Revoke key"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create Key Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={newKeyResult ? 'API Key Generated' : 'Create New API Key'}
        description={
          newKeyResult
            ? 'Make sure to copy your API key now. You will not be able to see it again.'
            : 'Enter a recognizable name for this key to identify its usage.'
        }
      >
        {!newKeyResult ? (
          <div className="space-y-4">
            <Input
              label="Key Name / Description"
              placeholder="e.g. TargetQA Production API"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleCreateKey}
                isLoading={isSubmitting}
              >
                Create Key
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Save your key securely</p>
                <p className="mt-0.5">
                  This key will never be shown again. If you lose it, you will need to create a new one.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">API Key Token:</span>
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 font-mono text-xs">
                <input
                  type="text"
                  readOnly
                  value={newKeyResult.rawKey}
                  className="bg-transparent flex-1 outline-none text-slate-800"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(newKeyResult.rawKey)}
                  className="py-1 px-3 text-xs"
                >
                  <Copy className="w-3.5 h-3.5 mr-1" />
                  <span>Copy</span>
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
