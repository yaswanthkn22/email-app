import React, { useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { Sidebar, type NavTab } from './components/layout/Sidebar'
import { Header } from './components/layout/Header'

// Pages
import { DashboardPage } from './pages/DashboardPage'
import { DomainsPage } from './pages/DomainsPage'
import { SendersPage } from './pages/SendersPage'
import { ApiKeysPage } from './pages/ApiKeysPage'
import { ActivityPage } from './pages/ActivityPage'
import { SuppressionsPage } from './pages/SuppressionsPage'
import { SetupGuidePage } from './pages/SetupGuidePage'
import { LoginPage } from './pages/LoginPage'

const MainApp: React.FC = () => {
  const { user, loading } = useAuth()
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-slate-400 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full border-2 border-slate-300 border-t-[#0084FF] animate-spin" />
          <span>Loading MailForge...</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginPage />
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigateToApi={() => setActiveTab('integrations')}
            onNavigateToDomains={() => setActiveTab('domains')}
          />
        )
      case 'domains':
        return <DomainsPage />
      case 'settings':
        return <SendersPage />
      case 'integrations':
        return <ApiKeysPage />
      case 'activity':
      case 'inbox-tracker':
        return <ActivityPage />
      case 'suppressions':
        return <SuppressionsPage />
      case 'setup-guide':
        return <SetupGuidePage />
      default:
        return <DashboardPage onNavigateToApi={() => setActiveTab('integrations')} onNavigateToDomains={() => setActiveTab('domains')} />
    }
  }

  const getHeaderTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'API Platform'
      case 'domains':
        return 'Sending Domains'
      case 'settings':
        return 'Sender Identities'
      case 'integrations':
        return 'API Keys & Integrations'
      case 'activity':
      case 'inbox-tracker':
        return 'Activity & Delivery Logs'
      case 'suppressions':
        return 'Suppression List'
      case 'setup-guide':
        return 'Developer Setup Guide'
      default:
        return 'API Platform'
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* MailerCloud Left Sidebar Replica */}
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={getHeaderTitle()}
          onSkipToDashboard={() => setActiveTab('dashboard')}
        />
        <main className="flex-1 pb-16">{renderContent()}</main>
      </div>
    </div>
  )
}

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <MainApp />
      </ToastProvider>
    </AuthProvider>
  )
}

export default App
