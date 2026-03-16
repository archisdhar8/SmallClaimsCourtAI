'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, AlertCircle, Shield } from 'lucide-react'

interface AuditLog {
  id: string
  action: string
  details: string | null
  createdAt: string
  user: { id: string; name: string | null; email: string } | null
}

const ACTION_LABELS: Record<string, string> = {
  CASE_CREATED: 'Case created',
  RESPONDENT_JOINED: 'Respondent joined',
  EVIDENCE_UPLOADED: 'Evidence uploaded',
  EVIDENCE_ATTESTED: 'Evidence attested',
  EVIDENCE_CHALLENGED: 'Evidence challenged',
  EVIDENCE_CHALLENGE_WITHDRAWN: 'Evidence challenge withdrawn',
  AI_ANALYSIS_STARTED: 'AI analysis started',
  AI_ANALYSIS_COMPLETE: 'AI analysis complete',
  NEGOTIATION_OFFER_MADE: 'Negotiation offer made',
  NEGOTIATION_ACCEPTED: 'Negotiation accepted',
  NEGOTIATION_REJECTED: 'Offer rejected',
  NEGOTIATION_COUNTERED: 'Counter-offer made',
  NEGOTIATION_WITHDRAWN: 'Offer withdrawn',
  PAYMENT_MARKED_PAID: 'Payment marked as paid',
  PAYMENT_WAIVED: 'Payment waived',
  OUTCOME_CREATED: 'Outcome recorded',
}

function dotColor(action: string): string {
  if (action.includes('AI_')) return 'bg-blue-500'
  if (['RESPONDENT_JOINED', 'NEGOTIATION_ACCEPTED', 'PAYMENT_MARKED_PAID', 'PAYMENT_WAIVED'].includes(action)) return 'bg-green-500'
  if (['EVIDENCE_CHALLENGED', 'NEGOTIATION_REJECTED', 'NEGOTIATION_WITHDRAWN'].includes(action)) return 'bg-red-400'
  return 'bg-gray-400'
}

export default function AuditPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params)
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/cases/${caseId}/audit`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error)
        else setLogs(d.logs ?? [])
      })
      .catch(() => setError('Failed to load audit log'))
      .finally(() => setIsLoading(false))
  }, [caseId])

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="h-4 w-4" />
          Back to case
        </Link>
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-blue-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">Audit Log</h1>
            <p className="text-sm text-gray-500">Complete tamper-evident record of all case activity</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 text-red-600 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-16">
          <Shield className="h-10 w-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">No audit events yet.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gray-200" />
          <ul className="space-y-4 pl-6">
            {logs.map((log) => (
              <li key={log.id} className="relative">
                {/* Dot */}
                <span className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white ${dotColor(log.action)}`} />
                <div className="bg-white rounded-lg border border-gray-100 px-4 py-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-gray-900">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </p>
                    <time className="text-xs text-gray-400 shrink-0 mt-0.5">
                      {new Date(log.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {log.user ? (log.user.name ?? log.user.email) : 'System'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
