import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { getStorageProvider } from '@/lib/storage'
import {
  getEvidenceType,
  validateFile,
  extractTextFromFile,
} from '@/lib/evidence-processor'
import { extractFileMetadata } from '@/lib/metadata-extractor'

// ─── GET /api/cases/[caseId]/evidence ─────────────────────────────────────────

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

    const evidence = await prisma.evidence.findMany({
      where: { caseId },
      include: {
        _count: { select: { facts: true } },
        challenges: {
          include: { challenger: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { uploadedAt: 'asc' },
    })

    return NextResponse.json({ evidence })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── POST /api/cases/[caseId]/evidence — upload a file ───────────────────────

export async function POST(req: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  try {
    const user = await requireAuth()
    const { caseId } = await params

    // Resolve the user's role in this case
    const [c, participation] = await Promise.all([
      prisma.case.findUnique({ where: { id: caseId } }),
      prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } }),
    ])

    if (!c) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    let uploaderRole: 'CLAIMANT' | 'RESPONDENT'
    if (c.claimantId === user.id) {
      uploaderRole = 'CLAIMANT'
    } else if (participation?.role === 'RESPONDENT') {
      uploaderRole = 'RESPONDENT'
    } else {
      return NextResponse.json(
        { error: 'You are not a participant in this case' },
        { status: 403 }
      )
    }

    // Only allow uploads when case is active
    if (['SETTLED', 'CLOSED', 'UNRESOLVED'].includes(c.status)) {
      return NextResponse.json(
        { error: 'Evidence cannot be added to a closed case' },
        { status: 400 }
      )
    }

    // Parse multipart form data
    const formData = await req.formData()
    const file = formData.get('file')

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (formData.get('attested') !== 'true') {
      return NextResponse.json(
        { error: 'You must attest that this evidence is genuine before uploading' },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const mimeType = file.type || 'application/octet-stream'
    const originalName = file.name

    // Validate
    const { valid, error: validationError } = validateFile(buffer, mimeType)
    if (!valid) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    // Extract file metadata locally to detect potential tampering
    const metadataResult = await extractFileMetadata(buffer, mimeType, originalName)

    // Save to storage
    const storage = getStorageProvider()
    const stored = await storage.save(buffer, originalName, mimeType, caseId)

    // Extract text locally for PDFs and text files
    const extractedText = await extractTextFromFile(buffer, mimeType)

    // Determine evidence type
    const fileType = getEvidenceType(mimeType, originalName)

    // Create DB record
    const evidence = await prisma.evidence.create({
      data: {
        caseId,
        uploaderId: user.id,
        uploaderRole,
        filename: stored.filename,
        originalName,
        fileType,
        mimeType,
        fileSize: buffer.byteLength,
        filePath: stored.filePath,
        extractedText: extractedText ?? null,
        // Images start as PENDING (need Gemini). Text/PDFs with extracted content also start as PENDING.
        // Status moves to PROCESSING → COMPLETE when Gemini runs.
        processingStatus: 'PENDING',
        attestedAt: new Date(),
        metadataFlags: JSON.stringify(metadataResult),
      },
    })

    await prisma.auditLog.create({
      data: {
        caseId,
        userId: user.id,
        action: 'EVIDENCE_UPLOADED',
        details: JSON.stringify({
          evidenceId: evidence.id,
          filename: originalName,
          fileType,
          fileSize: buffer.byteLength,
          metadataSuspicionLevel: metadataResult.suspicionLevel,
        }),
      },
    })

    return NextResponse.json({ evidence }, { status: 201 })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('[POST /api/cases/[caseId]/evidence]', err)
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
}
