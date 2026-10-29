import React, { useState } from 'react'
import { Server, Plug, ExternalLink, Copy, Check, Key } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiRequest } from '../lib/api-client'
import type { ApiKeyCreatedResponse } from '../types'

interface DashboardPageProps {
  onNavigateToApi: () => void
  onNavigateToDomains: () => void
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigateToApi,
  onNavigateToDomains,
}) => {
  const { tenant, user, token } = useAuth()
  const { success, error } = useToast()

  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false)
  const [keyName, setKeyName] = useState('Default SMTP Key')
  const [createdKey, setCreatedKey] = useState<ApiKeyCreatedResponse | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  const displayName = tenant?.name || user?.displayName || 'Yaswanth'
  const firstName = displayName.split(' ')[0]
  const userEmail = tenant?.email || user?.email || 'knyaswanth2001@gmail.com'

  const smtpServer = 'smtp-prod.mailforge.dev'

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text)
    setCopiedField(fieldName)
    success(`Copied ${fieldName} to clipboard`)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const handleGeneratePassword = async () => {
    setIsGenerating(true)
    try {
      const result = await apiRequest<ApiKeyCreatedResponse>(
        '/api/v1/api-keys',
        {
          method: 'POST',
          body: JSON.stringify({ name: keyName, scopes: ['email:send'] }),
        },
        token
      )
      setCreatedKey(result)
      success('New SMTP Password (API Key) generated!')
    } catch (err: any) {
      error(err.message || 'Failed to generate password')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto py-10 px-4 space-y-8 animate-in fade-in">
      {/* 1. Hero Greeting (Exact MailerCloud layout) */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
          Good Morning, {firstName} 👋
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed font-normal">
          Efficiently dispatch your transactional emails and monitor their journey - from successful
          delivery to being opened and clicked. Set your SMTP today and begin your email campaigns
          with MailForge SMTP.{' '}
          <button
            onClick={onNavigateToDomains}
            className="text-[#0084FF] hover:underline font-medium inline-block"
          >
            Discover more
          </button>
          .
        </p>
      </div>

      {/* 2. Main SMTP Card (Matches MailerCloud Card 1:1) */}
      <Card className="p-8 border-slate-200/90 rounded-2xl shadow-sm bg-white space-y-8">
        {/* Card Header */}
        <div className="flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-slate-100/90 text-slate-600 shrink-0">
            <Server className="w-6 h-6 stroke-[1.75]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 leading-snug">SMTP</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              To send transactional emails, you need to authenticate your domain and add a sender ID
            </p>
          </div>
        </div>

        {/* Credentials Grid */}
        <div className="space-y-4 text-sm max-w-xl pl-12">
          {/* SMTP Server */}
          <div className="grid grid-cols-3 items-center">
            <span className="font-semibold text-slate-900">SMTP server</span>
            <div className="col-span-2 flex items-center justify-between text-slate-600 font-mono text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
              <span>{smtpServer}</span>
              <button
                onClick={() => copyToClipboard(smtpServer, 'SMTP Server')}
                className="text-slate-400 hover:text-slate-700 transition-colors"
                title="Copy Server Host"
              >
                {copiedField === 'SMTP Server' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Port */}
          <div className="grid grid-cols-3 items-center">
            <span className="font-semibold text-slate-900">Port</span>
            <span className="col-span-2 text-slate-700">587</span>
          </div>

          {/* Security */}
          <div className="grid grid-cols-3 items-center">
            <span className="font-semibold text-slate-900">Security</span>
            <span className="col-span-2 text-slate-700">STARTTLS</span>
          </div>

          {/* User name */}
          <div className="grid grid-cols-3 items-center">
            <span className="font-semibold text-slate-900">User name</span>
            <div className="col-span-2 flex items-center justify-between text-slate-700 font-medium">
              <span>{userEmail}</span>
              <button
                onClick={() => copyToClipboard(userEmail, 'Username')}
                className="text-slate-400 hover:text-slate-700 transition-colors"
                title="Copy Username"
              >
                {copiedField === 'Username' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Password */}
          <div className="grid grid-cols-3 items-center">
            <span className="font-semibold text-slate-900">Password</span>
            <button
              onClick={() => {
                setCreatedKey(null)
                setIsPasswordModalOpen(true)
              }}
              className="col-span-2 text-left text-[#0084FF] hover:underline font-medium text-sm flex items-center gap-1"
            >
              <Key className="w-3.5 h-3.5 inline" />
              <span>Generate New Password</span>
            </button>
          </div>
        </div>

        {/* 3. Try Our Email API Instead Banner */}
        <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="p-2 rounded-xl bg-white border border-slate-200/60 shadow-2xs text-slate-700">
              <Plug className="w-5 h-5 text-slate-700" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 leading-tight">
                Try Our Email API instead
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Send transactional emails programmatically using our API or SMTP server.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onNavigateToApi}
            className="rounded-full px-5 py-2 text-xs font-semibold bg-white border-slate-300 hover:bg-slate-50 text-slate-800"
          >
            <span>Try</span>
            <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
          </Button>
        </div>
      </Card>

      {/* Generate Password Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        title="Generate SMTP Password (API Key)"
        description="Generates a live credential to authenticate your SMTP clients or API requests."
      >
        {!createdKey ? (
          <div className="space-y-4">
            <Input
              label="Key Description / Client Name"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. Production Backend or Postfix Relay"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsPasswordModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleGeneratePassword}
                isLoading={isGenerating}
              >
                Generate Password
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs">
              <p className="font-semibold">Password Generated Successfully!</p>
              <p className="mt-0.5">Copy and store this password now. It will not be shown again.</p>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Your Password:</span>
              <div className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 font-mono text-xs">
                <input
                  type="text"
                  readOnly
                  value={createdKey.rawKey}
                  className="bg-transparent flex-1 outline-none text-slate-800"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyToClipboard(createdKey.rawKey, 'Password')}
                  className="py-1 px-3 text-xs"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsPasswordModalOpen(false)}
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
