import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { z } from 'zod'

const OfferSchema = z.object({
  amount: z.number().positive().nullable().optional(),
  terms: z.string().min(10, 'Please describe the proposed terms in at least 10 characters').max(1000),
})

// ─── GET /api/cases/[caseId]/negotiate ────────────────────────────────────────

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

    const offers = await prisma.negotiationOffer.findMany({
      where: { caseId },
      include: { proposer: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({ offers })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/cases/[caseId]/negotiate — make a new offer ────────────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()
    const validated = OfferSchema.parse(body)

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null
    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    // Can't negotiate on settled/closed cases
    if (['SETTLED', 'CLOSED', 'ANALYSIS_COMPLETE'].includes(c.status)) {
      return NextResponse.json(
        { error: 'Negotiation is not available at this case status' },
        { status: 400 }
      )
    }

    // Expire any pending offers from this same user before creating new one
    await prisma.negotiationOffer.updateMany({
      where: { caseId, proposerId: user.id, status: 'PENDING' },
      data: { status: 'WITHDRAWN' },
    })

    const offer = await prisma.negotiationOffer.create({
      data: {
        caseId,
        proposerId: user.id,
        amount: validated.amount ?? null,
        terms: validated.terms,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours
      },
      include: { proposer: { select: { id: true, name: true, email: true } } },
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'NEGOTIATION_OFFER_MADE',
        details: JSON.stringify({ offerId: offer.id, amount: validated.amount }),
      },
    })

    return NextResponse.json({ offer }, { status: 201 })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
