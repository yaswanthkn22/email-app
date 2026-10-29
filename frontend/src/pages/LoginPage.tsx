import React from 'react'
import { Cloud } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'

export const LoginPage: React.FC = () => {
  const { login, loading } = useAuth()

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 select-none">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Logo */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#0084FF] flex items-center justify-center text-white mx-auto shadow-md shadow-blue-500/20">
            <Cloud className="w-7 h-7 fill-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">MailForge</h1>
          <p className="text-xs text-slate-500">
            Transactional Email API & High-Deliverability SMTP Relay
          </p>
        </div>

        {/* Login Card */}
        <Card className="p-8 border-slate-200/90 shadow-sm space-y-6">
          <div className="space-y-1 text-center">
            <h2 className="text-base font-bold text-slate-900">Sign in to your account</h2>
            <p className="text-xs text-slate-500">
              Continue with your Google account to access your API dashboard.
            </p>
          </div>

          <Button
            variant="outline"
            size="lg"
            onClick={login}
            isLoading={loading}
            className="w-full py-3 rounded-xl border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-3 shadow-xs"
          >
            {/* Google SVG Logo */}
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.67v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.16z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.02 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          <div className="pt-2 text-center text-[11px] text-slate-400">
            Protected by Cloudflare edge security & 2048-bit cryptographic DKIM signing.
          </div>
        </Card>
      </div>
    </div>
  )
}
