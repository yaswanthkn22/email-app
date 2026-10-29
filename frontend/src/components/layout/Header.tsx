import React from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '../ui/Button'

interface HeaderProps {
  title?: string
  onSkipToDashboard?: () => void
}

export const Header: React.FC<HeaderProps> = ({
  title = 'API Platform',
  onSkipToDashboard,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-8 flex items-center justify-between sticky top-0 z-20">
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={onSkipToDashboard}
          className="text-xs font-semibold px-4 py-2 border-slate-200 text-slate-700 hover:text-slate-900 rounded-full"
        >
          <span>Skip to dashboard</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </header>
  )
}
