import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Brain, Eye, Flame } from 'lucide-react'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { ResearchDisclaimer } from '@/components/common/ResearchDisclaimer'
import { DemoBadge } from '@/components/neuroscan/DemoBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableHead } from '@/components/ui/table'
import { api } from '@/lib/api'
import type { MriScan, PatientRecord } from '@/types'
import { PredictionStatusLabel } from '@/components/neuroscan/PredictionStatus'

export function PatientDetail() {
  const { id } = useParams()

  const [patient, setPatient] = useState<PatientRecord | null>(null)
  const [scans, setScans] = useState<MriScan[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadPatient()
    loadScans()
  }, [id])

  const loadPatient = async () => {
    setError(null)
    try {
      const patient = await api.getPatient(id!)
      setPatient(patient)
    } catch (err: any) {
      setError(err.message || 'Could not load patient')
    }
  }

  const loadScans = async () => {
    if (!id) return
    setError(null)
    try {
      const patientScans = await api.getPatientScans(id)
      setScans(patientScans)
    } catch (err: any) {
      setError(err.message || 'Could not load scans')
    }
  }

  const getPredictionLabel = (scan: MriScan) => {
    if (!scan.prediction) return 'Pending'
    if (!scan.prediction.inference_available) return 'Model Unavailable'
    return scan.prediction.predicted_class || 'Unknown'
  }

  const getConfidence = (scan: MriScan) => {
    if (!scan.prediction || !scan.prediction.confidence) return null
    return (scan.prediction.confidence * 100).toFixed(1) + '%'
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">
            {patient ? `Patient ${patient.patient_id}` : 'Patient Details'}
          </h1>
          <p className="text-sm text-[#718096] mt-0.5">
            {patient ? `MRI scans and assessment history for ${patient.first_name} ${patient.last_name}` : ''}
          </p>
        </div>
        <DemoBadge />
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Patient Info Card */}
      {patient && (
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="p-4 pb-3">
            <CardTitle className="flex items-center gap-3">
              <Brain className="h-5 w-5 text-[#2463B9]" />
              <span className="font-medium text-[#26364B]">Patient Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <p className="text-xs text-[#718096]">Patient ID</p>
                <p className="font-medium text-[#26364B]">{patient.patient_id}</p>
              </div>
              <div>
                <p className="text-xs text-[#718096]">Full Name</p>
                <p className="font-medium text-[#26364B]">{patient.first_name} {patient.last_name}</p>
              </div>
              <div>
                <p className="text-xs text-[#718096]">Date of Birth</p>
                <p className="font-medium text-[#26364B]">{patient.date_of_birth || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs text-[#718096]">Gender</p>
                <p className="font-medium text-[#26364B]">{patient.gender || 'Not specified'}</p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border">
              <p className="text-xs text-[#718096]">Registered At</p>
              <p className="font-medium text-[#26364B]">{new Date(patient.created_at).toLocaleDateString()}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* MRI Scans Section */}
      {patient && scans.length > 0 ? (
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-semibold text-[#26364B]">MRI Scan History</h2>
              <p className="text-xs text-[#718096] mt-1">{scans.length} scans recorded</p>
            </div>
            <Link
              to="/mri/analysis"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2463B9] hover:underline">
              <Eye className="w-3.5 h-3.5 mr-1.5" /> Upload New Scan
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            <Table>
              <TableHead>
                <tr>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Date</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Scan ID</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Modality</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Status</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Prediction</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3">Confidence</th>
                  <th className="text-xs font-semibold text-[#718096] px-4 py-3 text-right">Actions</th>
                </tr>
              </TableHead>
              <TableBody>
                {scans.map((scan) => (
                  <tr key={scan.id} className="hover:bg-[#F8FAFD]/80 transition-colors">
                    <td className="text-[11px] text-[#718096] px-4 py-3">{scan.scan_date || new Date(scan.created_at).toLocaleDateString()}</td>
                    <td className="text-[11px] font-medium text-[#26364B] px-4 py-3">{scan.id}</td>
                    <td className="text-[11px] text-[#718096] px-4 py-3">{scan.modality}</td>
                    <td className="text-[11px] text-[#718096] px-4 py-3">
                      {scan.status === 'completed' ? 'Completed' : scan.status}
                    </td>
                    <td className="text-[11px] text-[#26364B] px-4 py-3">
                      <PredictionStatusLabel prediction={getPredictionLabel(scan) as any} className="text-xs" />
                    </td>
                    <td className="text-[11px] text-[#718096] px-4 py-3">{getConfidence(scan) || '—'}</td>
                    <td className="text-right px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/prediction-results?scan=${scan.id}`}
                          className="rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-medium text-[#2463B9] transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> Results
                        </Link>
                        {scan.gradcam?.available && (
                          <Link
                            to={`/mri/gradcam?scan=${scan.id}`}
                            className="rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-medium text-[#E68A1E] transition-colors"
                          >
                            <Flame className="h-3.5 w-3.5 mr-1" /> Grad-CAM
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : patient && (
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-semibold text-[#26364B]">MRI Scan History</h2>
            </div>
            <Link
              to="/mri/analysis"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2463B9] hover:underline">
              <Eye className="w-3.5 h-3.5 mr-1.5" /> Upload First Scan
            </Link>
          </CardHeader>
          <CardContent className="p-4 text-center text-[#718096]">
            No MRI scans recorded for this patient yet.
            <p className="mt-2">Upload an MRI scan to get started with analysis.</p>
          </CardContent>
        </Card>
      )}

      {/* Cognitive Assessments Section */}
      {patient && (
        <Card className="border-border shadow-subtle rounded-2xl">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-semibold text-[#26364B]">Cognitive Assessments</h2>
            </div>
            <Link
              to="/assessment"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2463B9] hover:underline">
              <Eye className="w-3.5 h-3.5 mr-1.5" /> Take Assessment
            </Link>
          </CardHeader>
          <CardContent className="p-4 text-center text-[#718096]">
            Assessment tracking coming soon.
          </CardContent>
        </Card>
      )}

      {/* Research Disclaimer */}
      <ResearchDisclaimer compact />
    </div>
  )
}