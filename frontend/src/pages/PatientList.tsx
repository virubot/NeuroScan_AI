import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  FileSearch,
  Loader2,
  Plus,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { DemoBadge } from '@/components/neuroscan/DemoBadge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableHead } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useDemoWorkspace } from '@/context/DemoWorkspaceContext'
import { api } from '@/lib/api'
import type { PatientRecord } from '@/types'

const PAGE_SIZE = 10

export function PatientList() {
  const { searchQuery, setSearchQuery } = useDemoWorkspace()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [filterPatientId, setFilterPatientId] = useState<string | undefined>(undefined)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [newPatient, setNewPatient] = useState({
    patient_id: '',
    first_name: '',
    last_name: '',
    date_of_birth: '',
    gender: '',
    consent_given: false,
  })
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const combinedQuery = (searchQuery || '').trim().toLowerCase()

  useEffect(() => {
    loadPatients()
  }, [searchQuery, filterPatientId])

  const loadPatients = async () => {
    setError(null)
    try {
      const list = await api.listPatients()
      setPatients(list)
    } catch (err: any) {
      setError(err.message || 'Could not load patients')
    } finally {
    }
  }

  const filtered = useMemo(() => {
    return patients.filter((patient) => {
      const matchesSearch =
        !combinedQuery ||
        patient.patient_id.toLowerCase().includes(combinedQuery) ||
        patient.first_name.toLowerCase().includes(combinedQuery) ||
        patient.last_name.toLowerCase().includes(combinedQuery)
      const matchesFilter = filterPatientId ? patient.id === filterPatientId : true
      return matchesSearch && matchesFilter
    })
  }, [patients, combinedQuery, filterPatientId])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const pageItems = filtered.slice(startIndex, startIndex + PAGE_SIZE)

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    setCreateError(null)
    try {
      await api.createPatient({
        patient_id: newPatient.patient_id,
        first_name: newPatient.first_name,
        last_name: newPatient.last_name,
        date_of_birth: newPatient.date_of_birth || null,
        gender: newPatient.gender || null,
        consent_given: newPatient.consent_given,
      })
      setCreateModalOpen(false)
      setNewPatient({ patient_id: '', first_name: '', last_name: '', date_of_birth: '', gender: '', consent_given: false })
      loadPatients()
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create patient')
    } finally {
      setCreating(false)
    }
  }

  const handleDeletePatient = async (patientId: string) => {
    if (!window.confirm('Are you sure you want to delete this patient? This action cannot be undone.')) return
    setDeletingId(patientId)
    try {
      await api.deletePatient(patientId)
      loadPatients()
    } catch (err: any) {
      setError(err.message || 'Failed to delete patient')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14243D] tracking-tight">Patient Management</h1>
          <p className="text-sm text-[#718096] mt-0.5">
            View and manage patient records and their MRI scan history
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setCreateModalOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Patient
          </Button>
          <DemoBadge />
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Toolbar */}
      <div className="rounded-2xl bg-white border border-[#E1E7EF] p-6 shadow-subtle">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <div className="relative">
              <FileSearch className="h-4 w-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Search by patient ID, name..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E1E7EF] bg-[#F8FAFD] text-sm text-[#26364B] placeholder:text-[#718096] focus:outline-none focus:border-[#2463B9]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="patient-filter" className="text-xs font-medium text-[#718096]">
              Filter by Scan:
            </label>
            <select
              id="patient-filter"
              value={filterPatientId || ''}
              onChange={(e) => setFilterPatientId(e.target.value || undefined)}
              className="h-9 rounded-lg border border-[#E1E7EF] bg-white px-3 text-xs font-medium text-[#26364B] focus:outline-none focus:border-[#2463B9]"
            >
              <option value="">All Patients</option>
              {patients.length > 0 && patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.first_name} {p.last_name} ({p.patient_id})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Patients Table */}
      {pageItems.length === 0 ? (
        <div className="py-16 px-4 text-center">
          {patients.length === 0 ? (
            <p className="text-sm text-[#26364B]">No patient records found.</p>
          ) : (
            <p className="text-sm text-[#718096]">No patients match your search criteria.</p>
          )}
          {patients.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={loadPatients}
              className="mt-2 rounded-lg border border-[#E1E7EF] px-3 py-1.5 text-xs font-medium text-[#26364B] hover:bg-[#F4F7FB]"
            >
              Refresh
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHead>
              <tr>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3">Patient ID</th>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3">Name</th>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3">DOB</th>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3">Gender</th>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3">Scans</th>
                <th className="text-xs font-semibold text-[#718096] px-4 py-3 text-right">Actions</th>
              </tr>
            </TableHead>
            <TableBody>
              {pageItems.map((patient) => (
                <tr key={patient.id} className="hover:bg-[#F8FAFD]/80 transition-colors">
                  <td className="text-[11px] font-medium text-[#26364B] px-4 py-3 whitespace-nowrap">{patient.patient_id}</td>
                  <td className="text-[11px] text-[#26364B] px-4 py-3">
                    <div className="font-medium truncate">{patient.first_name} {patient.last_name}</div>
                    <div className="text-xs text-[#718096]">{patient.id}</div>
                  </td>
                  <td className="text-[11px] text-[#718096] px-4 py-3">{patient.date_of_birth ? patient.date_of_birth : '—'}</td>
                  <td className="text-[11px] text-[#718096] px-4 py-3">{patient.gender || '—'}</td>
                  <td className="text-[11px] font-medium text-[#2463B9] px-4 py-3">
                    {patient.scans?.length || 0} scans
                  </td>
                  <td className="text-right px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/patients/${patient.id}`}
                        className="rounded-lg border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-medium text-[#2463B9] transition-colors"
                      >
                        View
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeletePatient(patient.id)}
                        disabled={deletingId === patient.id}
                        className="text-red-600 hover:bg-red-50"
                      >
                        {deletingId === patient.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="my-6">
          <div className="flex items-center gap-2">
            <button
              disabled={safePage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 w-8 rounded-lg border border-[#E1E7EF] flex items-center justify-center text-[#26364B] hover:bg-[#F4F7FB] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={cn(
                  'h-8 w-8 rounded-lg text-xs font-semibold transition-colors',
                  safePage === pNum ? 'bg-[#2463B9] text-white' : 'text-[#26364B] hover:bg-[#F4F7FB]',
                )}
              >
                {pNum}
              </button>
            ))}

            <button
              disabled={safePage === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 w-8 rounded-lg border border-[#E1E7EF] flex items-center justify-center text-[#26364B] hover:bg-[#F4F7FB] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="text-xs text-[#718096] ml-4">
            Showing {filtered.length === 0 ? 0 : startIndex + 1}&ndash;{Math.min(startIndex + PAGE_SIZE, filtered.length)} of {filtered.length} results
          </span>
        </nav>
      )}

      {/* Create Patient Modal */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Add New Patient</DialogTitle>
            <DialogDescription>Enter patient details to create a new record.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePatient}>
            <div className="grid gap-4 py-4">
              {createError && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                  {createError}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="patient_id">Patient ID *</Label>
                <Input
                  id="patient_id"
                  value={newPatient.patient_id}
                  onChange={(e) => setNewPatient({ ...newPatient, patient_id: e.target.value })}
                  placeholder="e.g., PT-001"
                  required
                  disabled={creating}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="first_name">First Name *</Label>
                  <Input
                    id="first_name"
                    value={newPatient.first_name}
                    onChange={(e) => setNewPatient({ ...newPatient, first_name: e.target.value })}
                    placeholder="John"
                    required
                    disabled={creating}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="last_name">Last Name *</Label>
                  <Input
                    id="last_name"
                    value={newPatient.last_name}
                    onChange={(e) => setNewPatient({ ...newPatient, last_name: e.target.value })}
                    placeholder="Doe"
                    required
                    disabled={creating}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="date_of_birth">Date of Birth</Label>
                  <Input
                    id="date_of_birth"
                    type="date"
                    value={newPatient.date_of_birth}
                    onChange={(e) => setNewPatient({ ...newPatient, date_of_birth: e.target.value })}
                    disabled={creating}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gender">Gender</Label>
                  <Select value={newPatient.gender} onValueChange={(v) => setNewPatient({ ...newPatient, gender: v })} disabled={creating}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="consent_given"
                  checked={newPatient.consent_given}
                  onChange={(e) => setNewPatient({ ...newPatient, consent_given: e.target.checked })}
                  disabled={creating}
                  className="h-4 w-4 rounded border-[#E1E7EF] text-[#2463B9] focus:ring-[#2463B9]"
                />
                <Label htmlFor="consent_given" className="text-sm text-[#26364B] cursor-pointer">
                  Consent given for research data processing
                </Label>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)} disabled={creating}>
                <X className="h-3.5 w-3.5 mr-1.5" /> Cancel
              </Button>
              <Button type="submit" disabled={creating || !newPatient.patient_id || !newPatient.first_name || !newPatient.last_name}>
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
                Create Patient
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}