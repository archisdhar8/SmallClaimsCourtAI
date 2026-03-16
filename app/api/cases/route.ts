import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { CreateCaseSchema } from '@/schemas/ai-validation'
import { generateInviteToken } from '@/lib/utils'

// ─── GET /api/cases — list authenticated user's cases ────────────────────────

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth()

    const cases = await prisma.case.findMany({
      where: {
        OR: [
          { claimantId: user.id },
          { participations: { some: { userId: user.id } } },
        ],
      },
      include: {
        claimant: { select: { id: true, email: true, name: true } },
        _count: { select: { claims: true, evidence: true, decisions: true } },
      },
      orderBy: { updatedAt: 'desc' },
    })

    return NextResponse.json({ cases })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[GET /api/cases]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/cases — create a new case ─────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth()
    const body = await req.json()
    const validated = CreateCaseSchema.parse(body)

    // Generate invite token valid for 7 days
    const inviteToken = generateInviteToken()
    const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

    const newCase = await prisma.$transaction(async (tx) => {
      // Create the case
      const c = await tx.case.create({
        data: {
          title: validated.title,
          disputeType: validated.disputeType as any,
          amountInDispute: validated.amountInDispute ?? null,
          currency: validated.currency ?? 'USD',
          claimantId: user.id,
          respondentEmail: validated.respondentEmail ?? null,
          respondentName: validated.respondentName ?? null,
          inviteToken,
          inviteExpiresAt,
          status: 'PENDING_RESPONDENT',
        },
      })

      // Create the claimant's claim with the narrative
      await tx.claim.create({
        data: {
          caseId: c.id,
          partyId: user.id,
          partyRole: 'CLAIMANT',
          whatHappened: validated.whatHappened,
          whenItHappened: validated.whenItHappened ?? null,
          whatWasAgreed: validated.whatWasAgreed ?? null,
          whatProofExists: validated.whatProofExists ?? null,
          requestedRemedy: validated.requestedRemedy ?? null,
          desiredOutcome: validated.desiredOutcome,
        },
      })

      // Add claimant as participant
      await tx.caseParticipation.create({
        data: {
          caseId: c.id,
          userId: user.id,
          role: 'CLAIMANT',
        },
      })

      // Audit log
      await tx.auditLog.create({
        data: {
          caseId: c.id,
          userId: user.id,
          action: 'CASE_CREATED',
          details: JSON.stringify({
            title: c.title,
            disputeType: c.disputeType,
            respondentEmail: c.respondentEmail,
          }),
        },
      })

      return c
    })

    return NextResponse.json(
      { case: newCase, inviteToken },
      { status: 201 }
    )
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (err instanceof ZodError) {
      const message = err.errors.map((e) => e.message).join(', ')
      return NextResponse.json({ error: message }, { status: 400 })
    }
    console.error('[POST /api/cases]', err)
    return NextResponse.json({ error: 'Failed to create case' }, { status: 500 })
  }
}
