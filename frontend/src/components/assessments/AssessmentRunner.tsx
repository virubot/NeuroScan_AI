import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import type { AssessmentTypeInfo, CognitiveAssessment } from '@/types'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { ArrowLeft, CheckCircle2, Loader2, Shield } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'

interface AssessmentRunnerProps {
  assessmentType: 'MMSE' | 'MoCA' | 'CDR' | 'AD8'
}

export function AssessmentRunner({ assessmentType }: AssessmentRunnerProps) {
  const [spec, setSpec] = useState<AssessmentTypeInfo | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [administeredDate, setAdministeredDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [authorizedAck, setAuthorizedAck] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [completed, setCompleted] = useState<CognitiveAssessment | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setCompleted(null)
    setScores({})
    api
      .listAssessmentTypes()
      .then((types) => {
        const found = types.find((t) => t.assessment_type === assessmentType) || null
        setSpec(found)
      })
      .catch((err) => {
        setError(err.message || 'Failed to load assessment definition')
      })
      .finally(() => setLoading(false))
  }, [assessmentType])

  if (loading) {
    return (
      <div className="flex py-20 justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!spec) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <ErrorBanner title="Assessment Unavailable" message={error || 'Assessment definition not found.'} />
        <Button variant="outline" asChild>
          <Link to="/assessment">Back to My Assessments</Link>
        </Button>
      </div>
    )
  }

  const totalScore = Object.values(scores).reduce((sum, v) => sum + (Number(v) || 0), 0)
  const answeredCount = Object.keys(scores).length
  const progressPct = Math.round((answeredCount / spec.items.length) * 100)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (spec.requires_authorized_material && !authorizedAck) {
      setError('Please confirm that these scores come from an authorized/licensed administration.')
      return
    }
    setSaving(true)
    try {
      const started = await api.startAssessment({
        assessment_type: assessmentType,
        administered_date: administeredDate || undefined,
        administration_mode: spec.requires_authorized_material ? 'authorized_entry' : 'self_screening',
        is_authorized_entry: authorizedAck,
        notes: notes || undefined,
      })
      const responses = spec.items.map((item) => ({
        item_key: item.item_key,
        item_label: item.item_label,
        response_value: scores[item.item_key] ?? 0,
        item_score: Number(scores[item.item_key] ?? 0),
        max_item_score: item.max_score,
      }))
      const done = await api.completeAssessment(started.id, { responses, notes: notes || undefined })
      setCompleted(done)
    } catch (err: any) {
      setError(err.message || 'Could not save assessment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/assessment">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to My Assessments
          </Link>
        </Button>
        <Badge variant="outline">Separate Finding • Max {spec.max_score}</Badge>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{spec.full_name}</h1>
        <p className="text-muted-foreground mt-1">{spec.instructions}</p>
      </div>

      <Alert className="border-primary/20 bg-primary/5 rounded-2xl">
        <Shield className="h-4 w-4 text-primary" />
        <AlertTitle>Licensing &amp; Clinical Scope Notice</AlertTitle>
        <AlertDescription className="text-xs">{spec.licensing_notice}</AlertDescription>
      </Alert>

      {completed && completed.score_record ? (
        <Card className="border-teal/30 bg-teal/5 rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-teal">
              <CheckCircle2 className="w-5 h-5" /> Assessment Recorded
            </CardTitle>
            <CardDescription>
              Saved to your personal cognitive history on {completed.administered_date}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Recorded Score</p>
                <p className="text-2xl font-bold text-primary">
                  {completed.score_record.total_score} / {completed.score_record.max_score} ({completed.score_record.percentage}%)
                </p>
              </div>
              <Badge variant="secondary">{completed.assessment_type}</Badge>
            </div>
            <p className="text-sm text-foreground">{completed.score_record.band_label}</p>

            {completed.responses.length > 1 && (
              <div className="h-52 bg-card p-3 rounded-xl border border-border">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={completed.responses.map((r) => ({
                      domain: r.item_label.split('(')[0].trim().slice(0, 18),
                      pct: r.max_item_score > 0 ? Math.round((r.item_score / r.max_item_score) * 100) : 0,
                    }))}
                  >
                    <XAxis dataKey="domain" fontSize={10} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={10} />
                    <Tooltip />
                    <Bar dataKey="pct" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <p className="text-xs text-muted-foreground">{completed.score_record.separate_finding_notice}</p>
          </CardContent>
          <CardFooter className="gap-2">
            <Button asChild size="sm">
              <Link to="/history">View My History</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/reports">Generate PDF Summary</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Card className="border-border rounded-2xl">
            <CardContent className="p-5 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div className="text-xs text-muted-foreground space-x-3">
                  <span>Items entered: {answeredCount}/{spec.items.length}</span>
                  <span className="font-semibold text-foreground">Total: {totalScore} / {spec.max_score}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="admin-date" className="text-xs whitespace-nowrap">Assessment Date</Label>
                  <Input
                    id="admin-date"
                    type="date"
                    value={administeredDate}
                    onChange={(e) => setAdministeredDate(e.target.value)}
                    className="h-8 w-auto text-xs"
                  />
                </div>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </CardContent>
          </Card>

          {spec.items.map((item) => (
            <Card key={item.item_key} className="border-border rounded-2xl">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{item.item_label}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </div>
                  <Badge variant="outline">Max {item.max_score}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {item.input_type === 'boolean' ? (
                  <div className="flex flex-wrap gap-3">
                    {[
                      { label: 'No change (0)', val: 0 },
                      { label: 'Yes, noticeable change (1)', val: 1 },
                    ].map((opt) => (
                      <Button
                        key={opt.val}
                        type="button"
                        variant={scores[item.item_key] === opt.val ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setScores((prev) => ({ ...prev, [item.item_key]: opt.val }))}
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                ) : item.input_type === 'select' && item.options ? (
                  <Select
                    value={scores[item.item_key] !== undefined ? String(scores[item.item_key]) : undefined}
                    onValueChange={(v) => setScores((prev) => ({ ...prev, [item.item_key]: Number(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select rating" />
                    </SelectTrigger>
                    <SelectContent>
                      {item.options.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="max-w-xs">
                    <Label htmlFor={item.item_key} className="sr-only">{item.item_label}</Label>
                    <Input
                      id={item.item_key}
                      type="number"
                      min={0}
                      max={item.max_score}
                      step="0.5"
                      value={scores[item.item_key] ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value
                        if (raw === '') {
                          setScores((prev) => {
                            const copy = { ...prev }
                            delete copy[item.item_key]
                            return copy
                          })
                          return
                        }
                        const val = Math.min(item.max_score, Math.max(0, Number(raw)))
                        setScores((prev) => ({ ...prev, [item.item_key]: val }))
                      }}
                      placeholder={`0 – ${item.max_score}`}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          <Card className="border-border rounded-2xl">
            <CardContent className="p-5 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="assess-notes">Personal Notes (optional)</Label>
                <Input
                  id="assess-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Clinic context, administrator notes, or questions for your doctor..."
                />
              </div>

              {spec.requires_authorized_material && (
                <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={authorizedAck}
                    onChange={(e) => setAuthorizedAck(e.target.checked)}
                    className="mt-0.5 rounded border-border"
                  />
                  <span>
                    I confirm these scores were obtained from an authorized, properly licensed administration and are recorded for personal tracking only.
                  </span>
                </label>
              )}

              {error && <ErrorBanner message={error} />}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Saving Assessment...' : 'Complete & Save Assessment'}
              </Button>
            </CardContent>
          </Card>
        </form>
      )}
    </div>
  )
}
