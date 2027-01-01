import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, downloadAuthorizedFile, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { GradCamResult, MriScan } from '@/types'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { Loader2, Eye, RotateCw, Download, ZoomIn, ZoomOut, Sparkles } from 'lucide-react'

export function GradCam() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [scans, setScans] = useState<MriScan[]>([])
  const [selectedScanId, setSelectedScanId] = useState<string>(id || '')
  const [gradCam, setGradCam] = useState<GradCamResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [regenerating, setRegenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [blendOpacity, setBlendOpacity] = useState(45)
  const [urls, setUrls] = useState<{ original?: string; heatmap?: string; overlay?: string }>({})

  useEffect(() => {
    api
      .listScans()
      .then((list) => {
        setScans(list)
        if (!id && list.length > 0) {
          setSelectedScanId(list[0].id)
        }
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message || 'Could not load MRI scans')
        setLoading(false)
      })
  }, [id])

  useEffect(() => {
    if (!selectedScanId) {
      setGradCam(null)
      return
    }
    setLoading(true)
    setError(null)
    api
      .getGradCam(selectedScanId)
      .then((gc) => {
        setGradCam(gc)
      })
      .catch(() => {
        setGradCam(null)
      })
      .finally(() => setLoading(false))
  }, [selectedScanId])

  useEffect(() => {
    if (!gradCam || !selectedScanId) {
      setUrls({})
      return
    }
    let active = true
    const created: string[] = []
    const kinds: Array<'original' | 'heatmap' | 'overlay'> = ['original', 'heatmap', 'overlay']
    kinds.forEach((k) => {
      const hasFlag = k === 'original' ? gradCam.has_original : k === 'heatmap' ? gradCam.has_heatmap : gradCam.has_overlay
      if (!hasFlag) return
      fetchAuthorizedBlobUrl(`/scans/${selectedScanId}/grad-cam/${k}`)
        .then((u) => {
          if (active) {
            created.push(u)
            setUrls((prev) => ({ ...prev, [k]: u }))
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
  }, [gradCam, selectedScanId])

  const handleRegenerate = async () => {
    if (!selectedScanId) return
    setRegenerating(true)
    setError(null)
    try {
      const res = await api.regenerateGradCam(selectedScanId)
      setGradCam(res)
    } catch (err: any) {
      setError(err.message || 'Could not regenerate Grad-CAM')
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Grad-CAM Explainable AI</h1>
          <p className="text-muted-foreground mt-1">
            Genuine gradient-weighted class activation heatmaps extracted from the trained PyTorch CNN model.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {scans.length > 0 && (
            <Select
              value={selectedScanId}
              onValueChange={(val) => {
                setSelectedScanId(val)
                navigate(`/mri/gradcam/${val}`, { replace: true })
              }}
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Select an MRI scan" />
              </SelectTrigger>
              <SelectContent>
                {scans.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.file_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link to="/mri/analysis">
              <Eye className="w-4 h-4 mr-1.5" /> My MRI Scans
            </Link>
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="flex py-20 justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : scans.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No MRI scans available yet"
          description="Upload an MRI scan first to inspect Grad-CAM model attention heatmaps."
          actionLabel="Upload MRI Scan"
          actionTo="/mri/upload"
        />
      ) : !gradCam || !gradCam.available ? (
        <Card className="border-amber/30 bg-amber-subtle rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-950">
              Grad-CAM Unavailable Without Trained Model
            </CardTitle>
            <CardDescription className="text-amber-900">
              NeuroScan AI never generates decorative or fake heatmaps. Real Grad-CAM requires spatial activations and gradients from a verified trained PyTorch CNN checkpoint.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {urls.original && (
              <div>
                <p className="text-xs font-medium mb-2 text-amber-950">Original Preprocessed MRI Slice:</p>
                <img src={urls.original} alt="Original MRI slice" className="w-56 h-56 object-contain rounded-xl bg-black border border-border" />
              </div>
            )}
            <Button variant="outline" size="sm" onClick={handleRegenerate} disabled={regenerating} className="bg-background">
              <RotateCw className="w-4 h-4 mr-2" /> {regenerating ? 'Checking...' : 'Retry with Model Checkpoint'}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="border-border shadow-subtle rounded-2xl">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Model Attention Breakdown</CardTitle>
                <CardDescription>
                  Predicted class: <strong>{gradCam.predicted_class}</strong> • Target layer:{' '}
                  <code>{gradCam.target_layer}</code> • Model: {gradCam.model_version}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}>
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <Badge variant="outline">{Math.round(zoom * 100)}%</Badge>
                <Button variant="outline" size="sm" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}>
                  <ZoomIn className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-3 gap-6">
                {[
                  { key: 'original' as const, label: 'Original MRI Slice', url: urls.original },
                  { key: 'heatmap' as const, label: 'Grad-CAM Heatmap', url: urls.heatmap },
                  { key: 'overlay' as const, label: 'Composite Overlay', url: urls.overlay },
                ].map((panel) => (
                  <div key={panel.key} className="space-y-2">
                    <p className="text-sm font-medium text-center">{panel.label}</p>
                    <div className="aspect-square bg-black rounded-xl border border-border overflow-hidden flex items-center justify-center">
                      {panel.url ? (
                        <img
                          src={panel.url}
                          alt={panel.label}
                          style={{ transform: `scale(${zoom})`, transition: 'transform 150ms ease-out' }}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">Unavailable</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Interactive Opacity Blender */}
              {urls.original && urls.heatmap && (
                <div className="p-4 rounded-xl bg-muted/40 border border-border grid md:grid-cols-2 gap-6 items-center">
                  <div className="aspect-square max-w-[260px] mx-auto w-full bg-black rounded-xl border border-border overflow-hidden relative">
                    <img src={urls.original} alt="Base MRI" className="w-full h-full object-contain" />
                    <img
                      src={urls.heatmap}
                      alt="Heatmap blend"
                      style={{ opacity: blendOpacity / 100 }}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                    />
                  </div>
                  <div className="space-y-3">
                    <p className="text-sm font-semibold">Interactive Heatmap Opacity Blend</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Slide to inspect how the spatial activation heatmap aligns with anatomical brain structures on your MRI slice.
                    </p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Heatmap Opacity</span>
                        <span>{blendOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={blendOpacity}
                        onChange={(e) => setBlendOpacity(Number(e.target.value))}
                        className="w-full accent-primary"
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground max-w-xl">{gradCam.limitation_note}</p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadAuthorizedFile(`/scans/${selectedScanId}/grad-cam/overlay`, `gradcam_overlay_${selectedScanId.slice(0, 8)}.png`)
                  }
                >
                  <Download className="w-4 h-4 mr-1.5" /> Download Overlay
                </Button>
                <Button variant="outline" size="sm" onClick={handleRegenerate} disabled={regenerating}>
                  <RotateCw className="w-4 h-4 mr-1.5" /> {regenerating ? 'Regenerating...' : 'Regenerate'}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>
      )}

      <ResearchDisclaimer
        compact
        text="Grad-CAM is a visual approximation of neural network gradients. Highlighted regions indicate where the CNN model focused, not clinical proof of pathology."
      />
    </div>
  )
}
