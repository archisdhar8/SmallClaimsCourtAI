// Evidence processing utilities:
// - File type detection from MIME
// - PDF text extraction (local, no API call)
// - File size validation
// - MIME type allowlist

const MAX_BYTES =
  parseInt(process.env.MAX_FILE_SIZE_MB ?? '20') * 1024 * 1024

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
])

// ─── Type detection ───────────────────────────────────────────────────────────

export function getEvidenceType(mimeType: string, filename: string): string {
  const lower = filename.toLowerCase()

  if (mimeType === 'application/pdf') return 'PDF'

  if (mimeType.startsWith('image/')) {
    if (
      lower.includes('screenshot') ||
      lower.includes('screen_shot') ||
      lower.includes('screen shot') ||
      lower.startsWith('img_') ||
      lower.startsWith('image_')
    ) {
      return 'SCREENSHOT'
    }
    return 'IMAGE'
  }

  if (mimeType === 'text/plain' || mimeType === 'text/csv') return 'TEXT'

  return 'OTHER'
}

// ─── Validation ───────────────────────────────────────────────────────────────

export function validateFile(
  buffer: Buffer,
  mimeType: string
): { valid: boolean; error?: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: `File type not supported. Allowed: images (JPEG/PNG/WebP/GIF), PDF, plain text.`,
    }
  }

  if (buffer.byteLength > MAX_BYTES) {
    const mb = Math.round(process.env.MAX_FILE_SIZE_MB ? parseInt(process.env.MAX_FILE_SIZE_MB) : 20)
    return { valid: false, error: `File too large. Maximum size is ${mb}MB.` }
  }

  if (buffer.byteLength === 0) {
    return { valid: false, error: 'File is empty.' }
  }

  return { valid: true }
}

// ─── PDF text extraction ──────────────────────────────────────────────────────

export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  try {
    // Dynamic import avoids the pdf-parse test-file issue in some environments
    const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>
    const data = await pdfParse(buffer)
    // Cap at 50k chars to stay within reasonable token limits
    return data.text.slice(0, 50_000).trim()
  } catch (err) {
    console.error('[pdf-extract] Failed:', err)
    return ''
  }
}

// ─── Text file extraction ─────────────────────────────────────────────────────

export function extractTextFromBuffer(buffer: Buffer): string {
  return buffer.toString('utf-8').slice(0, 50_000).trim()
}

// ─── Dispatch to the right extractor ─────────────────────────────────────────

export async function extractTextFromFile(
  buffer: Buffer,
  mimeType: string
): Promise<string | null> {
  if (mimeType === 'application/pdf') {
    const text = await extractTextFromPdf(buffer)
    return text || null
  }

  if (mimeType === 'text/plain' || mimeType === 'text/csv') {
    return extractTextFromBuffer(buffer) || null
  }

  // Images have no extractable text locally — Gemini handles those
  return null
}
