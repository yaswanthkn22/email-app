import React, { useEffect, useState } from 'react'
import { Mail, Plus, Trash2 } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { SenderItem } from '../types'

export const SendersPage: React.FC = () => {
  const { token } = useAuth()
  const { success, error } = useToast()

  const [senders, setSenders] = useState<SenderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchSenders = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<{ senders: SenderItem[] }>('/api/v1/senders', {}, token)
      setSenders(data.senders || [])
    } catch (err: any) {
      error(err.message || 'Failed to fetch senders')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSenders()
  }, [])

  const handleCreateSender = async () => {
    if (!email || !name) return
    setIsSubmitting(true)
    try {
      const created = await apiRequest<SenderItem>(
        '/api/v1/senders',
        {
          method: 'POST',
          body: JSON.stringify({ email, name }),
        },
        token
      )
      setSenders((prev) => [created, ...prev])
      success(`Sender ${created.email} added!`)
      setEmail('')
      setName('')
      setIsAddModalOpen(false)
    } catch (err: any) {
      error(err.message || 'Failed to add sender')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteSender = async (id: string) => {
    if (!confirm('Are you sure you want to remove this sender identity?')) return
    try {
      await apiRequest(`/api/v1/senders/${id}`, { method: 'DELETE' }, token)
      setSenders((prev) => prev.filter((s) => s.id !== id))
      success('Sender removed')
    } catch (err: any) {
      error(err.message || 'Failed to delete sender')
    }
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Sender Identities</h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure the 'From' email addresses and display names used when sending emails.
          </p>
        </div>
        <Button size="sm" onClick={() => setIsAddModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Sender ID</span>
        </Button>
      </div>

      {/* Senders Table */}
      {loading ? (
        <Card className="text-center py-16 text-slate-400">Loading senders...</Card>
      ) : senders.length === 0 ? (
        <Card className="text-center py-16 space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0084FF] flex items-center justify-center mx-auto">
            <Mail className="w-6 h-6" />
          </div>
          <h4 className="font-semibold text-slate-800">No sender identities yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Add your verified address (e.g. alerts@targetqa.com) to start dispatching emails.
          </p>
          <Button size="sm" onClick={() => setIsAddModalOpen(true)} className="mt-2">
            <Plus className="w-4 h-4" />
            <span>Add First Sender</span>
          </Button>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-6">Sender Email</th>
                  <th className="py-3.5 px-6">Display Name</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6">Created</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {senders.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-900">{s.email}</td>
                    <td className="py-4 px-6 text-slate-600">{s.name}</td>
                    <td className="py-4 px-6">
                      <Badge variant={s.isVerified ? 'success' : 'warning'}>
                        {s.isVerified ? 'Verified' : 'Pending Verification'}
                      </Badge>
                    </td>
                    <td className="py-4 px-6 text-slate-400 text-xs">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleDeleteSender(s.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
                        title="Delete sender"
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

      {/* Add Sender Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Sender ID"
        description="Emails sent through MailForge will appear from this email address."
      >
        <div className="space-y-4">
          <Input
            label="Display Name"
            placeholder="e.g. TargetQA Alerts"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <Input
            label="Sender Email Address"
            placeholder="e.g. alerts@targetqa.com"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            helperText="If the parent domain is already verified, this email is verified instantly."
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
              onClick={handleCreateSender}
              isLoading={isSubmitting}
            >
              Add Sender
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
