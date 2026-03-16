'use client'

import { useState, useEffect, use } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, CheckCircle, Clock, AlertTriangle, DollarSign, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Outcome {
  id: string
  agreedAmount: number | null
  paymentDueDate: string | null
  paymentStatus: string
  paymentCompletedAt: string | null
  markedPaidBy: string | null
  notes: string | null
  createdAt: string
}

interface CaseInfo {
  id: string
  claimantId: string
  status: string
  amountInDispute: number | null
  currency: string
  title: string
}

export default function OutcomePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params)
  const { data: session } = useSession()
  const router = useRouter()

  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form state for creating outcome
  const [agreedAmount, setAgreedAmount] = useState('')
  const [paymentDueDate, setPaymentDueDate] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const [caseRes, outcomeRes] = await Promise.all([
          fetch(`/api/cases/${caseId}`),
          fetch(`/api/cases/${caseId}/outcome`),
        ])
        const [caseData, outcomeData] = await Promise.all([caseRes.json(), outcomeRes.json()])
        if (caseData.case) setCaseInfo({
          id: caseData.case.id,
          claimantId: caseData.case.claimantId,
          status: caseData.case.status,
          amountInDispute: caseData.case.amountInDispute,
          currency: caseData.case.currency,
          title: caseData.case.title,
        })
        if (outcomeData.outcome) {
          setOutcome(outcomeData.outcome)
          setAgreedAmount(outcomeData.outcome.agreedAmount?.toString() ?? '')
          setPaymentDueDate(outcomeData.outcome.paymentDueDate
            ? new Date(outcomeData.outcome.paymentDueDate).toISOString().split('T')[0]
            : '')
          setNotes(outcomeData.outcome.notes ?? '')
        }
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [caseId])

  const isClaimant = session?.user?.id === caseInfo?.claimantId

  const isOverdue = outcome?.paymentDueDate
    && outcome.paymentStatus === 'PENDING'
    && new Date(outcome.paymentDueDate) < new Date()

  async function createOutcome() {
    setIsSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/cases/${caseId}/outcome`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agreedAmount: agreedAmount ? parseFloat(agreedAmount) : null,
          paymentDueDate: paymentDueDate || null,
          notes: notes || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      setOutcome(data.outcome)
    } finally {
      setIsSaving(false)
    }
  }

  async function updateStatus(paymentStatus: 'PAID' | 'WAIVED') {
    setIsSaving(true)
    try {
      const res = await fetch(`/api/cases/${caseId}/outcome`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus }),
      })
      const data = await res.json()
      if (res.ok) setOutcome(data.outcome)
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
    </div>
  )

  const statusConfig = {
    PENDING: { label: 'Awaiting payment', variant: 'warning' as const, icon: Clock },
    PAID: { label: 'Paid ✓', variant: 'success' as const, icon: CheckCircle },
    OVERDUE: { label: 'Overdue', variant: 'destructive' as const, icon: AlertTriangle },
    WAIVED: { label: 'Waived', variant: 'secondary' as const, icon: CheckCircle },
  }

  const currentStatus = isOverdue ? 'OVERDUE' : (outcome?.paymentStatus ?? 'PENDING')
  const statusInfo = statusConfig[currentStatus as keyof typeof statusConfig] ?? statusConfig.PENDING

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href={`/cases/${caseId}/resolution`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="h-4 w-4" />
        Back to resolution
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Outcome Tracker</h1>
        <p className="text-gray-500 mt-1 text-sm">{caseInfo?.title}</p>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Current status */}
      {outcome && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              Payment status
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {outcome.agreedAmount && (
              <div className="flex justify-between">
                <span className="text-gray-500">Agreed amount</span>
                <span className="font-semibold text-gray-900">
                  {formatCurrency(outcome.agreedAmount, caseInfo?.currency)}
                </span>
              </div>
            )}
            {outcome.paymentDueDate && (
              <div className="flex justify-between">
                <span className="text-gray-500">Payment due</span>
                <span className={isOverdue ? 'text-red-600 font-semibold' : 'text-gray-900'}>
                  {formatDate(outcome.paymentDueDate)}
                  {isOverdue && ' — OVERDUE'}
                </span>
              </div>
            )}
            {outcome.paymentCompletedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">Paid on</span>
                <span className="text-green-700 font-medium">{formatDate(outcome.paymentCompletedAt)}</span>
              </div>
            )}
            {outcome.notes && (
              <div>
                <p className="text-gray-500">Notes</p>
                <p className="text-gray-900 mt-1">{outcome.notes}</p>
              </div>
            )}

            {/* Action buttons */}
            {outcome.paymentStatus === 'PENDING' && (
              <div className="pt-3 border-t border-gray-100 flex gap-3">
                <Button
                  onClick={() => updateStatus('PAID')}
                  disabled={isSaving}
                  className="gap-2"
                >
                  <CheckCircle className="h-4 w-4" />
                  Mark as paid
                </Button>
                {isClaimant && (
                  <Button
                    variant="outline"
                    onClick={() => updateStatus('WAIVED')}
                    disabled={isSaving}
                  >
                    Waive payment
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create outcome form (claimant only, if no outcome yet) */}
      {!outcome && isClaimant && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-blue-600" />
              Set payment terms
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">
              Record the agreed amount and payment deadline. Both parties will be able to mark this as paid once fulfilled.
            </p>
            <div className="space-y-3">
              <div>
                <Label htmlFor="amount">Agreed amount (optional)</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={caseInfo?.amountInDispute?.toString() ?? '0.00'}
                  value={agreedAmount}
                  onChange={(e) => setAgreedAmount(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="due-date">Payment due date (optional)</Label>
                <Input
                  id="due-date"
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
              <div>
                <Label htmlFor="notes">Notes (optional)</Label>
                <Input
                  id="notes"
                  placeholder="e.g., Payment via Venmo to @alice"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <Button onClick={createOutcome} disabled={isSaving} className="gap-2">
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Save outcome
            </Button>
          </CardContent>
        </Card>
      )}

      {!outcome && !isClaimant && (
        <div className="rounded-lg border-2 border-dashed border-gray-200 p-8 text-center">
          <Clock className="h-8 w-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Waiting for the claimant to set payment terms.</p>
        </div>
      )}
    </div>
  )
}
