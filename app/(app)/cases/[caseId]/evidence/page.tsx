'use client'

import { useState, useEffect, useCallback, use } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { ArrowLeft, Brain, Loader2, AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EvidenceUploader } from '@/components/evidence/EvidenceUploader'
import { EvidenceCard } from '@/components/evidence/EvidenceCard'

interface EvidenceItem {
  id: string
  originalName: string
  fileType: string
  mimeType: string
  fileSize: number
  uploaderRole: string
  uploaderId: string
  processingStatus: string
  uploadedAt: string
  filePath: string
  metadataFlags?: string | null
  authenticityScore?: number | null
  authenticityFlags?: string | null
  facts: Array<{
    id: string
    statementText: string
    detectedAmount: number | null
    detectedDate: string | null
    admissionFlag: boolean
    paymentFlag: boolean
    agreementFlag: boolean
    confidence: number
    supportsSide: string | null
  }>
  _count: { facts: number }
  challenges?: Array<{
    id: string
    challengerId: string
    reason: string
    createdAt: string
    challenger: { id: string; name: string | null }
  }>
}

export default function EvidencePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params)
  const { data: session } = useSession()

  const [evidence, setEvidence] = useState<EvidenceItem[]>([])
  const [caseInfo, setCaseInfo] = useState<{ claimantId: string; status: string } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isExtracting, setIsExtracting] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchEvidence = useCallback(async () => {
    try {
      const [evRes, caseRes] = await Promise.all([
        fetch(`/api/cases/${caseId}/evidence`),
        fetch(`/api/cases/${caseId}`),
      ])
      const [evData, caseData] = await Promise.all([evRes.json(), caseRes.json()])

      if (!evRes.ok) throw new Error(evData.error ?? 'Failed to load evidence')
      setEvidence(evData.evidence ?? [])
      setCaseInfo(caseData.case ? { claimantId: caseData.case.claimantId, status: caseData.case.status } : null)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setIsLoading(false)
    }
  }, [caseId])

  useEffect(() => { fetchEvidence() }, [fetchEvidence])

  const handleUploaded = () => {
    // Refresh evidence list after upload
    fetchEvidence()
  }

  const handleDeleted = (id: string) => {
    setEvidence((prev) => prev.filter((e) => e.id !== id))
  }

  const triggerExtraction = async (evidenceId: string) => {
    setIsExtracting(evidenceId)
    try {
      // Trigger extraction for a single evidence item
      const res = await fetch(`/api/cases/${caseId}/evidence/${evidenceId}/extract`, {
        method: 'POST',
      })
      if (res.ok) await fetchEvidence()
    } catch {
      // silent — user can retry
    } finally {
      setIsExtracting(null)
    }
  }

  const claimantEvidence = evidence.filter((e) => e.uploaderRole === 'CLAIMANT')
  const respondentEvidence = evidence.filter((e) => e.uploaderRole === 'RESPONDENT')
  const userId = session?.user?.id
  const isClaimant = caseInfo?.claimantId === userId

  const pendingExtraction = evidence.filter(
    (e) => e.processingStatus === 'PENDING' && e._count.facts === 0
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="h-4 w-4" />
        Back to case
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Evidence</h1>
          <p className="text-gray-500 mt-1 text-sm">
            {evidence.length} item{evidence.length !== 1 ? 's' : ''} uploaded ·{' '}
            {evidence.filter((e) => e.processingStatus === 'COMPLETE').length} extracted
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchEvidence}
          className="gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Pending extraction notice */}
      {pendingExtraction.length > 0 && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 flex items-start gap-3">
          <Brain className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-blue-800">
              {pendingExtraction.length} item{pendingExtraction.length !== 1 ? 's' : ''} pending AI extraction
            </p>
            <p className="text-sm text-blue-700 mt-0.5">
              Upload all your evidence, then run the full AI analysis from the case page to extract
              facts and generate a decision.
            </p>
          </div>
        </div>
      )}

      {/* Upload section */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Upload your evidence</h2>
        <EvidenceUploader
          caseId={caseId}
          onAllDone={handleUploaded}
        />
        <p className="text-xs text-gray-400 mt-3 leading-relaxed">
          Upload any documents that support your account: screenshots, receipts, contracts, bank
          transfers, scorecards, text conversations, invoices, or photos. Both parties can upload
          independently.
        </p>
      </div>

      <Separator />

      {/* Claimant evidence */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 mb-3">
          Claimant&apos;s evidence
          <span className="ml-2 text-sm font-normal text-gray-400">({claimantEvidence.length})</span>
        </h2>
        {claimantEvidence.length === 0 ? (
          <EmptyEvidenceState role="claimant" />
        ) : (
          <div className="space-y-2">
            {claimantEvidence.map((ev) => (
              <EvidenceCard
                key={ev.id}
                evidence={ev}
                caseId={caseId}
                isOwner={ev.uploaderId === userId}
                currentUserId={userId ?? ''}
                onDeleted={handleDeleted}
                onChallengeChange={fetchEvidence}
              />
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Respondent evidence */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 mb-3">
          Respondent&apos;s evidence
          <span className="ml-2 text-sm font-normal text-gray-400">({respondentEvidence.length})</span>
        </h2>
        {respondentEvidence.length === 0 ? (
          <EmptyEvidenceState role="respondent" />
        ) : (
          <div className="space-y-2">
            {respondentEvidence.map((ev) => (
              <EvidenceCard
                key={ev.id}
                evidence={ev}
                caseId={caseId}
                isOwner={ev.uploaderId === userId}
                currentUserId={userId ?? ''}
                onDeleted={handleDeleted}
                onChallengeChange={fetchEvidence}
              />
            ))}
          </div>
        )}
      </div>

      {/* Disclaimer */}
      <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
        <p className="text-xs text-amber-800 leading-relaxed">
          <strong>Note:</strong> Only upload documents you have a right to share. Do not upload
          documents obtained illegally or in violation of another person&apos;s privacy. Evidence
          submitted here is visible to both parties and will be processed by AI.
        </p>
      </div>
    </div>
  )
}

function EmptyEvidenceState({ role }: { role: string }) {
  return (
    <div className="rounded-lg border-2 border-dashed border-gray-100 p-6 text-center">
      <p className="text-sm text-gray-400">
        The {role} has not uploaded any evidence yet.
      </p>
    </div>
  )
}
