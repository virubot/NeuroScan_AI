import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Box,
  Layers,
  Flame,
  Move,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  Grid2X2,
} from 'lucide-react'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { MriScan, PatientRecord } from '@/types'
import { cn } from '@/lib/utils'

type Plane = 'axial' | 'coronal' | 'sagittal'

export function MriViewer() {
  const [searchParams] = useSearchParams()
  const initialScanId = searchParams.get('scanId')

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState<string>('')
  const [scans, setScans] = useState<MriScan[]>([])
  const [selectedScanId, setSelectedScanId] = useState<string>(initialScanId ?? '')

  const [viewMode, setViewMode] = useState<'3d' | 'slice' | 'mpr'>('3d')
  const [plane, setPlane] = useState<Plane>('axial')
  const [overlayTab, setOverlayTab] = useState<'original' | 'heatmap'>('original')

  // Interactive 3D & Pan/Zoom state
  const [rotX, setRotX] = useState(12)
  const [rotY, setRotY] = useState(-15)
  const [rotation, setRotation] = useState(0)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [interactionTool, setInteractionTool] = useState<'rotate' | 'pan'>('rotate')
  const draggingRef = useRef<{ x: number; y: number } | null>(null)

  const [planeCounts, setPlaneCounts] = useState<Record<Plane, number>>({
    axial: 1,
    coronal: 1,
    sagittal: 1,
  })
  const [isVolumetric, setIsVolumetric] = useState(false)
  const [sliceIndices, setSliceIndices] = useState<Record<Plane, number>>({
    axial: 0,
    coronal: 0,
    sagittal: 0,
  })

  const [scan, setScan] = useState<MriScan | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [mprUrls, setMprUrls] = useState<Partial<Record<Plane, string>>>({})
  const [gcamUrls, setGcamUrls] = useState<{ original?: string; heatmap?: string; overlay?: string }>({})
  const [loading, setLoading] = useState(true)
  const [sliceLoading, setSliceLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listPatients().then(setPatients).catch(() => {})
  }, [])

  const loadScan = useCallback(async (id: string) => {
    setLoading(true)
    setError(null)
    setGcamUrls({})
    setMprUrls({})
    try {
      const s = await api.getScan(id)
      setScan(s)

      // Fetch volume info for NIfTI / volumetric plane counts
      let counts: Record<Plane, number> = { axial: 1, coronal: 1, sagittal: 1 }
      let volumetric = Boolean(s.analysis_metadata?.is_volumetric)
      try {
        const vol = await api.getScanVolumeInfo(id)
        if (vol?.planes) {
          counts = {
            axial: Math.max(1, vol.planes.axial || 1),
            coronal: Math.max(1, vol.planes.coronal || 1),
            sagittal: Math.max(1, vol.planes.sagittal || 1),
          }
        }
        volumetric = Boolean(vol?.is_volumetric)
      } catch {
        // Non-fatal fallback
      }
      setPlaneCounts(counts)
      setIsVolumetric(volumetric)
      setSliceIndices({
        axial: Math.floor(counts.axial / 2),
        coronal: Math.floor(counts.coronal / 2),
        sagittal: Math.floor(counts.sagittal / 2),
      })

      if (s.has_preview) {
        const url = await fetchAuthorizedBlobUrl(`/scans/${s.id}/preview`)
        setPreviewUrl(url)
      } else {
        setPreviewUrl(null)
      }

      try {
        const gc = await api.getGradCam(id)
        if (gc.available) {
          const kinds: Array<'original' | 'heatmap' | 'overlay'> = ['original', 'heatmap', 'overlay']
          kinds.forEach((k) => {
            const hasFlag = k === 'original' ? gc.has_original : k === 'heatmap' ? gc.has_heatmap : gc.has_overlay
            if (!hasFlag) return
            fetchAuthorizedBlobUrl(`/scans/${id}/grad-cam/${k}`)
              .then((u) => setGcamUrls((prev) => ({ ...prev, [k]: u })))
              .catch(() => {})
          })
        }
      } catch {
        // Grad-CAM unavailable is non-fatal
      }
    } catch (err: any) {
      setError(err.message || 'Could not load scan')
    } finally {
      setLoading(false)
    }
  }, [])

  // Load scans when patient changes
  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .listScans(selectedPatientId || undefined)
      .then((list) => {
        if (!active) return
        setScans(list)
        if (list.length > 0) {
          const targetId =
            selectedScanId && list.some((x) => x.id === selectedScanId) ? selectedScanId : list[0].id
          setSelectedScanId(targetId)
          void loadScan(targetId)
        } else {
          setScan(null)
          setPreviewUrl(null)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load scans')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedPatientId, loadScan])

  // Fetch actual slice image when plane or sliceIndex changes for volumetric scans
  const activeSliceIndex = sliceIndices[plane]
  useEffect(() => {
    if (!scan || !isVolumetric) return
    let active = true
    setSliceLoading(true)
    fetchAuthorizedBlobUrl(`/scans/${scan.id}/slices/${activeSliceIndex}?plane=${plane}`)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u)
          return
        }
        setMprUrls((prev) => ({ ...prev, [plane]: u }))
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSliceLoading(false)
      })
    return () => {
      active = false
    }
  }, [scan, isVolumetric, plane, activeSliceIndex])

  // In MPR mode, also ensure all 3 planes have their current slice loaded
  useEffect(() => {
    if (!scan || !isVolumetric || viewMode !== 'mpr') return
    let active = true
    ;(['axial', 'coronal', 'sagittal'] as Plane[]).forEach((p) => {
      fetchAuthorizedBlobUrl(`/scans/${scan.id}/slices/${sliceIndices[p]}?plane=${p}`)
        .then((u) => {
          if (active) setMprUrls((prev) => ({ ...prev, [p]: u }))
          else URL.revokeObjectURL(u)
        })
        .catch(() => {})
    })
    return () => {
      active = false
    }
  }, [scan, isVolumetric, viewMode, sliceIndices])

  const imageUrl = isVolumetric ? mprUrls[plane] ?? previewUrl : previewUrl
  const totalSlices = planeCounts[plane] ?? 1
  const sliceIndex = sliceIndices[plane] ?? 0

  const handleReset = () => {
    setOverlayTab('original')
    setRotX(12)
    setRotY(-15)
    setRotation(0)
    setPan({ x: 0, y: 0 })
    setZoom(1)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    const dx = e.clientX - draggingRef.current.x
    const dy = e.clientY - draggingRef.current.y
    draggingRef.current = { x: e.clientX, y: e.clientY }
    if (interactionTool === 'pan' || e.shiftKey) {
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }))
    } else {
      setRotY((prev) => prev + dx * 0.6)
      setRotX((prev) => Math.max(-75, Math.min(75, prev - dy * 0.6)))
    }
  }

  const handlePointerUp = () => {
    draggingRef.current = null
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    setZoom((z) => Math.max(0.5, Math.min(3, +(z - e.deltaY * 0.001).toFixed(2))))
  }

  const gradCamImage = overlayTab === 'heatmap' ? gcamUrls.heatmap : gcamUrls.original

  if (loading) {
    return (
      <div className="flex py-24 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#2463B9] border-t-transparent" />
      </div>
    )
  }

  if (error) {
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

  if (!scan) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <p className="text-sm text-[#64748B]">No MRI scans available. Upload a scan first.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">3D Brain Viewer</h1>
          <p className="text-sm text-[#718096] mt-0.5">
            Explore brain structure, axial/coronal/sagittal planes, and attention overlays
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            aria-label="Filter by patient"
            className="h-9 rounded-xl border border-[#E1E7EF] bg-white px-3 text-xs font-medium text-[#14243D]"
          >
            <option value="">All Patients</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.first_name} {p.last_name} ({p.patient_id})
              </option>
            ))}
          </select>
          {scans.length > 0 && (
            <select
              value={selectedScanId}
              onChange={(e) => {
                setSelectedScanId(e.target.value)
                void loadScan(e.target.value)
              }}
              aria-label="Select MRI scan"
              className="h-9 rounded-xl border border-[#E1E7EF] bg-white px-3 text-xs font-medium text-[#14243D] max-w-[220px]"
            >
              {scans.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.file_name} ({s.scan_date})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Main Viewer Card */}
      <section className="rounded-2xl bg-white border border-[#E1E7EF] p-5 sm:p-6 shadow-subtle">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Large Brain Visualization Area */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            {/* Top Visualization Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-[#F4F7FB] p-1 border border-[#E1E7EF]">
                <button
                  type="button"
                  onClick={() => setOverlayTab('original')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                    overlayTab === 'original'
                      ? 'bg-[#2463B9] text-white'
                      : 'text-[#718096] hover:text-[#26364B] hover:bg-[#F8FAFC]',
                  )}
                >
                  <Eye className="h-3.5 w-3.5" /> Original Scan
                </button>
                <button
                  type="button"
                  onClick={() => setOverlayTab('heatmap')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                    overlayTab === 'heatmap'
                      ? 'bg-[#2463B9] text-white'
                      : 'text-[#718096] hover:text-[#26364B] hover:bg-[#F8FAFC]',
                  )}
                  disabled={!gcamUrls.heatmap}
                >
                  <Flame className="h-3.5 w-3.5" /> Heatmap
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setInteractionTool((t) => (t === 'rotate' ? 'pan' : 'rotate'))}
                  className={cn(
                    'h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1',
                    interactionTool === 'pan'
                      ? 'border-[#2463B9] bg-[#EFF6FF] text-[#2463B9]'
                      : 'border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] text-[#26364B]',
                  )}
                  title="Toggle Pan / Rotate"
                >
                  <Move className="h-3.5 w-3.5" /> {interactionTool === 'pan' ? 'Pan' : 'Rotate'}
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
                  className="h-8 w-8 rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] flex items-center justify-center text-[#26364B]"
                  title="Zoom Out"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-[#26364B] w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))}
                  className="h-8 w-8 rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] flex items-center justify-center text-[#26364B]"
                  title="Zoom In"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Dark Medical Viewport */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onWheel={handleWheel}
              className={cn(
                'relative flex-1 min-h-[340px] sm:min-h-[420px] rounded-2xl bg-[#070D19] border border-[#1E293B] overflow-hidden flex items-center justify-center p-6 select-none',
                interactionTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-move',
              )}
            >
              {viewMode === 'mpr' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full h-full items-center">
                  {(['axial', 'coronal', 'sagittal'] as Plane[]).map((p) => {
                    const url = isVolumetric ? mprUrls[p] ?? previewUrl : previewUrl
                    return (
                      <div key={p} className="flex flex-col items-center gap-2 bg-[#0F172A] rounded-xl p-2.5 border border-[#1E293B]">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                          {p} ({sliceIndices[p] + 1}/{planeCounts[p]})
                        </span>
                        {url ? (
                          <img
                            src={url}
                            alt={`${scan.file_name} ${p}`}
                            draggable={false}
                            className="max-h-[220px] w-auto object-contain rounded-lg"
                          />
                        ) : (
                          <div className="h-[180px] flex items-center justify-center text-xs text-slate-500">
                            Loading {p}...
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : imageUrl ? (
                <>
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) perspective(900px) rotateX(${
                        viewMode === '3d' ? rotX : 0
                      }deg) rotateY(${viewMode === '3d' ? rotY + rotation : 0}deg)`,
                    }}
                    className="relative transition-transform duration-75 flex items-center justify-center"
                  >
                    <img
                      src={imageUrl}
                      alt={scan.file_name}
                      draggable={false}
                      className="max-h-[320px] w-auto object-contain rounded-lg select-none"
                    />

                    {overlayTab === 'heatmap' && gradCamImage && (
                      <img
                        src={gradCamImage}
                        alt="Grad-CAM Overlay"
                        draggable={false}
                        className="absolute inset-0 h-full w-full object-contain rounded-lg pointer-events-none opacity-65 mix-blend-screen"
                      />
                    )}
                  </div>

                  {/* Viewport HUD Labels */}
                  <div className="absolute left-4 top-4 flex items-center gap-2 pointer-events-none">
                    <span className="rounded-md bg-white/10 backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium text-[#93C5FD] capitalize">
                      {viewMode === '3d'
                        ? `3D Interactive (${Math.round(rotX)}°, ${Math.round(rotY + rotation)}°)`
                        : `${plane} Slice ${sliceIndex + 1}/${totalSlices}`}
                    </span>
                    {sliceLoading && (
                      <span className="rounded-md bg-white/10 px-2 py-1 text-[11px] text-slate-300">
                        Loading slice...
                      </span>
                    )}
                    {overlayTab === 'heatmap' && gradCamImage && (
                      <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                        Grad-CAM Overlay
                      </span>
                    )}
                  </div>

                  <div className="absolute left-4 bottom-4 text-[11px] text-slate-400 pointer-events-none">
                    Drag to {interactionTool === 'pan' ? 'pan' : 'rotate'} {'\u2022'} Shift+Drag to pan {'\u2022'} Scroll to zoom
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <p className="text-xs text-[#64748B]">No preview image available for this scan.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right: View Options Panel */}
          <div className="lg:col-span-4 rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-5">
              <h2 className="text-base font-semibold text-[#26364B]">View Options</h2>

              {/* Toggle Rows */}
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-white border border-[#E1E7EF] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#26364B]">
                    <Box className="h-4 w-4 text-[#2463B9]" />
                    3D View
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={viewMode === '3d'}
                    onClick={() => setViewMode('3d')}
                    className={cn(
                      'w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center',
                      viewMode === '3d' ? 'bg-[#2463B9] justify-end' : 'bg-[#CBD5E1] justify-start',
                    )}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white border border-[#E1E7EF] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#26364B]">
                    <Layers className="h-4 w-4 text-[#2463B9]" />
                    Slice View
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={viewMode === 'slice'}
                    onClick={() => setViewMode('slice')}
                    className={cn(
                      'w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center',
                      viewMode === 'slice' ? 'bg-[#2463B9] justify-end' : 'bg-[#CBD5E1] justify-start',
                    )}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white border border-[#E1E7EF] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#26364B]">
                    <Grid2X2 className="h-4 w-4 text-[#2463B9]" />
                    3-Plane MPR
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={viewMode === 'mpr'}
                    onClick={() => setViewMode('mpr')}
                    className={cn(
                      'w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center',
                      viewMode === 'mpr' ? 'bg-[#2463B9] justify-end' : 'bg-[#CBD5E1] justify-start',
                    )}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white border border-[#E1E7EF] px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[#26364B]">
                    <Flame className="h-4 w-4 text-[#E68A1E]" />
                    Heatmap
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={overlayTab === 'heatmap'}
                    onClick={() => setOverlayTab((prev) => (prev === 'heatmap' ? 'original' : 'heatmap'))}
                    disabled={!gcamUrls.heatmap}
                    className={cn(
                      'w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center',
                      overlayTab === 'heatmap'
                        ? 'bg-[#2463B9] justify-end'
                        : 'bg-[#CBD5E1] justify-start',
                    )}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              </div>

              {/* Rotation Slider */}
              <div className="rounded-xl bg-white border border-[#E1E7EF] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#26364B]">Rotation</span>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r >= 45 ? -45 : r + 15))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2463B9] hover:underline"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> {rotation}&deg;
                  </button>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  value={rotation}
                  onChange={(e) => {
                    setViewMode('3d')
                    setRotation(Number(e.target.value))
                  }}
                  aria-label="3D Rotation"
                  className="w-full accent-[#2463B9]"
                />
              </div>

              {/* Plane & Slice Depth Slider */}
              <div className="rounded-xl bg-white border border-[#E1E7EF] p-3.5 space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['axial', 'coronal', 'sagittal'] as Plane[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlane(p)}
                      className={cn(
                        'rounded-lg py-1.5 text-[11px] font-semibold capitalize transition-colors border',
                        plane === p
                          ? 'bg-[#2463B9] text-white border-[#2463B9]'
                          : 'bg-[#F8FAFC] text-[#475569] border-[#E1E7EF] hover:bg-[#EFF6FF]',
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#26364B] capitalize">{plane} Slice</span>
                  <span className="text-xs font-semibold text-[#718096]">
                    {sliceIndex + 1} / {totalSlices}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, totalSlices - 1)}
                  value={sliceIndex}
                  onChange={(e) => {
                    const nextIdx = Number(e.target.value)
                    setSliceIndices((prev) => ({ ...prev, [plane]: nextIdx }))
                  }}
                  aria-label="Slice Depth"
                  className="w-full accent-[#2463B9]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] text-[#26364B] text-xs font-semibold py-2.5 transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              Reset View
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
