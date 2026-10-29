import React, { useState } from 'react'
import { Copy, Check, ExternalLink } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { useToast } from '../context/ToastContext'

export const SetupGuidePage: React.FC = () => {
  const { success } = useToast()
  const [activeLang, setActiveLang] = useState<'curl' | 'nodejs' | 'python'>('nodejs')
  const [copied, setCopied] = useState(false)

  const snippets = {
    curl: `curl -X POST http://localhost:8787/v1/email/send \\
  -H "Authorization: Bearer mc_live_your_api_key_here" \\
  -H "Content-Type: application/json" \\
  -d '{
    "from": "Alerts <alerts@yourdomain.com>",
    "to": ["recipient@example.com"],
    "subject": "Hello from MailForge",
    "html": "<h1>Test Successful!</h1><p>Sent via MailForge API.</p>"
  }'`,

    nodejs: `import fetch from 'node-fetch'

const response = await fetch('http://localhost:8787/v1/email/send', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer mc_live_your_api_key_here',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from: 'Alerts <alerts@yourdomain.com>',
    to: ['recipient@example.com'],
    subject: 'Hello from MailForge',
    html: '<h1>Test Successful!</h1><p>Sent via MailForge API.</p>',
    track_opens: true,
    track_clicks: true,
  }),
})

const data = await response.json()
console.log('Queued Message ID:', data.message_id)`,

    python: `import httpx

response = httpx.post(
    "http://localhost:8787/v1/email/send",
    headers={
        "Authorization": "Bearer mc_live_your_api_key_here",
        "Content-Type": "application/json",
    },
    json={
        "from": "Alerts <alerts@yourdomain.com>",
        "to": ["recipient@example.com"],
        "subject": "Hello from MailForge",
        "html": "<h1>Test Successful!</h1><p>Sent via MailForge API.</p>",
        "track_opens": True,
        "track_clicks": True,
    },
)

print(response.json())`,
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(snippets[activeLang])
    setCopied(true)
    success('Code snippet copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6 animate-in fade-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Setup & Developer Quickstart</h2>
        <p className="text-xs text-slate-500 mt-1">
          Everything you need to integrate MailForge into TargetQA or your custom applications.
        </p>
      </div>

      {/* Code Snippets Card */}
      <Card className="p-0 overflow-hidden border-slate-200">
        <div className="bg-slate-900 px-6 py-3 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            {(['nodejs', 'python', 'curl'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setActiveLang(lang)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  activeLang === lang
                    ? 'bg-[#0084FF] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'nodejs' ? 'Node.js / TS' : lang}
              </button>
            ))}
          </div>

          <button
            onClick={handleCopy}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>

        <div className="p-6 bg-slate-950 font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
          <pre>{snippets[activeLang]}</pre>
        </div>
      </Card>

      {/* Interactive Docs Card */}
      <div className="bg-blue-50/60 border border-blue-200/60 rounded-2xl p-6 flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Interactive "Try It" API Console</h4>
          <p className="text-xs text-slate-600 mt-0.5 max-w-lg">
            Test and execute live API requests directly in your browser using our embedded Scalar API documentation portal.
          </p>
        </div>
        <a
          href="/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0084FF] text-white hover:bg-blue-600 shadow-sm transition-all"
        >
          <span>Open /docs</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  )
}
