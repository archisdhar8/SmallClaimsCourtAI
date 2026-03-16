import { runAuditedGeminiCall } from './gemini'
import { loadDisputeGuide, formatGuideForPrompt } from './guide-loader'
import { buildDecisionPrompt } from '@/prompts/decision-generation'
import { DecisionOutputSchema } from '@/schemas/ai-validation'
import { prisma } from '@/lib/db'
import type { DecisionOutputParsed } from '@/schemas/ai-validation'

const CONFIDENCE_THRESHOLD = parseFloat(process.env.AI_CONFIDENCE_THRESHOLD ?? '0.75')

export async function generateDecision(params: {
  caseId: string
  disputeType: string
}): Promise<{ decision: DecisionOutputParsed; runId: string }> {
  const { caseId, disputeType } = params

  // Load all necessary data
  const [caseData, guide, messages] = await Promise.all([
    prisma.case.findUnique({
      where: { id: caseId },
      include: {
        claims: true,
        evidence: {
          include: { facts: true },
        },
      },
    }),
    loadDisputeGuide(disputeType),
    prisma.message.findMany({
      where: { caseId },
      include: { sender: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    }),
  ])

  if (!caseData) throw new Error(`Case ${caseId} not found`)

  const claimantClaim = caseData.claims.find((c) => c.partyRole === 'CLAIMANT')
  const respondentClaim = caseData.claims.find((c) => c.partyRole === 'RESPONDENT')

  if (!claimantClaim) throw new Error('Claimant has not submitted a claim')

  const challengesByEvidence = await prisma.evidenceChallenge.findMany({
    where: { evidence: { caseId } },
    include: { challenger: { select: { name: true } } },
  })

  // Build structured evidence summary
  const evidenceSummary = caseData.evidence.map((ev) => {
    const evChallenges = challengesByEvidence.filter((c) => c.evidenceId === ev.id)
    const metaFlags = ev.metadataFlags ? (JSON.parse(ev.metadataFlags) as { flags?: string[] }).flags ?? [] : []
    const authFlags = ev.authenticityFlags ? JSON.parse(ev.authenticityFlags) as string[] : []

    return {
      id: ev.id,
      role: ev.uploaderRole,
      name: ev.originalName,
      type: ev.fileType,
      authenticityScore: ev.authenticityScore,
      authenticityFlags: authFlags,
      metadataFlags: metaFlags,
      challenged: evChallenges.length > 0,
      challengeReasons: evChallenges.map((c) => `${c.challenger.name ?? 'Opposing party'}: "${c.reason}"`),
      facts: ev.facts.map((f) => ({
        statement: f.statementText,
        amount: f.detectedAmount,
        date: f.detectedDate,
        flags: {
          admission: f.admissionFlag,
          payment: f.paymentFlag,
          agreement: f.agreementFlag,
          repayment_claim: f.repaymentClaimFlag,
        },
        confidence: f.confidence,
        supports_side: f.supportsSide,
      })),
    }
  })

  const guideContext = formatGuideForPrompt(guide)

  // Build the claimant and respondent user IDs for message attribution
  const respondentParticipation = await prisma.caseParticipation.findFirst({
    where: { caseId, role: 'RESPONDENT' },
    select: { userId: true },
  })

  const messageThread = messages.map((m) => {
    const role =
      m.sender.id === caseData.claimantId
        ? 'CLAIMANT'
        : m.sender.id === respondentParticipation?.userId
        ? 'RESPONDENT'
        : 'UNKNOWN'
    return {
      senderName: m.sender.name ?? m.sender.email,
      role,
      content: m.content,
      timestamp: m.createdAt.toISOString(),
    }
  })

  const prompt = buildDecisionPrompt({
    disputeType: guide.display_name,
    amountInDispute: caseData.amountInDispute ?? undefined,
    currency: caseData.currency,
    messageThread,
    claimantNarrative: {
      whatHappened: claimantClaim.whatHappened,
      whenItHappened: claimantClaim.whenItHappened ?? undefined,
      whatWasAgreed: claimantClaim.whatWasAgreed ?? undefined,
      requestedRemedy: claimantClaim.requestedRemedy ?? undefined,
      desiredOutcome: claimantClaim.desiredOutcome,
    },
    respondentNarrative: respondentClaim
      ? {
          whatHappened: respondentClaim.whatHappened,
          whenItHappened: respondentClaim.whenItHappened ?? undefined,
          whatWasAgreed: respondentClaim.whatWasAgreed ?? undefined,
          requestedRemedy: respondentClaim.requestedRemedy ?? undefined,
          desiredOutcome: respondentClaim.desiredOutcome,
        }
      : undefined,
    evidenceSummary,
    guideContext,
    confidenceThreshold: CONFIDENCE_THRESHOLD,
  })

  const structuredInput = {
    disputeType,
    amountInDispute: caseData.amountInDispute,
    claimantClaimId: claimantClaim.id,
    respondentClaimId: respondentClaim?.id ?? null,
    evidenceCount: caseData.evidence.length,
    factCount: caseData.evidence.reduce((sum, ev) => sum + ev.facts.length, 0),
  }

  const { output, runId } = await runAuditedGeminiCall({
    caseId,
    runType: 'DECISION_GENERATION',
    prompt,
    structuredInput,
    validator: (raw) => DecisionOutputSchema.parse(raw),
    modelTier: 'pro',
  })

  // Enforce confidence threshold — suppress ruling if below threshold
  if (output.confidence_score < CONFIDENCE_THRESHOLD && output.recommended_outcome) {
    output.recommended_outcome = null
    output.needs_human_review = true
  }

  // Persist the decision and settlement to DB
  await prisma.$transaction(async (tx) => {
    await tx.decisionDraft.create({
      data: {
        caseId,
        analysisRunId: runId,
        neutralSummary: output.neutral_summary,
        mainIssues: JSON.stringify(output.main_issues),
        claimantFacts: JSON.stringify(output.claimant_facts),
        respondentFacts: JSON.stringify(output.respondent_facts),
        uncontestedFacts: JSON.stringify(output.uncontested_facts),
        contestedFacts: JSON.stringify(output.contested_facts),
        evidenceAssessment: JSON.stringify(output.evidence_assessment),
        recommendedOutcome: output.recommended_outcome ?? null,
        reasoning: output.reasoning,
        confidenceScore: output.confidence_score,
        needsHumanReview: output.needs_human_review,
      },
    })

    const settlement = output.settlement_suggestion
    await tx.settlementSuggestion.create({
      data: {
        caseId,
        analysisRunId: runId,
        suggestedAmount: settlement.suggested_amount ?? null,
        suggestedTerms: settlement.suggested_terms,
        reasoning: settlement.reasoning,
        confidence: settlement.confidence,
      },
    })

    await tx.case.update({
      where: { id: caseId },
      data: { status: 'ANALYSIS_COMPLETE' },
    })

    await tx.auditLog.create({
      data: {
        caseId,
        action: 'AI_ANALYSIS_COMPLETE',
        details: JSON.stringify({
          runId,
          confidenceScore: output.confidence_score,
          needsHumanReview: output.needs_human_review,
        }),
      },
    })
  })

  return { decision: output, runId }
}
