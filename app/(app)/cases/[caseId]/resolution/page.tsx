import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Scale,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  Brain,
  DollarSign,
} from 'lucide-react'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { cn, formatCurrency, formatDate, safeJsonParse } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Resolution Report' }

async function getResolutionData(caseId: string, userId: string) {
  const c = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      claimant: { select: { id: true, name: true, email: true } },
      participations: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      claims: true,
      decisions: { orderBy: { createdAt: 'desc' }, take: 1 },
      settlements: { orderBy: { createdAt: 'desc' }, take: 1 },
      analysisRuns: {
        where: { runType: 'DECISION_GENERATION', status: 'COMPLETE' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, createdAt: true, modelName: true },
      },
      outcome: true,
    },
  })

  if (!c) return null

  const isParticipant =
    c.claimantId === userId ||
    c.participations.some((p) => p.userId === userId)

  if (!isParticipant) return null

  return c
}

export default async function ResolutionPage({ params }: { params: Promise<{ caseId: string }> }) {
  const session = await getSession()
  if (!session?.user) redirect('/login')

  const { caseId } = await params
  const data = await getResolutionData(caseId, session.user.id)
  if (!data) notFound()

  const decision = data.decisions[0]
  const settlement = data.settlements[0]
  const analysisRun = data.analysisRuns[0]

  if (!decision) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
          <ArrowLeft className="h-4 w-4" />
          Back to case
        </Link>
        <div className="rounded-xl border-2 border-dashed border-gray-200 p-12 text-center">
          <Brain className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-900 mb-2">No analysis yet</h2>
          <p className="text-gray-500 mb-6">
            The AI analysis hasn&apos;t been run yet. Return to the case page to trigger it.
          </p>
          <Link href={`/cases/${caseId}`}>
            <Button variant="outline">Back to case</Button>
          </Link>
        </div>
      </div>
    )
  }

  // Parse JSON fields
  const mainIssues = safeJsonParse<string[]>(decision.mainIssues) ?? []
  const claimantFacts = safeJsonParse<string[]>(decision.claimantFacts) ?? []
  const respondentFacts = safeJsonParse<string[]>(decision.respondentFacts) ?? []
  const uncontestedFacts = safeJsonParse<string[]>(decision.uncontestedFacts) ?? []
  const contestedFacts = safeJsonParse<string[]>(decision.contestedFacts) ?? []
  const evidenceAssessment = safeJsonParse<{
    claimant_strength: string
    respondent_strength: string
    claimant_notes: string
    respondent_notes: string
  }>(decision.evidenceAssessment)

  const respondent = data.participations.find((p) => p.role === 'RESPONDENT')

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back + header */}
      <div>
        <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="h-4 w-4" />
          Back to case
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
            <Scale className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">AI Resolution Report</h1>
            <p className="text-gray-500 text-sm">
              Generated {analysisRun ? formatDate(analysisRun.createdAt) : ''} ·{' '}
              {analysisRun?.modelName ?? 'Gemini'} ·{' '}
              {Math.round(decision.confidenceScore * 100)}% confidence
            </p>
          </div>
        </div>
      </div>

      {/* Outcome status banner */}
      {data.outcome && (
        <div className={cn(
          'rounded-lg border p-4 flex items-center justify-between',
          data.outcome.paymentStatus === 'PAID' ? 'bg-green-50 border-green-200' :
          data.outcome.paymentStatus === 'WAIVED' ? 'bg-gray-50 border-gray-200' :
          (data.outcome.paymentDueDate && new Date(data.outcome.paymentDueDate) < new Date())
            ? 'bg-red-50 border-red-200'
            : 'bg-blue-50 border-blue-200'
        )}>
          <div>
            <p className="text-sm font-semibold">
              {data.outcome.paymentStatus === 'PAID' ? '✓ Payment confirmed' :
               data.outcome.paymentStatus === 'WAIVED' ? 'Payment waived' :
               (data.outcome.paymentDueDate && new Date(data.outcome.paymentDueDate) < new Date())
                 ? '⚠ Payment overdue' : 'Payment pending'}
            </p>
            {data.outcome.agreedAmount && (
              <p className="text-sm text-gray-600">
                {formatCurrency(data.outcome.agreedAmount, data.currency ?? 'USD')}
                {data.outcome.paymentDueDate && ` · due ${formatDate(data.outcome.paymentDueDate)}`}
              </p>
            )}
          </div>
          <Link href={`/cases/${caseId}/outcome`}>
            <Button variant="outline" size="sm">Manage</Button>
          </Link>
        </div>
      )}

      {/* Human review flag */}
      {decision.needsHumanReview && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800">
              Low confidence — strong ruling withheld
            </p>
            <p className="text-sm text-amber-700 mt-0.5">
              The AI confidence score ({Math.round(decision.confidenceScore * 100)}%) is below the
              threshold. A definitive ruling has been suppressed. Review the analysis below and
              consider escalating for human review or mediation.
            </p>
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="rounded-lg bg-gray-50 border border-gray-200 p-4">
        <p className="text-xs text-gray-500 leading-relaxed">
          <strong>Important:</strong> This report is generated by an AI system (Gemini) and is
          provided for informational purposes only. It is <strong>not a court ruling</strong>, not
          legally binding, and does not constitute legal advice. Both parties participate
          voluntarily. For legally significant disputes, consult a qualified attorney or your local
          small claims court.
        </p>
      </div>

      {/* Neutral summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Scale className="h-4 w-4 text-gray-400" />
            Neutral Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-800 leading-relaxed">{decision.neutralSummary}</p>
        </CardContent>
      </Card>

      {/* Parties */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-gray-400" />
            Parties
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-blue-50 border border-blue-100 p-3">
              <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-1">Claimant</p>
              <p className="font-medium text-gray-900">{data.claimant.name ?? data.claimant.email}</p>
            </div>
            <div className="rounded-lg bg-purple-50 border border-purple-100 p-3">
              <p className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-1">Respondent</p>
              <p className="font-medium text-gray-900">
                {respondent?.user.name ?? respondent?.user.email ?? data.claimant ? 'Not participated' : '—'}
              </p>
            </div>
          </div>
          {data.amountInDispute && (
            <p className="mt-3 text-sm text-gray-600">
              Amount in dispute:{' '}
              <span className="font-semibold text-gray-900">
                {formatCurrency(data.amountInDispute, data.currency)}
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Main issues */}
      {mainIssues.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Key Issues to Resolve</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2">
              {mainIssues.map((issue, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-gray-800">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  {issue}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Facts grid */}
      <div className="grid sm:grid-cols-2 gap-4">
        {/* Uncontested */}
        {uncontestedFacts.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                Agreed / Uncontested Facts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FactList facts={uncontestedFacts} color="green" />
            </CardContent>
          </Card>
        )}

        {/* Contested */}
        {contestedFacts.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Disputed Facts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FactList facts={contestedFacts} color="amber" />
            </CardContent>
          </Card>
        )}

        {/* Claimant-supported */}
        {claimantFacts.length > 0 && (
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Facts Supporting Claimant</CardTitle>
            </CardHeader>
            <CardContent>
              <FactList facts={claimantFacts} color="blue" />
            </CardContent>
          </Card>
        )}

        {/* Respondent-supported */}
        {respondentFacts.length > 0 && (
          <Card className="border-l-4 border-l-purple-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Facts Supporting Respondent</CardTitle>
            </CardHeader>
            <CardContent>
              <FactList facts={respondentFacts} color="purple" />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Evidence strength */}
      {evidenceAssessment && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Evidence Assessment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <StrengthCard
                label="Claimant's evidence"
                strength={evidenceAssessment.claimant_strength}
                notes={evidenceAssessment.claimant_notes}
              />
              <StrengthCard
                label="Respondent's evidence"
                strength={evidenceAssessment.respondent_strength}
                notes={evidenceAssessment.respondent_notes}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Settlement suggestion */}
      {settlement && (
        <Card className="border-blue-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-blue-600" />
              Suggested Settlement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {settlement.suggestedAmount && (
              <div className="text-3xl font-bold text-gray-900">
                {formatCurrency(settlement.suggestedAmount)}
              </div>
            )}
            <p className="text-gray-800">{settlement.suggestedTerms}</p>
            <p className="text-sm text-gray-500">{settlement.reasoning}</p>
            <p className="text-xs text-gray-400">
              Settlement confidence: {Math.round(settlement.confidence * 100)}%
            </p>
          </CardContent>
        </Card>
      )}

      {/* Recommended outcome */}
      {decision.recommendedOutcome && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Scale className="h-4 w-4 text-green-600" />
              Recommended Outcome
              <Badge variant="success" className="ml-auto">
                {Math.round(decision.confidenceScore * 100)}% confidence
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-900 font-medium leading-relaxed">
              {decision.recommendedOutcome}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Full reasoning */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Brain className="h-4 w-4 text-gray-400" />
            Reasoning
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-800 leading-relaxed whitespace-pre-wrap text-sm">
            {decision.reasoning}
          </p>
        </CardContent>
      </Card>

      {/* Case actions */}
      <div className="flex flex-wrap gap-3 pt-2">
        <Link href={`/cases/${caseId}`}>
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to case
          </Button>
        </Link>
        <Link href={`/cases/${caseId}/outcome`}>
          <Button variant="outline" size="sm" className="gap-2">
            <DollarSign className="h-4 w-4" />
            Track payment
          </Button>
        </Link>
        {data.claimantId === session.user.id && (
          <>
            <MarkSettledButton caseId={caseId} />
            <EscalateButton caseId={caseId} />
          </>
        )}
      </div>

      {/* Second disclaimer */}
      <p className="text-xs text-gray-400 pb-4 leading-relaxed">
        AI analysis generated by {analysisRun?.modelName ?? 'Gemini'} · Not a court ruling · Not
        legal advice · ResolveIt provides AI-assisted dispute resolution for informal personal
        disputes only.
      </p>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function FactList({ facts, color }: { facts: string[]; color: string }) {
  const bullet = {
    green: 'text-green-500',
    amber: 'text-amber-500',
    blue: 'text-blue-500',
    purple: 'text-purple-500',
  }[color] ?? 'text-gray-400'

  return (
    <ul className="space-y-2">
      {facts.map((fact, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
          <span className={`shrink-0 mt-0.5 ${bullet}`}>•</span>
          {fact}
        </li>
      ))}
    </ul>
  )
}

function StrengthCard({
  label,
  strength,
  notes,
}: {
  label: string
  strength: string
  notes: string
}) {
  const config: Record<string, { icon: React.ReactNode; color: string }> = {
    STRONG: { icon: <TrendingUp className="h-4 w-4 text-green-500" />, color: 'text-green-700' },
    MODERATE: { icon: <Minus className="h-4 w-4 text-amber-500" />, color: 'text-amber-700' },
    WEAK: { icon: <TrendingDown className="h-4 w-4 text-red-500" />, color: 'text-red-700' },
    INSUFFICIENT: { icon: <AlertTriangle className="h-4 w-4 text-gray-400" />, color: 'text-gray-600' },
  }
  const { icon, color } = config[strength] ?? config['INSUFFICIENT']

  return (
    <div className="rounded-lg bg-gray-50 border border-gray-100 p-3">
      <p className="text-xs font-semibold text-gray-500 mb-1">{label}</p>
      <div className={`flex items-center gap-1.5 font-semibold mb-2 ${color}`}>
        {icon}
        {strength.charAt(0) + strength.slice(1).toLowerCase()}
      </div>
      <p className="text-xs text-gray-600 leading-relaxed">{notes}</p>
    </div>
  )
}

function MarkSettledButton({ caseId }: { caseId: string }) {
  return (
    <form
      action={async () => {
        'use server'
        const { requireAuth } = await import('@/lib/auth')
        const { prisma } = await import('@/lib/db')
        const user = await requireAuth()
        const c = await prisma.case.findUnique({ where: { id: caseId } })
        if (c?.claimantId === user.id) {
          await prisma.case.update({ where: { id: caseId }, data: { status: 'SETTLED' } })
          await prisma.auditLog.create({
            data: { caseId, userId: user.id, action: 'CASE_MARKED_SETTLED' },
          })
        }
      }}
    >
      <Button type="submit" variant="success" className="gap-2">
        <CheckCircle className="h-4 w-4" />
        Mark as settled
      </Button>
    </form>
  )
}

function EscalateButton({ caseId }: { caseId: string }) {
  return (
    <form
      action={async () => {
        'use server'
        const { requireAuth } = await import('@/lib/auth')
        const { prisma } = await import('@/lib/db')
        const user = await requireAuth()
        const c = await prisma.case.findUnique({ where: { id: caseId } })
        if (c?.claimantId === user.id) {
          await prisma.case.update({ where: { id: caseId }, data: { status: 'ESCALATED' } })
          await prisma.auditLog.create({
            data: { caseId, userId: user.id, action: 'CASE_ESCALATED' },
          })
        }
      }}
    >
      <Button type="submit" variant="outline" className="gap-2 text-amber-700 border-amber-300 hover:bg-amber-50">
        <AlertTriangle className="h-4 w-4" />
        Escalate for review
      </Button>
    </form>
  )
}
