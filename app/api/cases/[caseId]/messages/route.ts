import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { z } from 'zod'

const SendMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(2000),
})

// ─── GET /api/cases/[caseId]/messages ─────────────────────────────────────────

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

    const messages = await prisma.message.findMany({
      where: { caseId },
      include: { sender: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({ messages })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/cases/[caseId]/messages ────────────────────────────────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()
    const { content } = SendMessageSchema.parse(body)

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    // Must be a participant
    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null
    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    // Don't allow messages on fully closed cases
    if (['CLOSED'].includes(c.status)) {
      return NextResponse.json({ error: 'This case is closed' }, { status: 400 })
    }

    const message = await prisma.message.create({
      data: { caseId, senderId: user.id, content: content.trim() },
      include: { sender: { select: { id: true, name: true, email: true } } },
    })

    return NextResponse.json({ message }, { status: 201 })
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
