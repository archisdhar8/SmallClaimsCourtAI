import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { generateDecision } from '@/lib/ai/decision-generator'
import { extractEvidenceFacts } from '@/lib/ai/evidence-extractor'

// ─── POST /api/cases/[caseId]/analysis — trigger full AI analysis ─────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    const c = await prisma.case.findUnique({
      where: { id: caseId },
      include: {
        claims: { select: { partyRole: true } },
        _count: { select: { claims: true } },
      },
    })

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (c.claimantId !== user.id) {
      return NextResponse.json({ error: 'Only the claimant can trigger analysis' }, { status: 403 })
    }
    if (!c.aiAnalysisEnabled) {
      return NextResponse.json({ error: 'AI analysis is disabled for this case' }, { status: 400 })
    }

    const hasClaimant = c.claims.some((cl) => cl.partyRole === 'CLAIMANT')
    if (!hasClaimant) {
      return NextResponse.json({ error: 'Claimant must submit a claim first' }, { status: 400 })
    }

    // Update status to analysis pending
    await prisma.case.update({
      where: { id: caseId },
      data: { status: 'ANALYSIS_PENDING' },
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'AI_ANALYSIS_STARTED',
        details: JSON.stringify({ disputeType: c.disputeType }),
      },
    })

    // Step 1: Extract facts from any pending evidence items
    const pendingEvidence = await prisma.evidence.findMany({
      where: { caseId, processingStatus: 'PENDING' },
    })

    for (const ev of pendingEvidence) {
      try {
        await extractEvidenceFacts({
          caseId,
          evidenceId: ev.id,
          filePath: ev.filePath,
          mimeType: ev.mimeType,
          extractedText: ev.extractedText,
          uploaderRole: ev.uploaderRole as 'CLAIMANT' | 'RESPONDENT',
        })
      } catch (extractErr) {
        // Log but don't abort the whole analysis if one item fails
        console.error(`[analysis] Evidence extraction failed for ${ev.id}:`, extractErr)
      }
    }

    // Step 2: Generate the full decision
    // Future: move to background job queue (BullMQ, etc.)
    const { decision, runId } = await generateDecision({
      caseId,
      disputeType: c.disputeType,
    })

    return NextResponse.json({
      success: true,
      runId,
      confidenceScore: decision.confidence_score,
      needsHumanReview: decision.needs_human_review,
    })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[POST /api/cases/[caseId]/analysis]', err)
    return NextResponse.json(
      { error: `Analysis failed: ${(err as Error).message}` },
      { status: 500 }
    )
  }
}

// ─── GET /api/cases/[caseId]/analysis — get latest analysis run ───────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({
        where: { caseId, userId: user.id },
      })) !== null

    if (!isParticipant) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const [latestDecision, latestSettlement, latestRun] = await Promise.all([
      prisma.decisionDraft.findFirst({
        where: { caseId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.settlementSuggestion.findFirst({
        where: { caseId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.aIAnalysisRun.findFirst({
        where: { caseId, runType: 'DECISION_GENERATION' },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true, createdAt: true, errorMessage: true },
      }),
    ])

    return NextResponse.json({ decision: latestDecision, settlement: latestSettlement, run: latestRun })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[GET /api/cases/[caseId]/analysis]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
