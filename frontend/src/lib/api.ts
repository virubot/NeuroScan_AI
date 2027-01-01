import type {
  AccountMe,
  AssessmentTypeInfo,
  AuthTokens,
  ChatConversation,
  ChatMessage,
  ClinicalMlAnalysis,
  CognitiveAssessment,
  ConsentRecord,
  DashboardSummary,
  GeneratedPdfReport,
  GradCamResult,
  MlEvaluationSummary,
  ModelStatus,
  MriCompareResponse,
  MriScan,
  MriVolumeInfo,
  PatientRecord,
  RadiologyReport,
  User,
} from '@/types'

const API_BASE = ((import.meta as any).env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/+$/, '')

const ACCESS_KEY = 'neuroscan_access_token'
const REFRESH_KEY = 'neuroscan_refresh_token'

export function getAccessToken(): string | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage.getItem(ACCESS_KEY)
}

export function setTokens(tokens: AuthTokens): void {
  localStorage.setItem(ACCESS_KEY, tokens.access_token)
  localStorage.setItem(REFRESH_KEY, tokens.refresh_token)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

function buildUrl(input: string): string {
  const path = input.startsWith('/') ? input : `/${input}`
  return `${API_BASE}${path}`
}

let refreshPromise: Promise<boolean> | null = null
let sessionPromise: Promise<boolean> | null = null

async function ensureSession(): Promise<boolean> {
  if (sessionPromise) return sessionPromise
  sessionPromise = (async () => {
    try {
      const res = await fetch(buildUrl('/auth/session'), {
        method: 'POST',
      })
      if (!res.ok) return false
      const tokens = (await res.json()) as AuthTokens
      setTokens(tokens)
      return true
    } catch {
      return false
    } finally {
      sessionPromise = null
    }
  })()
  return sessionPromise
}

async function tryRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise
  const refreshToken = typeof localStorage !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null
  if (!refreshToken) return false

  refreshPromise = (async () => {
    try {
      const res = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!res.ok) return false
      const tokens = (await res.json()) as AuthTokens
      setTokens(tokens)
      return true
    } catch {
      return false
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function authorizedFetch(input: string, init?: RequestInit, retryAuth = true): Promise<Response> {
  const isAuthBootstrapPath =
    input.startsWith('/auth/session') ||
    input.startsWith('/auth/login') ||
    input.startsWith('/auth/register') ||
    input.startsWith('/auth/refresh')

  if (!getAccessToken() && !isAuthBootstrapPath) {
    await ensureSession()
  }

  const token = getAccessToken()
  const headers: HeadersInit = {
    ...(init?.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const res = await fetch(buildUrl(input), { ...init, headers })

  if (res.status === 401 && retryAuth && !isAuthBootstrapPath) {
    const refreshed = (await tryRefreshToken()) || (await ensureSession())
    if (refreshed) {
      return authorizedFetch(input, init, false)
    }
    clearTokens()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('neuroscan:unauthorized'))
    }
  }
  return res
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await authorizedFetch(input, init)

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const msg = typeof body.detail === 'string' ? body.detail : `Request failed (${res.status})`
    throw new Error(msg)
  }

  if (res.status === 204) {
    return undefined as T
  }
  return res.json()
}

export async function fetchAuthorizedBlobUrl(path: string): Promise<string> {
  const res = await authorizedFetch(path)
  if (!res.ok) {
    throw new Error(`Failed to fetch protected resource (${res.status})`)
  }
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}

export async function downloadAuthorizedFile(path: string, fallbackName: string): Promise<void> {
  const res = await authorizedFetch(path)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `Download failed (${res.status})`)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fallbackName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

async function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (pct: number) => void,
  retryAuth = true,
): Promise<T> {
  if (!getAccessToken()) {
    await ensureSession()
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', buildUrl(path))
    const token = getAccessToken()
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100))
      }
    }
    xhr.onload = async () => {
      if (xhr.status === 401 && retryAuth) {
        const refreshed = (await tryRefreshToken()) || (await ensureSession())
        if (refreshed) {
          uploadWithProgress<T>(path, formData, onProgress, false).then(resolve).catch(reject)
          return
        }
        clearTokens()
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('neuroscan:unauthorized'))
        }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText))
        } catch {
          reject(new Error('Invalid JSON response from server'))
        }
      } else {
        try {
          const body = JSON.parse(xhr.responseText)
          reject(new Error(body.detail || `Upload failed (${xhr.status})`))
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`))
        }
      }
    }
    xhr.onerror = () => reject(new Error('Network error while uploading file'))
    xhr.send(formData)
  })
}

export const api = {
  // Health
  health: () =>
    request<{
      status: string
      cnn_inference_available: boolean
      ml_inference_available: boolean
      neurobot_groq_configured: boolean
    }>('/health'),

  // Auth
  ensureSession,
  register: (data: { email: string; password: string; full_name: string; consent_accepted?: boolean }) =>
    request<User>('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  login: async (data: { email: string; password: string }) => {
    const tokens = await request<AuthTokens>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setTokens(tokens)
    return tokens
  },
  logout: async () => {
    try {
      if (getAccessToken()) {
        await request<{ detail: string }>('/auth/logout', { method: 'POST' })
      }
    } catch {
      // ignore if token already expired
    } finally {
      clearTokens()
    }
  },
  me: () => request<User>('/auth/me'),
  changePassword: (data: { current_password: string; new_password: string }) =>
    request<{ detail: string }>('/auth/password-change', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  requestPasswordReset: (email: string) =>
    request<{ detail: string; dev_reset_token?: string }>('/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (data: { token: string; new_password: string }) =>
    request<{ detail: string }>('/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  // Profile & Privacy
  getProfile: () => request<AccountMe>('/profile/'),
  updateProfile: (data: {
    full_name?: string
    date_of_birth?: string | null
    gender?: string | null
    phone?: string | null
    emergency_contact?: string | null
    medical_notes?: string
    preferred_language?: string
  }) =>
    request<AccountMe>('/profile/', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateConsent: (data: { consent_type?: string; accepted: boolean; version?: string }) =>
    request<ConsentRecord>('/profile/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  listConsentHistory: () => request<ConsentRecord[]>('/profile/consents'),
  exportMyData: () => request<Record<string, any>>('/profile/export'),
  deleteMyRecords: () => request<{ detail: string }>('/profile/records', { method: 'DELETE' }),
  deleteMyAccount: async () => {
    const res = await request<{ detail: string }>('/profile/account', { method: 'DELETE' })
    clearTokens()
    return res
  },

  // Dashboard
  getDashboardSummary: () => request<DashboardSummary>('/dashboard/summary'),

  // Patient
  listPatients: () => request<PatientRecord[]>('/patients/'),
  getPatient: (id: string) => request<PatientRecord>(`/patients/${id}`),
  getPatientScans: (patientId: string) => request<MriScan[]>(`/patients/${patientId}/scans`),
  createPatient: (data: { patient_id: string; first_name: string; last_name: string; date_of_birth?: string | null; gender?: string | null; consent_given?: boolean }) =>
    request<PatientRecord>('/patients/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deletePatient: (id: string) => request<{ detail: string }>(`/patients/${id}`, { method: 'DELETE' }),
  updatePatient: (id: string, data: {
    first_name?: string
    last_name?: string
    date_of_birth?: string | null
    gender?: string | null
    consent_given?: boolean
    consent_date?: string | null
    data_deletion_requested?: boolean
  }) =>
    request<PatientRecord>(`/patients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  // MRI Scans
  getModelStatus: () => request<ModelStatus>('/scans/model-status'),
  listScans: (patientId?: string) => {
    const qs = patientId ? `?patient_id=${encodeURIComponent(patientId)}` : ''
    return request<MriScan[]>(`/scans/${qs}`)
  },
  getScan: (id: string) => request<MriScan>(`/scans/${id}`),
  getScanVolumeInfo: (id: string) => request<MriVolumeInfo>(`/scans/${id}/volume-info`),
  uploadScan: (file: File, scanDate?: string, onProgress?: (pct: number) => void, patientId?: string) => {
    const form = new FormData()
    form.append('file', file)
    if (scanDate) form.append('scan_date', scanDate)
    if (patientId) form.append('patient_id', patientId)
    return uploadWithProgress<MriScan>('/scans/', form, onProgress)
  },
  reanalyzeScan: (id: string) => request<MriScan>(`/scans/${id}/analyze`, { method: 'POST' }),
  compareScans: (scanIds: string[]) => {
    const qs = scanIds.map((id) => `scan_ids=${encodeURIComponent(id)}`).join('&')
    return request<MriCompareResponse>(`/scans/compare?${qs}`)
  },
  deleteScan: (id: string) => request<{ detail: string }>(`/scans/${id}`, { method: 'DELETE' }),
  downloadScanFile: (id: string, fallbackName: string) =>
    downloadAuthorizedFile(`/scans/${id}/file`, fallbackName),

  // Grad-CAM
  getGradCam: (scanId: string) => request<GradCamResult>(`/scans/${scanId}/grad-cam`),
  regenerateGradCam: (scanId: string) => request<GradCamResult>(`/scans/${scanId}/grad-cam`, { method: 'POST' }),

  // Classical ML & Model Evaluation
  getMlStatus: () => request<Record<string, any>>('/ml/status'),
  getMlEvaluation: () => request<MlEvaluationSummary>('/ml/evaluation'),
  analyzeClinicalMl: (data: {
    scan_id?: string
    selected_model?: 'logistic_regression' | 'random_forest' | 'svm_rbf' | 'gradient_boosting'
    age?: number
    sex?: string
    educ?: number
    ses?: number
    etiv?: number
    nwbv?: number
    mmse?: number
  }) =>
    request<ClinicalMlAnalysis>('/ml/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  listMlAnalyses: () => request<ClinicalMlAnalysis[]>('/ml/analyses'),
  deleteMlAnalysis: (id: string) => request<{ detail: string }>(`/ml/analyses/${id}`, { method: 'DELETE' }),

  // Radiology Reports & NLP
  uploadReport: (file: File, scanId?: string, onProgress?: (pct: number) => void, patientId?: string) => {
    const form = new FormData()
    form.append('file', file)
    if (scanId) form.append('scan_id', scanId)
    if (patientId) form.append('patient_id', patientId)
    return uploadWithProgress<RadiologyReport>('/reports/', form, onProgress)
  },
  listReports: (patientId?: string) => {
    const qs = patientId ? `?patient_id=${encodeURIComponent(patientId)}` : ''
    return request<RadiologyReport[]>(`/reports/${qs}`)
  },
  getReport: (id: string) => request<RadiologyReport>(`/reports/${id}`),
  reanalyzeReport: (id: string) => request<RadiologyReport>(`/reports/${id}/analyze`, { method: 'POST' }),
  linkReportToScan: (reportId: string, scanId: string | null) => {
    const qs = scanId ? `?scan_id=${encodeURIComponent(scanId)}` : ''
    return request<RadiologyReport>(`/reports/${reportId}/link-scan${qs}`, { method: 'PATCH' })
  },
  deleteReport: (id: string) => request<{ detail: string }>(`/reports/${id}`, { method: 'DELETE' }),
  downloadReportFile: (id: string, fallbackName: string) =>
    downloadAuthorizedFile(`/reports/${id}/file`, fallbackName),

  // Cognitive Assessments
  listAssessmentTypes: () => request<AssessmentTypeInfo[]>('/assessments/types'),
  startAssessment: (data: {
    assessment_type: 'MMSE' | 'MoCA' | 'CDR' | 'AD8'
    patient_id?: string
    administered_date?: string
    administration_mode?: string
    is_authorized_entry?: boolean
    notes?: string
  }) =>
    request<CognitiveAssessment>('/assessments/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  listAssessments: (assessmentType?: string, patientId?: string) => {
    const params = new URLSearchParams()
    if (assessmentType) params.set('assessment_type', assessmentType)
    if (patientId) params.set('patient_id', patientId)
    const qs = params.toString() ? `?${params.toString()}` : ''
    return request<CognitiveAssessment[]>(`/assessments/${qs}`)
  },
  getAssessment: (id: string) => request<CognitiveAssessment>(`/assessments/${id}`),
  saveAssessmentResponses: (
    id: string,
    responses: { item_key: string; item_label: string; response_value?: any; item_score: number; max_item_score: number }[],
  ) =>
    request<CognitiveAssessment>(`/assessments/${id}/responses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responses }),
    }),
  completeAssessment: (
    id: string,
    data: {
      responses?: { item_key: string; item_label: string; response_value?: any; item_score: number; max_item_score: number }[]
      notes?: string
    },
  ) =>
    request<CognitiveAssessment>(`/assessments/${id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deleteAssessment: (id: string) => request<{ detail: string }>(`/assessments/${id}`, { method: 'DELETE' }),

  // NeuroBot Chat
  getChatSuggestions: () =>
    request<{ suggestions: string[]; groq_configured: boolean; model: string }>('/chat/suggestions'),
  listConversations: () => request<ChatConversation[]>('/chat/conversations'),
  createConversation: (data: { title?: string; include_personal_context?: boolean }) =>
    request<ChatConversation>('/chat/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  getConversation: (id: string) => request<ChatConversation>(`/chat/conversations/${id}`),
  sendChatMessage: (data: { conversation_id?: string; message: string; include_personal_context?: boolean }) =>
    request<ChatMessage>('/chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deleteConversation: (id: string) => request<{ detail: string }>(`/chat/conversations/${id}`, { method: 'DELETE' }),

  // PDF Reports
  generatePdfReport: (data: {
    title?: string
    patient_id?: string
    scan_ids?: string[]
    report_ids?: string[]
    assessment_ids?: string[]
    ml_analysis_ids?: string[]
  }) =>
    request<GeneratedPdfReport>('/pdf-reports/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  listPdfReports: () => request<GeneratedPdfReport[]>('/pdf-reports/'),
  deletePdfReport: (id: string) => request<{ detail: string }>(`/pdf-reports/${id}`, { method: 'DELETE' }),
  downloadPdfReport: (id: string, fallbackName = 'neuroscan_report.pdf') =>
    downloadAuthorizedFile(`/pdf-reports/${id}/download`, fallbackName),
}