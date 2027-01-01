import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { MriScan, PatientRecord } from '@/types'
import { PredictionStatusLabel } from '@/components/neuroscan/PredictionStatus'

export function ProfileSettings() {
  const navigate = useNavigate()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [patientScans, setPatientScans] = useState<MriScan[]>([])
  const [search, setSearch] = useState('')
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [form, setForm] = useState<{
    first_name: string
    last_name: string
    date_of_birth: string
    gender: string | null
    patient_id: string
    consent_given: boolean
  }>({
    first_name: '',
    last_name: '',
    date_of_birth: '',
    gender: null,
    patient_id: '',
    consent_given: false,
  })

  const loadPatients = useCallback(async () => {
    try {
      const list = await api.listPatients()
      setPatients(list)
      setSelectedPatient((prev) => {
        if (prev) {
          const updated = list.find((p) => p.id === prev.id)
          if (updated) return updated
        }
        return list.length > 0 ? list[0] : null
      })
    } catch (err: any) {
      // Non-fatal: UI still renders empty directory.
    }
  }, [])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  useEffect(() => {
    if (!selectedPatient) {
      setPatientScans([])
      return
    }
    api.getPatientScans(selectedPatient.id)
      .then(setPatientScans)
      .catch(() => setPatientScans([]))
  }, [selectedPatient])

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return patients
    return patients.filter(
      (p) =>
        p.first_name.toLowerCase().includes(q) ||
        p.last_name.toLowerCase().includes(q) ||
        p.patient_id.toLowerCase().includes(q),
    )
  }, [patients, search])

  const patientAge = (dob: string | null | undefined) => {
    if (!dob) return '—'
    const birth = new Date(dob)
    const today = new Date()
    let age = today.getFullYear() - birth.getFullYear()
    const m = today.getMonth() - birth.getMonth()
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1
    return String(age)
  }

  const openAddModal = () => {
    setEditingId(null)
    setFormError(null)
    setForm({ first_name: '', last_name: '', date_of_birth: '', gender: null, patient_id: '', consent_given: false })
    setModalOpen(true)
  }

  const openEditModal = (p: PatientRecord) => {
    setEditingId(p.id)
    setFormError(null)
    setForm({
      first_name: p.first_name,
      last_name: p.last_name,
      date_of_birth: p.date_of_birth ?? '',
      gender: p.gender ?? null,
      patient_id: p.patient_id,
      consent_given: p.consent_given,
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.first_name.trim() || !form.last_name.trim() || !form.patient_id.trim()) return
    setFormError(null)

    try {
      if (editingId) {
        await api.updatePatient(editingId, {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          date_of_birth: form.date_of_birth || null,
          gender: form.gender,
          consent_given: form.consent_given,
        })
        await loadPatients()
      } else {
        const created = await api.createPatient({
          patient_id: form.patient_id.trim(),
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          date_of_birth: form.date_of_birth || null,
          gender: form.gender ?? undefined,
          consent_given: form.consent_given,
        })
        setSelectedPatient(created)
        await loadPatients()
      }
      setModalOpen(false)
    } catch (err: any) {
      setFormError(err.message || 'Failed to save patient')
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this patient? This action cannot be undone.')) return
    try {
      await api.deletePatient(id)
      setPatients((prev) => prev.filter((p) => p.id !== id))
      if (selectedPatient?.id === id) {
        setSelectedPatient(patients.find((p) => p.id !== id) ?? null)
      }
    } catch (err: any) {
      // Non-fatal.
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Patient Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            View, add, edit, and manage patient records and MRI history.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition-all"
        >
          <UserPlus className="h-4 w-4" />
          Add New Patient
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Patient Directory Table */}
        <section className="lg:col-span-7 glass-card overflow-hidden">
          <div className="p-4 border-b border-[#E2ECF7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                Patients ({filteredPatients.length})
              </h2>
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or ID..."
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] text-xs text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2ECF7] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Consent</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2ECF7] text-xs">
                {filteredPatients.map((p) => {
                  const isSelected = selectedPatient?.id === p.id
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedPatient(p)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#EFF6FF]/75' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F172A]">{p.patient_id}</p>
                        <p className="text-[11px] text-[#64748B] font-mono">{p.id.slice(0, 8)}...</p>
                        <p className="text-[11px] text-[#64748B]">{p.first_name} {p.last_name}</p>
                      </td>
                      <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                        {patientAge(p.date_of_birth)} yrs &bull; {p.gender ?? '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            p.consent_given
                              ? 'bg-[#ECFDF5] text-[#10B981]'
                              : 'bg-[#EFF6FF] text-[#2563EB]'
                          }`}
                        >
                          {p.consent_given ? 'Consent Given' : 'No Consent'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          className="inline-flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            title="Edit Patient"
                            className="rounded-lg border border-[#E2ECF7] bg-white hover:bg-[#EFF6FF] p-1.5 text-[#475569] hover:text-[#2563EB]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            title="Delete Patient"
                            className="rounded-lg border border-[#E2ECF7] bg-white hover:bg-red-50 p-1.5 text-[#475569] hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredPatients.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-[#64748B]">
                      No patients match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Selected Patient Info, MRI History */}
        <aside className="lg:col-span-5 glass-card p-5 space-y-5">
          {selectedPatient ? (
            <>
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E2ECF7]">
                <div>
                  <span className="text-[11px] font-mono font-semibold text-[#2563EB]">
                    {selectedPatient.patient_id}
                  </span>
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    {selectedPatient.first_name} {selectedPatient.last_name}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {patientAge(selectedPatient.date_of_birth)} yrs &bull; {selectedPatient.gender ?? '—'}
                    &bull; Registered {new Date(selectedPatient.created_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEditModal(selectedPatient)}
                  className="rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#2563EB]"
                >
                  Edit
                </button>
              </div>

              {/* Past MRI History for this Patient */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-[#2563EB]" />
                    Past MRI History
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate('/history')}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                  >
                    Full History
                  </button>
                </div>

                <div className="divide-y divide-[#E2ECF7] rounded-xl border border-[#E2ECF7] bg-white">
                  {patientScans.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#64748B]">
                      No MRI scans for this patient yet.
                    </div>
                  ) : (
                    patientScans.slice(0, 3).map((scan) => (
                      <div
                        key={scan.id}
                        className="p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate">{scan.file_name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-[#64748B]">
                              {new Date(scan.created_at).toLocaleDateString()}
                            </span>
                            <PredictionStatusLabel
                              prediction={(scan.prediction?.predicted_class ?? 'Normal') as any}
                              className="text-[11px]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/prediction-results?scan=${scan.id}`)}
                            title="View MRI Result"
                            className="rounded-lg border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] p-1.5 text-[#475569] hover:text-[#2563EB]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => api.downloadScanFile(scan.id, scan.file_name)}
                            title="Download Scan"
                            className="rounded-lg border border-[#E2ECF7] bg-[#F8FAFC] hover:bg-[#EFF6FF] p-1.5 text-[#475569] hover:text-[#2563EB]"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/mri/analysis')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold py-2.5 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New MRI Scan
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/reports')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] text-[#1E293B] text-xs font-semibold py-2.5 transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                  View Reports
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[#64748B]">
              Select a patient from the directory to view their details and MRI history.
            </div>
          )}
        </aside>
      </div>

      {/* Add / Edit Patient Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E2ECF7] shadow-elevated p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F172A]">
                {editingId ? 'Edit Patient Information' : 'Add New Patient'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F2F6FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  {formError}
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#475569]">Patient ID *</label>
                <input
                  required
                  disabled={Boolean(editingId)}
                  type="text"
                  value={form.patient_id}
                  onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
                  placeholder="e.g. PT-001"
                  className="mt-1 w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs text-[#1E293B] disabled:opacity-60"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#475569]">First Name *</label>
                  <input
                    required
                    type="text"
                    value={form.first_name}
                    onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                    placeholder="John"
                    className="mt-1 w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs text-[#1E293B]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#475569]">Last Name *</label>
                  <input
                    required
                    type="text"
                    value={form.last_name}
                    onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                    placeholder="Doe"
                    className="mt-1 w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs text-[#1E293B]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#475569]">Date of Birth</label>
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="mt-1 w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs text-[#1E293B]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#475569]">Gender</label>
                  <select
                    value={form.gender ?? ''}
                    onChange={(e) => setForm({ ...form, gender: e.target.value || null })}
                    className="mt-1 w-full h-9 rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] px-3 text-xs text-[#1E293B]"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-xs text-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consent_given}
                  onChange={(e) => setForm({ ...form, consent_given: e.target.checked })}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                />
                <span>Patient consent given for research &amp; MRI analysis</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#E2ECF7] px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-4 py-2 text-xs font-semibold shadow-sm"
                >
                  {editingId ? 'Save Changes' : 'Add Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
