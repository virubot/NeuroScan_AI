import React, { useRef, useState } from 'react'
import { Upload, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type FileType = 'nifti' | 'pdf' | 'image' | 'mri'

interface FileUploadProps {
  acceptedTypes: string[]
  onFiles: (files: File[]) => void
  type?: FileType
  maxSizeMB?: number
  multiple?: boolean
  disabled?: boolean
}

export function FileUpload({
  acceptedTypes,
  onFiles,
  type = 'mri',
  maxSizeMB = 50,
  multiple = false,
  disabled = false,
}: FileUploadProps) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const typeLabels: Record<FileType, { label: string; ext: string }> = {
    mri: { label: 'Brain MRI scan', ext: '.jpg, .jpeg, .png, .nii, .nii.gz' },
    nifti: { label: 'MRI NIfTI or image file', ext: '.jpg, .jpeg, .png, .nii, .nii.gz' },
    pdf: { label: 'Radiology report PDF', ext: '.pdf' },
    image: { label: 'Image file', ext: '.png, .jpg, .jpeg' },
  }

  const { label, ext } = typeLabels[type]

  const handleFiles = (files: File[]) => {
    setError(null)
    const valid: File[] = []
    for (const file of files) {
      const lower = file.name.toLowerCase()
      const extMatch = acceptedTypes.some((t) => lower.endsWith('.' + t.toLowerCase().replace(/^\./, '')))
      if (!extMatch) {
        setError(`"${file.name}" is not a supported ${label} (${ext}).`)
        continue
      }
      if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
        setError(`"${file.name}" exceeds ${maxSizeMB} MB limit.`)
        continue
      }
      valid.push(file)
    }
    if (valid.length > 0) {
      onFiles(multiple ? valid : [valid[0]])
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    handleFiles(files)
    e.target.value = ''
  }

  return (
    <Card
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (disabled) return
        const files = Array.from(e.dataTransfer.files || [])
        handleFiles(files)
      }}
      className={cn(
        'border-2 border-dashed transition-colors',
        dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
        disabled && 'opacity-60 cursor-not-allowed',
      )}
    >
      <CardContent className="pt-8 pb-8 text-center space-y-4">
        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-1">
            <Upload className="h-6 w-6" />
          </div>
          <CardTitle className="text-base text-foreground">
            {dragging ? `Drop ${label} here` : `Drag & drop your ${label}`}
          </CardTitle>
          <CardDescription>
            Accepted: {ext} • Max {maxSizeMB} MB
          </CardDescription>
        </div>

        {error && (
          <div className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-destructive/5 border border-destructive/20 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <input
            ref={inputRef}
            type="file"
            accept={acceptedTypes.map((t) => `.${t.replace(/^\./, '')}`).join(',')}
            onChange={handleInputChange}
            className="sr-only"
            disabled={disabled}
            multiple={multiple}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={disabled}
          >
            Choose file
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
