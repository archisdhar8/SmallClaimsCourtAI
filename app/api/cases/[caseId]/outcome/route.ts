import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { z } from 'zod'

const CreateOutcomeSchema = z.object({
  agreedAmount: z.number().positive().nullable().optional(),
  paymentDueDate: z.string().nullable().optional(), // ISO date string
  notes: z.string().max(1000).nullable().optional(),
})

const UpdateOutcomeSchema = z.object({
  paymentStatus: z.enum(['PENDING', 'PAID', 'WAIVED']).optional(),
  paymentDueDate: z.string().nullable().optional(),
  agreedAmount: z.number().positive().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
})

// GET — get the outcome for a case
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

    const outcome = await prisma.caseOutcome.findUnique({ where: { caseId } })
    return NextResponse.json({ outcome })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST — create an outcome (claimant only, after analysis or settlement)
export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()
    const validated = CreateOutcomeSchema.parse(body)

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (c.claimantId !== user.id) {
      return NextResponse.json({ error: 'Only the claimant can set the outcome' }, { status: 403 })
    }
    if (!['ANALYSIS_COMPLETE', 'SETTLED'].includes(c.status)) {
      return NextResponse.json({ error: 'Outcome can only be set after analysis or settlement' }, { status: 400 })
    }

    const existing = await prisma.caseOutcome.findUnique({ where: { caseId } })
    if (existing) return NextResponse.json({ error: 'Outcome already exists — use PATCH to update' }, { status: 409 })

    const outcome = await prisma.caseOutcome.create({
      data: {
        caseId,
        agreedAmount: validated.agreedAmount ?? null,
        paymentDueDate: validated.paymentDueDate ? new Date(validated.paymentDueDate) : null,
        notes: validated.notes ?? null,
      },
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'OUTCOME_CREATED',
        details: JSON.stringify({ agreedAmount: validated.agreedAmount, paymentDueDate: validated.paymentDueDate }),
      },
    })

    return NextResponse.json({ outcome }, { status: 201 })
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

// PATCH — update outcome (either party can mark as paid; claimant can update terms)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params
    const body = await req.json()
    const validated = UpdateOutcomeSchema.parse(body)

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null
    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    const outcome = await prisma.caseOutcome.findUnique({ where: { caseId } })
    if (!outcome) return NextResponse.json({ error: 'No outcome exists yet' }, { status: 404 })

    const updateData: Record<string, unknown> = {}

    // Claimant-only fields
    if (c.claimantId === user.id) {
      if (validated.paymentDueDate !== undefined) {
        updateData.paymentDueDate = validated.paymentDueDate ? new Date(validated.paymentDueDate) : null
      }
      if (validated.agreedAmount !== undefined) updateData.agreedAmount = validated.agreedAmount
      if (validated.notes !== undefined) updateData.notes = validated.notes
    }

    // Either party can mark as paid/waived
    if (validated.paymentStatus) {
      updateData.paymentStatus = validated.paymentStatus
      if (validated.paymentStatus === 'PAID') {
        updateData.paymentCompletedAt = new Date()
        updateData.markedPaidBy = user.id
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }

    const updated = await prisma.caseOutcome.update({
      where: { caseId },
      data: updateData,
    })

    // If marked paid, also update case status to SETTLED
    if (validated.paymentStatus === 'PAID' || validated.paymentStatus === 'WAIVED') {
      await prisma.case.update({ where: { id: caseId }, data: { status: 'SETTLED' } })
    }

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'OUTCOME_UPDATED',
        details: JSON.stringify(updateData),
      },
    })

    return NextResponse.json({ outcome: updated })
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
