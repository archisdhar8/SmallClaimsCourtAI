import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'

// ─── GET /api/join/[token] — look up invite info ─────────────────────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params

    const c = await prisma.case.findUnique({
      where: { inviteToken: token },
      select: {
        id: true,
        title: true,
        disputeType: true,
        amountInDispute: true,
        currency: true,
        respondentName: true,
        respondentEmail: true,
        inviteExpiresAt: true,
        status: true,
        claimant: { select: { name: true, email: true } },
      },
    })

    if (!c) {
      return NextResponse.json({ error: 'Invalid or expired invite link' }, { status: 404 })
    }

    if (c.inviteExpiresAt && c.inviteExpiresAt < new Date()) {
      return NextResponse.json({ error: 'This invite link has expired' }, { status: 410 })
    }

    return NextResponse.json({ invite: c })
  } catch (err) {
    console.error('[GET /api/join/[token]]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/join/[token] — join case as respondent ────────────────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const user = await requireAuth()
    const { token } = await params

    const c = await prisma.case.findUnique({
      where: { inviteToken: token },
      include: {
        participations: { select: { userId: true, role: true } },
      },
    })

    if (!c) {
      return NextResponse.json({ error: 'Invalid or expired invite link' }, { status: 404 })
    }

    if (c.inviteExpiresAt && c.inviteExpiresAt < new Date()) {
      return NextResponse.json({ error: 'This invite link has expired' }, { status: 410 })
    }

    // Can't join as the claimant
    if (c.claimantId === user.id) {
      return NextResponse.json(
        { error: 'You cannot join your own case as the respondent' },
        { status: 400 }
      )
    }

    // Already joined?
    const alreadyJoined = c.participations.some((p) => p.userId === user.id)
    if (alreadyJoined) {
      return NextResponse.json({ caseId: c.id, alreadyJoined: true })
    }

    // A respondent already joined?
    const hasRespondent = c.participations.some((p) => p.role === 'RESPONDENT')
    if (hasRespondent) {
      return NextResponse.json(
        { error: 'A respondent has already joined this case' },
        { status: 409 }
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.caseParticipation.create({
        data: { caseId: c.id, userId: user.id, role: 'RESPONDENT' },
      })
      await tx.case.update({
        where: { id: c.id },
        data: { status: 'ACTIVE' },
      })
      await tx.auditLog.create({
        data: {
          caseId: c.id,
          userId: user.id,
          action: 'RESPONDENT_JOINED',
        },
      })
    })

    return NextResponse.json({ caseId: c.id, joined: true })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Please sign in to accept this invite' }, { status: 401 })
    }
    console.error('[POST /api/join/[token]]', err)
    return NextResponse.json({ error: 'Failed to join case' }, { status: 500 })
  }
}
