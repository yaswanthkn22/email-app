import React, { useEffect, useState } from 'react'
import { Activity, Send, RefreshCw } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { AnalyticsOverview } from '../types'

export const ActivityPage: React.FC = () => {
  const { token } = useAuth()
  const { success, error } = useToast()

  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [isTestModalOpen, setIsTestModalOpen] = useState(false)

  // Test send form state
  const [fromEmail, setFromEmail] = useState('')
  const [toEmail, setToEmail] = useState('')
  const [subject, setSubject] = useState('Welcome to TargetQA')
  const [htmlContent, setHtmlContent] = useState('<h1>Hello!</h1><p>This is a test from MailForge.</p>')
  const [isSending, setIsSending] = useState(false)

  const fetchOverview = async () => {
    try {
      setLoading(true)
      const data = await apiRequest<AnalyticsOverview>('/api/v1/analytics/overview', {}, token)
      setAnalytics(data)
    } catch (err: any) {
      error(err.message || 'Failed to fetch analytics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOverview()
  }, [])

  const handleSendTestEmail = async () => {
    if (!fromEmail || !toEmail || !subject) return
    setIsSending(true)
    try {
      // In local dev, dispatch test send through /v1/email/send using internal token or mock
      const res = await apiRequest<any>('/v1/email/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer mc_live_mock_test_key`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html: htmlContent,
        }),
      })

      success(`Email queued! Message ID: ${res.messageId}`)
      setIsTestModalOpen(false)
      fetchOverview()
    } catch (err: any) {
      error(err.message || 'Send failed. Ensure the sender domain is verified first.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Delivery Activity & Telemetry</h2>
          <p className="text-xs text-slate-500 mt-1">
            Real-time delivery status, open tracking, click telemetry, and bounce logs.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchOverview}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            <span>Refresh</span>
          </Button>
          <Button size="sm" onClick={() => setIsTestModalOpen(true)}>
            <Send className="w-3.5 h-3.5 mr-1" />
            <span>Send Test Email</span>
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-slate-400">Total Sent</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {analytics?.totalMessages ?? 0}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold text-emerald-600">Delivered</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {analytics?.delivered ?? 0}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold text-amber-600">In Queue</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {analytics?.queued ?? 0}
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold text-rose-600">Bounces</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {analytics?.bounced ?? 0}
          </p>
        </Card>
      </div>

      {/* Live Timeline Info Card */}
      <Card className="p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0084FF] flex items-center justify-center mx-auto">
          <Activity className="w-6 h-6" />
        </div>
        <h4 className="font-semibold text-slate-800">Live Activity Feed Ready</h4>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          When emails are dispatched via your API key or SMTP server, real-time delivery logs, open
          tracking timestamps, and link click events will automatically stream here.
        </p>
        <Button size="sm" onClick={() => setIsTestModalOpen(true)} className="mt-2">
          <span>Test Sending Now</span>
        </Button>
      </Card>

      {/* Test Email Modal */}
      <Modal
        isOpen={isTestModalOpen}
        onClose={() => setIsTestModalOpen(false)}
        title="Send a Test Transactional Email"
        description="Verify your delivery pipeline by sending a test email through MailForge."
      >
        <div className="space-y-4">
          <Input
            label="From Address"
            placeholder="e.g. Alerts <alerts@targetqa.com>"
            value={fromEmail}
            onChange={(e) => setFromEmail(e.target.value)}
            helperText="The sender domain must be verified in the Domains tab."
          />

          <Input
            label="Recipient To Email"
            placeholder="e.g. user@example.com"
            type="email"
            value={toEmail}
            onChange={(e) => setToEmail(e.target.value)}
          />

          <Input
            label="Subject"
            placeholder="Your QA Report is Ready"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />

          <div className="w-full">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">HTML Body</label>
            <textarea
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-xl shadow-sm text-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#0084FF]/20 focus:border-[#0084FF]"
              rows={4}
              value={htmlContent}
              onChange={(e) => setHtmlContent(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsTestModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSendTestEmail}
              isLoading={isSending}
            >
              Send Message
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
