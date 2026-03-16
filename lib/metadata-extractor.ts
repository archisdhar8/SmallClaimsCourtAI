// Extracts file metadata locally (no API cost) to detect potential tampering.
// Runs at upload time — fast, synchronous-style detection.

const EDITING_SOFTWARE = [
  'adobe photoshop', 'gimp', 'pixelmator', 'affinity photo',
  'paint.net', 'canva', 'adobe illustrator', 'adobe indesign',
  'microsoft paint', 'snagit editor',
]

const SCREENSHOT_TOOLS = [
  'snagit', 'lightshot', 'greenshot', 'gyazo', 'monosnap',
  'sharex', 'screenshot', 'screencapture',
]

export interface MetadataResult {
  flags: string[]
  suspicionLevel: 'none' | 'low' | 'medium' | 'high'
  raw: Record<string, unknown>
}

export async function extractFileMetadata(
  buffer: Buffer,
  mimeType: string,
  originalName: string
): Promise<MetadataResult> {
  if (mimeType.startsWith('image/')) {
    return extractImageMetadata(buffer)
  }
  if (mimeType === 'application/pdf') {
    return extractPdfMetadata(buffer)
  }
  return { flags: [], suspicionLevel: 'none', raw: {} }
}

async function extractImageMetadata(buffer: Buffer): Promise<MetadataResult> {
  const flags: string[] = []
  let raw: Record<string, unknown> = {}

  try {
    // dynamic require to avoid module-level issues
    const exifr = await import('exifr')
    const exif = await exifr.parse(buffer, {
      tiff: true, exif: true, gps: false, ifd1: false,
      translateKeys: true, translateValues: true, reviveValues: true,
    })

    if (!exif || Object.keys(exif).length === 0) {
      flags.push('No EXIF metadata found — may be a screenshot or edited image')
      return { flags, suspicionLevel: 'low', raw: {} }
    }

    raw = exif as Record<string, unknown>

    const software = String(exif.Software ?? '').toLowerCase()
    if (software) {
      if (EDITING_SOFTWARE.some((s) => software.includes(s))) {
        flags.push(`Image was processed by editing software: "${exif.Software}"`)
      } else if (SCREENSHOT_TOOLS.some((s) => software.includes(s))) {
        flags.push(`Image appears to be a screenshot captured by: "${exif.Software}"`)
      }
    }

    // Check for date anomalies
    const captureDate = exif.DateTimeOriginal ?? exif.DateTime ?? exif.CreateDate
    if (captureDate) {
      const captured = new Date(captureDate as string)
      const now = new Date()
      if (captured > now) {
        flags.push(`Image capture date (${captured.toISOString().split('T')[0]}) is in the future`)
      }
    } else {
      flags.push('No capture date in EXIF — metadata may have been stripped')
    }

    // Photoshop-specific markers
    if (exif.ColorSpace === 65535) {
      flags.push('Uncalibrated color space — suggests post-processing or re-export')
    }

  } catch {
    flags.push('Could not read image metadata')
  }

  const suspicionLevel = computeSuspicion(flags)
  return { flags, suspicionLevel, raw }
}

async function extractPdfMetadata(buffer: Buffer): Promise<MetadataResult> {
  const flags: string[] = []
  let raw: Record<string, unknown> = {}

  try {
    const pdfParse = require('pdf-parse')
    const data = await pdfParse(buffer)
    const info = (data.info ?? {}) as Record<string, string>
    raw = info

    const creator = String(info.Creator ?? '').toLowerCase()
    const producer = String(info.Producer ?? '').toLowerCase()

    if (EDITING_SOFTWARE.some((s) => creator.includes(s) || producer.includes(s))) {
      flags.push(`PDF was created or modified by image editing software: "${info.Creator ?? info.Producer}"`)
    }

    // Parse PDF date format: D:YYYYMMDDHHmmSS
    const parseD = (d: string): Date | null => {
      if (!d) return null
      const clean = d.replace(/^D:/, '').slice(0, 14)
      const y = clean.slice(0, 4), mo = clean.slice(4, 6), day = clean.slice(6, 8)
      const h = clean.slice(8, 10) || '00', m = clean.slice(10, 12) || '00', s = clean.slice(12, 14) || '00'
      const dt = new Date(`${y}-${mo}-${day}T${h}:${m}:${s}Z`)
      return isNaN(dt.getTime()) ? null : dt
    }

    const created = parseD(info.CreationDate)
    const modified = parseD(info.ModDate)

    if (created && modified) {
      const diffDays = (modified.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)
      if (diffDays > 1) {
        flags.push(
          `PDF was modified ${Math.round(diffDays)} day(s) after creation ` +
          `(created: ${created.toISOString().split('T')[0]}, modified: ${modified.toISOString().split('T')[0]})`
        )
      }
    }

    if (created && created > new Date()) {
      flags.push(`PDF creation date is in the future: ${created.toISOString().split('T')[0]}`)
    }

    if (!info.Creator && !info.Producer) {
      flags.push('PDF has no creator metadata — may have been generated or stripped')
    }

  } catch {
    flags.push('Could not read PDF metadata')
  }

  const suspicionLevel = computeSuspicion(flags)
  return { flags, suspicionLevel, raw }
}

function computeSuspicion(flags: string[]): 'none' | 'low' | 'medium' | 'high' {
  if (flags.length === 0) return 'none'
  // Editing software flag = high, multiple flags = medium, single informational = low
  const hasEditingFlag = flags.some((f) =>
    f.includes('editing software') || f.includes('in the future') || f.includes('modified')
  )
  if (hasEditingFlag) return flags.length >= 2 ? 'high' : 'medium'
  return flags.length >= 2 ? 'medium' : 'low'
}
