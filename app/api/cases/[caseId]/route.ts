import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'

// ─── GET /api/cases/[caseId] — get full case detail ──────────────────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    const c = await prisma.case.findUnique({
      where: { id: caseId },
      include: {
        claimant: { select: { id: true, email: true, name: true } },
        participations: {
          include: { user: { select: { id: true, email: true, name: true } } },
        },
        claims: true,
        evidence: {
          select: {
            id: true,
            uploaderRole: true,
            originalName: true,
            fileType: true,
            mimeType: true,
            fileSize: true,
            processingStatus: true,
            uploadedAt: true,
            processedAt: true,
            _count: { select: { facts: true } },
          },
          orderBy: { uploadedAt: 'asc' },
        },
        analysisRuns: {
          where: { status: 'COMPLETE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, runType: true, createdAt: true, status: true },
        },
        decisions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            neutralSummary: true,
            confidenceScore: true,
            needsHumanReview: true,
            recommendedOutcome: true,
            createdAt: true,
          },
        },
        settlements: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            suggestedAmount: true,
            suggestedTerms: true,
            confidence: true,
          },
        },
        _count: { select: { claims: true, evidence: true, decisions: true } },
      },
    })

    if (!c) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    }

    // Access control: must be claimant or participant
    const isParticipant =
      c.claimantId === user.id ||
      c.participations.some((p) => p.userId === user.id)

    if (!isParticipant) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    return NextResponse.json({ case: c })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[GET /api/cases/[caseId]]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── PATCH /api/cases/[caseId] — update case status ──────────────────────────

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()

    const c = await prisma.case.findUnique({ where: { id: caseId } })

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (c.claimantId !== user.id) {
      return NextResponse.json({ error: 'Only the claimant can update case settings' }, { status: 403 })
    }

    // Only allow safe fields to be updated
    const allowedUpdates: Record<string, unknown> = {}
    if (typeof body.status === 'string' && ['SETTLED', 'UNRESOLVED', 'CLOSED'].includes(body.status)) {
      allowedUpdates.status = body.status
    }
    if (typeof body.aiAnalysisEnabled === 'boolean') {
      allowedUpdates.aiAnalysisEnabled = body.aiAnalysisEnabled
    }

    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    const updated = await prisma.case.update({
      where: { id: caseId },
      data: allowedUpdates,
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'CASE_UPDATED',
        details: JSON.stringify(allowedUpdates),
      },
    })

    return NextResponse.json({ case: updated })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[PATCH /api/cases/[caseId]]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
