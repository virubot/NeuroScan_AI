import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Download,
  FlipHorizontal,
  Plus,
  RotateCcw,
  RotateCw,
  Sliders,
} from 'lucide-react'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { MriScan, PatientRecord } from '@/types'
import { useDemoWorkspace } from '@/context/DemoWorkspaceContext'
import { MriDropzone } from '@/components/neuroscan/MriDropzone'
import { PREDICTION_STYLE_MAP } from '@/components/neuroscan/PredictionStatus'
import { SAMPLE_MRI_GALLERY } from '@/data/demoData'
import { cn } from '@/lib/utils'

export function MriAnalysis() {
  const { analyzeSampleImage } = useDemoWorkspace()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [scan, setScan] = useState<MriScan | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [demoImageUrl, setDemoImageUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [viewMode, setViewMode] = useState<'original' | 'heatmap' | '3d'>('original')
  const [zoom, setZoom] = useState(100)
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(105)
  const [rotation, setRotation] = useState(0)
  const [flipX, setFlipX] = useState(false)
  const [slice, setSlice] = useState(85)

  // Prefer the real backend preview; fall back to a demo sample image.
  const imageUrl = previewUrl ?? demoImageUrl
  const totalSlices = scan?.analysis_metadata?.num_slices ?? (demoImageUrl ? 176 : 1)

  const activeStyle =
    (PREDICTION_STYLE_MAP as Record<string, (typeof PREDICTION_STYLE_MAP)['Normal']>)[
      scan?.prediction?.predicted_class ?? 'Normal'
    ] ?? PREDICTION_STYLE_MAP.Normal

  useEffect(() => {
    api.listPatients()
      .then((list) => {
        setPatients(list)
        if (list.length > 0) setSelectedPatientId(list[0].id)
      })
      .catch(() => {})
    api.listScans().catch(() => {})
  }, [])

  useEffect(() => {
    if (!scan?.has_preview) {
      setPreviewUrl(null)
      return
    }
    let active = true
    let objectUrl: string | null = null
    const path = scan.analysis_metadata?.is_volumetric
      ? `/scans/${scan.id}/slices/${Math.max(0, Math.min(slice, (scan.analysis_metadata?.num_slices ?? 1) - 1))}?plane=axial`
      : `/scans/${scan.id}/preview`
    fetchAuthorizedBlobUrl(path)
      .then((url) => {
        if (active) {
          objectUrl = url
          setPreviewUrl(url)
        } else {
          URL.revokeObjectURL(url)
        }
      })
      .catch(() => {})
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [scan, slice])

  const resetViewerControls = () => {
    setZoom(100)
    setBrightness(100)
    setContrast(105)
    setRotation(0)
    setFlipX(false)
    setSlice(85)
  }

  const handleFile = async (file: File) => {
    setLoading(true)
    setError(null)
    setDemoImageUrl(null)
    setPreviewUrl(null)
    setScan(null)
    try {
      const res = await api.uploadScan(file, undefined, () => {}, selectedPatientId || undefined)
      setScan(res)
      if (res.analysis_metadata?.is_volumetric && res.analysis_metadata.num_slices > 1) {
        setSlice(Math.floor(res.analysis_metadata.num_slices / 2))
      } else {
        setSlice(0)
      }
    } catch (err: any) {
      setError(err.message || 'MRI upload failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSample = async (sampleId: string) => {
    setLoading(true)
    setError(null)
    try {
      const demo = await analyzeSampleImage(sampleId)
      setDemoImageUrl(demo.imageUrl)
      setScan(null)
      setPreviewUrl(null)
    } catch {
      // demo sample failures are non-fatal
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadScan = async () => {
    if (!scan) return
    try {
      await api.downloadScanFile(scan.id, scan.file_name)
    } catch (err: any) {
      setError(err.message || 'Download failed')
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">MRI Analysis</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Upload your MRI scans and get AI-powered insights.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 3-Column Layout matching reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Select Patient & Upload MRI Scan */}
        <div className="lg:col-span-4 glass-card p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="mri-patient-select" className="text-xs font-semibold text-[#1E293B]">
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
              id="mri-patient-select"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">Unassigned / Personal</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name} {p.last_name} (ID: {p.patient_id})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#1E293B]">Upload MRI Scan</p>
            <MriDropzone
              compact
              loading={loading}
              selectedFileName={scan?.file_name ?? null}
              onFileSelected={handleFile}
              onClear={() => {
                setScan(null)
                setPreviewUrl(null)
                setDemoImageUrl(null)
                setError(null)
              }}
            />
          </div>

          {scan && (
            <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/70 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#065F46] truncate">
                {scan.file_name}
              </span>
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
            </div>
          )}

          {/* Quick Sample Slices */}
          <div className="space-y-2 pt-1 border-t border-[#E2ECF7]">
            <p className="text-[11px] font-semibold text-[#64748B]">Quick Sample MRI Slices</p>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_MRI_GALLERY.slice(0, 3).map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSample(sample.id)}
                  className="rounded-xl border border-[#E2ECF7] hover:border-[#2563EB] overflow-hidden bg-white transition-all text-left group"
                >
                  <div className="aspect-square bg-[#0B1220] overflow-hidden">
                    <img
                      src={sample.imageUrl}
                      alt={sample.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <p className="px-1.5 py-1 text-[10px] font-medium text-[#334155] truncate">
                    {sample.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Column 2: Interactive MRI Viewer */}
        <div className="lg:col-span-4 glass-card p-5 space-y-4">
          {/* Viewer Mode Tabs */}
          <div className="flex items-center gap-1 border-b border-[#E2ECF7] pb-2.5">
            {(
              [
                ['original', 'Original Scan'],
                ['heatmap', 'Heatmap'],
                ['3d', '3D View'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                  viewMode === key
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#64748B] hover:text-[#1E293B] hover:bg-[#F8FAFC]',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scan Canvas + Side Sliders */}
          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-8 relative aspect-square rounded-2xl bg-[#070D19] border border-[#1E293B] overflow-hidden flex items-center justify-center">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={scan?.file_name ?? 'MRI slice'}
                  className="w-full h-full object-contain transition-all duration-150"
                  style={{
                    transform: `scale(${zoom / 100}) rotate(${rotation}deg) scaleX(${flipX ? -1 : 1})`,
                    filter: `brightness(${brightness}%) contrast(${contrast}%) ${
                      viewMode === 'heatmap' ? 'sepia(0.8) hue-rotate(-30deg) saturate(2.5)' : ''
                    }`,
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <p className="text-xs text-[#64748B]">No scan loaded. Upload an MRI or pick a sample slice.</p>
                </div>
              )}
              {viewMode === '3d' && imageUrl && (
                <div className="absolute bottom-2 left-2 right-2 rounded-lg bg-slate-900/80 px-2.5 py-1 text-[10px] text-sky-300 text-center">
                  Axial Plane &bull; Slice {slice}/{totalSlices}
                </div>
              )}
            </div>

            {/* Adjustment Sliders */}
            <div className="col-span-4 space-y-2.5">
              <div>
                <div className="flex justify-between text-[10px] text-[#64748B] mb-0.5">
                  <span>Zoom</span>
                  <span>{zoom}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={160}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#2563EB] h-1.5"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-[#64748B] mb-0.5">
                  <span>Brightness</span>
                  <span>{brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-[#2563EB] h-1.5"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-[#64748B] mb-0.5">
                  <span>Contrast</span>
                  <span>{contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={160}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[#2563EB] h-1.5"
                />
              </div>
              <div className="pt-1 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r - 90) % 360)}
                  title="Rotate Left"
                  className="p-1.5 rounded-lg border border-[#E2ECF7] hover:bg-[#F2F6FC] text-[#475569]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Rotate Right"
                  className="p-1.5 rounded-lg border border-[#E2ECF7] hover:bg-[#F2F6FC] text-[#475569]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFlipX((f) => !f)}
                  title="Flip Horizontal"
                  className="p-1.5 rounded-lg border border-[#E2ECF7] hover:bg-[#F2F6FC] text-[#475569]"
                >
                  <FlipHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Slice Scrubber & Reset */}
          <div className="pt-2 border-t border-[#E2ECF7] flex items-center justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#475569] mb-1">
                <span>
                  Slice: {slice} / {totalSlices}
                </span>
                <Sliders className="h-3 w-3 text-[#64748B]" />
              </div>
              <input
                type="range"
                min={1}
                max={totalSlices}
                value={slice}
                onChange={(e) => setSlice(Number(e.target.value))}
                className="w-full accent-[#2563EB] h-1.5"
              />
            </div>
            <button
              type="button"
              onClick={resetViewerControls}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E293B] shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Column 3: AI Prediction Result */}
        <div className="lg:col-span-4 glass-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">AI Prediction Result</h2>

          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2ECF7] p-4 space-y-2">
            <p className={cn('text-2xl font-bold tracking-tight', activeStyle.text)}>
              {scan?.prediction?.predicted_class ?? (demoImageUrl ? 'Demo Sample' : '—')}
            </p>
            {scan?.prediction?.confidence != null ? (
              <p className="text-sm font-semibold text-[#1E293B]">
                Confidence: {(scan.prediction.confidence * 100).toFixed(1)}%
              </p>
            ) : demoImageUrl ? (
              <p className="text-sm font-semibold text-[#1E293B]">Confidence: demo preview</p>
            ) : null}
            <p className="text-xs text-[#64748B] leading-relaxed">
              {scan?.prediction?.status_note ??
                (demoImageUrl ? 'Local browser preview (demo). Upload a scan for a backend analysis.' :
                  'Upload an MRI scan to see the AI prediction.')}
            </p>
          </div>

          <div className="text-xs text-[#64748B] space-y-0.5">
            <p className="font-medium text-[#475569]">Predicted On</p>
            <p>
              {scan ? `${new Date(scan.created_at).toLocaleDateString()} &bull; ${scan.status}` : '—'}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            {scan ? (
              <>
                <Link
                  to={`/prediction-results?scan=${scan.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs font-semibold py-2.5 px-4 shadow-sm transition-all"
                >
                  <CheckCircle2 className="h-4 w-4" /> View Detailed Report
                </Link>
                <button
                  type="button"
                  onClick={handleDownloadScan}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-semibold py-2.5 px-4 transition-colors"
                >
                  <Download className="h-4 w-4 text-[#2563EB]" />
                  Download Scan File
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => downloadDemoReportPlaceholder()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-semibold py-2.5 px-4 transition-colors"
                disabled={!demoImageUrl}
              >
                <Download className="h-4 w-4 text-[#2563EB]" />
                Download Scan Report
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function downloadDemoReportPlaceholder() {
  // No-op kept for UI parity when no real scan is uploaded yet.
  return undefined
}
