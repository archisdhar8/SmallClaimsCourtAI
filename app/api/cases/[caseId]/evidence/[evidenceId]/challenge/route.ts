import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { z } from 'zod'

const ChallengeSchema = z.object({
  reason: z.string().min(10, 'Please provide at least 10 characters explaining your concern').max(1000),
})

// POST — submit or update a challenge on a specific evidence item
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; evidenceId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, evidenceId } = await params
    const body = await req.json()
    const { reason } = ChallengeSchema.parse(body)

    const [c, evidence] = await Promise.all([
      prisma.case.findUnique({ where: { id: caseId } }),
      prisma.evidence.findUnique({ where: { id: evidenceId } }),
    ])

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (!evidence || evidence.caseId !== caseId) {
      return NextResponse.json({ error: 'Evidence not found' }, { status: 404 })
    }

    // Must be a participant
    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null
    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    // Cannot challenge your own evidence
    if (evidence.uploaderId === user.id) {
      return NextResponse.json({ error: 'You cannot challenge your own evidence' }, { status: 400 })
    }

    // Cannot challenge after analysis is complete
    if (['ANALYSIS_COMPLETE', 'SETTLED', 'CLOSED'].includes(c.status)) {
      return NextResponse.json({ error: 'Cannot challenge evidence after analysis has completed' }, { status: 400 })
    }

    const challenge = await prisma.evidenceChallenge.upsert({
      where: { evidenceId_challengerId: { evidenceId, challengerId: user.id } },
      create: { evidenceId, challengerId: user.id, reason },
      update: { reason },
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'EVIDENCE_CHALLENGED',
        details: JSON.stringify({ evidenceId, reason: reason.slice(0, 100) }),
      },
    })

    return NextResponse.json({ challenge }, { status: 201 })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    console.error('[POST challenge]', err)
    return NextResponse.json({ error: 'Failed to submit challenge' }, { status: 500 })
  }
}

// DELETE — withdraw a challenge
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; evidenceId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, evidenceId } = await params

    const existing = await prisma.evidenceChallenge.findUnique({
      where: { evidenceId_challengerId: { evidenceId, challengerId: user.id } },
    })

    if (!existing) return NextResponse.json({ error: 'No challenge found' }, { status: 404 })

    await prisma.evidenceChallenge.delete({
      where: { evidenceId_challengerId: { evidenceId, challengerId: user.id } },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Failed to withdraw challenge' }, { status: 500 })
  }
}
