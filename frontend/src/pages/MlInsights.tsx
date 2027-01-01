import { useCallback, useEffect, useState } from 'react'
import { api, fetchAuthorizedBlobUrl } from '@/lib/api'
import type { ClinicalMlAnalysis, MlEvaluationSummary, MriScan } from '@/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ProbabilityChart } from '@/components/scans/ProbabilityChart'
import { BarChart3, Brain, CheckCircle2, Database, Loader2, Play, Trash2, Info } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'

export function MlInsights() {
  const [evalData, setEvalData] = useState<MlEvaluationSummary | null>(null)
  const [scans, setScans] = useState<MriScan[]>([])
  const [analyses, setAnalyses] = useState<ClinicalMlAnalysis[]>([])
  const [artifactUrls, setArtifactUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ClinicalMlAnalysis | null>(null)

  const [mode, setMode] = useState<'scan' | 'clinical'>('clinical')
  const [selectedScanId, setSelectedScanId] = useState('')
  const [selectedModel, setSelectedModel] = useState<'logistic_regression' | 'random_forest' | 'svm_rbf' | 'gradient_boosting'>('random_forest')
  const [form, setForm] = useState({
    age: '74',
    sex: 'F',
    educ: '16',
    ses: '2',
    etiv: '1480',
    nwbv: '0.73',
    asf: '1.19',
    mmse: '27',
  })

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ev, sc, hist] = await Promise.all([
        api.getMlEvaluation(),
        api.listScans(),
        api.listMlAnalyses(),
      ])
      setEvalData(ev)
      setScans(sc)
      setAnalyses(hist)
      if (sc.length > 0 && !selectedScanId) {
        setSelectedScanId(sc[0].id)
      }
      if (ev.classical_ml.feature_mode === 'imaging_radiomics') {
        setMode('scan')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load ML benchmark & inference data')
    } finally {
      setLoading(false)
    }
  }, [selectedScanId])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!evalData?.available_visualizations?.length) return
    let active = true
    const created: string[] = []
    evalData.available_visualizations.forEach((fname) => {
      fetchAuthorizedBlobUrl(`/ml/artifacts/${fname}`)
        .then((u) => {
          if (active) {
            created.push(u)
            setArtifactUrls((prev) => ({ ...prev, [fname]: u }))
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
  }, [evalData])

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault()
    setRunning(true)
    setError(null)
    try {
      const payload =
        mode === 'scan'
          ? { scan_id: selectedScanId, selected_model: selectedModel }
          : {
              selected_model: selectedModel,
              age: form.age ? Number(form.age) : undefined,
              sex: form.sex || undefined,
              educ: form.educ ? Number(form.educ) : undefined,
              ses: form.ses ? Number(form.ses) : undefined,
              etiv: form.etiv ? Number(form.etiv) : undefined,
              nwbv: form.nwbv ? Number(form.nwbv) : undefined,
              asf: form.asf ? Number(form.asf) : undefined,
              mmse: form.mmse ? Number(form.mmse) : undefined,
            }
      const created = await api.analyzeClinicalMl(payload)
      setAnalyses((prev) => [created, ...prev])
    } catch (err: any) {
      setError(err.message || 'Could not run ML analysis')
    } finally {
      setRunning(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.deleteMlAnalysis(deleteTarget.id)
      setAnalyses((prev) => prev.filter((a) => a.id !== deleteTarget.id))
      setDeleteTarget(null)
    } catch (err: any) {
      setError(err.message || 'Delete failed')
    }
  }

  if (loading) {
    return (
      <div className="flex py-24 items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  const cnnMeta = evalData?.cnn?.training_metadata
  const mlMeta = evalData?.classical_ml?.training_metadata
  const mlComparisonRows = mlMeta?.model_comparison || []
  const cnnComparisonRows = cnnMeta?.model_comparison || []

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Classical ML &amp; Model Benchmarks</h1>
        <p className="text-muted-foreground mt-1">
          Scikit-learn models (Logistic Regression, Random Forest, SVM, Gradient Boosting) &amp; PyTorch CNN patient-isolated evaluations.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {/* Model Readiness Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Brain className="w-4 h-4 text-primary" /> PyTorch MRI CNN Pipeline
              </CardTitle>
              <Badge variant={evalData?.cnn.inference_available ? 'default' : 'outline'}>
                {evalData?.cnn.inference_available ? `Verified (${evalData.cnn.architecture})` : 'Awaiting Dataset Training'}
              </Badge>
            </div>
            <CardDescription>{evalData?.cnn.note}</CardDescription>
          </CardHeader>
          {cnnMeta?.test_metrics && (
            <CardContent className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Test Accuracy</p>
                <p className="text-base font-bold text-primary">{(cnnMeta.test_metrics.accuracy * 100).toFixed(1)}%</p>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Macro F1</p>
                <p className="text-base font-bold text-teal">{(cnnMeta.test_metrics.f1_macro * 100).toFixed(1)}%</p>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Test Patients</p>
                <p className="text-base font-bold">{cnnMeta.splits?.test_patients ?? cnnMeta.splits?.test_samples}</p>
              </div>
            </CardContent>
          )}
        </Card>

        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-teal" /> Scikit-learn Classical ML Pipeline
              </CardTitle>
              <Badge variant={evalData?.classical_ml.inference_available ? 'default' : 'outline'}>
                {evalData?.classical_ml.inference_available
                  ? `Verified (${evalData.classical_ml.best_model_name})`
                  : 'Awaiting Dataset Training'}
              </Badge>
            </div>
            <CardDescription>{evalData?.classical_ml.note}</CardDescription>
          </CardHeader>
          {mlMeta?.best_test_metrics && (
            <CardContent className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Best Accuracy</p>
                <p className="text-base font-bold text-primary">{(mlMeta.best_test_metrics.accuracy * 100).toFixed(1)}%</p>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Macro F1</p>
                <p className="text-base font-bold text-teal">{(mlMeta.best_test_metrics.f1_macro * 100).toFixed(1)}%</p>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/50">
                <p className="text-muted-foreground">Feature Mode</p>
                <p className="text-xs font-semibold truncate pt-1">{evalData?.classical_ml.feature_mode}</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Model Comparison Charts & Artifact Plots (when trained) */}
      {(mlComparisonRows.length > 0 || cnnComparisonRows.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {mlComparisonRows.length > 0 && (
            <Card className="border-border shadow-subtle rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg">Scikit-learn Independent Test Comparison</CardTitle>
                <CardDescription>Patient-level GroupShuffleSplit with inside-fold imputation &amp; scaling.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={mlComparisonRows.map((r: any) => ({
                      name: r.model_name.replace('_', ' '),
                      Accuracy: +(r.accuracy * 100).toFixed(1),
                      'Macro F1': +(r.f1_macro * 100).toFixed(1),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Accuracy" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Macro F1" fill="hsl(var(--teal))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {Object.keys(artifactUrls).length > 0 && (
            <Card className="border-border shadow-subtle rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg">Saved Evaluation Visualizations</CardTitle>
                <CardDescription>Generated directly during training &amp; test evaluation.</CardDescription>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-3">
                {Object.entries(artifactUrls).map(([fname, url]) => (
                  <div key={fname} className="rounded-xl border border-border overflow-hidden bg-white p-2">
                    <p className="text-[11px] font-mono text-muted-foreground mb-1 truncate">{fname}</p>
                    <img src={url} alt={fname} className="w-full h-auto rounded-lg" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Official Dataset Access & Training Requirements when Untrained */}
      {(!evalData?.cnn.inference_available || !evalData?.classical_ml.inference_available) && evalData?.dataset_sources && (
        <Card className="border-amber/30 bg-amber-subtle rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-amber-950">
              <Database className="w-4 h-4 text-amber-700" /> Official Dataset Requirements (Manual Access Required)
            </CardTitle>
            <CardDescription className="text-amber-900">
              NeuroScan AI never fabricates patient records or uses untrained models. To train real CNN &amp; Scikit-learn checkpoints, obtain authorized data from one of the official sources below and run the training scripts in <code>backend/scripts/</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid md:grid-cols-3 gap-4 text-xs text-amber-950">
            {Object.entries(evalData.dataset_sources).map(([key, src]) => (
              <div key={key} className="p-3.5 rounded-xl bg-background/85 border border-amber/25 space-y-1.5">
                <p className="font-semibold text-sm">{src.name}</p>
                <p className="text-muted-foreground">{src.access}</p>
                <p className="font-mono text-[11px] text-primary break-all">{src.url}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Interactive Classical ML Analyzer & History */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2 border-border shadow-subtle rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg">Run Classical ML Analysis</CardTitle>
            <CardDescription>
              Test Logistic Regression, Random Forest, SVM, or Gradient Boosting on MRI radiomics or clinical metrics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRunAnalysis} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-muted/60 border border-border">
                <button
                  type="button"
                  onClick={() => setMode('clinical')}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    mode === 'clinical' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  }`}
                >
                  Clinical / Volumetric
                </button>
                <button
                  type="button"
                  onClick={() => setMode('scan')}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    mode === 'scan' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  }`}
                >
                  MRI Radiomics
                </button>
              </div>

              <div className="space-y-1.5">
                <Label>Scikit-learn Estimator</Label>
                <Select value={selectedModel} onValueChange={(v: any) => setSelectedModel(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="logistic_regression">Logistic Regression</SelectItem>
                    <SelectItem value="random_forest">Random Forest</SelectItem>
                    <SelectItem value="svm_rbf">SVM (RBF Kernel)</SelectItem>
                    <SelectItem value="gradient_boosting">Gradient Boosting</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {mode === 'scan' ? (
                <div className="space-y-1.5">
                  <Label>Select Uploaded MRI Scan</Label>
                  {scans.length === 0 ? (
                    <p className="text-xs text-muted-foreground p-3 rounded-xl border border-dashed border-border">
                      Upload an MRI scan first to extract radiomic features.
                    </p>
                  ) : (
                    <Select value={selectedScanId} onValueChange={setSelectedScanId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose MRI scan" />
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
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <Label htmlFor="ml-age">Age (yrs)</Label>
                    <Input id="ml-age" type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-sex">Sex (M/F)</Label>
                    <Select value={form.sex} onValueChange={(v) => setForm({ ...form, sex: v })}>
                      <SelectTrigger id="ml-sex">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="F">Female (F)</SelectItem>
                        <SelectItem value="M">Male (M)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ml-educ">Education (yrs)</Label>
                    <Input id="ml-educ" type="number" value={form.educ} onChange={(e) => setForm({ ...form, educ: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-ses">SES (1–5)</Label>
                    <Input id="ml-ses" type="number" min={1} max={5} value={form.ses} onChange={(e) => setForm({ ...form, ses: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-etiv">eTIV (cm³)</Label>
                    <Input id="ml-etiv" type="number" value={form.etiv} onChange={(e) => setForm({ ...form, etiv: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-nwbv">nWBV (0.3–1.0)</Label>
                    <Input id="ml-nwbv" type="number" step="0.01" value={form.nwbv} onChange={(e) => setForm({ ...form, nwbv: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-asf">ASF</Label>
                    <Input id="ml-asf" type="number" step="0.01" value={form.asf} onChange={(e) => setForm({ ...form, asf: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="ml-mmse">MMSE (0–30, opt)</Label>
                    <Input id="ml-mmse" type="number" min={0} max={30} value={form.mmse} onChange={(e) => setForm({ ...form, mmse: e.target.value })} />
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={running || (mode === 'scan' && !selectedScanId)}>
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" /> Run Classical ML Analysis
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 border-border shadow-subtle rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg">My Classical ML Analysis History ({analyses.length})</CardTitle>
            <CardDescription>Saved feature extractions and model results (kept separate from CNN &amp; cognitive scores).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {analyses.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground border border-dashed border-border rounded-xl">
                No classical ML runs recorded yet. Submit clinical features or select an MRI scan on the left.
              </div>
            ) : (
              analyses.map((run) => (
                <div key={run.id} className="p-4 rounded-xl border border-border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{run.model_name}</Badge>
                      <Badge variant="outline">{run.feature_mode}</Badge>
                      <span className="text-xs text-muted-foreground">{new Date(run.created_at).toLocaleString()}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(run)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  {run.inference_available && run.predicted_class ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-primary font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {run.predicted_class} ({run.confidence != null ? `${Math.round(run.confidence * 100)}%` : 'N/A'})
                        </span>
                      </div>
                      {run.class_probabilities && (
                        <ProbabilityChart probabilities={run.class_probabilities} highlightClass={run.predicted_class} height={135} />
                      )}
                      {run.all_model_predictions && (
                        <div className="grid sm:grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                          {Object.entries(run.all_model_predictions).map(([mName, mOut]) => (
                            <div key={mName} className="p-2 rounded-lg bg-muted/40 flex justify-between gap-2">
                              <span className="font-medium">{mName}</span>
                              <span className="text-primary font-semibold">
                                {mOut.predicted_class} ({Math.round(mOut.confidence * 100)}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-subtle border border-amber/25 text-xs text-amber-950 flex items-start gap-2">
                      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Model Bundle Not Trained Yet</p>
                        <p className="mt-0.5">{run.status_note}</p>
                        <p className="mt-1 font-mono text-[11px] text-amber-900">
                          Extracted features saved: {Object.keys(run.input_features).join(', ')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ResearchDisclaimer compact />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete ML Analysis?"
        description="Remove this classical ML analysis record from your personal history?"
        confirmLabel="Delete Record"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  )
}
