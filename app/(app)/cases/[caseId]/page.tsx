import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Users,
  FileText,
  Brain,
  Scale,
  Copy,
  CheckCircle,
  Clock,
  AlertTriangle,
  MessageSquare,
  Handshake,
  Shield,
} from 'lucide-react'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { CopyInviteButton } from '@/components/cases/CopyInviteButton'
import {
  formatCurrency,
  formatDate,
  DISPUTE_TYPE_LABELS,
  CASE_STATUS_LABELS,
  buildInviteUrl,
  formatFileSize,
} from '@/lib/utils'
import type { Metadata } from 'next'

export async function generateMetadata({ params }: { params: Promise<{ caseId: string }> }): Promise<Metadata> {
  const { caseId } = await params
  const c = await prisma.case.findUnique({ where: { id: caseId }, select: { title: true } })
  return { title: c?.title ?? 'Case Detail' }
}

async function getCase(caseId: string, userId: string) {
  const c = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      claimant: { select: { id: true, email: true, name: true } },
      participations: {
        include: { user: { select: { id: true, email: true, name: true } } },
      },
      claims: { orderBy: { partyRole: 'asc' } },
      evidence: {
        include: { facts: { take: 5 } },
        orderBy: { uploadedAt: 'asc' },
      },
      decisions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      settlements: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      _count: { select: { claims: true, evidence: true, decisions: true } },
    },
  })

  if (!c) return null

  const isParticipant =
    c.claimantId === userId || c.participations.some((p) => p.userId === userId)

  if (!isParticipant) return null

  return c
}

export default async function CaseDetailPage({ params }: { params: Promise<{ caseId: string }> }) {
  const session = await getSession()
  if (!session?.user) redirect('/login')

  const { caseId } = await params
  const c = await getCase(caseId, session.user.id)
  if (!c) notFound()

  const isClaimant = c.claimantId === session.user.id
  const claimantClaim = c.claims.find((cl) => cl.partyRole === 'CLAIMANT')
  const respondentClaim = c.claims.find((cl) => cl.partyRole === 'RESPONDENT')
  const hasRespondent = c.participations.some((p) => p.role === 'RESPONDENT')
  const inviteUrl = c.inviteToken ? buildInviteUrl(c.inviteToken) : null
  const latestDecision = c.decisions[0]
  const latestSettlement = c.settlements[0]

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back + header */}
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="info">
                {DISPUTE_TYPE_LABELS[c.disputeType] ?? c.disputeType}
              </Badge>
              <Badge variant="secondary">
                {CASE_STATUS_LABELS[c.status] ?? c.status}
              </Badge>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">{c.title}</h1>
            <p className="text-gray-500 mt-1 text-sm">
              Filed {formatDate(c.createdAt)}{' '}
              {c.amountInDispute && `· ${formatCurrency(c.amountInDispute, c.currency)} in dispute`}
            </p>
          </div>

          {/* Invite section */}
          {isClaimant && !hasRespondent && inviteUrl && (
            <div className="flex-shrink-0">
              <CopyInviteButton inviteUrl={inviteUrl} respondentName={c.respondentName} />
            </div>
          )}
        </div>
      </div>

      {/* Status banner */}
      {!hasRespondent && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800">Waiting for the other party to join</p>
            <p className="text-sm text-amber-700 mt-0.5">
              Share the invite link with {c.respondentName ?? 'the other party'} so they can submit
              their version.
              {inviteUrl && isClaimant && (
                <span className="ml-1 font-mono text-xs bg-amber-100 px-1 rounded">{inviteUrl}</span>
              )}
            </p>
          </div>
        </div>
      )}

      {hasRespondent && c._count.decisions === 0 && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 flex items-start gap-3">
          <Brain className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-blue-800">Both parties have submitted — ready for analysis</p>
            <p className="text-sm text-blue-700 mt-0.5">
              Upload your evidence below, then trigger the AI analysis to get a structured resolution.
            </p>
          </div>
          {isClaimant && (
            <div className="ml-auto flex-shrink-0">
              <Link href={`/cases/${c.id}/analysis`}>
                <Button size="sm" className="gap-2">
                  <Brain className="h-4 w-4" />
                  Run analysis
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Quick-action links — Messages + Negotiate + Audit */}
      <div className="flex gap-3 flex-wrap">
        {hasRespondent && !['SETTLED', 'CLOSED'].includes(c.status) && (
          <>
            <Link href={`/cases/${c.id}/messages`}>
              <Button variant="outline" size="sm" className="gap-2">
                <MessageSquare className="h-4 w-4" />
                Messages
              </Button>
            </Link>
            <Link href={`/cases/${c.id}/negotiate`}>
              <Button variant="outline" size="sm" className="gap-2">
                <Handshake className="h-4 w-4" />
                Negotiate settlement
              </Button>
            </Link>
          </>
        )}
        <Link href={`/cases/${c.id}/audit`}>
          <Button variant="outline" size="sm" className="gap-2 text-gray-500">
            <Shield className="h-4 w-4" />
            Audit log
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="claims">
            Claims {c._count.claims > 0 && `(${c._count.claims})`}
          </TabsTrigger>
          <TabsTrigger value="evidence">
            Evidence {c._count.evidence > 0 && `(${c._count.evidence})`}
          </TabsTrigger>
          {c._count.decisions > 0 && (
            <TabsTrigger value="resolution">Resolution</TabsTrigger>
          )}
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-gray-400" />
                  Parties
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <PartyRow
                  role="Claimant"
                  name={c.claimant.name ?? c.claimant.email}
                  email={c.claimant.email}
                  isYou={c.claimantId === session.user.id}
                />
                {hasRespondent ? (
                  c.participations
                    .filter((p) => p.role === 'RESPONDENT')
                    .map((p) => (
                      <PartyRow
                        key={p.userId}
                        role="Respondent"
                        name={p.user.name ?? p.user.email}
                        email={p.user.email}
                        isYou={p.userId === session.user.id}
                      />
                    ))
                ) : (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center">
                      <Clock className="h-3.5 w-3.5 text-gray-400" />
                    </div>
                    <div>
                      <p className="font-medium">{c.respondentName ?? 'Respondent'}</p>
                      <p className="text-xs text-gray-400">Invite pending</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Scale className="h-4 w-4 text-gray-400" />
                  Case Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <SummaryRow label="Dispute type" value={DISPUTE_TYPE_LABELS[c.disputeType]} />
                <SummaryRow
                  label="Amount in dispute"
                  value={c.amountInDispute ? formatCurrency(c.amountInDispute, c.currency) : 'Not specified'}
                />
                <SummaryRow label="Status" value={CASE_STATUS_LABELS[c.status] ?? c.status} />
                <SummaryRow label="Claims submitted" value={`${c._count.claims} of 2`} />
                <SummaryRow label="Evidence items" value={String(c._count.evidence)} />
                <SummaryRow label="Filed" value={formatDate(c.createdAt)} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* CLAIMS */}
        <TabsContent value="claims" className="mt-6 space-y-4">
          {claimantClaim ? (
            <ClaimCard title="Claimant's Account" role="CLAIMANT" claim={claimantClaim} />
          ) : (
            <EmptyClaimCard role="Claimant" />
          )}
          {respondentClaim ? (
            <ClaimCard title="Respondent's Account" role="RESPONDENT" claim={respondentClaim} />
          ) : (
            <EmptyClaimCard role="Respondent" />
          )}

          {/* Respondent: show form to submit their claim */}
          {!isClaimant && !respondentClaim && (
            <div className="rounded-lg bg-blue-50 border border-blue-200 p-5 text-center">
              <p className="text-sm font-medium text-blue-800 mb-3">
                You haven&apos;t submitted your response yet.
              </p>
              <Link href={`/cases/${c.id}/respond`}>
                <Button size="sm">Submit your response</Button>
              </Link>
            </div>
          )}
        </TabsContent>

        {/* EVIDENCE */}
        <TabsContent value="evidence" className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              {c._count.evidence} evidence item{c._count.evidence !== 1 ? 's' : ''} uploaded
            </p>
            <Link href={`/cases/${c.id}/evidence`}>
              <Button variant="outline" size="sm" className="gap-2">
                <FileText className="h-4 w-4" />
                Manage evidence
              </Button>
            </Link>
          </div>

          {c.evidence.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-200 p-10 text-center">
              <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium">No evidence uploaded yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Both parties can upload screenshots, PDFs, receipts, and text notes.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {c.evidence.map((ev) => (
                <div key={ev.id} className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
                  <FileIcon type={ev.fileType} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">{ev.originalName}</p>
                    <p className="text-xs text-gray-500">
                      {ev.uploaderRole === 'CLAIMANT' ? 'Claimant' : 'Respondent'} ·{' '}
                      {formatFileSize(ev.fileSize)} ·{' '}
                      <span
                        className={
                          ev.processingStatus === 'COMPLETE'
                            ? 'text-green-600'
                            : ev.processingStatus === 'FAILED'
                            ? 'text-red-600'
                            : 'text-amber-600'
                        }
                      >
                        {ev.processingStatus.toLowerCase()}
                      </span>
                    </p>
                  </div>
                  {ev.facts.length > 0 && (
                    <Badge variant="info" className="shrink-0">
                      {ev.facts.length} facts
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* RESOLUTION */}
        {c._count.decisions > 0 && latestDecision && (
          <TabsContent value="resolution" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scale className="h-5 w-5 text-blue-600" />
                  AI Analysis — {formatDate(latestDecision.createdAt)}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {latestDecision.needsHumanReview && (
                  <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-md p-3">
                    <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-800">
                      The AI confidence score is below the threshold. A strong ruling has been
                      withheld — see the analysis for details and consider escalating.
                    </p>
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">Neutral Summary</h3>
                  <p className="text-sm text-gray-800 leading-relaxed">{latestDecision.neutralSummary}</p>
                </div>
                {latestDecision.recommendedOutcome && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold text-gray-700 mb-1">Recommended Outcome</h3>
                      <p className="text-sm text-gray-800 leading-relaxed">{latestDecision.recommendedOutcome}</p>
                    </div>
                  </>
                )}
                {latestSettlement && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold text-gray-700 mb-1">Suggested Settlement</h3>
                      <p className="text-sm text-gray-800">{latestSettlement.suggestedTerms}</p>
                      {latestSettlement.suggestedAmount && (
                        <p className="text-sm font-medium text-blue-700 mt-1">
                          Suggested amount: {formatCurrency(latestSettlement.suggestedAmount)}
                        </p>
                      )}
                    </div>
                  </>
                )}
                <Separator />
                <p className="text-xs text-gray-400 leading-relaxed">
                  This analysis was generated by an AI system. It is not a legal ruling, is not legally
                  binding, and does not constitute legal advice. Confidence score:{' '}
                  {Math.round(latestDecision.confidenceScore * 100)}%.
                </p>
                <Link href={`/cases/${c.id}/resolution`}>
                  <Button variant="outline" size="sm">View full resolution report</Button>
                </Link>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PartyRow({
  role,
  name,
  email,
  isYou,
}: {
  role: string
  name: string
  email: string
  isYou: boolean
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
        <span className="text-xs font-bold text-blue-700">{name[0].toUpperCase()}</span>
      </div>
      <div>
        <p className="font-medium text-gray-900">
          {name} {isYou && <span className="text-xs text-gray-400">(you)</span>}
        </p>
        <p className="text-xs text-gray-400">
          {role} · {email}
        </p>
      </div>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900 text-right">{value}</span>
    </div>
  )
}

function ClaimCard({
  title,
  role,
  claim,
}: {
  title: string
  role: string
  claim: { whatHappened: string; whenItHappened: string | null; whatWasAgreed: string | null; requestedRemedy: string | null; desiredOutcome: string }
}) {
  const borderColor = role === 'CLAIMANT' ? 'border-l-blue-500' : 'border-l-purple-500'

  return (
    <Card className={`border-l-4 ${borderColor}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <NarrativeField label="What happened" value={claim.whatHappened} />
        {claim.whenItHappened && <NarrativeField label="When" value={claim.whenItHappened} />}
        {claim.whatWasAgreed && <NarrativeField label="What was agreed" value={claim.whatWasAgreed} />}
        {claim.requestedRemedy && <NarrativeField label="Remedy requested" value={claim.requestedRemedy} />}
        <NarrativeField label="Desired outcome" value={claim.desiredOutcome} />
      </CardContent>
    </Card>
  )
}

function EmptyClaimCard({ role }: { role: string }) {
  return (
    <div className="rounded-lg border-2 border-dashed border-gray-200 p-6 text-center">
      <Clock className="h-8 w-8 text-gray-300 mx-auto mb-2" />
      <p className="text-sm text-gray-500">{role} has not submitted their account yet.</p>
    </div>
  )
}

function NarrativeField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</dt>
      <dd className="text-gray-900 whitespace-pre-wrap leading-relaxed">{value}</dd>
    </div>
  )
}

function FileIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    IMAGE: '🖼️',
    SCREENSHOT: '📸',
    PDF: '📄',
    TEXT: '📝',
    OTHER: '📎',
  }
  return <span className="text-xl">{icons[type] ?? '📎'}</span>
}
