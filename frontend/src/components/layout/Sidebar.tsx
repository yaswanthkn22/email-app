import React from 'react'
import {
  LayoutGrid,
  Activity,
  Mail,
  Ban,
  Globe,
  Plug,
  Settings,
  ChevronRight,
  Cloud,
  Layers,
  LogOut,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAuth } from '../../context/AuthContext'

export type NavTab =
  | 'dashboard'
  | 'activity'
  | 'inbox-tracker'
  | 'suppressions'
  | 'domains'
  | 'integrations'
  | 'settings'
  | 'setup-guide'

interface SidebarProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const { tenant, user, logout } = useAuth()

  const displayName = tenant?.name || user?.displayName || 'Yaswanth K N'
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const navItems = [
    { id: 'dashboard' as NavTab, label: 'Dashboard', icon: LayoutGrid },
    { id: 'activity' as NavTab, label: 'Activity', icon: Activity },
    { id: 'inbox-tracker' as NavTab, label: 'Inbox tracker', icon: Mail },
    { id: 'suppressions' as NavTab, label: 'Suppressions', icon: Ban },
    { id: 'domains' as NavTab, label: 'Domains', icon: Globe },
    { id: 'integrations' as NavTab, label: 'Integrations', icon: Plug },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
  ]

  return (
    <aside className="w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between shrink-0 h-screen sticky top-0 select-none">
      {/* Top Header Logo */}
      <div>
        <div className="p-5 flex items-center justify-between border-b border-slate-100/80 cursor-pointer hover:bg-slate-50/50 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#0084FF] flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
              <Cloud className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 leading-tight">API Platform</h2>
              <p className="text-xs text-slate-400 font-medium leading-tight">MailForge</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </div>

        {/* Navigation List */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-left',
                  isActive
                    ? 'text-[#0084FF] bg-blue-50/70 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 transition-colors',
                    isActive ? 'text-[#0084FF]' : 'text-slate-400'
                  )}
                />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Bottom Setup Guide & User Row */}
      <div className="p-3 border-t border-slate-100 space-y-2">
        {/* Setup Guide Button */}
        <button
          onClick={() => onSelectTab('setup-guide')}
          className={cn(
            'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-left',
            activeTab === 'setup-guide'
              ? 'text-[#0084FF] bg-blue-50/70 font-semibold'
              : 'text-slate-700 hover:bg-slate-50'
          )}
        >
          <div className="w-6 h-6 rounded-lg bg-blue-500 flex items-center justify-center text-white shrink-0">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-xs text-slate-800">Setup Guide</span>
        </button>

        {/* User Card */}
        <div className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors group">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-cyan-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate leading-tight">
                {displayName}
              </p>
              <p className="text-[10px] text-slate-400 truncate leading-tight">
                {tenant?.email || user?.email || 'knyaswanth2001@gmail.com'}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            title="Log out"
            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}
