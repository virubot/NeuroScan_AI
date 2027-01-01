export type PredictionClass =
  | 'Normal'
  | 'Mild Dementia'
  | 'Moderate Dementia'
  | 'Severe Dementia'

export interface ClassProbabilities {
  Normal: number
  'Mild Dementia': number
  'Moderate Dementia': number
  'Severe Dementia': number
}

export interface DemoScanRecord {
  id: string
  patientId: string
  date: string
  isoDate: string
  fileName: string
  modality: string
  imageUrl: string
  prediction: PredictionClass
  confidence: number
  probabilities: ClassProbabilities
  slices: number
  resolution: string
  notes: string
  isDemo: true
}

export interface CognitiveDomainScore {
  key: 'memory' | 'attention' | 'language' | 'executive'
  label: string
  score: number
  maxScore: number
  percentage: number
  status: 'Normal' | 'Monitor'
}

export interface CognitiveQuestion {
  id: string
  domain: 'memory' | 'attention' | 'language' | 'executive'
  domainLabel: string
  prompt: string
  options: { label: string; score: number }[]
  maxScore: number
}

export interface DemoNotification {
  id: string
  title: string
  description: string
  time: string
  unread: boolean
  route: string
}

export interface AppSettingsState {
  defaultView: string
  reportFormat: 'PDF' | 'HTML'
  autoAnalysis: boolean
  compactMode: boolean
  highContrastViewer: boolean
  notifyAnalysisComplete: boolean
  notifyCognitiveReminder: boolean
  notifyWeeklyDigest: boolean
}

export const DEMO_PATIENT = {
  id: 'NS-001247',
  name: 'John Doe',
  initials: 'JD',
  age: 64,
  email: 'john.doe@demo.neuroscan.ai',
}

export const DEMO_OVERVIEW_STATS = [
  {
    id: 'patients',
    label: 'Total Patients',
    value: '247',
    trend: '12%',
    trendUp: true,
    color: 'purple' as const,
    sparkline: [18, 22, 20, 27, 25, 32, 30, 38],
  },
  {
    id: 'scans',
    label: 'Scans Analyzed',
    value: '1,024',
    trend: '18%',
    trendUp: true,
    color: 'blue' as const,
    sparkline: [20, 24, 29, 27, 34, 38, 41, 46],
  },
  {
    id: 'accuracy',
    label: 'Sample Benchmark',
    value: '96.4%',
    trend: '0.3%',
    trendUp: true,
    color: 'teal' as const,
    sparkline: [88, 90, 89, 92, 93, 94, 95, 96],
  },
  {
    id: 'time',
    label: 'Avg. Analysis Time',
    value: '~ 8s',
    trend: 'Demo',
    trendUp: true,
    color: 'amber' as const,
    sparkline: [14, 13, 12, 11, 10, 9, 8.5, 8],
  },
]

export const SAMPLE_MRI_GALLERY = [
  {
    id: 'sample-normal',
    title: 'Sample A — Axial T1 (Normal)',
    fileName: 'OAS1_0001_MR1_axial.jpg',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal' as PredictionClass,
    confidence: 96.4,
    probabilities: {
      Normal: 96.4,
      'Mild Dementia': 2.1,
      'Moderate Dementia': 0.9,
      'Severe Dementia': 0.6,
    },
    notes: 'Preserved cortical volume and symmetrical ventricular geometry (Sample Demo).',
  },
  {
    id: 'sample-mild',
    title: 'Sample B — Sagittal/Axial (Mild)',
    fileName: 'OAS1_0137_MR1_mpr3.jpg',
    imageUrl: '/samples/sample-mild.jpg',
    prediction: 'Mild Dementia' as PredictionClass,
    confidence: 87.2,
    probabilities: {
      Normal: 8.4,
      'Mild Dementia': 87.2,
      'Moderate Dementia': 3.6,
      'Severe Dementia': 0.8,
    },
    notes: 'Subtle medial temporal lobe prominence noted in illustrative sample.',
  },
  {
    id: 'sample-moderate',
    title: 'Sample C — Axial T1 (Moderate)',
    fileName: 'OAS1_0298_MR1_mpr2.jpg',
    imageUrl: '/samples/sample-moderate.jpg',
    prediction: 'Moderate Dementia' as PredictionClass,
    confidence: 78.5,
    probabilities: {
      Normal: 4.2,
      'Mild Dementia': 14.1,
      'Moderate Dementia': 78.5,
      'Severe Dementia': 3.2,
    },
    notes: 'Enlarged sulcal spaces and ventricular dilation in illustrative sample.',
  },
]

export const INITIAL_DEMO_SCANS: DemoScanRecord[] = [
  {
    id: 'SCN-2025-1202',
    patientId: 'NS-001247',
    date: 'Dec 2, 2025',
    isoDate: '2025-12-02',
    fileName: 'brain_mri_axial_dec02.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 96.4,
    probabilities: {
      Normal: 96.4,
      'Mild Dementia': 2.1,
      'Moderate Dementia': 0.9,
      'Severe Dementia': 0.6,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Illustrative demo scan showing normal range pattern.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-1118',
    patientId: 'NS-001247',
    date: 'Nov 18, 2025',
    isoDate: '2025-11-18',
    fileName: 'brain_mri_followup_nov18.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-mild.jpg',
    prediction: 'Mild Dementia',
    confidence: 87.2,
    probabilities: {
      Normal: 8.4,
      'Mild Dementia': 87.2,
      'Moderate Dementia': 3.6,
      'Severe Dementia': 0.8,
    },
    slices: 164,
    resolution: '256 x 256 px',
    notes: 'Illustrative demo scan with mild dementia sample classification.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-1030',
    patientId: 'NS-001247',
    date: 'Oct 30, 2025',
    isoDate: '2025-10-30',
    fileName: 'brain_mri_baseline_oct30.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 95.1,
    probabilities: {
      Normal: 95.1,
      'Mild Dementia': 3.2,
      'Moderate Dementia': 1.1,
      'Severe Dementia': 0.6,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Baseline demo MRI scan within normal illustrative range.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0915',
    patientId: 'NS-001247',
    date: 'Sep 15, 2025',
    isoDate: '2025-09-15',
    fileName: 'brain_mri_cohort_sep15.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-moderate.jpg',
    prediction: 'Moderate Dementia',
    confidence: 72.5,
    probabilities: {
      Normal: 6.0,
      'Mild Dementia': 17.5,
      'Moderate Dementia': 72.5,
      'Severe Dementia': 4.0,
    },
    slices: 160,
    resolution: '256 x 256 px',
    notes: 'Cohort reference sample for moderate dementia visualization.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0820',
    patientId: 'NS-001247',
    date: 'Aug 20, 2025',
    isoDate: '2025-08-20',
    fileName: 'brain_mri_screen_aug20.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 94.8,
    probabilities: {
      Normal: 94.8,
      'Mild Dementia': 3.5,
      'Moderate Dementia': 1.2,
      'Severe Dementia': 0.5,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Initial screening demo scan.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0711',
    patientId: 'NS-001247',
    date: 'Jul 11, 2025',
    isoDate: '2025-07-11',
    fileName: 'brain_mri_axial_jul11.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 93.9,
    probabilities: {
      Normal: 93.9,
      'Mild Dementia': 4.1,
      'Moderate Dementia': 1.4,
      'Severe Dementia': 0.6,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Annual wellness demo scan.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0604',
    patientId: 'NS-001247',
    date: 'Jun 4, 2025',
    isoDate: '2025-06-04',
    fileName: 'brain_mri_review_jun04.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-mild.jpg',
    prediction: 'Mild Dementia',
    confidence: 82.4,
    probabilities: {
      Normal: 11.2,
      'Mild Dementia': 82.4,
      'Moderate Dementia': 5.1,
      'Severe Dementia': 1.3,
    },
    slices: 164,
    resolution: '256 x 256 px',
    notes: 'Follow-up research sample.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0519',
    patientId: 'NS-001247',
    date: 'May 19, 2025',
    isoDate: '2025-05-19',
    fileName: 'brain_mri_axial_may19.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 95.7,
    probabilities: {
      Normal: 95.7,
      'Mild Dementia': 2.8,
      'Moderate Dementia': 1.0,
      'Severe Dementia': 0.5,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Routine checkup demo image.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0408',
    patientId: 'NS-001247',
    date: 'Apr 8, 2025',
    isoDate: '2025-04-08',
    fileName: 'brain_mri_axial_apr08.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 94.2,
    probabilities: {
      Normal: 94.2,
      'Mild Dementia': 3.9,
      'Moderate Dementia': 1.3,
      'Severe Dementia': 0.6,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Demo reference scan.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0301',
    patientId: 'NS-001247',
    date: 'Mar 1, 2025',
    isoDate: '2025-03-01',
    fileName: 'brain_mri_axial_mar01.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-mild.jpg',
    prediction: 'Mild Dementia',
    confidence: 85.0,
    probabilities: {
      Normal: 9.8,
      'Mild Dementia': 85.0,
      'Moderate Dementia': 4.1,
      'Severe Dementia': 1.1,
    },
    slices: 164,
    resolution: '256 x 256 px',
    notes: 'Demo reference scan.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0214',
    patientId: 'NS-001247',
    date: 'Feb 14, 2025',
    isoDate: '2025-02-14',
    fileName: 'brain_mri_axial_feb14.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 96.0,
    probabilities: {
      Normal: 96.0,
      'Mild Dementia': 2.5,
      'Moderate Dementia': 1.0,
      'Severe Dementia': 0.5,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Demo reference scan.',
    isDemo: true,
  },
  {
    id: 'SCN-2025-0110',
    patientId: 'NS-001247',
    date: 'Jan 10, 2025',
    isoDate: '2025-01-10',
    fileName: 'brain_mri_axial_jan10.jpg',
    modality: 'T1-Weighted MRI',
    imageUrl: '/samples/sample-normal.jpg',
    prediction: 'Normal',
    confidence: 95.3,
    probabilities: {
      Normal: 95.3,
      'Mild Dementia': 3.1,
      'Moderate Dementia': 1.1,
      'Severe Dementia': 0.5,
    },
    slices: 176,
    resolution: '256 x 256 px',
    notes: 'Demo reference scan.',
    isDemo: true,
  },
]

export const DEMO_MODEL_PERFORMANCE = [
  { label: 'Accuracy (Demo)', value: '96.4%', key: 'accuracy' },
  { label: 'Precision (Demo)', value: '95.8%', key: 'precision' },
  { label: 'Recall (Demo)', value: '96.1%', key: 'recall' },
  { label: 'F1 Score (Demo)', value: '95.9%', key: 'f1' },
]

export const INITIAL_COGNITIVE_DOMAINS: CognitiveDomainScore[] = [
  { key: 'memory', label: 'Memory', score: 24, maxScore: 25, percentage: 95, status: 'Normal' },
  { key: 'attention', label: 'Attention', score: 22.5, maxScore: 25, percentage: 90, status: 'Normal' },
  { key: 'language', label: 'Language', score: 23.2, maxScore: 25, percentage: 93, status: 'Normal' },
  { key: 'executive', label: 'Executive Function', score: 23.5, maxScore: 25, percentage: 94, status: 'Normal' },
]

export const COGNITIVE_QUESTIONS: CognitiveQuestion[] = [
  {
    id: 'q1',
    domain: 'memory',
    domainLabel: 'Memory',
    prompt: 'Delayed Recall: How many of the 5 target words (Apple, Watch, Table, Penny, River) were recalled after 5 minutes?',
    options: [
      { label: 'All 5 words recalled accurately', score: 5 },
      { label: '4 words recalled accurately', score: 4 },
      { label: '2–3 words recalled with cueing', score: 3 },
      { label: '0–1 words recalled', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q2',
    domain: 'memory',
    domainLabel: 'Memory',
    prompt: 'Orientation to Time & Place: Identify current year, season, month, day of week, and clinic location.',
    options: [
      { label: '5/5 items answered correctly', score: 5 },
      { label: '4/5 items answered correctly', score: 4 },
      { label: '2–3/5 items answered correctly', score: 2 },
      { label: '0–1/5 items answered correctly', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q3',
    domain: 'attention',
    domainLabel: 'Attention',
    prompt: 'Serial 7s Subtraction: Subtract 7 from 100 five consecutive times (93, 86, 79, 72, 65).',
    options: [
      { label: 'All 5 subtractions correct', score: 5 },
      { label: '4 subtractions correct', score: 4 },
      { label: '2–3 subtractions correct', score: 3 },
      { label: '0–1 subtractions correct', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q4',
    domain: 'attention',
    domainLabel: 'Attention',
    prompt: 'Digit Span Backward: Repeat the sequence 7-4-9-2 in reverse order.',
    options: [
      { label: 'Repeated accurately on first attempt', score: 5 },
      { label: 'Repeated accurately on second attempt', score: 4 },
      { label: 'Partial sequence recalled', score: 2 },
      { label: 'Unable to repeat sequence', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q5',
    domain: 'language',
    domainLabel: 'Language',
    prompt: 'Object Naming & Repetition: Name common objects and repeat "No ifs, ands, or buts" clearly.',
    options: [
      { label: 'Fluent naming and exact repetition', score: 5 },
      { label: 'Minor hesitation, accurate overall', score: 4 },
      { label: 'Word-finding difficulty observed', score: 2 },
      { label: 'Significant naming/repetition errors', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q6',
    domain: 'language',
    domainLabel: 'Language',
    prompt: 'Verbal Fluency: Name as many animals as possible in 60 seconds.',
    options: [
      { label: '15+ distinct animals', score: 5 },
      { label: '11–14 distinct animals', score: 4 },
      { label: '7–10 distinct animals', score: 2 },
      { label: 'Fewer than 7 animals', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q7',
    domain: 'executive',
    domainLabel: 'Executive Function',
    prompt: 'Clock Drawing Test: Draw a clock face with all numbers and hands set to 11:10.',
    options: [
      { label: 'Contour, numbers, and hands all accurate', score: 5 },
      { label: 'Minor spacing error, hands accurate', score: 4 },
      { label: 'Number or hand placement errors', score: 2 },
      { label: 'Unable to complete clock structure', score: 1 },
    ],
    maxScore: 5,
  },
  {
    id: 'q8',
    domain: 'executive',
    domainLabel: 'Executive Function',
    prompt: 'Alternating Trail Making: Connect 1-A-2-B-3-C-4-D-5-E in alternating order.',
    options: [
      { label: 'Completed smoothly without errors', score: 5 },
      { label: 'Completed with 1 self-corrected error', score: 4 },
      { label: 'Multiple sequencing errors', score: 2 },
      { label: 'Unable to maintain alternating rule', score: 1 },
    ],
    maxScore: 5,
  },
]

export const INITIAL_NOTIFICATIONS: DemoNotification[] = [
  {
    id: 'notif-1',
    title: 'Sample MRI Analysis Ready',
    description: 'Demo scan SCN-2025-1202 completed with 96.4% illustrative confidence.',
    time: '12m ago',
    unread: true,
    route: '/prediction-results',
  },
  {
    id: 'notif-2',
    title: 'Cognitive Assessment Summary',
    description: 'Sample MMSE score (92/100) is available for review in Reports.',
    time: '2h ago',
    unread: true,
    route: '/assessment',
  },
]

export const DEFAULT_SETTINGS: AppSettingsState = {
  defaultView: 'Dashboard',
  reportFormat: 'PDF',
  autoAnalysis: true,
  compactMode: false,
  highContrastViewer: true,
  notifyAnalysisComplete: true,
  notifyCognitiveReminder: true,
  notifyWeeklyDigest: false,
}

export const FAQ_ITEMS = [
  {
    q: 'How accurate is NeuroScan AI?',
    a: 'All metrics shown in this frontend preview (such as 96.4%) are illustrative DEMO / SAMPLE DATA placeholders. Once connected to the FastAPI backend and trained CNN/ML checkpoints, real evaluation metrics from your dataset will be displayed.',
  },
  {
    q: 'What MRI formats are supported?',
    a: 'The frontend upload panel supports standard image previews (JPG, JPEG, PNG) and accepts DICOM (.dcm) file selection for workflow testing. NIfTI (.nii, .nii.gz) volumetric support is designed for the backend pipeline.',
  },
  {
    q: 'Can I download my results?',
    a: 'Yes. Both the Scan History and Reports pages provide working frontend download actions (generating a clean downloadable summary file or triggering browser print-to-PDF).',
  },
  {
    q: 'Is my data secure?',
    a: 'In this frontend-only mode, uploaded images and assessment responses remain strictly in your browser memory/local state and are never transmitted to any external server.',
  },
]
