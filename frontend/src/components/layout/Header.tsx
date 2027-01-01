import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Calendar, ChevronDown, Menu, Search, X } from 'lucide-react'
import { PredictionStatusLabel } from '@/components/neuroscan/PredictionStatus'
import { NAV_ITEMS } from '@/components/layout/Sidebar'
import { useDemoWorkspace } from '@/context/DemoWorkspaceContext'
import { useAuth } from '@/context/AuthContext'

interface HeaderProps {
  onMenu: () => void
}

const DATE_OPTIONS = Array.from({ length: 4 }, (_, i) => {
  const d = new Date(Date.now() - i * 86400000)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d)
})

export function Header({ onMenu }: HeaderProps) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const {
    scans,
    searchQuery,
    setSearchQuery,
    setActiveScanById,
    notifications,
    unreadCount,
    markAllNotificationsRead,
  } = useDemoWorkspace()

  const [searchFocused, setSearchFocused] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState(DATE_OPTIONS[0])

  const matchingScans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return scans
      .filter(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          s.prediction.toLowerCase().includes(q) ||
          s.date.toLowerCase().includes(q) ||
          s.fileName.toLowerCase().includes(q) ||
          s.patientId.toLowerCase().includes(q),
      )
      .slice(0, 4)
  }, [scans, searchQuery])

  const matchingPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return NAV_ITEMS.filter((item) => item.title.toLowerCase().includes(q)).slice(0, 3)
  }, [searchQuery])

  const showDropdown = searchFocused && searchQuery.trim().length > 0

  const handleLogout = async () => {
    await logout()
    navigate('/dashboard', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 bg-[#F2F6FC]/85 backdrop-blur-md border-b border-[#E2ECF7]">
      <div className="flex items-center justify-between h-16 px-4 sm:px-6 xl:px-8 gap-3">
        {/* Left: Mobile Menu + Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
          <button
            type="button"
            onClick={onMenu}
            className="lg:hidden rounded-xl p-2 text-[#1E293B] bg-white/80 border border-[#E2ECF7] hover:bg-white transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scans, tests, or reports..."
              className="w-full h-9 pl-10 pr-8 rounded-full bg-white/90 border border-[#E2ECF7] text-xs sm:text-sm text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 transition-all shadow-subtle"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1E293B]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {showDropdown && (
              <div className="absolute left-0 right-0 top-11 rounded-2xl bg-white border border-[#E2ECF7] shadow-medium p-2 z-50">
                {matchingPages.length === 0 && matchingScans.length === 0 ? (
                  <p className="px-3 py-4 text-xs text-[#64748B] text-center">
                    No matching records for &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  <div className="space-y-2">
                    {matchingPages.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Pages
                        </p>
                        {matchingPages.map((p) => (
                          <button
                            key={p.url}
                            type="button"
                            onMouseDown={() => {
                              navigate(p.url)
                              setSearchFocused(false)
                            }}
                            className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#1E293B] hover:bg-[#F2F6FC]"
                          >
                            <p.icon className="h-4 w-4 text-[#2563EB]" />
                            <span>{p.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {matchingScans.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Scan Records
                        </p>
                        {matchingScans.map((scan) => (
                          <button
                            key={scan.id}
                            type="button"
                            onMouseDown={() => {
                              setActiveScanById(scan.id)
                              navigate('/prediction-results')
                              setSearchFocused(false)
                            }}
                            className="w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-[#F2F6FC]"
                          >
                            <div>
                              <p className="text-xs font-semibold text-[#1E293B]">{scan.id.slice(0, 8)}...</p>
                              <p className="text-[11px] text-[#64748B]">{new Date(scan.date).toLocaleDateString()}</p>
                            </div>
                            <PredictionStatusLabel
                              prediction={scan.prediction}
                              className="text-xs"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Date Selector, User info, Bell, User Avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Date Selector Pill */}
          <div className="hidden md:flex items-center gap-1.5 rounded-full bg-white/90 border border-[#E2ECF7] px-3 py-1.5 text-xs font-medium text-[#1E293B] shadow-subtle">
            <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Select date"
              className="bg-transparent text-xs font-medium text-[#1E293B] focus:outline-none cursor-pointer pr-1"
            >
              {DATE_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <ChevronDown className="h-3 w-3 text-[#64748B] -ml-1 pointer-events-none" />
          </div>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative h-9 w-9 rounded-full bg-white/90 border border-[#E2ECF7] flex items-center justify-center text-[#1E293B] hover:bg-white transition-colors shadow-subtle"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 w-80 rounded-2xl bg-white border border-[#E2ECF7] shadow-elevated p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2ECF7]">
                  <span className="text-xs font-semibold text-[#1E293B]">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[#E2ECF7] mt-1">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate(n.route)
                      }}
                      className="w-full text-left py-2.5 px-2 hover:bg-[#F2F6FC] rounded-xl transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1E293B]">{n.title}</span>
                        <span className="text-[10px] text-[#64748B]">{n.time}</span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-snug">{n.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* User Avatar Circle */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <p className="text-[#1E293B] font-medium">{user?.full_name ?? 'Guest'}</p>
              <p className="text-[#64748B]">{user?.email ?? ''}</p>
            </div>
            <button
              type="button"
              onClick={user ? handleLogout : () => navigate('/patients')}
              className="h-9 w-9 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shadow-sm hover:opacity-95 transition-opacity shrink-0"
              title={user ? 'Sign out' : 'Profile'}
            >
              {user?.full_name?.charAt(0) ?? 'G'}
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
