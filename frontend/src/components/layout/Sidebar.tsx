import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  Brain,
  ClipboardCheck,
  FileSearch,
  FileText,
  History,
  Users,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'

export const NAV_ITEMS = [
  { title: 'Dashboard', url: '/dashboard', icon: LayoutGrid },
  { title: 'MRI Analysis', url: '/mri/analysis', icon: Brain },
  { title: 'Cognitive Test', url: '/assessment', icon: ClipboardCheck },
  { title: 'MRI Report Analysis', url: '/report-analysis', icon: FileSearch },
  { title: 'Reports', url: '/reports', icon: FileText },
  { title: 'Patient History', url: '/history', icon: History },
]

const SECONDARY_ITEMS = [
  { title: 'Patient Management', url: '/patients', icon: Users },
]

interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const isItemActive = (url: string) =>
    location.pathname === url ||
    (url !== '/dashboard' && location.pathname.startsWith(url + '/'))

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed left-0 top-0 z-50 h-screen bg-gradient-to-b from-[#0A192F] via-[#0D213F] to-[#081529] text-white transition-all duration-300 flex flex-col select-none border-r border-white/10 shadow-xl',
          collapsed ? 'lg:w-[74px]' : 'lg:w-60',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0',
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0">
          <Link
            to="/dashboard"
            onClick={onCloseMobile}
            className={cn(
              'flex items-center gap-2.5 overflow-hidden',
              collapsed && 'lg:justify-center lg:w-full',
            )}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB]/30 to-[#38BDF8]/20 border border-[#60A5FA]/40 flex items-center justify-center shrink-0 shadow-inner">
              <Brain className="h-5 w-5 text-[#60A5FA]" />
            </div>
            {!collapsed && (
              <span className="font-bold text-[16px] tracking-tight text-white truncate">
                NeuroCare AI
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex rounded-lg p-1.5 text-[#8BA3C7] hover:bg-white/10 hover:text-white transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-[#8BA3C7] hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isItemActive(item.url)
            return (
              <Link
                key={item.url}
                to={item.url}
                onClick={onCloseMobile}
                title={collapsed ? item.title : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_4px_14px_rgba(37,99,235,0.4)]'
                    : 'text-[#A9BDD9] hover:bg-white/8 hover:text-white',
                  collapsed && 'lg:justify-center lg:px-2',
                )}
              >
                <item.icon className="h-[17px] w-[17px] shrink-0" />
                {!collapsed && <span className="truncate">{item.title}</span>}
              </Link>
            )
          })}

          <div className="my-4 border-t border-white/10" />

          {SECONDARY_ITEMS.map((item) => {
            const active = isItemActive(item.url)
            return (
              <Link
                key={item.url}
                to={item.url}
                onClick={onCloseMobile}
                title={collapsed ? item.title : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_4px_14px_rgba(37,99,235,0.4)]'
                    : 'text-[#A9BDD9] hover:bg-white/8 hover:text-white',
                  collapsed && 'lg:justify-center lg:px-2',
                )}
              >
                <item.icon className="h-[17px] w-[17px] shrink-0" />
                {!collapsed && <span className="truncate">{item.title}</span>}
              </Link>
            )
          })}
        </nav>

        {/* Bottom Auth Action */}
        {user && (
          <div className="mt-auto border-t border-white/10 p-3 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await logout()
                navigate('/dashboard', { replace: true })
              }}
              title={collapsed ? 'Logout' : undefined}
              className={cn(
                'w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#A9BDD9] hover:bg-white/8 hover:text-white transition-colors',
                collapsed && 'lg:justify-center lg:px-2',
              )}
            >
              <LogOut className="h-[17px] w-[17px] shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
          </div>
        )}
      </aside>
    </>
  )
}
