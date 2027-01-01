import React, { createContext, useContext, useMemo, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  INITIAL_COGNITIVE_DOMAINS,
  INITIAL_DEMO_SCANS,
  INITIAL_NOTIFICATIONS,
  SAMPLE_MRI_GALLERY,
  type AppSettingsState,
  type CognitiveDomainScore,
  type DemoNotification,
  type DemoScanRecord,
  type PredictionClass,
} from '@/data/demoData'

interface DemoWorkspaceContextValue {
  scans: DemoScanRecord[]
  activeScan: DemoScanRecord
  setActiveScanById: (id: string) => void
  analyzeUploadedFile: (file: File) => Promise<DemoScanRecord>
  analyzeSampleImage: (sampleId: string) => Promise<DemoScanRecord>
  resetActiveScan: () => void
  cognitiveDomains: CognitiveDomainScore[]
  overallCognitiveScore: number
  updateCognitiveDomains: (domains: CognitiveDomainScore[]) => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  notifications: DemoNotification[]
  unreadCount: number
  markAllNotificationsRead: () => void
  settings: AppSettingsState
  saveSettings: (next: AppSettingsState) => void
  downloadDemoReport: (scan?: DemoScanRecord) => void
}

const SETTINGS_STORAGE_KEY = 'neuroscan_demo_settings_v1'

const DemoWorkspaceContext = createContext<DemoWorkspaceContextValue | null>(null)

function loadInitialSettings(): AppSettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function DemoWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [scans, setScans] = useState<DemoScanRecord[]>(INITIAL_DEMO_SCANS)
  const [activeScanId, setActiveScanId] = useState<string>(INITIAL_DEMO_SCANS[0].id)
  const [cognitiveDomains, setCognitiveDomains] = useState<CognitiveDomainScore[]>(
    INITIAL_COGNITIVE_DOMAINS,
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [notifications, setNotifications] = useState<DemoNotification[]>(INITIAL_NOTIFICATIONS)
  const [settings, setSettings] = useState<AppSettingsState>(loadInitialSettings)

  const activeScan = useMemo(
    () => scans.find((s) => s.id === activeScanId) ?? scans[0],
    [scans, activeScanId],
  )

  const overallCognitiveScore = useMemo(() => {
    if (cognitiveDomains.length === 0) return 0
    const avg =
      cognitiveDomains.reduce((acc, item) => acc + item.percentage, 0) / cognitiveDomains.length
    return Math.round(avg)
  }, [cognitiveDomains])

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications],
  )

  const setActiveScanById = (id: string) => {
    setActiveScanId(id)
  }

  const analyzeUploadedFile = async (file: File): Promise<DemoScanRecord> => {
    // Simulate brief frontend-only processing delay (will be replaced by FastAPI POST /mri/upload)
    await new Promise((resolve) => setTimeout(resolve, 900))

    const lowerName = file.name.toLowerCase()
    const isDicom = lowerName.endsWith('.dcm')
    const previewUrl = isDicom ? '/samples/sample-normal.jpg' : URL.createObjectURL(file)

    let prediction: PredictionClass = 'Normal'
    let probs = {
      Normal: 94.6,
      'Mild Dementia': 3.4,
      'Moderate Dementia': 1.4,
      'Severe Dementia': 0.6,
    }
    if (lowerName.includes('mild')) {
      prediction = 'Mild Dementia'
      probs = { Normal: 9.2, 'Mild Dementia': 85.4, 'Moderate Dementia': 4.2, 'Severe Dementia': 1.2 }
    } else if (lowerName.includes('mod')) {
      prediction = 'Moderate Dementia'
      probs = { Normal: 4.5, 'Mild Dementia': 15.0, 'Moderate Dementia': 76.8, 'Severe Dementia': 3.7 }
    }

    const newScan: DemoScanRecord = {
      id: `SCN-DEMO-${Date.now().toString().slice(-4)}`,
      patientId: 'NS-001247',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      isoDate: new Date().toISOString().slice(0, 10),
      fileName: file.name,
      modality: isDicom ? 'DICOM MRI (Demo Preview)' : 'Uploaded MRI Image (Demo)',
      imageUrl: previewUrl,
      prediction,
      confidence: probs[prediction],
      probabilities: probs,
      slices: 176,
      resolution: '256 x 256 px',
      notes: 'Local browser preview analyzed in Demo Mode (no backend call made).',
      isDemo: true,
    }

    setScans((prev) => [newScan, ...prev])
    setActiveScanId(newScan.id)
    return newScan
  }

  const analyzeSampleImage = async (sampleId: string): Promise<DemoScanRecord> => {
    await new Promise((resolve) => setTimeout(resolve, 650))
    const sample = SAMPLE_MRI_GALLERY.find((s) => s.id === sampleId) ?? SAMPLE_MRI_GALLERY[0]

    const newScan: DemoScanRecord = {
      id: `SCN-SMP-${Date.now().toString().slice(-4)}`,
      patientId: 'NS-001247',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      isoDate: new Date().toISOString().slice(0, 10),
      fileName: sample.fileName,
      modality: 'OASIS Sample MRI (Demo)',
      imageUrl: sample.imageUrl,
      prediction: sample.prediction,
      confidence: sample.confidence,
      probabilities: sample.probabilities,
      slices: 176,
      resolution: '256 x 256 px',
      notes: sample.notes,
      isDemo: true,
    }

    setScans((prev) => [newScan, ...prev])
    setActiveScanId(newScan.id)
    return newScan
  }

  const resetActiveScan = () => {
    setActiveScanId(INITIAL_DEMO_SCANS[0].id)
  }

  const updateCognitiveDomains = (domains: CognitiveDomainScore[]) => {
    setCognitiveDomains(domains)
  }

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
  }

  const saveSettings = (next: AppSettingsState) => {
    setSettings(next)
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  const downloadDemoReport = (targetScan?: DemoScanRecord) => {
    const scan = targetScan ?? activeScan
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>NeuroScan AI — Demo Analysis Report (${scan.id})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #26364B; margin: 40px; line-height: 1.6; }
    .banner { background: #EBF3FD; border: 1px solid #BBD4F7; padding: 12px 16px; border-radius: 8px; color: #1E4E96; font-size: 13px; margin-bottom: 24px; }
    h1 { color: #14243D; margin-bottom: 4px; }
    .meta { color: #718096; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .card { border: 1px solid #E1E7EF; border-radius: 10px; padding: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #E1E7EF; font-size: 14px; }
  </style>
</head>
<body>
  <div class="banner"><strong>DEMO / SAMPLE DATA NOTICE:</strong> This report is an illustrative frontend demonstration and is not a clinical diagnosis.</div>
  <h1>NeuroScan AI — Detailed Analysis Report</h1>
  <div class="meta">Scan ID: ${scan.id} &bull; Patient ID: ${scan.patientId} &bull; Date: ${scan.date}</div>
  <div class="grid">
    <div class="card">
      <h3>MRI Classification (Demo)</h3>
      <p><strong>Prediction:</strong> ${scan.prediction}</p>
      <p><strong>Confidence:</strong> ${scan.confidence.toFixed(1)}%</p>
      <p><strong>File:</strong> ${scan.fileName}</p>
    </div>
    <div class="card">
      <h3>Cognitive Assessment (Demo)</h3>
      <p><strong>Overall Score:</strong> ${overallCognitiveScore}/100</p>
      <p><strong>Status:</strong> ${overallCognitiveScore >= 80 ? 'Normal Range' : 'Requires Review'}</p>
    </div>
  </div>
  <div class="card">
    <h3>4-Class Probability Distribution</h3>
    <table>
      <tr><th>Class</th><th>Probability</th></tr>
      <tr><td>Normal</td><td>${scan.probabilities.Normal.toFixed(1)}%</td></tr>
      <tr><td>Mild Dementia</td><td>${scan.probabilities['Mild Dementia'].toFixed(1)}%</td></tr>
      <tr><td>Moderate Dementia</td><td>${scan.probabilities['Moderate Dementia'].toFixed(1)}%</td></tr>
      <tr><td>Severe Dementia</td><td>${scan.probabilities['Severe Dementia'].toFixed(1)}%</td></tr>
    </table>
  </div>
</body>
</html>`

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `NeuroScan_Demo_Report_${scan.id}.${settings.reportFormat === 'HTML' ? 'html' : 'html'}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <DemoWorkspaceContext.Provider
      value={{
        scans,
        activeScan,
        setActiveScanById,
        analyzeUploadedFile,
        analyzeSampleImage,
        resetActiveScan,
        cognitiveDomains,
        overallCognitiveScore,
        updateCognitiveDomains,
        searchQuery,
        setSearchQuery,
        notifications,
        unreadCount,
        markAllNotificationsRead,
        settings,
        saveSettings,
        downloadDemoReport,
      }}
    >
      {children}
    </DemoWorkspaceContext.Provider>
  )
}

export function useDemoWorkspace() {
  const ctx = useContext(DemoWorkspaceContext)
  if (!ctx) throw new Error('useDemoWorkspace must be used within DemoWorkspaceProvider')
  return ctx
}
