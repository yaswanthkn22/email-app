import React, { useEffect, useState } from 'react'
import { Plus, Trash2, ShieldAlert } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { SuppressionItem } from '../types'

export const SuppressionsPage: React.FC = () => {
  const { token } = useAuth()
  const { success, error } = useToast()

  const [suppressions, setSuppressions] = useState<SuppressionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [emailToBlock, setEmailToBlock] = useState('')
  const [reason, setReason] = useState('manual')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchSuppressions = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<{ suppressions: SuppressionItem[] }>(
        '/api/v1/suppressions',
        {},
        token
      )
      setSuppressions(data.suppressions || [])
    } catch (err: any) {
      error(err.message || 'Failed to fetch suppressions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSuppressions()
  }, [])

  const handleAddSuppression = async () => {
    if (!emailToBlock) return
    setIsSubmitting(true)
    try {
      const created = await apiRequest<SuppressionItem>(
        '/api/v1/suppressions',
        {
          method: 'POST',
          body: JSON.stringify({ email: emailToBlock, reason }),
        },
        token
      )
      setSuppressions((prev) => [created, ...prev])
      success(`Added ${created.email} to suppression list`)
      setEmailToBlock('')
      setIsAddModalOpen(false)
    } catch (err: any) {
      error(err.message || 'Failed to add suppression')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveSuppression = async (id: string) => {
    if (!confirm('Are you sure you want to unblock this email address?')) return
    try {
      await apiRequest(`/api/v1/suppressions/${id}`, { method: 'DELETE' }, token)
      setSuppressions((prev) => prev.filter((s) => s.id !== id))
      success('Email unblocked')
    } catch (err: any) {
      error(err.message || 'Failed to remove suppression')
    }
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Suppression List</h2>
          <p className="text-xs text-slate-500 mt-1">
            Protects your sender reputation by automatically blocking hard-bounced addresses and unsubscribes.
          </p>
        </div>
        <Button size="sm" onClick={() => setIsAddModalOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>Add Email</span>
        </Button>
      </div>

      {/* Suppression Table */}
      {loading ? (
        <Card className="text-center py-16 text-slate-400">Loading suppressions...</Card>
      ) : suppressions.length === 0 ? (
        <Card className="text-center py-16 space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h4 className="font-semibold text-slate-800">No suppressed emails</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Your suppression list is clean. Any hard bounces detected by ZoneMTA will be logged here automatically.
          </p>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-6">Suppressed Email</th>
                  <th className="py-3.5 px-6">Reason</th>
                  <th className="py-3.5 px-6">Suppressed At</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppressions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-900">{s.email}</td>
                    <td className="py-4 px-6">
                      <Badge
                        variant={
                          s.reason === 'hard_bounce'
                            ? 'error'
                            : s.reason === 'spam_complaint'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {s.reason.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-4 px-6 text-slate-400 text-xs">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleRemoveSuppression(s.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
                        title="Remove from suppression"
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

      {/* Add Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Email to Suppression"
        description="Prevent future emails from being dispatched to this recipient address."
      >
        <div className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            placeholder="e.g. bounce@example.com"
            value={emailToBlock}
            onChange={(e) => setEmailToBlock(e.target.value)}
          />

          <div className="w-full">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Reason</label>
            <select
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-[#0084FF]/20"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              <option value="manual">Manual Suppression</option>
              <option value="hard_bounce">Hard Bounce</option>
              <option value="spam_complaint">Spam Complaint</option>
              <option value="unsubscribe">Unsubscribe</option>
            </select>
          </div>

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
              onClick={handleAddSuppression}
              isLoading={isSubmitting}
            >
              Suppress Email
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
