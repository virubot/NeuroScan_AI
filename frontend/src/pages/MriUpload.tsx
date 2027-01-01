import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { ModelStatus, MriScan } from '@/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FileUpload } from '@/components/common/FileUpload'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { ProbabilityChart } from '@/components/scans/ProbabilityChart'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Loader2, Upload, Brain, Shield, ShieldAlert, CheckCircle2, Info, Sparkles, Eye, BarChart3 } from 'lucide-react'

export function MriUpload() {
  const [files, setFiles] = useState<File[]>([])
  const [scanDate, setScanDate] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [uploadedScan, setUploadedScan] = useState<MriScan | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [modelStatus, setModelStatus] = useState<ModelStatus | null>(null)

  useEffect(() => {
    api.getModelStatus().then(setModelStatus).catch(() => {})
  }, [])

  useEffect(() => {
    if (!uploadedScan?.has_preview) {
      setPreviewUrl(null)
      return
    }
    let active = true
    let objectUrl: string | null = null
    fetchAuthorizedBlobUrl(`/scans/${uploadedScan.id}/preview`)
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
  }, [uploadedScan])

  const handleFiles = (selected: File[]) => {
    setFiles(selected)
    setError(null)
    setUploadedScan(null)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) {
      setError('Please select a valid MRI file first.')
      return
    }
    setUploading(true)
    setProgress(0)
    setError(null)
    try {
      const res = await api.uploadScan(files[0], scanDate || undefined, setProgress)
      setUploadedScan(res)
      setFiles([])
    } catch (err: any) {
      setError(err.message || 'MRI upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-section-serif text-[hsl(var(--foreground))]">Upload My Brain MRI</h1>
          <p className="text-body text-[hsl(var(--muted-foreground))] mt-2">
            Upload a grayscale MRI slice (.jpg, .jpeg, .png) or volumetric NIfTI scan (.nii, .nii.gz) to your private vault.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/mri/analysis">View All My Scans</Link>
        </Button>
      </div>

      {modelStatus && !modelStatus.inference_available && (
        <Alert className="border-[hsl(var(--diagnostic-muted))] bg-[hsl(var(--diagnostic-subtle))] text-[hsl(var(--diagnostic))] rounded-[10px]">
          <Info className="h-4 w-4 text-[hsl(var(--diagnostic))]" />
          <AlertTitle className="text-[hsl(var(--diagnostic))]">PyTorch CNN Checkpoint Status</AlertTitle>
          <AlertDescription className="text-[hsl(var(--diagnostic))] text-xs sm:text-sm">
            {modelStatus.note} Uploads are still securely validated, preprocessed, and viewable in the Multi-Plane MRI Viewer.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">Upload Brain MRI</CardTitle>
              <CardDescription className="text-caption">
                Validated via magic-byte header inspection, minimum resolution check, and grayscale MRI contrast verification. Color photos are rejected.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpload} className="space-y-5">
                <FileUpload
                  acceptedTypes={['jpg', 'jpeg', 'png', 'nii', 'nii.gz']}
                  onFiles={handleFiles}
                  type="mri"
                  maxSizeMB={50}
                  disabled={uploading}
                />

                <div className="space-y-2">
                  <Label htmlFor="scan_date">Scan Date (optional — enables chronological side-by-side comparisons)</Label>
                  <Input
                    id="scan_date"
                    type="date"
                    value={scanDate}
                    onChange={(e) => setScanDate(e.target.value)}
                    disabled={uploading}
                  />
                </div>

                {files.length > 0 && (
                  <div className="p-4 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Brain className="w-6 h-6 text-[hsl(var(--core))] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[hsl(var(--foreground))] truncate">{files[0].name}</p>
                        <p className="text-caption">
                          {(files[0].size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setFiles([])}>
                      Remove
                    </Button>
                  </div>
                )}

                {uploading && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-caption text-[hsl(var(--muted-foreground))]">
                      <span>Uploading, validating &amp; preprocessing...</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full h-2 bg-[hsl(var(--muted))] rounded-full overflow-hidden">
                      <div className="h-full bg-[hsl(var(--core))] transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                )}

                {error && (
                  <Alert variant="destructive" className="rounded-[10px]">
                    <AlertTitle className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4" /> Upload / Validation Error
                    </AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" className="w-full" disabled={uploading || files.length === 0}>
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing MRI...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" /> Upload &amp; Analyze MRI
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
            <CardFooter className="border-t border-[hsl(var(--border))] pt-4 text-caption text-[hsl(var(--muted-foreground))] flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0 text-[hsl(var(--core))]" />
              <span>Stored privately under your account only. Protected by JWT authorization and consent checks.</span>
            </CardFooter>
          </Card>

          {uploadedScan && (
            <Card className="border-[hsl(var(--diagnostic-muted))] bg-[hsl(var(--diagnostic-subtle))] rounded-[10px]">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold text-[hsl(var(--diagnostic))]">
                  <CheckCircle2 className="w-5 h-5 text-[hsl(var(--diagnostic))]" />
                  MRI Saved &amp; Preprocessed: {uploadedScan.file_name}
                </CardTitle>
                <CardDescription className="text-[hsl(var(--diagnostic))]/90">
                  Status: <Badge variant="outline" className="rounded-[8px]">{uploadedScan.status}</Badge> • Modality: {uploadedScan.modality}
                  {uploadedScan.analysis_metadata && ` • ${uploadedScan.analysis_metadata.image_width}×${uploadedScan.analysis_metadata.image_height}px (${uploadedScan.analysis_metadata.num_slices} slice${uploadedScan.analysis_metadata.num_slices === 1 ? '' : 's'})`}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4 items-start">
                  {previewUrl && (
                    <div className="aspect-square max-w-[220px] w-full rounded-lg overflow-hidden border border-[hsl(var(--border))] bg-black">
                      <img src={previewUrl} alt="Preprocessed MRI slice" className="w-full h-full object-contain" />
                    </div>
                  )}

                  {uploadedScan.prediction?.inference_available && uploadedScan.prediction.class_probabilities ? (
                    <div className="p-4 rounded-lg border border-[hsl(var(--border))] bg-card space-y-2">
                      <p className="text-[10px] text-[hsl(var(--scan))] uppercase tracking-[0.08em]">CNN Research Output ({uploadedScan.prediction.model_version})</p>
                      <p className="text-xl font-semibold text-[hsl(var(--core))]">{uploadedScan.prediction.predicted_class}</p>
                      <p className="text-caption text-[hsl(var(--muted-foreground))]">
                        Confidence: {uploadedScan.prediction.confidence != null ? `${Math.round(uploadedScan.prediction.confidence * 100)}%` : 'N/A'}
                      </p>
                      <ProbabilityChart
                        probabilities={uploadedScan.prediction.class_probabilities}
                        highlightClass={uploadedScan.prediction.predicted_class}
                        height={150}
                      />
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg border border-[hsl(var(--border))] bg-card text-sm space-y-1.5">
                      <p className="font-semibold text-[hsl(var(--foreground))]">Inference Unavailable (No Trained Checkpoint)</p>
                      <p className="text-caption text-[hsl(var(--muted-foreground))] leading-relaxed">
                        {uploadedScan.prediction?.status_note || uploadedScan.error_message}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link to={`/mri/viewer/${uploadedScan.id}`}>
                      <Eye className="w-4 h-4 mr-1.5" /> Open MRI Viewer
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/mri/gradcam/${uploadedScan.id}`}>
                      <Sparkles className="w-4 h-4 mr-1.5" /> Inspect Grad-CAM
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/ml-insights">
                      <BarChart3 className="w-4 h-4 mr-1.5" /> Run Classical ML
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-base font-semibold text-[hsl(var(--foreground))]">Supported MRI Formats</CardTitle>
            </CardHeader>
            <CardContent className="p-0 pt-0 pb-5 px-5 space-y-2.5">
              {[
                { ext: '.nii / .nii.gz', note: 'Volumetric NIfTI MRI — supports Axial, Coronal & Sagittal slice navigation' },
                { ext: '.png / .jpg / .jpeg', note: '2D grayscale brain MRI slice (minimum 64×64 resolution)' },
              ].map((item) => (
                <div key={item.ext} className="p-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))]">
                  <p className="text-[10px] font-semibold text-[hsl(var(--core))] tracking-[0.05em]">{item.ext}</p>
                  <p className="text-caption text-[hsl(var(--muted-foreground))] mt-1">{item.note}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <ResearchDisclaimer
            compact
            text="Dataset classification labels (Non-demented, Very mild dementia, Mild dementia, Moderate dementia) are research model outputs, never clinically confirmed stages."
          />
        </div>
      </div>
    </div>
  )
}
