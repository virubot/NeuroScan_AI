import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSearch,
  Plus,
  Search,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { CognitiveAssessment, MriScan, PatientRecord, RadiologyReport } from '@/types'
import { PredictionStatusLabel } from '@/components/neuroscan/PredictionStatus'

const PAGE_SIZE = 5

type HistoryRecord = {
  id: string
  date: string
  isoDate: string
  recordType: 'MRI Analysis' | 'Cognitive Test' | 'MRI Report'
  testName: string
  prediction: string
  confidence: number
  statusLabel: string
  scanId?: string | null
}

export function PatientHistory() {
  const navigate = useNavigate()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState<string>('')
  const [localSearch, setLocalSearch] = useState('')
  const [filterType, setFilterType] = useState<'ALL' | 'MRI Analysis' | 'Cognitive Test' | 'MRI Report'>('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [scans, setScans] = useState<MriScan[]>([])
  const [assessments, setAssessments] = useState<CognitiveAssessment[]>([])
  const [reports, setReports] = useState<RadiologyReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadHistory = async (patientId?: string) => {
    setLoading(true)
    setError(null)
    try {
      const pid = patientId || undefined
      const [s, a, r] = await Promise.all([
        api.listScans(pid),
        api.listAssessments(undefined, pid),
        api.listReports(pid),
      ])
      setScans(s)
      setAssessments(a)
      setReports(r)
    } catch (err: any) {
      setError(err.message || 'Could not load history')
    } finally {
      setLoading(false)
    }
  }

  // Load once on mount; re-run when filters are purely local (no server round-trip needed).
  const records = useMemo<HistoryRecord[]>(() => {
    const items: HistoryRecord[] = []
    for (const s of scans) {
      items.push({
        id: s.id,
        date: s.scan_date ? new Date(s.scan_date).toLocaleDateString() : new Date(s.created_at).toLocaleDateString(),
        isoDate: s.created_at,
        recordType: 'MRI Analysis',
        testName: `Brain MRI Scan — ${s.file_name}`,
        prediction: s.prediction?.predicted_class ?? 'No prediction',
        confidence: s.prediction?.confidence ?? 0,
        statusLabel: s.status === 'completed' ? 'Completed' : s.status.charAt(0).toUpperCase() + s.status.slice(1),
        scanId: s.id,
      })
    }
    for (const a of assessments) {
      items.push({
        id: a.id,
        date: new Date(a.administered_date).toLocaleDateString(),
        isoDate: a.created_at,
        recordType: 'Cognitive Test',
        testName: a.responses?.[0]?.item_label || a.notes?.split(' (')[0] || `${a.assessment_type} Assessment`,
        prediction: a.score_record
          ? `${a.score_record.total_score}/${a.score_record.max_score}`
          : 'In progress',
        confidence: a.score_record ? a.score_record.percentage : 0,
        statusLabel: a.status === 'completed' ? 'Completed' : 'In Progress',
        scanId: null,
      })
    }
    for (const r of reports) {
      items.push({
        id: r.id,
        date: new Date(r.created_at).toLocaleDateString(),
        isoDate: r.created_at,
        recordType: 'MRI Report',
        testName: `Radiology Report — ${r.file_name}`,
        prediction: r.status === 'completed' ? `${r.findings.length} finding(s)` : r.status,
        confidence: 0,
        statusLabel: r.status === 'completed' ? 'Completed' : r.status.charAt(0).toUpperCase() + r.status.slice(1),
        scanId: r.scan_id ?? null,
      })
    }
    return items.sort((a, b) => (b.isoDate > a.isoDate ? 1 : b.isoDate < a.isoDate ? -1 : 0))
  }, [scans, assessments, reports])

  const combinedQuery = localSearch.trim().toLowerCase()

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      const matchesType = filterType === 'ALL' || rec.recordType === filterType
      const matchesQuery =
        !combinedQuery ||
        rec.date.toLowerCase().includes(combinedQuery) ||
        rec.prediction.toLowerCase().includes(combinedQuery) ||
        rec.id.toLowerCase().includes(combinedQuery) ||
        rec.testName.toLowerCase().includes(combinedQuery)
      const matchesFrom = !fromDate || rec.isoDate >= fromDate
      const matchesTo = !toDate || rec.isoDate <= toDate
      return matchesType && matchesQuery && matchesFrom && matchesTo
    })
  }, [records, filterType, combinedQuery, fromDate, toDate])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const pageItems = filtered.slice(startIndex, startIndex + PAGE_SIZE)

  useEffect(() => {
    api.listPatients().then(setPatients).catch(() => {})
  }, [])

  useEffect(() => {
    loadHistory(selectedPatientId)
  }, [selectedPatientId])

  const handleDownloadScan = async (scanId: string) => {
    try {
      const scan = scans.find((s) => s.id === scanId)
      if (!scan) return
      await api.downloadScanFile(scan.id, scan.file_name)
    } catch (err: any) {
      setError(err.message || 'Download failed')
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Patient History</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Track your brain health and test history.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Select Patient Card */}
        <aside className="lg:col-span-3 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F172A]">Select Patient</span>
            <Link
              to="/patients"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              <Plus className="h-3 w-3" /> New Patient
            </Link>
          </div>
          <select
            value={selectedPatientId}
            onChange={(e) => {
              setSelectedPatientId(e.target.value)
              setPage(1)
            }}
            aria-label="Select patient"
            className="w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
          >
            <option value="">All Patients</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.first_name} {p.last_name} (ID: {p.patient_id})
              </option>
            ))}
          </select>

          <div className="pt-3 border-t border-[#E2ECF7] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Total Records</span>
              <span className="font-bold text-[#0F172A]">{records.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Last Activity</span>
              <span className="font-semibold text-[#1E293B]">{records[0]?.date ?? '—'}</span>
            </div>
          </div>
        </aside>

        {/* Right: History Table Card */}
        <section className="lg:col-span-9 glass-card overflow-hidden">
          {/* Toolbar */}
          <div className="p-4 border-b border-[#E2ECF7] flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search records..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] text-xs text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value as typeof filterType)
                setPage(1)
              }}
              aria-label="Filter by type"
              className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-3 text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">All Types</option>
              <option value="MRI Analysis">MRI Analysis</option>
              <option value="Cognitive Test">Cognitive Test</option>
              <option value="MRI Report">MRI Report</option>
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              aria-label="From Date"
              className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-2.5 text-xs text-[#475569] focus:outline-none focus:border-[#2563EB]"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              aria-label="To Date"
              className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-2.5 text-xs text-[#475569] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {/* Data Table */}
          {loading ? (
            <div className="py-16 px-4 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2463B9] border-t-transparent mx-auto mb-3" />
              <p className="text-sm text-[#64748B]">Loading records...</p>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <FileSearch className="h-10 w-10 text-[#94A3B8] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#1E293B]">No matching records</p>
              <p className="text-xs text-[#64748B] mt-1">
                Try clearing your search or date filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2ECF7] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Test / Report</th>
                    <th className="py-3 px-4">Result</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2ECF7] text-xs">
                  {pageItems.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#F8FAFD]/80 transition-colors">
                      <td className="py-3 px-4 text-[#1E293B] whitespace-nowrap font-medium">
                        {rec.date}
                      </td>
                      <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                        {rec.recordType}
                      </td>
                      <td className="py-3 px-4 text-[#1E293B] whitespace-nowrap font-medium">
                        {rec.testName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PredictionStatusLabel prediction={rec.prediction as any} className="text-xs" />
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                        {rec.confidence.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                          {rec.statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {rec.recordType === 'MRI Analysis' && rec.scanId && (
                            <button
                              type="button"
                              onClick={() => navigate(`/prediction-results?scan=${rec.scanId}`)}
                              title="View Details"
                              className="rounded-lg border border-[#E2ECF7] bg-white hover:bg-[#EFF6FF] p-1.5 text-[#475569] hover:text-[#2563EB] transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {rec.recordType === 'MRI Analysis' && rec.scanId && (
                            <button
                              type="button"
                              onClick={() => handleDownloadScan(rec.scanId!)}
                              title="Download Scan"
                              className="rounded-lg border border-[#E2ECF7] bg-white hover:bg-[#EFF6FF] p-1.5 text-[#475569] hover:text-[#2563EB] transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#64748B]">
            <span>
              Showing {filtered.length === 0 ? 0 : startIndex + 1} to{' '}
              {Math.min(startIndex + PAGE_SIZE, filtered.length)} of {filtered.length} results
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 w-7 rounded-lg border border-[#E2ECF7] bg-white flex items-center justify-center disabled:opacity-40 hover:bg-[#F8FAFC]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`h-7 min-w-[28px] px-2 rounded-lg text-xs font-semibold transition-colors ${
                    p === safePage
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#E2ECF7] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 w-7 rounded-lg border border-[#E2ECF7] bg-white flex items-center justify-center disabled:opacity-40 hover:bg-[#F8FAFC]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
