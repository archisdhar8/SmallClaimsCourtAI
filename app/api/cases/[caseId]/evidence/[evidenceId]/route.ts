import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { getStorageProvider } from '@/lib/storage'

// ─── DELETE /api/cases/[caseId]/evidence/[evidenceId] ────────────────────────

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; evidenceId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, evidenceId } = await params

    const evidence = await prisma.evidence.findUnique({
      where: { id: evidenceId },
      include: { case: { select: { status: true } } },
    })

    if (!evidence || evidence.caseId !== caseId) {
      return NextResponse.json({ error: 'Evidence not found' }, { status: 404 })
    }

    // Only the uploader can delete their own evidence
    if (evidence.uploaderId !== user.id) {
      return NextResponse.json(
        { error: 'You can only delete evidence you uploaded' },
        { status: 403 }
      )
    }

    // Disallow deletion if analysis has already run
    if (['ANALYSIS_COMPLETE', 'SETTLED', 'CLOSED'].includes(evidence.case.status)) {
      return NextResponse.json(
        { error: 'Evidence cannot be removed after analysis has completed' },
        { status: 400 }
      )
    }

    // Delete file from storage
    const storage = getStorageProvider()
    await storage.delete(evidence.filePath)

    // Delete DB record (cascades to EvidenceFacts)
    await prisma.evidence.delete({ where: { id: evidenceId } })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'EVIDENCE_DELETED',
        details: JSON.stringify({ evidenceId, filename: evidence.originalName }),
      },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[DELETE /api/cases/[caseId]/evidence/[evidenceId]]', err)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}

// ─── GET /api/cases/[caseId]/evidence/[evidenceId] — metadata ────────────────

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; evidenceId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, evidenceId } = await params

    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null

    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    const evidence = await prisma.evidence.findUnique({
      where: { id: evidenceId },
      include: {
        facts: { orderBy: { confidence: 'desc' } },
        challenges: {
          include: { challenger: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!evidence || evidence.caseId !== caseId) {
      return NextResponse.json({ error: 'Evidence not found' }, { status: 404 })
    }

    return NextResponse.json({ evidence })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
