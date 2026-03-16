'use client'

import { useState, useEffect, use } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, Handshake, CheckCircle, XCircle, RefreshCw,
  Brain, Clock, Loader2, AlertCircle, ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { cn, formatCurrency, formatDate } from '@/lib/utils'

interface Proposer { id: string; name: string | null; email: string }
interface Offer {
  id: string
  amount: number | null
  terms: string
  status: string
  expiresAt: string | null
  createdAt: string
  respondedAt: string | null
  proposer: Proposer
}
interface CaseInfo {
  id: string
  claimantId: string
  status: string
  amountInDispute: number | null
  currency: string
  title: string
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PENDING:   { label: 'Awaiting response', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  ACCEPTED:  { label: 'Accepted ✓',        color: 'text-green-700 bg-green-50 border-green-200' },
  REJECTED:  { label: 'Rejected',           color: 'text-red-700 bg-red-50 border-red-200' },
  COUNTERED: { label: 'Countered',          color: 'text-orange-700 bg-orange-50 border-orange-200' },
  WITHDRAWN: { label: 'Withdrawn',          color: 'text-gray-500 bg-gray-50 border-gray-200' },
  EXPIRED:   { label: 'Expired',            color: 'text-gray-500 bg-gray-50 border-gray-200' },
}

export default function NegotiatePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params)
  const { data: session } = useSession()
  const router = useRouter()
  const userId = session?.user?.id

  const [caseInfo, setCaseInfo] = useState<CaseInfo | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [settled, setSettled] = useState(false)

  // New offer form
  const [offerAmount, setOfferAmount] = useState('')
  const [offerTerms, setOfferTerms] = useState('')
  const [showOfferForm, setShowOfferForm] = useState(false)

  // Counter form
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null)
  const [counterAmount, setCounterAmount] = useState('')
  const [counterTerms, setCounterTerms] = useState('')

  async function load() {
    try {
      const [caseRes, offersRes] = await Promise.all([
        fetch(`/api/cases/${caseId}`),
        fetch(`/api/cases/${caseId}/negotiate`),
      ])
      const [caseData, offersData] = await Promise.all([caseRes.json(), offersRes.json()])
      if (caseData.case) {
        setCaseInfo({
          id: caseData.case.id,
          claimantId: caseData.case.claimantId,
          status: caseData.case.status,
          amountInDispute: caseData.case.amountInDispute,
          currency: caseData.case.currency,
          title: caseData.case.title,
        })
      }
      setOffers(offersData.offers ?? [])
    } catch {
      setError('Failed to load negotiation data')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { load() }, [caseId])

  const pendingOffer = offers.find(
    (o) => o.status === 'PENDING' && (!o.expiresAt || new Date(o.expiresAt) > new Date())
  )
  const isMyPendingOffer = pendingOffer?.proposer.id === userId
  const canMakeOffer = !pendingOffer && caseInfo && !['SETTLED', 'CLOSED', 'ANALYSIS_COMPLETE'].includes(caseInfo.status)

  async function makeOffer() {
    if (!offerTerms.trim()) return
    setIsSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/cases/${caseId}/negotiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: offerAmount ? parseFloat(offerAmount) : null,
          terms: offerTerms.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      setShowOfferForm(false)
      setOfferAmount('')
      setOfferTerms('')
      setOffers((prev) => [...prev, data.offer])
    } finally {
      setIsSubmitting(false)
    }
  }

  async function respond(offerId: string, action: 'ACCEPT' | 'REJECT' | 'WITHDRAW') {
    setIsSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/cases/${caseId}/negotiate/${offerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      if (data.settled) {
        setSettled(true)
        setTimeout(() => router.push(`/cases/${caseId}`), 2500)
      }
      await load()
    } finally {
      setIsSubmitting(false)
    }
  }

  async function counter(offerId: string) {
    if (!counterTerms.trim()) return
    setIsSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/cases/${caseId}/negotiate/${offerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'COUNTER',
          amount: counterAmount ? parseFloat(counterAmount) : null,
          terms: counterTerms.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      setCounterOfferId(null)
      setCounterAmount('')
      setCounterTerms('')
      await load()
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
    </div>
  )

  if (settled) return (
    <div className="max-w-xl mx-auto py-16 text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto">
        <CheckCircle className="h-8 w-8 text-green-600" />
      </div>
      <h1 className="text-2xl font-bold text-gray-900">Case settled!</h1>
      <p className="text-gray-500 text-sm">Both parties agreed. Redirecting to the case…</p>
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="h-4 w-4" />
        Back to case
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Handshake className="h-6 w-6 text-blue-600" />
            Negotiate
          </h1>
          <p className="text-gray-500 mt-1 text-sm">{caseInfo?.title}</p>
        </div>
        {caseInfo?.amountInDispute && (
          <div className="text-right shrink-0">
            <p className="text-xs text-gray-400">Amount in dispute</p>
            <p className="font-semibold text-gray-900">
              {formatCurrency(caseInfo.amountInDispute, caseInfo.currency)}
            </p>
          </div>
        )}
      </div>

      {/* How it works */}
      <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm text-gray-600 space-y-1.5">
        <p className="font-medium text-gray-700">How negotiation works</p>
        <p>Either party can propose a settlement. The other party has <strong>48 hours</strong> to accept, reject, or counter. If accepted, the case is settled immediately. If you prefer AI analysis, skip negotiation from the case page.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Active offer */}
      {pendingOffer && (
        <Card className="border-blue-200 bg-blue-50/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                Active offer
              </span>
              <span className="text-xs text-gray-400">
                Expires {pendingOffer.expiresAt ? formatDate(pendingOffer.expiresAt) : 'N/A'}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-xs text-gray-500 mb-1">Proposed by {pendingOffer.proposer.name ?? pendingOffer.proposer.email}</p>
              {pendingOffer.amount && (
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(pendingOffer.amount, caseInfo?.currency)}
                </p>
              )}
              <p className="text-sm text-gray-700 mt-1">{pendingOffer.terms}</p>
            </div>

            {/* Own offer — can only withdraw */}
            {isMyPendingOffer ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => respond(pendingOffer.id, 'WITHDRAW')}
                disabled={isSubmitting}
              >
                Withdraw offer
              </Button>
            ) : counterOfferId === pendingOffer.id ? (
              /* Counter form */
              <div className="space-y-3 pt-2 border-t border-blue-200">
                <p className="text-sm font-medium text-gray-700">Your counter-offer</p>
                <div>
                  <Label htmlFor="counter-amount">Amount (optional)</Label>
                  <Input
                    id="counter-amount"
                    type="number"
                    min="0" step="0.01"
                    placeholder="0.00"
                    value={counterAmount}
                    onChange={(e) => setCounterAmount(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="counter-terms">Proposed terms *</Label>
                  <Textarea
                    id="counter-terms"
                    placeholder="Describe your counter-proposal…"
                    rows={3}
                    value={counterTerms}
                    onChange={(e) => setCounterTerms(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => counter(pendingOffer.id)}
                    disabled={isSubmitting || counterTerms.trim().length < 10}
                  >
                    {isSubmitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                    Send counter
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setCounterOfferId(null); setCounterAmount(''); setCounterTerms('') }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              /* Accept / Reject / Counter buttons */
              <div className="flex gap-2 flex-wrap pt-2 border-t border-blue-200">
                <Button
                  size="sm"
                  onClick={() => respond(pendingOffer.id, 'ACCEPT')}
                  disabled={isSubmitting}
                  className="gap-1.5 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCounterOfferId(pendingOffer.id)}
                  disabled={isSubmitting}
                  className="gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Counter
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => respond(pendingOffer.id, 'REJECT')}
                  disabled={isSubmitting}
                  className="gap-1.5 text-red-600 hover:text-red-700"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Make a new offer */}
      {canMakeOffer && (
        showOfferForm ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Propose a settlement</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="offer-amount">Settlement amount (optional)</Label>
                <Input
                  id="offer-amount"
                  type="number"
                  min="0" step="0.01"
                  placeholder={caseInfo?.amountInDispute?.toString() ?? '0.00'}
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="offer-terms">Proposed terms *</Label>
                <Textarea
                  id="offer-terms"
                  placeholder="e.g., I'll pay $300 by this Friday and we consider the matter closed."
                  rows={3}
                  value={offerTerms}
                  onChange={(e) => setOfferTerms(e.target.value)}
                />
                <p className="text-xs text-gray-400 mt-1">Min. 10 characters. Be specific about amount, timeline, and conditions.</p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={makeOffer}
                  disabled={isSubmitting || offerTerms.trim().length < 10}
                  className="gap-2"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}
                  Send offer
                </Button>
                <Button variant="outline" onClick={() => { setShowOfferForm(false); setOfferAmount(''); setOfferTerms('') }}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Button onClick={() => setShowOfferForm(true)} variant="outline" className="gap-2 w-full">
            <Handshake className="h-4 w-4" />
            Make a settlement offer
          </Button>
        )
      )}

      {/* Skip to AI */}
      {caseInfo && !['SETTLED', 'CLOSED', 'ANALYSIS_COMPLETE'].includes(caseInfo.status) && (
        <div className="rounded-lg border border-gray-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-700">Skip negotiation</p>
            <p className="text-xs text-gray-400 mt-0.5">Let the AI analyse the case and issue a ruling instead.</p>
          </div>
          <Link href={`/cases/${caseId}/analysis`}>
            <Button size="sm" variant="outline" className="gap-1.5 shrink-0">
              <Brain className="h-3.5 w-3.5" />
              Run AI analysis
            </Button>
          </Link>
        </div>
      )}

      {/* Offer history */}
      {offers.length > 0 && (
        <>
          <Separator />
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Offer history</h2>
            <div className="space-y-2">
              {[...offers].reverse().map((offer) => {
                const config = STATUS_CONFIG[offer.status] ?? STATUS_CONFIG.WITHDRAWN
                const isExpired = offer.status === 'PENDING' && offer.expiresAt && new Date(offer.expiresAt) < new Date()
                const displayStatus = isExpired ? STATUS_CONFIG.EXPIRED : config

                return (
                  <div key={offer.id} className={cn('rounded-lg border p-3', displayStatus.color)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-xs font-medium">
                          {offer.proposer.name ?? offer.proposer.email}
                          {offer.proposer.id === userId && ' (you)'}
                        </p>
                        {offer.amount && (
                          <p className="font-semibold">{formatCurrency(offer.amount, caseInfo?.currency)}</p>
                        )}
                        <p className="text-sm mt-0.5">{offer.terms}</p>
                        <p className="text-xs opacity-70 mt-1">{formatDate(offer.createdAt)}</p>
                      </div>
                      <span className="text-xs font-medium shrink-0">{displayStatus.label}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
