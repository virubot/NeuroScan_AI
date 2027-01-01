import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import {
  Brain,
  ShieldCheck,
  BarChart3,
  MessageCircle,
  FileText,
  Sparkles,
  Layers,
  Lock,
  FileDown,
  Activity,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function Landing() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top navigation - lightbox header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight">
            <div className="w-9 h-9 rounded-xl bg-[hsl(var(--core))] flex items-center justify-center shadow-soft">
              <Brain className="h-5 w-5 text-white" />
            </div>
            <span className="font-serif text-foreground">NeuroScan AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#safety" className="hover:text-foreground transition-colors">
              Privacy &amp; Safety
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Button asChild size="sm">
                <Link to="/dashboard">
                  Open My Dashboard
                </Link>
              </Button>
            ) : (
              <Button size="sm" asChild>
                <Link to="/dashboard">
                  Open Dashboard
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero - film lightbox aesthetic as the memorable element */}
      <section className="relative overflow-hidden border-b border-border bg-[hsl(var(--background))]">
        <div className="absolute inset-0 pointer-events-none">
          {/* Film strip edge decorations encoding structure */}
          <div className="top-0 left-0 right-0 h-1 bg-[hsl(var(--border))]"></div>
          <div className="bottom-0 left-0 right-0 h-[1px] bg-[hsl(var(--border))/50]"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-8">
            <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-card text-xs font-medium text-[hsl(var(--scan))] uppercase tracking-[0.1em]">
              <Sparkles className="w-3 h-3" />
              Explainable Brain MRI · Report NLP · Cognitive Health
            </p>

            <h1 className="text-display-serif text-[hsl(var(--foreground))] leading-[1.05]">
              Understand your own brain scans — clearly, honestly, privately.
            </h1>

            <p className="text-body-lg text-[hsl(var(--muted-foreground))] max-w-2xl">
              NeuroScan AI is a patient-first research workspace for your MRI scans,
              radiology reports, and cognitive records. PyTorch CNN with real Grad-CAM
              explainability, clause-level negation NLP, and cognitive tracking — every
              finding shown separately, never combined into an automated diagnosis.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              {user ? (
                <Button asChild size="lg" className="gap-2">
                  <Link to="/dashboard">
                    Open My Dashboard
                  </Link>
                </Button>
              ) : (
                <Button size="lg" asChild className="gap-2">
                  <Link to="/dashboard">
                    Open Dashboard
                  </Link>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-3 pt-4 text-xs text-[hsl(var(--muted-foreground))]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[hsl(var(--core))]" />
                Private user-isolated storage
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[hsl(var(--core))]" />
                Honest trained-model gating
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[hsl(var(--core))]" />
                Separate non-diagnostic findings
              </span>
            </div>
          </div>

          {/* Film-viewer style capability preview - framed like a lightbox */}
          <div className="lg:col-span-5 film-frame rounded-[12px] overflow-hidden bg-card relative">
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-black/70 px-2.5 py-1 rounded-full text-xs text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
              <span className="ml-2">MRI Film Viewer — UI overview</span>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-[hsl(var(--core-muted))] bg-[hsl(var(--core-subtle))]">
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[hsl(var(--core))]">MRI Pipeline</p>
                  <p className="text-sm font-semibold text-[hsl(var(--foreground))] mt-1">PyTorch CNN + NIfTI</p>
                  <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-0.5">4-class research labeling</p>
                </div>
                <div className="p-3 rounded-xl border border-[hsl(var(--diagnostic-muted))] bg-[hsl(var(--diagnostic-subtle))]">
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[hsl(var(--diagnostic))]">Explainable AI</p>
                  <p className="text-sm font-semibold text-[hsl(var(--foreground))] mt-1">Real Grad-CAM</p>
                  <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-0.5">Gradient attention maps</p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[hsl(var(--foreground))] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[hsl(var(--core))]" /> Radiology Report NLP
                  </span>
                  <span className="text-[hsl(var(--muted-foreground))]">Clause-level negation</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px]">
                  <div className="px-2 py-1.5 rounded-lg border border-[hsl(var(--diagnostic-muted))] bg-[hsl(var(--diagnostic-subtle))] text-[hsl(var(--diagnostic))] font-medium text-center">
                    Present
                  </div>
                  <div className="px-2 py-1.5 rounded-lg border border-green-200 bg-green-50 text-green-800 font-medium text-center">
                    Absent
                  </div>
                  <div className="px-2 py-1.5 rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] font-medium text-center">
                    Not Mentioned
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-[hsl(var(--border))] bg-card">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg border border-[hsl(var(--border))] flex items-center justify-center text-[hsl(var(--core))]">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[hsl(var(--foreground))]">NeuroBot Educational Assistant</p>
                    <p className="text-[10px] text-[hsl(var(--muted-foreground))]">Groq-powered, opt-in context, safe guardrails</p>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works - left-aligned, numbered only because it's a true sequence */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 w-full border-t border-[hsl(var(--border))]">
        <div className="max-w-2xl mx-auto mb-16">
          <h2 className="text-section-serif text-[hsl(var(--foreground))] mb-4">Four independent steps, each shown on its own</h2>
          <p className="text-body text-[hsl(var(--muted-foreground))]">
            Every modality is analyzed separately so you and your care team always see transparent,
            verifiable information. Nothing is combined into a single score.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Upload & Inspect MRI',
              desc: 'Upload 2D slices or 3D NIfTI volumes (.nii/.nii.gz) with multi-plane viewing and contrast controls.',
            },
            {
              step: '02',
              title: 'Explainable AI & ML',
              desc: 'Run verified PyTorch CNN + Grad-CAM heatmaps alongside Scikit-learn clinical models.',
            },
            {
              step: '03',
              title: 'Extract Report Findings',
              desc: 'Parse radiology PDFs with clause-level negation scoping and source sentences.',
            },
            {
              step: '04',
              title: 'Track & Export PDF',
              desc: 'Record cognitive scores over time, chat with NeuroBot, and export structured PDFs.',
            },
          ].map((item) => (
            <Card key={item.step} className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px] relative overflow-hidden">
              <div className="absolute top-4 left-4 z-10 w-8 h-8 rounded-full border border-white bg-[hsl(var(--core))] flex items-center justify-center text-[10px] font-bold text-white shadow-soft">
                {item.step}
              </div>
              <CardContent className="p-6 pt-8 space-y-3">
                <h3 className="font-semibold text-base text-[hsl(var(--foreground))]">{item.title}</h3>
                <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 w-full border-t border-[hsl(var(--border))]">
        <div className="max-w-2xl mx-auto mb-16">
          <h2 className="text-section-serif text-[hsl(var(--foreground))] mb-4">A patient-facing toolkit for imaging, text, and cognition</h2>
          <p className="text-body text-[hsl(var(--muted-foreground))]">
            Designed for clarity and strict transparency across MRI imaging, radiology report NLP,
            and cognitive score tracking.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Layers,
              title: 'Multi-Plane MRI Viewer & Comparison',
              desc: 'Browse axial, coronal, and sagittal NIfTI slices, adjust brightness/contrast/zoom, and compare scans across dates.',
            },
            {
              icon: Sparkles,
              title: 'Grad-CAM Attention Blending',
              desc: 'Compare original MRI, activation heatmap, and interactive opacity overlay generated strictly from real model gradients.',
            },
            {
              icon: BarChart3,
              title: 'Scikit-learn ML Benchmarking',
              desc: 'Compare Logistic Regression, Random Forest, SVM, and Gradient Boosting on clinical or imaging-derived features.',
            },
            {
              icon: FileText,
              title: 'Medical NLP with Source Sentences',
              desc: 'Detects hippocampal, cortical, ventricular, and medial temporal observations with negation and uncertainty handling.',
            },
            {
              icon: Activity,
              title: 'Cognitive Score Tracking',
              desc: 'Record authorized MMSE, MoCA, CDR scores and optional AD8 functional screening separately with longitudinal charts.',
            },
            {
              icon: Lock,
              title: 'Consent, Export & Data Deletion',
              desc: 'Private per-user accounts, granular consent history, one-click JSON export, and permanent record/account removal.',
            },
          ].map((cap) => (
            <Card key={cap.title} className="border-[hsl(var(--border))] shadow-none bg-card rounded-[10px] hover:border-[hsl(var(--core))]/40 transition-colors">
              <CardContent className="p-6 space-y-3">
                <div className="w-10 h-10 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted))] flex items-center justify-center text-[hsl(var(--core))]">
                  <cap.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-base text-[hsl(var(--foreground))]">{cap.title}</h3>
                <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">{cap.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Medical Safety & Privacy */}
      <section id="safety" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-24 w-full border-t border-[hsl(var(--border))]">
        <div className="rounded-[12px] border border-[hsl(var(--diagnostic-muted))] bg-[hsl(var(--diagnostic-subtle))] p-6 sm:p-8 flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-11 h-11 rounded-[10px] border border-[hsl(var(--diagnostic))]/30 bg-[hsl(var(--diagnostic))]/10 flex items-center justify-center shrink-0 text-[hsl(var(--diagnostic))]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h3 className="text-subsection-serif text-[hsl(var(--foreground))]">Medical Safety &amp; Scientific Honesty Guarantee</h3>
            <p className="text-body text-[hsl(var(--foreground))]/90 leading-relaxed">
              NeuroScan AI is an educational and research assistance platform —{' '}
              <strong>not</strong> a clinical diagnostic medical device. Untrained models never fabricate random
              predictions, MRI findings are never combined with cognitive tests into an automated diagnosis, and
              NeuroBot never recommends medications. Always review personal health records with a qualified
              physician or neurologist.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-[hsl(var(--border))] py-10 px-4 sm:px-6 lg:px-8 bg-[hsl(var(--secondary))]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[hsl(var(--muted-foreground))]">
          <div className="flex items-center gap-2 font-medium text-[hsl(var(--foreground))]">
            <Brain className="w-4 h-4 text-[hsl(var(--core))]" />
            <span className="font-serif">NeuroScan AI</span> — Personal Brain Health &amp; Explainable Research Platform
          </div>
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="hover:text-[hsl(var(--foreground))] transition-colors">
              Dashboard
            </Link>
            <Link to="/about" className="hover:text-[hsl(var(--foreground))] transition-colors">
              Educational Guide
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
