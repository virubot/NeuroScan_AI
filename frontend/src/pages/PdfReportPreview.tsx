import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  FileText,
  Printer,
} from 'lucide-react'
import { api } from '@/lib/api'
import type {
  CognitiveAssessment,
  GeneratedPdfReport,
  MriScan,
  PatientRecord,
  RadiologyReport,
} from '@/types'
import { PREDICTION_STYLE_MAP } from '@/components/neuroscan/PredictionStatus'
import { CircularScoreRing } from '@/components/neuroscan/SemiCircularGauge'
import { cn } from '@/lib/utils'

const RECOMMENDATIONS = [
  'Continue regular aerobic exercise',
  'Maintain a balanced Mediterranean diet',
  'Engage in daily cognitive exercises',
  'Annual neurological checkup recommended',
]

export function PdfReportPreview() {
  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState<string>('')
  const [scans, setScans] = useState<MriScan[]>([])
  const [assessments, setAssessments] = useState<CognitiveAssessment[]>([])
  const [reports, setReports] = useState<RadiologyReport[]>([])
  const [pdfs, setPdfs] = useState<GeneratedPdfReport[]>([])
  const [activeScanId, setActiveScanId] = useState<string | null>(null)
  const [selectedSessionDate, setSelectedSessionDate] = useState<string>('latest')
  const [showCognitiveDetails, setShowCognitiveDetails] = useState(false)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listPatients().then(setPatients).catch(() => {})
  }, [])

  const loadData = useCallback(async (patientId?: string) => {
    setLoading(true)
    setError(null)
    try {
      const pid = patientId || undefined
      const [s, a, r, p] = await Promise.all([
        api.listScans(pid),
        api.listAssessments(undefined, pid),
        api.listReports(pid),
        api.listPdfReports(),
      ])
      setScans(s)
      setAssessments(a)
      setReports(r)
      setPdfs(p)
      setActiveScanId((prev) => (prev && s.some((x) => x.id === prev) ? prev : s[0]?.id ?? null))
    } catch (err: any) {
      setError(err.message || 'Failed to load report data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData(selectedPatientId)
  }, [loadData, selectedPatientId])

  const activeScan = scans.find((s) => s.id === activeScanId) ?? scans[0] ?? null
  const activeStyle =
    activeScan?.prediction?.predicted_class
      ? (PREDICTION_STYLE_MAP as Record<string, { text: string }>)[
          activeScan.prediction.predicted_class
        ] ?? PREDICTION_STYLE_MAP.Normal
      : PREDICTION_STYLE_MAP.Normal

  const completedAssessments = assessments.filter((a) => a.status === 'completed' && a.score_record)
  const sessionDates = Array.from(
    new Set(completedAssessments.map((a) => a.administered_date).filter(Boolean)),
  ).sort((a, b) => b.localeCompare(a))

  const activeSessionDate =
    selectedSessionDate === 'all'
      ? null
      : selectedSessionDate === 'latest'
        ? sessionDates[0] ?? null
        : sessionDates.includes(selectedSessionDate)
          ? selectedSessionDate
          : sessionDates[0] ?? null

  const sessionAssessments = activeSessionDate
    ? completedAssessments.filter((a) => a.administered_date === activeSessionDate)
    : completedAssessments

  const overallCognitiveScore =
    sessionAssessments.length > 0
      ? Math.round(
          sessionAssessments.reduce((sum, a) => sum + a.score_record!.percentage, 0) /
            sessionAssessments.length,
        )
      : 0

  const cognitiveStats = sessionAssessments.reduce(
    (acc, a) => {
      const resp = a.responses?.[0]
      const val =
        resp?.response_value && typeof resp.response_value === 'object'
          ? (resp.response_value as Record<string, unknown>)
          : null
      const correct =
        typeof val?.correct_answers === 'number'
          ? val.correct_answers
          : resp?.item_score ?? a.score_record?.total_score ?? 0
      const total =
        typeof val?.total_questions === 'number'
          ? val.total_questions
          : resp?.max_item_score ?? a.score_record?.max_score ?? 0
      const duration = typeof val?.duration_seconds === 'number' ? val.duration_seconds : 0
      acc.correct += correct
      acc.total += total
      acc.durationSeconds += duration
      return acc
    },
    { correct: 0, total: 0, durationSeconds: 0 },
  )

  const formatDuration = (secs: number) => {
    if (!secs) return '—'
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return m > 0 ? `${m}m ${s}s` : `${s}s`
  }

  const inferDomain = (a: CognitiveAssessment) => {
    const resp = a.responses?.[0]
    const val =
      resp?.response_value && typeof resp.response_value === 'object'
        ? (resp.response_value as Record<string, unknown>)
        : null
    if (typeof val?.domain === 'string' && val.domain) return val.domain
    const notesDomain = a.notes?.match(/\(([^)]+)\)/)?.[1]
    if (notesDomain) return notesDomain
    const label = (resp?.item_label || a.notes || a.assessment_type).toLowerCase()
    if (label.includes('memory') || label.includes('word') || label.includes('sequence')) return 'Memory'
    if (label.includes('attention') || label.includes('reaction')) return 'Attention'
    if (label.includes('clock') || label.includes('pattern')) return 'Clock Drawing'
    return a.assessment_type
  }

  const domainBreakdown = Object.values(
    sessionAssessments.reduce<
      Record<
        string,
        {
          domain: string
          tests: { id: string; name: string; percentage: number; correct: number; total: number; durationSeconds: number }[]
          avgPercentage: number
          totalCorrect: number
          totalQuestions: number
          totalDuration: number
        }
      >
    >((acc, a) => {
      const domain = inferDomain(a)
      const resp = a.responses?.[0]
      const val =
        resp?.response_value && typeof resp.response_value === 'object'
          ? (resp.response_value as Record<string, unknown>)
          : null
      const correct =
        typeof val?.correct_answers === 'number'
          ? val.correct_answers
          : resp?.item_score ?? a.score_record?.total_score ?? 0
      const total =
        typeof val?.total_questions === 'number'
          ? val.total_questions
          : resp?.max_item_score ?? a.score_record?.max_score ?? 0
      const duration = typeof val?.duration_seconds === 'number' ? val.duration_seconds : 0
      const name = resp?.item_label || a.notes?.split(' (')[0] || a.assessment_type
      if (!acc[domain]) {
        acc[domain] = {
          domain,
          tests: [],
          avgPercentage: 0,
          totalCorrect: 0,
          totalQuestions: 0,
          totalDuration: 0,
        }
      }
      acc[domain].tests.push({
        id: a.id,
        name,
        percentage: Math.round(a.score_record!.percentage),
        correct: Math.round(correct * 10) / 10,
        total: Math.round(total * 10) / 10,
        durationSeconds: duration,
      })
      acc[domain].totalCorrect += correct
      acc[domain].totalQuestions += total
      acc[domain].totalDuration += duration
      acc[domain].avgPercentage = Math.round(
        acc[domain].tests.reduce((s, t) => s + t.percentage, 0) / acc[domain].tests.length,
      )
      return acc
    }, {}),
  )

  const cognitivePerformanceLabel =
    sessionAssessments.length === 0
      ? 'No completed tests'
      : overallCognitiveScore >= 80
        ? 'Normal Performance'
        : overallCognitiveScore >= 60
          ? 'Monitor Closely'
          : 'Needs Clinical Review'

  const latestPrediction = activeScan?.prediction
  const predictionLabel = latestPrediction?.predicted_class ?? 'No scan'
  const predictionConfidence = latestPrediction?.confidence ?? 0

  const overallHealth = activeScan
    ? Math.round((predictionConfidence * 100 + overallCognitiveScore + 85) / 3)
    : 0

  const handleGeneratePdf = async () => {
    setGenerating(true)
    setError(null)
    try {
      const selectedPatient = patients.find((p) => p.id === selectedPatientId)
      const created = await api.generatePdfReport({
        title: selectedPatient
          ? `NeuroScan Summary — ${selectedPatient.first_name} ${selectedPatient.last_name}`
          : `NeuroScan Summary — ${new Date().toLocaleDateString()}`,
        patient_id: selectedPatientId || undefined,
        scan_ids: activeScan ? [activeScan.id] : [],
        report_ids: reports.map((r) => r.id),
        assessment_ids: sessionAssessments.map((a) => a.id),
      })
      setPdfs((prev) => [created, ...prev])
      await api.downloadPdfReport(created.id, created.file_name)
    } catch (err: any) {
      setError(err.message || 'Failed to generate PDF report')
    } finally {
      setGenerating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex py-24 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2463B9] border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Comprehensive Analysis Report
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Combine MRI analysis, cognitive assessment &amp; report analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            aria-label="Select patient for report"
            className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-3 text-xs font-medium text-[#1E293B] shadow-subtle"
          >
            <option value="">All Patients</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.first_name} {p.last_name} (ID: {p.patient_id})
              </option>
            ))}
          </select>
          <select
            value={selectedSessionDate}
            onChange={(e) => setSelectedSessionDate(e.target.value)}
            aria-label="Select cognitive session"
            className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-3 text-xs font-medium text-[#1E293B] shadow-subtle"
          >
            <option value="latest">Latest Session{sessionDates[0] ? ` (${sessionDates[0]})` : ''}</option>
            <option value="all">All Sessions ({completedAssessments.length})</option>
            {sessionDates.map((d) => (
              <option key={d} value={d}>
                Session: {d}
              </option>
            ))}
          </select>
          {scans.length > 0 ? (
            <select
              value={activeScanId ?? ''}
              onChange={(e) => setActiveScanId(e.target.value || null)}
              aria-label="Select scan for report"
              className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-3 text-xs font-medium text-[#1E293B] shadow-subtle"
            >
              {scans.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.file_name} ({new Date(s.created_at).toLocaleDateString()})
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-[#64748B]">No scans uploaded</span>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={handleGeneratePdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#1E293B] shadow-subtle disabled:opacity-50"
          >
            {generating ? (
              <>
                <Printer className="h-3.5 w-3.5 animate-spin" /> Generating...
              </>
            ) : (
              <>
                <Printer className="h-3.5 w-3.5" />
                Generate &amp; Download PDF
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Top 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4 flex items-center gap-3.5">
          <CircularScoreRing score={overallHealth} size={68} strokeWidth={7} />
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Overall Health</p>
            <p className="text-base font-bold text-[#10B981]">
              {overallHealth >= 80 ? 'Good' : 'Review'}
            </p>
            <p className="text-[11px] text-[#64748B]">
              Keep up the good work!
            </p>
          </div>
        </div>

        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center shrink-0">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">MRI Prediction</p>
            <p className={cn('text-base font-bold', activeStyle.text)}>
              {predictionLabel}
            </p>
            <p className="text-[11px] text-[#64748B]">
              Confidence: {predictionConfidence.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Cognitive Score</p>
            <p className="text-base font-bold text-[#0F172A]">
              {overallCognitiveScore} <span className="text-xs font-medium text-[#64748B]">/100</span>
            </p>
            <p className="text-[11px] text-[#64748B]">{cognitivePerformanceLabel}</p>
          </div>
        </div>

        <div className="glass-card p-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">MRI Report Analysis</p>
            <p className="text-base font-bold text-[#10B981]">
              {reports.length > 0 ? reports.find((r) => r.status === 'completed')?.findings.length ?? 0 : 0} findings
            </p>
            <p className="text-[11px] text-[#64748B]">Reports: {reports.length}</p>
          </div>
        </div>
      </section>

      {/* Bottom 4 Detailed Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: MRI Analysis Result */}
        <div className="glass-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">MRI Analysis Result</h2>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className={cn('text-xl font-bold', activeStyle.text)}>{predictionLabel}</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Confidence: {predictionConfidence.toFixed(1)}%
                </p>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Brain className="h-6 w-6" />
              </div>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {activeScan?.prediction?.status_note ?? 'No MRI scan analysis available yet.'}
            </p>
          </div>
          <Link
            to="/prediction-results"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#2563EB] transition-colors"
          >
            View Details <ChevronDown className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Card 2: Cognitive Assessment Result */}
        <div className="glass-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">Cognitive Assessment</h2>
              <span className="text-sm font-bold text-[#0F172A]">
                {overallCognitiveScore} <span className="text-xs text-[#64748B]">/100</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2ECF7] p-2.5 text-center">
              <div>
                <p className="text-[10px] text-[#64748B]">Tests</p>
                <p className="text-xs font-bold text-[#0F172A]">{sessionAssessments.length}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#64748B]">Correct</p>
                <p className="text-xs font-bold text-[#0F172A]">
                  {Math.round(cognitiveStats.correct * 10) / 10}/{Math.round(cognitiveStats.total * 10) / 10}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#64748B]">Time</p>
                <p className="text-xs font-bold text-[#0F172A]">
                  {formatDuration(cognitiveStats.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {domainBreakdown.map((d) => (
                <div key={d.domain} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#475569] font-medium">{d.domain}</span>
                    <span className="font-semibold text-[#0F172A]">{d.avgPercentage}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E2ECF7] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399]"
                      style={{ width: `${d.avgPercentage}%` }}
                    />
                  </div>
                </div>
              ))}
              {domainBreakdown.length === 0 && (
                <p className="text-xs text-[#64748B] text-center py-2">
                  No completed assessments for this patient/session.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCognitiveDetails((v) => !v)}
              disabled={domainBreakdown.length === 0}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] disabled:opacity-50 px-3 py-2 text-xs font-semibold text-[#2563EB] transition-colors"
            >
              {showCognitiveDetails ? 'Hide Breakdown' : 'Domain Breakdown'}{' '}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showCognitiveDetails && 'rotate-180')} />
            </button>
            <Link
              to="/assessment"
              className="inline-flex items-center justify-center rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#475569] transition-colors"
            >
              Test
            </Link>
          </div>
        </div>

        {/* Card 3: MRI Report Analysis */}
        <div className="glass-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">MRI Report Analysis</h2>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-lg font-bold text-[#10B981]">
                  {reports.find((r) => r.status === 'completed') ? 'Analyzed' : 'Pending'}
                </p>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  {reports.length > 0 ? `${reports.length} report(s) uploaded` : 'No reports yet'}
                </p>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center shrink-0">
                <FileText className="h-6 w-6" />
              </div>
            </div>
          </div>
          <Link
            to="/report-analysis"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#2563EB] transition-colors"
          >
            View Details <ChevronDown className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Card 4: Recommendations */}
        <div className="glass-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Recommendations</h2>
            <ul className="space-y-2.5">
              {RECOMMENDATIONS.map((rec) => (
                <li key={rec} className="flex items-start gap-2 text-xs text-[#334155]">
                  <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            disabled={generating || scans.length === 0}
            onClick={handleGeneratePdf}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs font-semibold py-2.5 px-4 shadow-sm transition-all disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
        </div>
      </section>

      {showCognitiveDetails && domainBreakdown.length > 0 && (
        <section className="glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Cognitive Domain Breakdown {activeSessionDate ? `— Session ${activeSessionDate}` : '— All Sessions'}
              </h2>
              <p className="text-xs text-[#64748B]">
                Overall: {overallCognitiveScore}/100 · {sessionAssessments.length} completed test(s) ·{' '}
                {Math.round(cognitiveStats.correct * 10) / 10}/{Math.round(cognitiveStats.total * 10) / 10} correct ·{' '}
                Time: {formatDuration(cognitiveStats.durationSeconds)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {domainBreakdown.map((d) => (
              <div key={d.domain} className="rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">{d.domain}</span>
                  <span className="text-xs font-bold text-[#2563EB]">{d.avgPercentage}/100</span>
                </div>
                <div className="space-y-1.5">
                  {d.tests.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-[11px] text-[#475569] bg-white rounded-lg px-2.5 py-1.5 border border-[#E2ECF7]">
                      <span className="font-medium truncate mr-2">{t.name}</span>
                      <span className="shrink-0 font-semibold text-[#0F172A]">
                        {t.percentage}% · {t.correct}/{t.total} · {formatDuration(t.durationSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Generated PDF Reports History */}
      {pdfs.length > 0 && (
        <section className="rounded-2xl bg-[#F8FAFC] border border-[#E2ECF7] p-5">
          <h2 className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-4">
            Generated PDF Reports
          </h2>
          <div className="space-y-2">
            {pdfs.map((pdf) => (
              <div
                key={pdf.id}
                className="flex items-center justify-between p-3 rounded-lg border border-[#E2ECF7] bg-white text-xs"
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#2563EB] shrink-0" />
                  <div>
                    <p className="font-medium text-[#1E293B]">{pdf.title}</p>
                    <p className="text-[10px] text-[#64748B]">{pdf.file_name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => api.downloadPdfReport(pdf.id)}
                  className="rounded-lg border border-[#E2ECF7] bg-white hover:bg-[#EFF6FF] p-1.5 text-[#2563EB] hover:text-[#1D4ED8]"
                  title="Download PDF"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
