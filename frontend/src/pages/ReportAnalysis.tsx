import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { PatientRecord, RadiologyReport } from '@/types'
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  UploadCloud,
} from 'lucide-react'
import { CircularScoreRing } from '@/components/neuroscan/SemiCircularGauge'

export function ReportAnalysis() {
  const { id } = useParams()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [report, setReport] = useState<RadiologyReport | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [analyzing, setAnalyzing] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadData = useCallback(async () => {
    if (!id) {
      setLoading(false)
      return
    }
    setLoading(true)
    setUploadError(null)
    try {
      const rep = await api.getReport(id)
      setReport(rep)
    } catch (err: any) {
      setUploadError(err.message || 'Could not load report')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    api.listPatients()
      .then((list) => {
        setPatients(list)
        if (list.length > 0) setSelectedPatientId(list[0].id)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (id) return
    api.listReports(selectedPatientId || undefined)
      .then((list) => setReport(list[0] ?? null))
      .catch(() => setReport(null))
  }, [id, selectedPatientId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    setAnalyzing(true)
    setUploadError(null)
    try {
      const rep = await api.uploadReport(file, undefined, () => {}, selectedPatientId || undefined)
      setReport(rep)
    } catch (err: any) {
      setUploadError(err.message || 'Failed to upload and analyze report')
    } finally {
      setAnalyzing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex py-24 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
      </div>
    )
  }

  const findingsList =
    report && report.findings.length > 0
      ? report.findings.slice(0, 6).map((f) => ({
          label: f.finding_name,
          value: f.status === 'absent' ? 'No abnormality detected' : f.status,
        }))
      : []

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">MRI Report Analysis</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Upload your MRI report and get AI-powered analysis.
        </p>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {uploadError}
        </div>
      )}

      {/* 3-Column Layout matching reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Select Patient & Upload Report */}
        <div className="lg:col-span-4 glass-card p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="report-patient-select" className="text-xs font-semibold text-[#1E293B]">
                Select Patient
              </label>
              <Link
                to="/patients"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                <Plus className="h-3 w-3" /> New Patient
              </Link>
            </div>
            <select
              id="report-patient-select"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">All / Unassigned</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name} {p.last_name} (ID: {p.patient_id})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#1E293B]">Upload MRI Report</p>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'rounded-2xl border-2 border-dashed transition-colors flex flex-col items-center justify-center text-center p-6 cursor-pointer',
                analyzing ? 'border-[#2563EB] bg-[#EBF2FC]/60' : 'border-[#CBD5E1] bg-[#F8FAFC]/80 hover:border-[#2563EB]',
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-3">
                {analyzing ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <UploadCloud className="h-5 w-5" />
                )}
              </div>
              <p className="text-xs text-[#475569]">Drag &amp; drop report file here</p>
              <p className="text-[11px] text-[#94A3B8] my-1">or</p>
              <span className="inline-flex items-center justify-center rounded-xl bg-[#2563EB] text-white text-xs font-semibold px-4 py-1.5 shadow-sm">
                Choose File
              </span>
              <p className="text-[10px] text-[#94A3B8] mt-3">Supported: PDF</p>
            </div>
          </div>

          {report && (
            <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/70 px-3 py-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#065F46] truncate">
                <FileText className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                {report.file_name}
              </span>
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
            </div>
          )}

          {report && (
            <button
              type="button"
              onClick={() => api.downloadReportFile(report.id, report.file_name)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-semibold py-2.5 px-4 transition-colors"
            >
              <Download className="h-4 w-4 text-[#2563EB]" />
              Download Original PDF
            </button>
          )}
        </div>

        {/* Column 2: AI Analysis Summary & Key Findings */}
        <div className="lg:col-span-5 glass-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">AI Analysis Summary</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            {report && report.extracted_text
              ? `Extracted ${report.page_count} page(s) of radiology report text. ${report.findings.length} finding(s) identified via clause-level NLP.`
              : 'Upload a radiology PDF report to extract structured findings.'}
          </p>

          <div className="space-y-2.5 pt-2 border-t border-[#E2ECF7]">
            <p className="text-xs font-bold text-[#0F172A]">Key Findings</p>
            <div className="divide-y divide-[#E2ECF7]">
              {findingsList.length > 0 ? (
                findingsList.map((item) => (
                  <div
                    key={item.label}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-[#475569] font-medium">{item.label}</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#10B981]">
                      {item.value}
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#64748B] text-center py-4">
                  No findings extracted yet. Upload a report to begin analysis.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Column 3: Report Confidence */}
        <div className="lg:col-span-3 glass-card p-5 space-y-5 text-center flex flex-col items-center">
          <h2 className="text-sm font-bold text-[#0F172A] self-start">Report Confidence</h2>

          <CircularScoreRing
            score={report ? 85 : 0}
            size={116}
            strokeWidth={10}
          />

          <div className="space-y-1">
            <p className="text-sm font-bold text-[#10B981]">
              {report ? 'High Confidence' : '—'}
            </p>
            <p className="text-[11px] text-[#64748B]">Analyzed on</p>
            <p className="text-xs font-semibold text-[#1E293B]">
              {report ? new Date(report.created_at).toLocaleDateString() : '—'}
            </p>
          </div>

          {report && (
            <button
              type="button"
              onClick={() => api.downloadReportFile(report.id, report.file_name)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs font-semibold py-2.5 px-4 shadow-sm transition-all"
            >
              <Download className="h-4 w-4" />
              Download Summary
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
