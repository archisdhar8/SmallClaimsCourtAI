import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { extractEvidenceFacts } from '@/lib/ai/evidence-extractor'
import path from 'path'

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads'

// ─── POST /api/cases/[caseId]/evidence/[evidenceId]/extract ───────────────────
// Triggers Gemini extraction for a single evidence item.
// Called individually or as part of the full analysis pipeline.

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ caseId: string; evidenceId: string }> }
) {
  try {
    const user = await requireAuth()
    const { caseId, evidenceId } = await params

    const [c, evidence] = await Promise.all([
      prisma.case.findUnique({ where: { id: caseId } }),
      prisma.evidence.findUnique({ where: { id: evidenceId } }),
    ])

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
    if (!evidence || evidence.caseId !== caseId) {
      return NextResponse.json({ error: 'Evidence not found' }, { status: 404 })
    }

    // Only participants can trigger extraction
    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null

    if (!isParticipant) return NextResponse.json({ error: 'Access denied' }, { status: 403 })

    // Skip if already processed
    if (evidence.processingStatus === 'COMPLETE') {
      return NextResponse.json({ message: 'Already extracted', evidenceId })
    }

    const result = await extractEvidenceFacts({
      caseId,
      evidenceId,
      filePath: evidence.filePath,
      mimeType: evidence.mimeType,
      extractedText: evidence.extractedText,
      uploaderRole: evidence.uploaderRole as 'CLAIMANT' | 'RESPONDENT',
    })

    return NextResponse.json({
      success: true,
      factCount: result.facts.length,
      summary: result.overall_summary,
    })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[POST extract]', err)
    return NextResponse.json(
      { error: `Extraction failed: ${(err as Error).message}` },
      { status: 500 }
    )
  }
}
