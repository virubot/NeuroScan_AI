import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, downloadAuthorizedFile } from '@/lib/api'
import type { MriScan, RadiologyReport } from '@/types'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FileUpload } from '@/components/common/FileUpload'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Loader2, Upload, FileText, Shield, ShieldAlert, Eye, Trash2, Download } from 'lucide-react'

export function ReportUpload() {
  const [files, setFiles] = useState<File[]>([])
  const [scans, setScans] = useState<MriScan[]>([])
  const [linkedScanId, setLinkedScanId] = useState<string>('none')
  const [reports, setReports] = useState<RadiologyReport[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [latestReport, setLatestReport] = useState<RadiologyReport | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RadiologyReport | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [reps, mris] = await Promise.all([api.listReports(), api.listScans()])
      setReports(reps)
      setScans(mris)
    } catch (err: any) {
      setError(err.message || 'Could not load radiology reports')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleFiles = (selected: File[]) => {
    setFiles(selected)
    setError(null)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) {
      setError('Please select a PDF radiology report first.')
      return
    }
    setUploading(true)
    setProgress(0)
    setError(null)
    try {
      const scanIdParam = linkedScanId && linkedScanId !== 'none' ? linkedScanId : undefined
      const rep = await api.uploadReport(files[0], scanIdParam, setProgress)
      setLatestReport(rep)
      setFiles([])
      await loadData()
    } catch (err: any) {
      setError(err.message || 'Report upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.deleteReport(deleteTarget.id)
      setReports((prev) => prev.filter((r) => r.id !== deleteTarget.id))
      if (latestReport?.id === deleteTarget.id) setLatestReport(null)
      setDeleteTarget(null)
    } catch (err: any) {
      setError(err.message || 'Could not delete report')
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-section-serif text-[hsl(var(--foreground))]">My Radiology Reports (NLP)</h1>
        <p className="text-body text-[hsl(var(--muted-foreground))] mt-2">
          Upload radiology PDF reports to extract key findings, clause-level negation/uncertainty cues, and source sentences.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">Upload Radiology Report PDF</CardTitle>
              <CardDescription className="text-caption text-[hsl(var(--muted-foreground))]">
                Supports text PDFs and scanned PDFs (automatic OCR fallback). Unmentioned findings stay marked <code className="text-[hsl(var(--core))]">not_mentioned</code>, never absent.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpload} className="space-y-4">
                <FileUpload
                  acceptedTypes={['pdf']}
                  onFiles={handleFiles}
                  type="pdf"
                  maxSizeMB={20}
                  disabled={uploading}
                />

                {scans.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="link-scan">Link to an uploaded MRI scan (optional)</Label>
                    <Select value={linkedScanId} onValueChange={setLinkedScanId} disabled={uploading}>
                      <SelectTrigger id="link-scan">
                        <SelectValue placeholder="Optional MRI scan link" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Do not link to a specific MRI scan</SelectItem>
                        {scans.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.file_name} ({s.scan_date || new Date(s.created_at).toLocaleDateString()})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {files.length > 0 && (
                  <div className="p-4 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-6 h-6 text-[hsl(var(--core))] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[hsl(var(--foreground))] truncate">{files[0].name}</p>
                        <p className="text-caption text-[hsl(var(--muted-foreground))]">{Math.round(files[0].size / 1024)} KB</p>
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
                      <span>Extracting PDF text &amp; evaluating clauses...</span>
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
                      <ShieldAlert className="w-4 h-4" /> Upload Error
                    </AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" className="w-full" disabled={uploading || files.length === 0}>
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extracting Findings...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" /> Upload &amp; Extract Findings
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
            <CardFooter className="border-t border-[hsl(var(--border))] pt-4 text-caption text-[hsl(var(--muted-foreground))] flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0 text-[hsl(var(--core))]" />
              <span>Radiology NLP findings are stored separately from CNN classifications and cognitive scores.</span>
            </CardFooter>
          </Card>

          {latestReport && (
            <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 pb-3">
                <div>
                  <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">Extracted: {latestReport.file_name}</CardTitle>
                  <CardDescription className="text-caption text-[hsl(var(--muted-foreground))]">
                    {latestReport.page_count} page(s) • OCR applied: {latestReport.ocr_applied ? 'Yes' : 'No'}
                  </CardDescription>
                </div>
                <Button size="sm" asChild>
                  <Link to={`/report/analysis/${latestReport.id}`}>
                    <Eye className="w-4 h-4 mr-1.5" /> Inspect Findings
                  </Link>
                </Button>
              </CardHeader>
            </Card>
          )}

          {/* Previous Reports */}
          <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-lg font-semibold text-[hsl(var(--foreground))]">My Uploaded Reports ({reports.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 pt-0 pb-5 px-5">
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-[hsl(var(--core))]" />
                </div>
              ) : reports.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No radiology reports uploaded yet"
                  description="Upload a brain MRI radiology report PDF above to view structured findings and simplified explanations."
                />
              ) : (
                <div className="space-y-3">
                  {reports.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 p-3 rounded-[10px] border border-[hsl(var(--border))]">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate text-[hsl(var(--foreground))]">{r.file_name}</p>
                        <p className="text-caption text-[hsl(var(--muted-foreground))]">
                          {new Date(r.created_at).toLocaleDateString()} • {r.page_count} page(s) • {r.findings.length} finding rows
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/report/analysis/${r.id}`}>
                            <Eye className="w-3.5 h-3.5 mr-1" /> View
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadAuthorizedFile(`/reports/${r.id}/file`, r.file_name)}
                          aria-label={`Download ${r.file_name}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))]"
                          onClick={() => setDeleteTarget(r)}
                          aria-label={`Delete ${r.file_name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px]">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-base font-semibold text-[hsl(var(--foreground))]">Findings Checked</CardTitle>
            </CardHeader>
            <CardContent className="p-0 pt-0 pb-5 px-5 space-y-2">
              {[
                'Hippocampal atrophy',
                'Cortical atrophy',
                'Ventricular enlargement',
                'Medial temporal lobe atrophy',
                'Brain volume observations',
                'Other radiologist-reported abnormalities',
              ].map((item) => (
                <div key={item} className="p-2.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] font-medium text-caption">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>

          <ResearchDisclaimer
            compact
            text="NLP findings reflect only documented statements in your uploaded PDF and preserve exact supporting sentences."
          />
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Radiology Report?"
        description={`Permanently delete '${deleteTarget?.file_name || ''}' and its extracted NLP findings?`}
        confirmLabel="Delete Report"
        destructive
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
