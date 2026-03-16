'use client'

import { useState, useRef, useCallback } from 'react'
import { Upload, X, FileText, Image, File, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, formatFileSize } from '@/lib/utils'

const ACCEPTED_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf',
  'text/plain', 'text/csv',
]
const MAX_MB = parseInt(process.env.NEXT_PUBLIC_MAX_FILE_SIZE_MB ?? '20')
const MAX_BYTES = MAX_MB * 1024 * 1024

interface UploadedFile {
  file: File
  id: string                          // local temp id
  status: 'pending' | 'uploading' | 'done' | 'error'
  error?: string
  evidenceId?: string                 // server-assigned id after upload
}

interface Props {
  caseId: string
  onUploaded?: (evidenceId: string) => void
  onAllDone?: () => void
}

export function EvidenceUploader({ caseId, onUploaded, onAllDone }: Props) {
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [attested, setAttested] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const addFiles = useCallback((incoming: FileList | File[]) => {
    const arr = Array.from(incoming)
    const newFiles: UploadedFile[] = []

    for (const file of arr) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        newFiles.push({
          file,
          id: Math.random().toString(36).slice(2),
          status: 'error',
          error: 'File type not supported',
        })
        continue
      }
      if (file.size > MAX_BYTES) {
        newFiles.push({
          file,
          id: Math.random().toString(36).slice(2),
          status: 'error',
          error: `Too large (max ${MAX_MB}MB)`,
        })
        continue
      }
      newFiles.push({
        file,
        id: Math.random().toString(36).slice(2),
        status: 'pending',
      })
    }

    setFiles((prev) => [...prev, ...newFiles])
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files)
    },
    [addFiles]
  )

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files)
    }
    // Reset input so the same file can be re-added if removed
    e.target.value = ''
  }

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }

  const uploadAll = async () => {
    const pending = files.filter((f) => f.status === 'pending')
    if (pending.length === 0) return

    setIsUploading(true)

    for (const item of pending) {
      setFiles((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: 'uploading' } : f))
      )

      try {
        const formData = new FormData()
        formData.append('file', item.file)
        formData.append('attested', 'true')

        const res = await fetch(`/api/cases/${caseId}/evidence`, {
          method: 'POST',
          body: formData,
        })

        const data = await res.json()

        if (!res.ok) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? { ...f, status: 'error', error: data.error ?? 'Upload failed' }
                : f
            )
          )
        } else {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? { ...f, status: 'done', evidenceId: data.evidence.id }
                : f
            )
          )
          onUploaded?.(data.evidence.id)
        }
      } catch {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, status: 'error', error: 'Network error — try again' }
              : f
          )
        )
      }
    }

    setIsUploading(false)
    onAllDone?.()
  }

  const pendingCount = files.filter((f) => f.status === 'pending').length
  const doneCount = files.filter((f) => f.status === 'done').length
  const errorCount = files.filter((f) => f.status === 'error').length

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
          isDragging
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="sr-only"
          multiple
          accept={ACCEPTED_TYPES.join(',')}
          onChange={handleFileChange}
        />
        <Upload className="h-8 w-8 text-gray-300 mx-auto mb-3" />
        <p className="text-sm font-medium text-gray-700">
          {isDragging ? 'Drop files here' : 'Drag & drop files here'}
        </p>
        <p className="text-xs text-gray-400 mt-1">
          or <span className="text-blue-600 underline">browse your device</span>
        </p>
        <p className="text-xs text-gray-400 mt-2">
          Images (JPEG/PNG/WebP/GIF), PDF, plain text · Max {MAX_MB}MB per file
        </p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex items-center gap-3 p-3 rounded-lg border',
                item.status === 'done' && 'border-green-200 bg-green-50',
                item.status === 'error' && 'border-red-200 bg-red-50',
                item.status === 'uploading' && 'border-blue-200 bg-blue-50',
                item.status === 'pending' && 'border-gray-200 bg-white'
              )}
            >
              {/* Icon */}
              <div className="shrink-0">
                {item.status === 'done' ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : item.status === 'error' ? (
                  <AlertCircle className="h-5 w-5 text-red-500" />
                ) : item.status === 'uploading' ? (
                  <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                ) : (
                  <FileTypeIcon mimeType={item.file.type} />
                )}
              </div>

              {/* Name + size */}
              <div className="flex-1 min-w-0">
                <p className={cn(
                  'text-sm font-medium truncate',
                  item.status === 'error' ? 'text-red-700' : 'text-gray-900'
                )}>
                  {item.file.name}
                </p>
                <p className={cn(
                  'text-xs',
                  item.status === 'error' ? 'text-red-500' : 'text-gray-400'
                )}>
                  {item.error ?? formatFileSize(item.file.size)}
                </p>
              </div>

              {/* Remove (only for non-uploading) */}
              {item.status !== 'uploading' && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeFile(item.id) }}
                  className="shrink-0 text-gray-300 hover:text-gray-500"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      {pendingCount > 0 && (
        <>
          {/* Attestation declaration */}
          <div className="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 p-3 mt-3">
            <input
              type="checkbox"
              id="attest-evidence"
              checked={attested}
              onChange={(e) => setAttested(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-amber-300 accent-amber-600 cursor-pointer"
            />
            <label htmlFor="attest-evidence" className="text-xs text-amber-800 leading-relaxed cursor-pointer">
              <strong>Declaration of authenticity:</strong> I declare that all evidence I upload is genuine,
              unaltered, and obtained lawfully. I understand that submitting fabricated or doctored evidence
              may expose me to legal liability.
            </label>
          </div>
          <Button onClick={uploadAll} disabled={!attested || isUploading} className="w-full gap-2">
            {isUploading ? (
              <><Loader2 className="h-4 w-4 animate-spin" />Uploading…</>
            ) : (
              <><Upload className="h-4 w-4" />Upload {pendingCount} file{pendingCount !== 1 ? 's' : ''}</>
            )}
          </Button>
        </>
      )}

      {/* Summary */}
      {(doneCount > 0 || errorCount > 0) && pendingCount === 0 && (
        <p className="text-sm text-center text-gray-500">
          {doneCount > 0 && (
            <span className="text-green-600 font-medium">{doneCount} uploaded</span>
          )}
          {doneCount > 0 && errorCount > 0 && ' · '}
          {errorCount > 0 && (
            <span className="text-red-600 font-medium">{errorCount} failed</span>
          )}
        </p>
      )}
    </div>
  )
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) return <Image className="h-5 w-5 text-blue-400" />
  if (mimeType === 'application/pdf') return <FileText className="h-5 w-5 text-red-400" />
  return <File className="h-5 w-5 text-gray-400" />
}
