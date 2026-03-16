import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'

// ─── GET /api/cases/[caseId]/audit — fetch audit log for a case ───────────────

export async function GET(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    const c = await prisma.case.findUnique({ where: { id: caseId } })

    if (!c) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    }

    // Access control: must be claimant or participant
    const participation = await prisma.caseParticipation.findFirst({
      where: { caseId, userId: user.id },
    })

    const isParticipant = c.claimantId === user.id || participation !== null

    if (!isParticipant) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    const logs = await prisma.auditLog.findMany({
      where: { caseId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ logs })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[GET /api/cases/[caseId]/audit]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
