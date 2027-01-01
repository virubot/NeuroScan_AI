export interface User {
  id: string
  email: string
  full_name: string
  role: 'USER' | 'ADMIN'
  is_active: boolean
  created_at: string
}

export interface PatientRecord {
  id: string
  user_id: string
  patient_id: string
  first_name: string
  last_name: string
  date_of_birth?: string | null
  gender?: string | null
  consent_given: boolean
  consent_date?: string | null
  data_deletion_requested: boolean
  created_at: string
  updated_at: string
  scans?: MriScan[] | null
}

export interface UserProfile {
  id: string
  user_id: string
  date_of_birth?: string | null
  gender?: string | null
  phone?: string | null
  emergency_contact?: string | null
  medical_notes?: string | null
  preferred_language: string
  updated_at: string
}

export interface ConsentRecord {
  id: string
  consent_type: string
  accepted: boolean
  version: string
  accepted_at?: string | null
  revoked_at?: string | null
  created_at: string
}

export interface AccountMe extends User {
  profile?: UserProfile | null
  latest_consent?: ConsentRecord | null
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface MriPrediction {
  id: string
  scan_id: string
  predicted_class?: string | null
  confidence?: number | null
  class_probabilities?: Record<string, number> | null
  model_name: string
  model_version: string
  checkpoint_verified: boolean
  inference_available: boolean
  status_note?: string | null
  research_output: boolean
  disclaimer_text: string
  created_at: string
}

export interface MriAnalysisMetadata {
  id: string
  scan_id: string
  image_width?: number | null
  image_height?: number | null
  num_slices: number
  is_volumetric: boolean
  voxel_spacing?: number[] | null
  preprocessing_steps?: string[] | null
  mean_intensity?: number | null
  std_intensity?: number | null
  created_at: string
}

export interface GradCamResult {
  id: string
  scan_id: string
  target_layer?: string | null
  predicted_class?: string | null
  model_version?: string | null
  available: boolean
  has_original: boolean
  has_heatmap: boolean
  has_overlay: boolean
  limitation_note: string
  created_at: string
}

export interface MriScan {
  id: string
  user_id: string
  patient_id?: string | null
  file_name: string
  file_size: number
  mime_type: string
  modality: string
  scan_date?: string | null
  status: 'uploaded' | 'processing' | 'completed' | 'model_unavailable' | 'failed'
  error_message?: string | null
  research_output: boolean
  disclaimer_text: string
  has_preview: boolean
  created_at: string
  updated_at: string
  prediction?: MriPrediction | null
  analysis_metadata?: MriAnalysisMetadata | null
  gradcam?: GradCamResult | null
}

export interface MriVolumeInfo {
  scan_id: string
  is_volumetric: boolean
  planes: {
    axial: number
    coronal: number
    sagittal: number
  }
  radiomic_features?: Record<string, number> | null
}

export interface MriCompareResponse {
  scans: MriScan[]
  comparison_note: string
}

export interface ModelStatus {
  inference_available: boolean
  checkpoint_verified: boolean
  model_name: string
  model_version: string
  architecture?: string | null
  class_labels: string[]
  training_metadata?: Record<string, any> | null
  note: string
}

export interface ClassicalMlStatus {
  inference_available: boolean
  checkpoint_verified: boolean
  best_model_name?: string | null
  model_version: string
  feature_mode?: string | null
  feature_cols: string[]
  available_models: string[]
  class_labels: string[]
  training_metadata?: Record<string, any> | null
  note: string
}

export interface MlEvaluationSummary {
  cnn: ModelStatus
  classical_ml: ClassicalMlStatus
  available_visualizations: string[]
  dataset_sources: Record<string, { name: string; url?: string; access: string; expected_layout: string }>
}

export interface ClinicalMlAnalysis {
  id: string
  user_id: string
  scan_id?: string | null
  model_name: string
  model_version: string
  feature_mode: string
  dataset_source?: string | null
  input_features: Record<string, any>
  predicted_class?: string | null
  confidence?: number | null
  class_probabilities?: Record<string, number> | null
  all_model_predictions?: Record<string, { predicted_class: string; confidence: number; class_probabilities: Record<string, number> }> | null
  inference_available: boolean
  checkpoint_verified: boolean
  status_note?: string | null
  research_output: boolean
  disclaimer_text: string
  created_at: string
}

export interface ExtractedFinding {
  id: string
  report_id: string
  finding_name: string
  finding_key: string
  status: 'present' | 'absent' | 'uncertain' | 'not_mentioned'
  original_sentence?: string | null
  simplified_explanation: string
  source_page?: number | null
  confidence?: number | null
  extraction_method: string
  created_at: string
}

export interface RadiologyReport {
  id: string
  user_id: string
  patient_id?: string | null
  scan_id?: string | null
  file_name: string
  file_size: number
  page_count: number
  is_scanned_pdf: boolean
  ocr_applied: boolean
  extracted_text?: string | null
  status: 'uploaded' | 'processing' | 'completed' | 'failed'
  disclaimer_text: string
  created_at: string
  updated_at: string
  findings: ExtractedFinding[]
}

export interface AssessmentItem {
  item_key: string
  item_label: string
  description: string
  input_type: 'score' | 'select' | 'boolean'
  max_score: number
  options?: { label: string; value: number }[] | null
}

export interface AssessmentTypeInfo {
  assessment_type: 'MMSE' | 'MoCA' | 'CDR' | 'AD8'
  full_name: string
  max_score: number
  optional: boolean
  requires_authorized_material: boolean
  licensing_notice: string
  instructions: string
  items: AssessmentItem[]
}

export interface AssessmentResponseItem {
  id: string
  item_key: string
  item_label: string
  response_value?: any
  item_score: number
  max_item_score: number
  created_at: string
}

export interface AssessmentScoreRecord {
  id: string
  total_score: number
  max_score: number
  percentage: number
  band_label: string
  separate_finding_notice: string
  created_at: string
}

export interface CognitiveAssessment {
  id: string
  user_id: string
  patient_id?: string | null
  assessment_type: 'MMSE' | 'MoCA' | 'CDR' | 'AD8'
  status: 'in_progress' | 'completed'
  administered_date: string
  administration_mode: string
  is_authorized_entry: boolean
  notes?: string | null
  disclaimer_text: string
  completed_at?: string | null
  created_at: string
  updated_at: string
  responses: AssessmentResponseItem[]
  score_record?: AssessmentScoreRecord | null
}

export interface ChatMessage {
  id: string
  conversation_id: string
  role: 'user' | 'assistant'
  content: string
  model_used?: string | null
  context_used: boolean
  disclaimer_included: boolean
  created_at: string
}

export interface ChatConversation {
  id: string
  title: string
  include_personal_context: boolean
  created_at: string
  updated_at: string
  messages: ChatMessage[]
}

export interface GeneratedPdfReport {
  id: string
  user_id: string
  title: string
  file_name: string
  file_size: number
  included_scan_ids: string[]
  included_report_ids: string[]
  included_assessment_ids: string[]
  disclaimer_text: string
  created_at: string
}

export interface ActivityItem {
  id: string
  activity_type: string
  resource_type: string
  resource_id?: string | null
  summary: string
  created_at: string
}

export interface AssessmentTrendPoint {
  date: string
  assessment_type: string
  score: number
  max_score: number
  percentage: number
}

export interface DashboardSummary {
  welcome_name: string
  email: string
  role: string
  total_mri_scans: number
  total_mri_analyses_completed: number
  total_reports_uploaded: number
  total_assessments_completed: number
  total_pdf_reports: number
  total_ml_analyses: number
  cnn_inference_available: boolean
  ml_inference_available: boolean
  groq_configured: boolean
  latest_scan?: MriScan | null
  latest_ml_analysis?: ClinicalMlAnalysis | null
  recent_assessments: CognitiveAssessment[]
  assessment_trends: AssessmentTrendPoint[]
  recent_activity: ActivityItem[]
  research_disclaimer: string
}
