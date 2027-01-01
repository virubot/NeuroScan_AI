import { useRef, useState } from 'react'
import { UploadCloud, FolderOpen, AlertCircle, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MriDropzoneProps {
  onFileSelected: (file: File) => void | Promise<void>
  loading?: boolean
  selectedFileName?: string | null
  onClear?: () => void
  compact?: boolean
  className?: string
}

const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.dcm', '.nii', '.nii.gz']

export function MriDropzone({
  onFileSelected,
  loading = false,
  selectedFileName,
  onClear,
  compact = false,
  className,
}: MriDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const validateAndEmit = (file: File | undefined) => {
    if (!file) return
    const lower = file.name.toLowerCase()
    const valid = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))
    if (!valid) {
      setError('Unsupported format. Please select a JPG, PNG, DICOM (.dcm), or NIfTI (.nii, .nii.gz) file.')
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('File exceeds 50 MB upload limit.')
      return
    }
    setError(null)
    void onFileSelected(file)
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!loading) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (!loading) {
            validateAndEmit(e.dataTransfer.files?.[0])
          }
        }}
        className={cn(
          'relative rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-center text-center',
          compact ? 'px-4 py-6' : 'px-6 py-10',
          dragging
            ? 'border-[#2463B9] bg-[#EBF2FC]/60'
            : 'border-[#CBD5E1] bg-[#F8FAFD] hover:border-[#94A3B8]',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.dcm,.nii,.nii.gz,.gz,image/jpeg,image/png,application/gzip"
          className="hidden"
          onChange={(e) => {
            validateAndEmit(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        {loading ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <Loader2 className="h-9 w-9 text-[#2463B9] animate-spin" />
            <p className="text-sm font-medium text-[#26364B]">Running Demo MRI Analysis...</p>
            <p className="text-xs text-[#718096]">Preparing local preview &amp; sample probabilities</p>
          </div>
        ) : (
          <>
            <div className="h-12 w-12 rounded-full bg-[#EBF2FC] flex items-center justify-center mb-3 text-[#2463B9]">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-[#26364B]">Drag &amp; drop your MRI image here</p>
            <p className="text-xs text-[#718096] my-1.5">or</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2463B9] hover:bg-[#1E549E] text-white text-sm font-medium px-4 py-2 shadow-sm transition-colors"
            >
              <FolderOpen className="h-4 w-4" />
              Choose File
            </button>
            <p className="text-xs text-[#718096] mt-3">
              Supported formats: JPG, PNG, DICOM, NIfTI (.nii, .nii.gz)
            </p>
          </>
        )}
      </div>

      {selectedFileName && !loading && (
        <div className="flex items-center justify-between rounded-lg border border-[#E1E7EF] bg-[#F8FAFD] px-3 py-2 text-xs">
          <span className="truncate font-medium text-[#26364B]">
            Selected: <span className="text-[#2463B9]">{selectedFileName}</span>
          </span>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="ml-2 inline-flex items-center gap-1 text-[#718096] hover:text-[#26364B]"
              aria-label="Clear selected file"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
