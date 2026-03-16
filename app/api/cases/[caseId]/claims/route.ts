import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { SubmitClaimSchema } from '@/schemas/ai-validation'

// ─── GET /api/cases/[caseId]/claims — get both claims ────────────────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null

    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    const claims = await prisma.claim.findMany({
      where: { caseId },
      orderBy: { partyRole: 'asc' },
    })

    return NextResponse.json({ claims })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/cases/[caseId]/claims — submit a claim (respondent) ────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()
    const validated = SubmitClaimSchema.parse(body)

    const c = await prisma.case.findUnique({
      where: { id: caseId },
      include: { claims: { select: { partyRole: true } } },
    })

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    // Determine role: claimant updating their claim, or respondent submitting
    const participation = await prisma.caseParticipation.findFirst({
      where: { caseId, userId: user.id },
    })

    let role: 'CLAIMANT' | 'RESPONDENT'
    if (c.claimantId === user.id) {
      role = 'CLAIMANT'
    } else if (participation?.role === 'RESPONDENT') {
      role = 'RESPONDENT'
    } else {
      return NextResponse.json({ error: 'You are not a participant in this case' }, { status: 403 })
    }

    // Upsert the claim
    const claim = await prisma.claim.upsert({
      where: { caseId_partyRole: { caseId, partyRole: role } },
      create: {
        caseId,
        partyId: user.id,
        partyRole: role,
        ...validated,
      },
      update: {
        ...validated,
        updatedAt: new Date(),
      },
    })

    // If both parties now have claims, update status to ACTIVE
    const claimCount = await prisma.claim.count({ where: { caseId } })
    if (claimCount >= 2 && ['PENDING_RESPONDENT', 'DRAFT'].includes(c.status)) {
      await prisma.case.update({
        where: { id: caseId },
        data: { status: 'ACTIVE' },
      })
    }

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: role === 'CLAIMANT' ? 'CLAIMANT_CLAIM_UPDATED' : 'RESPONDENT_CLAIM_SUBMITTED',
      },
    })

    return NextResponse.json({ claim }, { status: 201 })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (err instanceof ZodError) {
      return NextResponse.json({ error: err.errors.map((e) => e.message).join(', ') }, { status: 400 })
    }
    console.error('[POST /api/cases/[caseId]/claims]', err)
    return NextResponse.json({ error: 'Failed to submit claim' }, { status: 500 })
  }
}
