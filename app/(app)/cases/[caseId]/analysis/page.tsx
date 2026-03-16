'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Brain, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

type Status = 'idle' | 'running' | 'done' | 'error'

export default function AnalysisPage({ params }: { params: Promise<{ caseId: string }> }) {
  const router = useRouter()
  const [caseId, setCaseId] = useState<string | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{
    confidenceScore: number
    needsHumanReview: boolean
  } | null>(null)

  // Resolve params (Next.js 15 async params)
  useEffect(() => {
    params.then(({ caseId }) => setCaseId(caseId))
  }, [params])

  // Auto-start analysis once caseId is resolved
  useEffect(() => {
    if (!caseId) return
    runAnalysis(caseId)
  }, [caseId])

  async function runAnalysis(id: string) {
    setStatus('running')
    setError(null)
    try {
      const res = await fetch(`/api/cases/${id}/analysis`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Analysis failed')
        setStatus('error')
        return
      }
      setResult({
        confidenceScore: data.confidenceScore,
        needsHumanReview: data.needsHumanReview,
      })
      setStatus('done')
      // Auto-redirect to resolution in 2 seconds
      setTimeout(() => router.push(`/cases/${id}/resolution`), 2000)
    } catch (err) {
      setError((err as Error).message)
      setStatus('error')
    }
  }

  if (!caseId) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto py-16 px-4 text-center">
      {status === 'idle' || status === 'running' ? (
        <RunningState />
      ) : status === 'done' && result ? (
        <DoneState caseId={caseId} confidenceScore={result.confidenceScore} needsHumanReview={result.needsHumanReview} />
      ) : (
        <ErrorState caseId={caseId} error={error} onRetry={() => runAnalysis(caseId)} />
      )}
    </div>
  )
}

function RunningState() {
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="relative">
          <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center">
            <Brain className="h-10 w-10 text-blue-600" />
          </div>
          <div className="absolute inset-0 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analysing your case…</h1>
        <p className="text-gray-500 mt-2 text-sm leading-relaxed">
          The AI is reading all submitted evidence, extracting key facts, and drafting a structured
          resolution. This typically takes 15–45 seconds.
        </p>
      </div>
      <div className="text-left rounded-lg bg-gray-50 border border-gray-200 p-4 space-y-2">
        <Step label="Reading claims from both parties" done />
        <Step label="Extracting facts from evidence" active />
        <Step label="Applying dispute-type knowledge" pending />
        <Step label="Generating resolution draft" pending />
      </div>
      <p className="text-xs text-gray-400">Please keep this page open — do not refresh.</p>
    </div>
  )
}

function DoneState({
  caseId,
  confidenceScore,
  needsHumanReview,
}: {
  caseId: string
  confidenceScore: number
  needsHumanReview: boolean
}) {
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center">
          <CheckCircle className="h-10 w-10 text-green-600" />
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analysis complete</h1>
        <p className="text-gray-500 mt-2 text-sm">
          Confidence score: <strong>{Math.round(confidenceScore * 100)}%</strong>
          {needsHumanReview && (
            <span className="ml-2 text-amber-600 font-medium">· Low confidence — human review suggested</span>
          )}
        </p>
        <p className="text-gray-400 text-sm mt-1">Redirecting to the resolution report…</p>
      </div>
      <Link href={`/cases/${caseId}/resolution`}>
        <Button className="gap-2">
          <Brain className="h-4 w-4" />
          View resolution report
        </Button>
      </Link>
    </div>
  )
}

function ErrorState({
  caseId,
  error,
  onRetry,
}: {
  caseId: string
  error: string | null
  onRetry: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center">
          <AlertCircle className="h-10 w-10 text-red-600" />
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analysis failed</h1>
        {error && (
          <p className="text-red-600 mt-2 text-sm bg-red-50 border border-red-200 rounded-md p-3">
            {error}
          </p>
        )}
        <p className="text-gray-500 text-sm mt-3">
          This may be a temporary issue. Please check that both parties have submitted claims and try again.
        </p>
      </div>
      <div className="flex gap-3 justify-center">
        <Button onClick={onRetry} className="gap-2">
          <Brain className="h-4 w-4" />
          Retry analysis
        </Button>
        <Link href={`/cases/${caseId}`}>
          <Button variant="outline">Back to case</Button>
        </Link>
      </div>
    </div>
  )
}

function Step({ label, done, active, pending }: { label: string; done?: boolean; active?: boolean; pending?: boolean }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      {done ? (
        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
      ) : active ? (
        <Loader2 className="h-4 w-4 text-blue-600 animate-spin shrink-0" />
      ) : (
        <div className="h-4 w-4 rounded-full border-2 border-gray-300 shrink-0" />
      )}
      <span className={done ? 'text-gray-500 line-through' : active ? 'text-gray-900 font-medium' : 'text-gray-400'}>
        {label}
      </span>
    </div>
  )
}
