import { Link, useSearchParams } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { CheckCircle2, Layers, Award, Activity, Target, Sparkles, Flame, FileText, RefreshCw } from 'lucide-react'
import { useDemoWorkspace } from '@/context/DemoWorkspaceContext'
import { DEMO_MODEL_PERFORMANCE } from '@/data/demoData'
import { SemiCircularGauge } from '@/components/neuroscan/SemiCircularGauge'
import { PREDICTION_STYLE_MAP } from '@/components/neuroscan/PredictionStatus'
import { DemoBadge } from '@/components/neuroscan/DemoBadge'
import { cn } from '@/lib/utils'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { MriScan, GradCamResult } from '@/types'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { Button } from '@/components/ui/button'

const METRIC_ICONS = {
  accuracy: Award,
  precision: Target,
  recall: Activity,
  f1: Layers,
}

const PROBABILITY_ROWS = [
  { key: 'Normal', aliases: ['Non-demented', 'Normal'], color: '#10B981', dot: 'bg-[#10B981]' },
  { key: 'Mild Dementia', aliases: ['Very mild dementia', 'Mild Dementia'], color: '#2563EB', dot: 'bg-[#2563EB]' },
  { key: 'Moderate Dementia', aliases: ['Mild dementia', 'Moderate Dementia'], color: '#F59E0B', dot: 'bg-[#F59E0B]' },
  { key: 'Severe Dementia', aliases: ['Moderate dementia', 'Severe Dementia'], color: '#7C3AED', dot: 'bg-[#7C3AED]' },
]

const ALZHEIMERS_STAGES = [
  {
    stage: 'Stage 1',
    key: 'Normal',
    title: 'Normal (No Impairment)',
    description: 'No significant cortical atrophy or cognitive decline detected.',
  },
  {
    stage: 'Stage 2',
    key: 'Mild Dementia',
    title: 'Mild Dementia (Early Stage)',
    description: 'Early memory lapses and mild hippocampal volume changes.',
  },
  {
    stage: 'Stage 3',
    key: 'Moderate Dementia',
    title: 'Moderate Dementia (Middle Stage)',
    description: 'Noticeable memory and language difficulty requiring daily support.',
  },
  {
    stage: 'Stage 4',
    key: 'Severe Dementia',
    title: 'Severe Dementia (Late Stage)',
    description: 'Advanced cortical atrophy with full-time care requirements.',
  },
]

export function PredictionResults() {
  const { activeScan: demoScan } = useDemoWorkspace()
  const [searchParams] = useSearchParams()
  const scanId = searchParams.get('scan')

  const [scan, setScan] = useState<MriScan | null>(null)
  const [gradcam, setGradcam] = useState<GradCamResult | null>(null)
  const [gcamUrls, setGcamUrls] = useState<{ original?: string; heatmap?: string; overlay?: string }>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab] = useState<'probabilities' | 'gradcam' | 'combined'>('probabilities')

  useEffect(() => {
    if (scanId) {
      loadScan(scanId)
    } else {
      setScan(null)
      setLoading(false)
    }
  }, [scanId])

  const loadScan = async (id: string) => {
    setLoading(true)
    setError(null)
    try {
      const scanData = await api.getScan(id)
      setScan(scanData)
      if (scanData.gradcam?.available) {
        const gcam = await api.getGradCam(id)
        setGradcam(gcam)
      }
    } catch (err: any) {
      setError(err.message || 'Could not load scan')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!gradcam || !scan) {
      setGcamUrls({})
      return
    }
    let active = true
    const created: string[] = []
    const kinds: Array<'original' | 'heatmap' | 'overlay'> = ['original', 'heatmap', 'overlay']
    kinds.forEach((k) => {
      const hasFlag = k === 'original' ? gradcam.has_original : k === 'heatmap' ? gradcam.has_heatmap : gradcam.has_overlay
      if (!hasFlag) return
      fetchAuthorizedBlobUrl(`/scans/${scan.id}/grad-cam/${k}`)
        .then((u) => {
          if (active) {
            created.push(u)
            setGcamUrls((prev) => ({ ...prev, [k]: u }))
          } else {
            URL.revokeObjectURL(u)
          }
        })
        .catch(() => {})
    })
    return () => {
      active = false
      created.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [gradcam, scan])

  const activeScan = scan || demoScan

  const demoPrediction = 'prediction' in (activeScan ?? {}) && typeof (activeScan as any).prediction === 'string'
    ? (activeScan as any).prediction
    : null

  const activeStyle = PREDICTION_STYLE_MAP[
    (demoPrediction ?? scan?.prediction?.predicted_class ?? 'Normal') as keyof typeof PREDICTION_STYLE_MAP
  ] ?? PREDICTION_STYLE_MAP.Normal

  const getProbabilities = () => {
    if (scan?.prediction?.class_probabilities) {
      return scan.prediction.class_probabilities
    }
    if ('probabilities' in (activeScan ?? {})) {
      return (activeScan as any).probabilities || {}
    }
    return {}
  }

  if (loading && !demoScan) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2463B9] border-t-transparent" />
      </div>
    )
  }

  if (!activeScan && !scan) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">Prediction Results</h1>
            <p className="text-sm text-[#718096] mt-0.5">Select a scan from Patient Details or MRI Analysis to view results.</p>
          </div>
          <DemoBadge />
        </div>
        <ResearchDisclaimer compact />
      </div>
    )
  }

  const probabilities = getProbabilities()
  const prediction = scan?.prediction?.predicted_class ?? demoPrediction ?? 'Normal'
  const confidenceVal = scan?.prediction?.confidence != null
    ? (scan.prediction.confidence * 100).toFixed(1)
    : ('confidence' in (activeScan ?? {}) && typeof (activeScan as any).confidence === 'number'
      ? (activeScan as any).confidence.toFixed(1)
      : '0')

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">Prediction Results</h1>
          <p className="text-sm text-[#718096] mt-0.5">
            {scan ? `AI-powered analysis for scan ${scan.id.slice(0, 8)}...` : 'AI-powered four-class probability breakdown & explainability (Sample Demo Data)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {scan && (
            <Button variant="outline" size="sm" onClick={() => loadScan(scan.id)} disabled={loading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Re-analyze
            </Button>
          )}
          <DemoBadge />
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Main Prediction & Probability Card */}
      <section className="rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Gauge */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-2">
            <SemiCircularGauge
              value={parseFloat(confidenceVal)}
              label={prediction}
              size="lg"
              color={activeStyle.hex}
            />
            <span
              className={cn(
                'mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
                activeStyle.bg,
                activeStyle.text,
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {parseFloat(confidenceVal) >= 85 ? 'High Confidence' : 'Moderate Confidence'}
            </span>
          </div>

          {/* Right Detailed Probabilities */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#26364B]">Detailed Probabilities</h2>
              <span className="text-xs text-[#718096]">Scan ID: {scan?.id?.slice(0, 8) || activeScan?.id?.slice(0, 8) || 'demo'}</span>
            </div>

            <div className="space-y-3.5">
              {PROBABILITY_ROWS.map((row) => {
                const rawVal =
                  row.aliases.map((a) => probabilities[a]).find((v) => typeof v === 'number') ?? 0
                const pctVal = rawVal <= 1 && rawVal > 0 ? rawVal * 100 : rawVal
                const pct = pctVal.toFixed(1)
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="inline-flex items-center gap-2 font-medium text-[#26364B]">
                        <span className={cn('h-2.5 w-2.5 rounded-full', row.dot)} />
                        {row.key}
                      </span>
                      <span className="font-semibold text-[#26364B]">{pct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#EEF2F7] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Summary Banner */}
        <div
          className={cn(
            'rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
            activeStyle.bg,
            activeStyle.border,
          )}
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className={cn('h-5 w-5 shrink-0', activeStyle.text)} />
            <div>
              <p className={cn('text-sm font-semibold', activeStyle.text)}>
                Prediction: {prediction}
              </p>
              <p className="text-xs text-[#4A5B73]">
                {scan ? `Confidence: ${confidenceVal}% — Research output, not a clinical diagnosis.` : `${'notes' in (activeScan ?? {}) ? (activeScan as any).notes || '' : ''} Not a clinical diagnosis.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/reports"
              className="inline-flex items-center justify-center rounded-lg bg-white border border-[#E1E7EF] px-3.5 py-1.5 text-xs font-semibold text-[#26364B] hover:bg-[#F4F7FB] shrink-0"
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" /> Full Report
            </Link>
            {scan && (
              <Link
                to={`/mri/gradcam?scan=${scan.id}`}
                className="inline-flex items-center justify-center rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] px-3.5 py-1.5 text-xs font-semibold text-[#E68A1E] shrink-0"
              >
                <Flame className="h-3.5 w-3.5 mr-1.5" /> Grad-CAM
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Model Performance Metric Cards (Sample Benchmark) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#26364B]">
            Model Performance (Sample Benchmark)
          </h2>
          <span className="text-xs text-[#718096]">Illustrative placeholder metrics</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEMO_MODEL_PERFORMANCE.map((metric) => {
            const Icon = METRIC_ICONS[metric.key as keyof typeof METRIC_ICONS]
            return (
              <div
                key={metric.key}
                className="rounded-xl bg-white border border-[#E1E7EF] p-4 shadow-subtle flex items-center gap-3.5"
              >
                <div className="h-10 w-10 rounded-xl bg-[#EBF2FC] text-[#2463B9] flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-[#718096]">{metric.label}</p>
                  <p className="text-xl font-bold text-[#26364B]">{metric.value}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Tab Content */}
      <section className="rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle">
        {activeTab === 'probabilities' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#2563EB]" />
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Current Alzheimer&apos;s Stage Indicator
                </h2>
              </div>
              <span className={cn('rounded-full border px-3 py-1 text-xs font-semibold', activeStyle.bg, activeStyle.border, activeStyle.text)}>
                Current Stage: {prediction}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ALZHEIMERS_STAGES.map((item) => {
                const isCurrent =
                  prediction.toLowerCase() === item.key.toLowerCase() ||
                  (item.key === 'Normal' && prediction.toLowerCase().includes('non'))
                return (
                  <div
                    key={item.stage}
                    className={cn(
                      'rounded-2xl border p-4 space-y-1.5 transition-all',
                      isCurrent
                        ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20 shadow-sm'
                        : 'border-[#E2ECF7] bg-[#F8FAFC] opacity-75',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                        {item.stage}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#2563EB] text-white px-2 py-0.5 text-[10px] font-semibold">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#0F172A]">{item.title}</p>
                    <p className="text-[11px] text-[#64748B] leading-snug">{item.description}</p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {activeTab === 'gradcam' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Flame className="h-5 w-5 text-[#E68A1E]" />
              <h2 className="text-base font-semibold text-[#26364B]">
                Grad-CAM Regional Attention Heatmap
              </h2>
            </div>
            {(gradcam?.available || demoScan) ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative rounded-xl bg-[#0B1220] p-4 flex items-center justify-center min-h-[220px] border border-[#1E293B] overflow-hidden">
                  <p className="text-xs text-[#718096] text-center">Original MRI Slice</p>
                  {gradcam?.has_original && gcamUrls.original && (
                    <img
                      src={gcamUrls.original}
                      alt="Original MRI"
                      className="max-h-[190px] w-auto object-contain"
                    />
                  )}
                  {demoScan && (
                    <img
                      src={demoScan.imageUrl}
                      alt={demoScan.fileName}
                      className="max-h-[190px] w-auto object-contain"
                    />
                  )}
                </div>
                <div className="relative rounded-xl bg-[#0B1220] p-4 flex items-center justify-center min-h-[220px] border border-[#1E293B] overflow-hidden">
                  <p className="text-xs text-[#718096] text-center">Heatmap</p>
                  {gradcam?.has_heatmap && gcamUrls.heatmap && (
                    <img
                      src={gcamUrls.heatmap}
                      alt="Grad-CAM Heatmap"
                      className="max-h-[190px] w-auto object-contain"
                    />
                  )}
                  {demoScan && (
                    <div className="relative">
                      <img
                        src={demoScan.imageUrl}
                        alt={demoScan.fileName}
                        className="max-h-[190px] w-auto object-contain"
                      />
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 48%, rgba(239, 68, 68, 0.4) 0%, rgba(245, 158, 11, 0.22) 26%, rgba(21, 155, 131, 0.14) 50%, transparent 74%)',
                        }}
                      />
                    </div>
                  )}
                </div>
                <div className="relative rounded-xl bg-[#0B1220] p-4 flex items-center justify-center min-h-[220px] border border-[#1E293B] overflow-hidden">
                  <p className="text-xs text-[#718096] text-center">Overlay</p>
                  {gradcam?.has_overlay && gcamUrls.overlay && (
                    <img
                      src={gcamUrls.overlay}
                      alt="Grad-CAM Overlay"
                      className="max-h-[190px] w-auto object-contain"
                    />
                  )}
                  {demoScan && (
                    <div className="relative">
                      <img
                        src={demoScan.imageUrl}
                        alt={demoScan.fileName}
                        className="max-h-[190px] w-auto object-contain"
                      />
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 48%, rgba(239, 68, 68, 0.4) 0%, rgba(245, 158, 11, 0.22) 26%, rgba(21, 155, 131, 0.14) 50%, transparent 74%)',
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFD] flex flex-col items-center justify-center p-8 text-center min-h-[300px]">
                <div className="h-16 w-16 rounded-2xl bg-[#EBF2FC] text-[#2463B9] flex items-center justify-center mb-3">
                  <Flame className="h-8 w-8 opacity-75" />
                </div>
                <p className="text-sm font-medium text-[#26364B]">Grad-CAM not available</p>
                <p className="text-xs text-[#718096] mt-1 max-w-xs">
                  Grad-CAM requires a trained CNN checkpoint. Train or upload a model to enable explainability.
                </p>
              </div>
            )}
            <ResearchDisclaimer compact text="Grad-CAM visualizations highlight regions that influenced the model's prediction. They are research tools and not diagnostic evidence." />
          </div>
        )}

        {activeTab === 'combined' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="h-5 w-5 text-[#7C3AED]" />
              <h2 className="text-base font-semibold text-[#26364B]">
                Combined Analysis: MRI Scan + Radiology Report
              </h2>
            </div>
            <div className="rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] p-6">
              <p className="text-sm text-[#4A5B73] mb-4">
                This feature allows you to correlate CNN-based MRI classification with NLP-extracted findings
                from radiology reports. Select a scan and an associated report to view combined insights.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#718096]">Select MRI Scan</label>
                  <select className="w-full h-9 rounded-lg border border-[#E1E7EF] bg-white px-3 text-xs font-medium text-[#26364B] focus:outline-none focus:border-[#2463B9]">
                    <option value="">Choose a scan...</option>
                    {scan && <option value={scan.id}>{scan.file_name} ({scan.id.slice(0, 8)}...)</option>}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[#718096]">Select Radiology Report</label>
                  <select className="w-full h-9 rounded-lg border border-[#E1E7EF] bg-white px-3 text-xs font-medium text-[#26364B] focus:outline-none focus:border-[#2463B9]">
                    <option value="">Choose a report...</option>
                  </select>
                </div>
              </div>
              <button className="mt-4 w-full rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#2563EB] transition-colors">
                Run Combined Analysis
              </button>
              <p className="text-xs text-[#718096] mt-2 text-center">
                Combined multimodal analysis requires a validated multimodal model. Currently showing separate
                MRI classification and NLP findings as independent research outputs.
              </p>
            </div>
            <ResearchDisclaimer compact text="MRI classification, NLP findings, and cognitive scores remain separate findings. No combined multimodal prediction without a validated multimodal model." />
          </div>
        )}
      </section>

      <ResearchDisclaimer compact />
    </div>
  )
}
