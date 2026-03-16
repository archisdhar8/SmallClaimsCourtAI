import fs from 'fs/promises'
import path from 'path'
import { runAuditedGeminiCall, fileToGeminiPart } from './gemini'
import { buildAuthenticityPrompt } from '@/prompts/authenticity-check'
import { AuthenticityOutputSchema } from '@/schemas/ai-validation'
import { prisma } from '@/lib/db'
import type { AuthenticityOutputParsed } from '@/schemas/ai-validation'

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads'
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']

export async function checkEvidenceAuthenticity(params: {
  caseId: string
  evidenceId: string
  filePath: string
  mimeType: string
  extractedText?: string | null
  uploaderRole: string
  metadataFlags: string[]
}): Promise<AuthenticityOutputParsed> {
  const { caseId, evidenceId, filePath, mimeType, extractedText, uploaderRole, metadataFlags } = params

  const isImage = IMAGE_MIME_TYPES.includes(mimeType)
  const prompt = buildAuthenticityPrompt({ mimeType, uploaderRole, extractedText, metadataFlags })

  let parts: import('@google/generative-ai').Part[] | undefined

  if (isImage) {
    const absolutePath = path.resolve(UPLOAD_DIR, filePath)
    const fileData = await fs.readFile(absolutePath)
    parts = [fileToGeminiPart(fileData, mimeType)]
  }

  const { output } = await runAuditedGeminiCall({
    caseId,
    runType: 'AUTHENTICITY_CHECK',
    prompt,
    structuredInput: { evidenceId, mimeType, uploaderRole, metadataFlagCount: metadataFlags.length },
    validator: (raw) => AuthenticityOutputSchema.parse(raw),
    modelTier: 'flash',
    parts,
  })

  // Persist the authenticity result to the evidence record
  await prisma.evidence.update({
    where: { id: evidenceId },
    data: {
      authenticityScore: output.authenticity_score,
      authenticityFlags: JSON.stringify(output.concerns),
    },
  })

  return output
}
