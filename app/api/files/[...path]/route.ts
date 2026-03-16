import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import fs from 'fs/promises'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import mime from 'mime-types'

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? './uploads')

// ─── GET /api/files/[...path] — serve uploaded files with auth check ──────────
//
// URL format: /api/files/[caseId]/[filename]
// Verifies the requesting user is a participant in the case before serving.

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const user = await requireAuth()
    const { path: filePath } = await params

    if (!filePath || filePath.length < 2) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 })
    }

    // Reconstruct the relative file path
    const relativePath = filePath.join('/')
    // The first segment is always the caseId
    const caseId = filePath[0]

    // Sanitize to prevent path traversal
    const resolvedPath = path.resolve(UPLOAD_DIR, relativePath)
    if (!resolvedPath.startsWith(UPLOAD_DIR)) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 })
    }

    // Auth: verify the user is a participant in this case
    const c = await prisma.case.findUnique({ where: { id: caseId } })
    if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const isParticipant =
      c.claimantId === user.id ||
      (await prisma.caseParticipation.findFirst({ where: { caseId, userId: user.id } })) !== null

    if (!isParticipant) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Read the file
    let fileBuffer: Buffer
    try {
      fileBuffer = await fs.readFile(resolvedPath)
    } catch {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    const filename = filePath[filePath.length - 1]
    const mimeType = mime.lookup(filename) || 'application/octet-stream'

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(fileBuffer.byteLength),
        // Cache for 1 hour — files don't change after upload
        'Cache-Control': 'private, max-age=3600',
        // Serve images inline, force download for PDFs and other types
        'Content-Disposition': mimeType.startsWith('image/')
          ? 'inline'
          : `attachment; filename="${filename}"`,
      },
    })
  } catch (err) {
    if ((err as Error).message === 'Authentication required') {
      return NextResponse.json({ error: 'Please sign in to access this file' }, { status: 401 })
    }
    console.error('[GET /api/files]', err)
    return NextResponse.json({ error: 'Failed to serve file' }, { status: 500 })
  }
}
