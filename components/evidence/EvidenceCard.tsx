'use client'

import { useState } from 'react'
import { FileText, Image, File, Trash2, Eye, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn, formatFileSize, formatDate } from '@/lib/utils'

interface EvidenceFact {
  id: string
  statementText: string
  detectedAmount: number | null
  detectedDate: string | null
  admissionFlag: boolean
  paymentFlag: boolean
  agreementFlag: boolean
  confidence: number
  supportsSide: string | null
}

interface Evidence {
  id: string
  originalName: string
  fileType: string
  mimeType: string
  fileSize: number
  uploaderId: string
  uploaderRole: string
  processingStatus: string
  uploadedAt: Date | string
  filePath: string
  facts?: EvidenceFact[]
  _count?: { facts: number }
  metadataFlags?: string | null  // JSON
  authenticityScore?: number | null
  authenticityFlags?: string | null  // JSON
  challenges?: Array<{
    id: string
    challengerId: string
    reason: string
    createdAt: string
    challenger: { id: string; name: string | null }
  }>
}

interface Props {
  evidence: Evidence
  caseId: string
  isOwner: boolean
  currentUserId: string
  onDeleted?: (id: string) => void
  onChallengeChange?: () => void
}

const STATUS_STYLES: Record<string, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info' }> = {
  PENDING: { label: 'Pending extraction', variant: 'warning' },
  PROCESSING: { label: 'Extracting…', variant: 'info' },
  COMPLETE: { label: 'Extracted', variant: 'success' },
  FAILED: { label: 'Extraction failed', variant: 'destructive' },
}

export function EvidenceCard({ evidence, caseId, isOwner, currentUserId, onDeleted, onChallengeChange }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const factCount = evidence._count?.facts ?? evidence.facts?.length ?? 0
  const status = STATUS_STYLES[evidence.processingStatus] ?? { label: evidence.processingStatus, variant: 'secondary' as const }
  const fileUrl = `/api/files/${evidence.filePath.replace(/\\/g, '/')}`

  const metaFlags: string[] = evidence.metadataFlags
    ? (JSON.parse(evidence.metadataFlags) as { flags?: string[] }).flags ?? []
    : []
  const authFlags: string[] = evidence.authenticityFlags
    ? JSON.parse(evidence.authenticityFlags) as string[]
    : []
  const challenges = evidence.challenges ?? []
  const myChallenge = challenges.find((c) => c.challengerId === currentUserId)
  const [showChallengeForm, setShowChallengeForm] = useState(false)
  const [challengeReason, setChallengeReason] = useState('')
  const [isChallengingSubmit, setIsChallengingSubmit] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`Remove "${evidence.originalName}"? This cannot be undone.`)) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/cases/${caseId}/evidence/${evidence.id}`, { method: 'DELETE' })
      if (res.ok) onDeleted?.(evidence.id)
    } catch {
      // silent — the parent can handle
    } finally {
      setIsDeleting(false)
    }
  }

  const submitChallenge = async () => {
    if (challengeReason.trim().length < 10) return
    setIsChallengingSubmit(true)
    try {
      const res = await fetch(`/api/cases/${caseId}/evidence/${evidence.id}/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: challengeReason.trim() }),
      })
      if (res.ok) {
        setShowChallengeForm(false)
        setChallengeReason('')
        onChallengeChange?.()
      }
    } finally {
      setIsChallengingSubmit(false)
    }
  }

  const withdrawChallenge = async () => {
    try {
      const res = await fetch(`/api/cases/${caseId}/evidence/${evidence.id}/challenge`, { method: 'DELETE' })
      if (res.ok) onChallengeChange?.()
    } catch {}
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        {/* File icon */}
        <div className="shrink-0">
          <FileTypeIcon type={evidence.fileType} />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{evidence.originalName}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-xs text-gray-400">{formatFileSize(evidence.fileSize)}</span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-400">
              {evidence.uploaderRole === 'CLAIMANT' ? 'Claimant' : 'Respondent'}
            </span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-400">{formatDate(evidence.uploadedAt)}</span>
          </div>
        </div>

        {/* Status + actions */}
        <div className="shrink-0 flex items-center gap-2">
          <Badge variant={status.variant} className="text-xs hidden sm:inline-flex">
            {status.label}
          </Badge>

          {factCount > 0 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
            >
              {factCount} fact{factCount !== 1 ? 's' : ''}
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}

          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-gray-600"
            title="View file"
          >
            <Eye className="h-4 w-4" />
          </a>

          {isOwner && (
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="text-gray-300 hover:text-red-500 transition-colors"
              title="Remove evidence"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Extracted facts */}
      {expanded && evidence.facts && evidence.facts.length > 0 && (
        <div className="border-t border-gray-100 bg-gray-50 px-4 py-3 space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Extracted facts
          </p>
          {evidence.facts.map((fact) => (
            <div key={fact.id} className="flex items-start gap-2 text-sm">
              <div className="shrink-0 mt-0.5">
                <SideIndicator side={fact.supportsSide} />
              </div>
              <div className="flex-1">
                <p className="text-gray-800">{fact.statementText}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {fact.admissionFlag && <FactFlag label="Admission" color="red" />}
                  {fact.paymentFlag && <FactFlag label="Payment" color="green" />}
                  {fact.agreementFlag && <FactFlag label="Agreement" color="blue" />}
                  {fact.detectedAmount && (
                    <span className="text-xs text-gray-500">${fact.detectedAmount}</span>
                  )}
                  {fact.detectedDate && (
                    <span className="text-xs text-gray-500">{fact.detectedDate}</span>
                  )}
                  <span className="text-xs text-gray-400">
                    {Math.round(fact.confidence * 100)}% confidence
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Metadata flags */}
      {metaFlags.length > 0 && (
        <div className="border-t border-amber-100 bg-amber-50 px-4 py-3">
          <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1.5">
            File metadata warnings
          </p>
          {metaFlags.map((flag, i) => (
            <p key={i} className="text-xs text-amber-800 flex items-start gap-1.5">
              <span className="shrink-0 mt-0.5">⚠</span>{flag}
            </p>
          ))}
        </div>
      )}

      {/* Authenticity score */}
      {evidence.authenticityScore !== null && evidence.authenticityScore !== undefined && (
        <div className={cn(
          'border-t px-4 py-3',
          evidence.authenticityScore >= 0.8 ? 'bg-green-50 border-green-100' :
          evidence.authenticityScore >= 0.5 ? 'bg-amber-50 border-amber-100' :
          'bg-red-50 border-red-100'
        )}>
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide" style={{
              color: evidence.authenticityScore >= 0.8 ? '#15803d' :
                     evidence.authenticityScore >= 0.5 ? '#b45309' : '#b91c1c'
            }}>
              AI Authenticity: {Math.round(evidence.authenticityScore * 100)}%
              {evidence.authenticityScore >= 0.8 ? ' — Likely genuine' :
               evidence.authenticityScore >= 0.5 ? ' — Some concerns' : ' — Suspicious'}
            </p>
          </div>
          {authFlags.length > 0 && (
            <div className="mt-1 space-y-0.5">
              {authFlags.map((flag, i) => (
                <p key={i} className="text-xs text-gray-700 flex items-start gap-1.5">
                  <span className="shrink-0">↳</span>{flag}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Existing challenges */}
      {challenges.length > 0 && (
        <div className="border-t border-red-100 bg-red-50 px-4 py-3 space-y-2">
          <p className="text-xs font-semibold text-red-700 uppercase tracking-wide">
            Disputed by opposing party
          </p>
          {challenges.map((ch) => (
            <div key={ch.id} className="text-xs text-red-800">
              <span className="font-medium">{ch.challenger.name ?? 'Party'}:</span>{' '}
              &quot;{ch.reason}&quot;
              {ch.challengerId === currentUserId && (
                <button
                  onClick={withdrawChallenge}
                  className="ml-2 text-red-500 hover:text-red-700 underline"
                >
                  Withdraw
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Challenge form (for opposing party) */}
      {!isOwner && !myChallenge && (
        showChallengeForm ? (
          <div className="border-t border-orange-100 bg-orange-50 px-4 py-3 space-y-2">
            <p className="text-xs font-semibold text-orange-700">Why do you believe this evidence is inauthentic?</p>
            <textarea
              value={challengeReason}
              onChange={(e) => setChallengeReason(e.target.value)}
              placeholder="Describe specifically why you believe this evidence is fabricated or misleading (min. 10 characters)..."
              className="w-full text-xs rounded border border-orange-200 bg-white p-2 resize-none focus:outline-none focus:ring-1 focus:ring-orange-400"
              rows={3}
            />
            <div className="flex gap-2">
              <button
                onClick={submitChallenge}
                disabled={isChallengingSubmit || challengeReason.trim().length < 10}
                className="text-xs px-3 py-1.5 rounded bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {isChallengingSubmit ? 'Submitting…' : 'Submit challenge'}
              </button>
              <button
                onClick={() => { setShowChallengeForm(false); setChallengeReason('') }}
                className="text-xs px-3 py-1.5 rounded border border-orange-200 text-orange-700 hover:bg-orange-100"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t border-gray-100 px-4 py-2">
            <button
              onClick={() => setShowChallengeForm(true)}
              className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-1"
            >
              ⚑ Flag this evidence as suspicious
            </button>
          </div>
        )
      )}
    </div>
  )
}

function FileTypeIcon({ type }: { type: string }) {
  const icons: Record<string, React.ReactNode> = {
    IMAGE: <Image className="h-8 w-8 text-blue-400" />,
    SCREENSHOT: <Image className="h-8 w-8 text-indigo-400" />,
    PDF: <FileText className="h-8 w-8 text-red-400" />,
    TEXT: <FileText className="h-8 w-8 text-gray-400" />,
  }
  return <>{icons[type] ?? <File className="h-8 w-8 text-gray-300" />}</>
}

function SideIndicator({ side }: { side: string | null }) {
  if (side === 'CLAIMANT') return <span className="text-blue-500 font-bold text-xs">C</span>
  if (side === 'RESPONDENT') return <span className="text-purple-500 font-bold text-xs">R</span>
  return <span className="text-gray-300 font-bold text-xs">—</span>
}

function FactFlag({ label, color }: { label: string; color: 'red' | 'green' | 'blue' }) {
  const styles = {
    red: 'bg-red-100 text-red-700',
    green: 'bg-green-100 text-green-700',
    blue: 'bg-blue-100 text-blue-700',
  }
  return (
    <span className={cn('text-xs px-1.5 py-0.5 rounded font-medium', styles[color])}>
      {label}
    </span>
  )
}
