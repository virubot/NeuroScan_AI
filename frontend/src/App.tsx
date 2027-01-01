import { Suspense, lazy, useState } from 'react'
import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { HealthcareChatbot } from '@/components/neuroscan/HealthcareChatbot'
import { DemoWorkspaceProvider } from '@/context/DemoWorkspaceContext'
import { AuthProvider } from '@/context/AuthContext'

const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const MriAnalysis = lazy(() => import('@/pages/MriAnalysis').then((m) => ({ default: m.MriAnalysis })))
const PredictionResults = lazy(() =>
  import('@/pages/PredictionResults').then((m) => ({ default: m.PredictionResults })),
)
const Assessment = lazy(() => import('@/pages/Assessment').then((m) => ({ default: m.Assessment })))
const ReportAnalysis = lazy(() =>
  import('@/pages/ReportAnalysis').then((m) => ({ default: m.ReportAnalysis })),
)
const PatientHistory = lazy(() =>
  import('@/pages/PatientHistory').then((m) => ({ default: m.PatientHistory })),
)
const Reports = lazy(() =>
  import('@/pages/PdfReportPreview').then((m) => ({ default: m.PdfReportPreview })),
)
const BrainViewer3D = lazy(() =>
  import('@/pages/MriViewer').then((m) => ({ default: m.MriViewer })),
)
const PatientManagement = lazy(() =>
  import('@/pages/ProfileSettings').then((m) => ({ default: m.ProfileSettings })),
)
const MriUpload = lazy(() =>
  import('@/pages/MriUpload').then((m) => ({ default: m.MriUpload })),
)
const MlInsights = lazy(() =>
  import('@/pages/MlInsights').then((m) => ({ default: m.MlInsights })),
)
const NeuroBot = lazy(() => import('@/pages/NeuroBot').then((m) => ({ default: m.NeuroBot })))
const GradCam = lazy(() => import('@/pages/GradCam').then((m) => ({ default: m.GradCam })))
const ScanComparison = lazy(() =>
  import('@/pages/ScanComparison').then((m) => ({ default: m.ScanComparison })),
)
const PatientDetail = lazy(() =>
  import('@/pages/PatientDetail').then((m) => ({ default: m.PatientDetail })),
)

function PageFallback() {
  return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="w-8 h-8 animate-spin text-[#2563EB]" />
    </div>
  )
}

function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F1F6FC] via-[#F5F9FF] to-[#EEF4FB] text-[#1E293B]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={
          collapsed
            ? 'lg:pl-[74px] transition-all duration-300 min-h-screen flex flex-col'
            : 'lg:pl-60 transition-all duration-300 min-h-screen flex flex-col'
        }
      >
        <Header onMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 xl:p-8 max-w-[1440px] w-full mx-auto">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <HealthcareChatbot />
    </div>
  )
}

export function App() {
  return (
    <AuthProvider>
      <DemoWorkspaceProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/mri/analysis" element={<MriAnalysis />} />
            <Route path="/mri/upload" element={<MriUpload />} />
            <Route path="/prediction-results" element={<PredictionResults />} />
            <Route path="/assessment" element={<Assessment />} />
            <Route path="/report-analysis" element={<ReportAnalysis />} />
            <Route path="/report/analysis/:id" element={<ReportAnalysis />} />
            <Route path="/history" element={<PatientHistory />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/viewer" element={<BrainViewer3D />} />
            <Route path="/mri/viewer/:id" element={<BrainViewer3D />} />
            <Route path="/mri/gradcam" element={<GradCam />} />
            <Route path="/mri/gradcam/:id" element={<GradCam />} />
            <Route path="/ml-insights" element={<MlInsights />} />
            <Route path="/neurobot" element={<NeuroBot />} />
            <Route path="/scan-comparison" element={<ScanComparison />} />
            <Route path="/patients" element={<PatientManagement />} />
            <Route path="/patients/:id" element={<PatientDetail />} />
            <Route path="/profile" element={<Navigate to="/patients" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </DemoWorkspaceProvider>
    </AuthProvider>
  )
}
