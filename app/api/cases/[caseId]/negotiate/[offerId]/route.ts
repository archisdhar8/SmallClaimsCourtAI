import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { z } from 'zod'

const RespondSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ACCEPT') }),
  z.object({ action: z.literal('REJECT') }),
  z.object({
    action: z.literal('COUNTER'),
    amount: z.number().positive().nullable().optional(),
    terms: z.string().min(10).max(1000),
  }),
  z.object({ action: z.literal('WITHDRAW') }),
])

// ─── PATCH /api/cases/[caseId]/negotiate/[offerId] — respond to an offer ──────

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; offerId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, offerId } = await params
    const body = await req.json()
    const validated = RespondSchema.parse(body)

    const [c, offer] = await Promise.all([
      prisma.case.findUnique({ where: { id: caseId } }),
      prisma.negotiationOffer.findUnique({
        where: { id: offerId },
        include: { proposer: { select: { id: true, name: true } } },
      }),
    ])

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (!offer || offer.caseId !== caseId) {
      return NextResponse.json({ error: 'Offer not found' }, { status: 404 })
    }
    if (offer.status !== 'PENDING') {
      return NextResponse.json({ error: `Offer is already ${offer.status.toLowerCase()}` }, { status: 400 })
    }

    // Check expiry
    if (offer.expiresAt && offer.expiresAt < new Date()) {
      await prisma.negotiationOffer.update({ where: { id: offerId }, data: { status: 'EXPIRED' } })
      return NextResponse.json({ error: 'This offer has expired' }, { status: 410 })
    }

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null
    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    // WITHDRAW — only the proposer can withdraw their own offer
    if (validated.action === 'WITHDRAW') {
      if (offer.proposerId !== user.id) {
        return NextResponse.json({ error: 'You can only withdraw your own offers' }, { status: 403 })
      }
      const updated = await prisma.negotiationOffer.update({
        where: { id: offerId },
        data: { status: 'WITHDRAWN', respondedAt: new Date() },
      })
      return NextResponse.json({ offer: updated })
    }

    // ACCEPT / REJECT / COUNTER — only the OTHER party responds
    if (offer.proposerId === user.id) {
      return NextResponse.json({ error: 'You cannot respond to your own offer' }, { status: 400 })
    }

    if (validated.action === 'ACCEPT') {
      // Accept: mark ACCEPTED, settle the case, create CaseOutcome
      await prisma.$transaction(async (tx) => {
        await tx.negotiationOffer.update({
          where: { id: offerId },
          data: { status: 'ACCEPTED', respondedAt: new Date() },
        })
        await tx.case.update({
          where: { id: caseId },
          data: { status: 'SETTLED' },
        })
        await tx.caseOutcome.upsert({
          where: { caseId },
          create: {
            caseId,
            agreedAmount: offer.amount,
            notes: `Settled via negotiation: "${offer.terms}"`,
          },
          update: {
            agreedAmount: offer.amount,
            notes: `Settled via negotiation: "${offer.terms}"`,
          },
        })
        await tx.auditLog.create({
          data: {
            caseId,
            userId: user.id,
            action: 'NEGOTIATION_ACCEPTED',
            details: JSON.stringify({ offerId, amount: offer.amount }),
          },
        })
      })

      const accepted = await prisma.negotiationOffer.findUnique({ where: { id: offerId } })
      return NextResponse.json({ offer: accepted, settled: true })
    }

    if (validated.action === 'REJECT') {
      const updated = await prisma.negotiationOffer.update({
        where: { id: offerId },
        data: { status: 'REJECTED', respondedAt: new Date() },
      })
      return NextResponse.json({ offer: updated })
    }

    // COUNTER — create a new offer from the responding party, mark original as COUNTERED
    if (validated.action === 'COUNTER') {
      const [, newOffer] = await prisma.$transaction([
        prisma.negotiationOffer.update({
          where: { id: offerId },
          data: { status: 'COUNTERED', respondedAt: new Date() },
        }),
        prisma.negotiationOffer.create({
          data: {
            caseId,
            proposerId: user.id,
            amount: validated.amount ?? null,
            terms: validated.terms,
            expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
          },
          include: { proposer: { select: { id: true, name: true, email: true } } },
        }),
      ])
      return NextResponse.json({ offer: newOffer }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    console.error('[PATCH negotiate/[offerId]]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
