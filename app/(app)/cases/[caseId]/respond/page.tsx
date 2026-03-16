'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DISPUTE_TYPE_LABELS, formatCurrency } from '@/lib/utils'

interface ClaimantClaim {
  whatHappened: string
  whenItHappened: string | null
  whatWasAgreed: string | null
  requestedRemedy: string | null
  desiredOutcome: string
}

interface CaseInfo {
  id: string
  title: string
  disputeType: string
  amountInDispute: number | null
  currency: string
  claimant: { name: string | null; email: string }
}

interface FormData {
  whatHappened: string
  whenItHappened: string
  whatWasAgreed: string
  whatProofExists: string
  requestedRemedy: string
  desiredOutcome: string
}

const INITIAL_FORM: FormData = {
  whatHappened: '',
  whenItHappened: '',
  whatWasAgreed: '',
  whatProofExists: '',
  requestedRemedy: '',
  desiredOutcome: '',
}

export default function RespondPage({ params }: { params: Promise<{ caseId: string }> }) {
  const router = useRouter()
  const { data: session } = useSession()
  const { caseId } = use(params)

  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null)
  const [claimantClaim, setClaimantClaim] = useState<ClaimantClaim | null>(null)
  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [showClaimant, setShowClaimant] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    fetch(`/api/cases/${caseId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) { setError(data.error); return }
        setCaseInfo(data.case)
        const respondentClaim = data.case.claims?.find((c: { partyRole: string }) => c.partyRole === 'RESPONDENT')
        const claimant = data.case.claims?.find((c: { partyRole: string }) => c.partyRole === 'CLAIMANT')
        if (claimant) setClaimantClaim(claimant)
        // Pre-populate if they've already responded
        if (respondentClaim) {
          setForm({
            whatHappened: respondentClaim.whatHappened ?? '',
            whenItHappened: respondentClaim.whenItHappened ?? '',
            whatWasAgreed: respondentClaim.whatWasAgreed ?? '',
            whatProofExists: respondentClaim.whatProofExists ?? '',
            requestedRemedy: respondentClaim.requestedRemedy ?? '',
            desiredOutcome: respondentClaim.desiredOutcome ?? '',
          })
          setSubmitted(true)
        }
      })
      .catch(() => setError('Failed to load case'))
      .finally(() => setIsLoading(false))
  }, [caseId])

  const update = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
    setSubmitted(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.whatHappened.trim() || form.whatHappened.length < 20) {
      setError('Please describe what happened (at least 20 characters).')
      return
    }
    if (!form.desiredOutcome.trim() || form.desiredOutcome.length < 10) {
      setError('Please describe your desired outcome (at least 10 characters).')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/cases/${caseId}/claims`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatHappened: form.whatHappened.trim(),
          whenItHappened: form.whenItHappened.trim() || null,
          whatWasAgreed: form.whatWasAgreed.trim() || null,
          whatProofExists: form.whatProofExists.trim() || null,
          requestedRemedy: form.requestedRemedy.trim() || null,
          desiredOutcome: form.desiredOutcome.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Failed to submit response'); return }
      setSubmitted(true)
      setTimeout(() => router.push(`/cases/${caseId}`), 1500)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  if (error && !caseInfo) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="rounded-lg bg-red-50 border border-red-200 p-6 text-center">
          <AlertCircle className="h-8 w-8 text-red-400 mx-auto mb-3" />
          <p className="text-red-700">{error}</p>
          <Link href="/dashboard"><Button variant="outline" className="mt-4">Back to dashboard</Button></Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Back */}
      <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="h-4 w-4" />
        Back to case
      </Link>

      {/* Case header */}
      {caseInfo && (
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="info">{DISPUTE_TYPE_LABELS[caseInfo.disputeType] ?? caseInfo.disputeType}</Badge>
            {caseInfo.amountInDispute && (
              <Badge variant="secondary">{formatCurrency(caseInfo.amountInDispute, caseInfo.currency)} in dispute</Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{caseInfo.title}</h1>
          <p className="text-gray-500 mt-1 text-sm">
            Filed by {caseInfo.claimant.name ?? caseInfo.claimant.email}
          </p>
        </div>
      )}

      {/* Success state */}
      {submitted && (
        <div className="rounded-lg bg-green-50 border border-green-200 p-4 flex items-center gap-3">
          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-800">Response submitted</p>
            <p className="text-sm text-green-700">Redirecting to case page…</p>
          </div>
        </div>
      )}

      {/* Claimant's account — toggleable */}
      {claimantClaim && (
        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {caseInfo?.claimant.name ?? 'Claimant'}&apos;s account
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowClaimant((v) => !v)}
                className="gap-2 text-gray-500"
              >
                {showClaimant ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showClaimant ? 'Hide' : 'Read claimant account'}
              </Button>
            </div>
          </CardHeader>
          {showClaimant && (
            <CardContent className="space-y-3 text-sm pt-0">
              <NarrativeField label="What happened" value={claimantClaim.whatHappened} />
              {claimantClaim.whenItHappened && <NarrativeField label="When" value={claimantClaim.whenItHappened} />}
              {claimantClaim.whatWasAgreed && <NarrativeField label="What was agreed" value={claimantClaim.whatWasAgreed} />}
              {claimantClaim.requestedRemedy && <NarrativeField label="Remedy requested" value={claimantClaim.requestedRemedy} />}
              <NarrativeField label="Desired outcome" value={claimantClaim.desiredOutcome} />
            </CardContent>
          )}
        </Card>
      )}

      {/* Response form */}
      <form onSubmit={handleSubmit} className="space-y-1">
        <Card className="border-l-4 border-l-purple-500">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Your response</CardTitle>
            <p className="text-sm text-gray-500">
              Answer each question from your perspective. Be factual and specific — the AI
              compares both accounts side by side.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            {error && (
              <div className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="whatHappened">What happened? *</Label>
              <Textarea
                id="whatHappened"
                placeholder="Describe the events factually from your perspective. What is the claimant getting wrong or leaving out?"
                value={form.whatHappened}
                onChange={(e) => update('whatHappened', e.target.value)}
                className="min-h-[120px]"
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whenItHappened">When did this happen?</Label>
              <Input
                id="whenItHappened"
                placeholder="e.g. March 15, 2024 — or a range of dates"
                value={form.whenItHappened}
                onChange={(e) => update('whenItHappened', e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatWasAgreed">What was actually agreed or expected?</Label>
              <Textarea
                id="whatWasAgreed"
                placeholder="What was the actual agreement, if any? Was the claimant's description of the agreement accurate? What did you understand the terms to be?"
                value={form.whatWasAgreed}
                onChange={(e) => update('whatWasAgreed', e.target.value)}
                className="min-h-[80px]"
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatProofExists">What proof do you have?</Label>
              <Textarea
                id="whatProofExists"
                placeholder="List any evidence that supports your account — messages, receipts, screenshots, scorecards. You'll upload files after submitting."
                value={form.whatProofExists}
                onChange={(e) => update('whatProofExists', e.target.value)}
                className="min-h-[80px]"
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="requestedRemedy">What remedy, if any, do you believe is fair?</Label>
              <Input
                id="requestedRemedy"
                placeholder="e.g. No payment owed — or — I owe $50, not $300"
                value={form.requestedRemedy}
                onChange={(e) => update('requestedRemedy', e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="desiredOutcome">What outcome do you want? *</Label>
              <Textarea
                id="desiredOutcome"
                placeholder="Describe your ideal resolution from your perspective."
                value={form.desiredOutcome}
                onChange={(e) => update('desiredOutcome', e.target.value)}
                className="min-h-[80px]"
                disabled={isSubmitting}
              />
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <p className="text-xs text-amber-800">
                By submitting you confirm this account is accurate to the best of your knowledge.
                ResolveIt is not a court and this is not a legal proceeding.
              </p>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting} className="gap-2">
                {isSubmitting ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />Submitting…</>
                ) : submitted ? (
                  <><CheckCircle className="h-4 w-4" />Submitted — update response</>
                ) : (
                  <>Submit response<ChevronRight className="h-4 w-4" /></>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}

function NarrativeField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</dt>
      <dd className="text-gray-800 whitespace-pre-wrap leading-relaxed">{value}</dd>
    </div>
  )
}
