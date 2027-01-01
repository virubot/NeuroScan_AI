import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart2,
  CalendarPlus,
  Eye,
  FileSearch,
  FileText,
  FolderClock,
  Stethoscope,
} from 'lucide-react'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import type { DashboardSummary } from '@/types'

export function Dashboard() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const quickActions = [
    {
      title: 'Upload MRI Scan',
      subtitle: 'Upload and analyze new MRI scan',
      icon: CalendarPlus,
      route: '/mri/analysis',
    },
    {
      title: 'Take Cognitive Test',
      subtitle: 'Complete cognitive assessment',
      icon: Stethoscope,
      route: '/assessment',
    },
    {
      title: 'MRI Report Analysis',
      subtitle: 'Upload report and get AI analysis summary',
      icon: FileSearch,
      route: '/report-analysis',
    },
    {
      title: 'View Reports',
      subtitle: 'View your analysis reports',
      icon: BarChart2,
      route: '/reports',
    },
    {
      title: 'Patient History',
      subtitle: 'View past records and trends',
      icon: FolderClock,
      route: '/history',
    },
  ]

  // Only call protected dashboard API when authenticated
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setSummary(null)
      setError(null)
      return
    }
    setError(null)
    api.getDashboardSummary()
      .then(setSummary)
      .catch((err: any) => setError(err.message || 'Could not load dashboard'))
  }, [authLoading, user])

  useEffect(() => {
    const scanId = summary?.latest_scan?.has_preview ? summary.latest_scan.id : null
    if (!scanId) {
      setPreviewUrl(null)
      return
    }
    let active = true
    let objectUrl: string | null = null
    fetchAuthorizedBlobUrl(`/scans/${scanId}/preview`)
      .then((url) => {
        if (active) {
          objectUrl = url
          setPreviewUrl(url)
        } else {
          URL.revokeObjectURL(url)
        }
      })
      .catch(() => {
        if (active) setPreviewUrl(null)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [summary?.latest_scan?.id, summary?.latest_scan?.has_preview])

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2463B9] border-t-transparent" />
      </div>
    )
  }

  if (error && !summary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-sm text-red-700 mb-3">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl border border-[#E2ECF7] bg-white px-4 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#F8FAFC]"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Open Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#F4F8FF] via-[#F7FAFF] to-[#EAF3FF] px-6 sm:px-10 py-5 sm:py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-lg text-center md:text-left relative z-10">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}
            <h1 className="text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight">
              Welcome Back, {user?.full_name ?? 'John'} <span aria-hidden="true">👋</span>
            </h1>
            <p className="text-base text-[#475569] leading-relaxed">
              Let&apos;s monitor your brain health and cognitive wellness today.
            </p>
            <div className="pt-1">
              <Link
                to="/mri/analysis"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#0B6EFE] hover:bg-[#025CE0] text-white text-sm font-semibold px-6 py-2.5 shadow-[0_8px_22px_rgba(11,110,254,0.32)] transition-all"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Static 3D Blue Brain Illustration */}
          <div className="relative w-full max-w-[640px] aspect-[540/475] lg:w-[640px] lg:h-[560px] flex items-center justify-center select-none pointer-events-none shrink-0">
            <div
              className="absolute bottom-2 left-0 right-12 h-36 opacity-65"
              style={{
                backgroundImage: 'radial-gradient(#93C5FD 1.6px, transparent 1.6px)',
                backgroundSize: '14px 14px',
              }}
            />
            <div className="absolute inset-4 rounded-full bg-[#3B82F6]/20 blur-3xl" />
            <img
              src="/brain-hero.png"
              alt="3D Blue Human Brain Illustration"
              className="relative w-full h-full object-contain scale-105 drop-shadow-[0_16px_32px_rgba(37,99,235,0.24)]"
            />
          </div>
        </div>
      </section>

      {/* Dashboard stats (real backend data) */}
      {summary && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-4 flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center shrink-0">
              <FolderClock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">MRI Scans</p>
              <p className="text-base font-bold text-[#0F172A]">{summary.total_mri_scans}</p>
              <p className="text-[11px] text-[#64748B]">{summary.total_mri_analyses_completed} analyzed</p>
            </div>
          </div>
          <div className="glass-card p-4 flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">Reports Uploaded</p>
              <p className="text-base font-bold text-[#0F172A]">{summary.total_reports_uploaded}</p>
              <p className="text-[11px] text-[#64748B]">NLP findings extracted</p>
            </div>
          </div>
          <div className="glass-card p-4 flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">Assessments</p>
              <p className="text-base font-bold text-[#0F172A]">{summary.total_assessments_completed}</p>
              <p className="text-[11px] text-[#64748B]">Cognitive records</p>
            </div>
          </div>
          <div className="glass-card p-4 flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#F8FAFC] text-[#718096] flex items-center justify-center shrink-0">
              <BarChart2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">PDF Reports</p>
              <p className="text-base font-bold text-[#0F172A]">{summary.total_pdf_reports}</p>
              <p className="text-[11px] text-[#64748B]">Generated summaries</p>
            </div>
          </div>
        </section>
      )}

      {/* 5 Quick Action Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {quickActions.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => navigate(item.route)}
            className="glass-card glass-card-hover p-4 text-center flex flex-col items-center justify-center gap-2.5 cursor-pointer min-h-[124px]"
          >
            <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#0B6EFE] flex items-center justify-center">
              <item.icon className="h-5 w-5 stroke-[1.9]" />
            </div>
            <div>
              <p className="text-[13px] font-bold text-[#0F172A]">{item.title}</p>
              <p className="text-[11px] text-[#64748B] mt-1 leading-snug">{item.subtitle}</p>
            </div>
          </button>
        ))}
      </section>

      {summary && summary.latest_scan && (
        <section className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">Latest MRI Scan</h2>
            <Link to="/mri/analysis" className="text-[11px] font-semibold text-[#2563EB] hover:underline">
              View all scans
            </Link>
          </div>
          <div className="p-4 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] flex items-center gap-4">
            {summary.latest_scan.has_preview && previewUrl ? (
              <div className="h-16 w-16 rounded-xl bg-black overflow-hidden shrink-0">
                <img
                  src={previewUrl}
                  alt={summary.latest_scan.file_name}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="h-16 w-16 rounded-xl bg-[#070D19] flex items-center justify-center shrink-0">
                <Eye className="h-6 w-6 text-[#475569]" />
              </div>
            )}
            <div className="flex-1">
              <p className="text-xs font-semibold text-[#1E293B] truncate">{summary.latest_scan.file_name}</p>
              <p className="text-[10px] text-[#64748B]">
                {summary.latest_scan.status} &bull; {summary.latest_scan.modality}
              </p>
              {summary.latest_scan.prediction?.predicted_class && (
                <p className="text-xs font-semibold text-[#2563EB]">
                  {summary.latest_scan.prediction.predicted_class}
                </p>
              )}
            </div>
            <Link
              to={`/prediction-results?scan=${summary.latest_scan.id}`}
              className="rounded-lg border border-[#E2ECF7] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#F4F7FB] shrink-0"
            >
              Results
            </Link>
          </div>
        </section>
      )}
    </div>
  )
}
