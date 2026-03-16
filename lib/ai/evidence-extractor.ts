import fs from 'fs/promises'
import path from 'path'
import { runAuditedGeminiCall, fileToGeminiPart } from './gemini'
import { buildEvidenceExtractionPrompt } from '@/prompts/evidence-extraction'
import { EvidenceExtractionOutputSchema } from '@/schemas/ai-validation'
import { prisma } from '@/lib/db'
import { checkEvidenceAuthenticity } from './authenticity-checker'
import type { EvidenceExtractionOutputParsed } from '@/schemas/ai-validation'

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads'
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']

export async function extractEvidenceFacts(params: {
  caseId: string
  evidenceId: string
  filePath: string
  mimeType: string
  extractedText?: string | null
  uploaderRole: 'CLAIMANT' | 'RESPONDENT'
}): Promise<EvidenceExtractionOutputParsed> {
  const { caseId, evidenceId, filePath, mimeType, extractedText, uploaderRole } = params

  await prisma.evidence.update({
    where: { id: evidenceId },
    data: { processingStatus: 'PROCESSING' },
  })

  try {
    // Step 1: Run authenticity check (separate Gemini call, stores score on evidence)
    const metadataFlagsRaw = await prisma.evidence.findUnique({
      where: { id: evidenceId },
      select: { metadataFlags: true },
    })
    const parsedMeta = metadataFlagsRaw?.metadataFlags
      ? JSON.parse(metadataFlagsRaw.metadataFlags) as { flags?: string[] }
      : { flags: [] }
    const metadataFlags = parsedMeta.flags ?? []

    let authenticityResult
    try {
      authenticityResult = await checkEvidenceAuthenticity({
        caseId, evidenceId, filePath, mimeType, extractedText, uploaderRole, metadataFlags,
      })
    } catch (authErr) {
      console.error(`[extractor] Authenticity check failed for ${evidenceId}:`, authErr)
      authenticityResult = null
    }

    // Step 2: Fetch challenges for context
    const challenges = await prisma.evidenceChallenge.findMany({
      where: { evidenceId },
      include: { challenger: { select: { name: true } } },
    })

    // Step 3: Extract facts
    let extraction: EvidenceExtractionOutputParsed

    if (IMAGE_MIME_TYPES.includes(mimeType)) {
      extraction = await extractFromImage({
        caseId, evidenceId, filePath, mimeType, uploaderRole,
        authenticityScore: authenticityResult?.authenticity_score,
        authenticityFlags: authenticityResult?.concerns ?? [],
        metadataFlags,
        challenges: challenges.map((c) => ({ reason: c.reason, challengerName: c.challenger.name ?? 'Unknown' })),
      })
    } else if (extractedText) {
      extraction = await extractFromText({
        caseId, evidenceId, text: extractedText, uploaderRole,
        authenticityScore: authenticityResult?.authenticity_score,
        authenticityFlags: authenticityResult?.concerns ?? [],
        metadataFlags,
        challenges: challenges.map((c) => ({ reason: c.reason, challengerName: c.challenger.name ?? 'Unknown' })),
      })
    } else {
      extraction = {
        facts: [],
        overall_summary: 'No extractable content found in this file.',
        document_type: 'Unknown',
        reliability_flags: ['no_extractable_content'],
      }
    }

    // Save extracted facts to DB
    await prisma.$transaction(async (tx) => {
      for (const fact of extraction.facts) {
        await tx.evidenceFact.create({
          data: {
            evidenceId,
            caseId,
            statementText: fact.statement_text,
            detectedAmount: fact.detected_amount ?? null,
            detectedDate: fact.detected_date ?? null,
            detectedParties: fact.detected_parties ? JSON.stringify(fact.detected_parties) : null,
            admissionFlag: fact.admission_flag,
            paymentFlag: fact.payment_flag,
            agreementFlag: fact.agreement_flag,
            repaymentClaimFlag: fact.repayment_claim_flag,
            summary: fact.summary,
            confidence: fact.confidence,
            supportsSide: fact.supports_side ?? null,
          },
        })
      }

      await tx.evidence.update({
        where: { id: evidenceId },
        data: { processingStatus: 'COMPLETE', processedAt: new Date() },
      })
    })

    return extraction
  } catch (err) {
    await prisma.evidence.update({
      where: { id: evidenceId },
      data: { processingStatus: 'FAILED' },
    })
    throw err
  }
}

async function extractFromImage(params: {
  caseId: string
  evidenceId: string
  filePath: string
  mimeType: string
  uploaderRole: string
  authenticityScore?: number
  authenticityFlags: string[]
  metadataFlags: string[]
  challenges: Array<{ reason: string; challengerName: string }>
}): Promise<EvidenceExtractionOutputParsed> {
  const { caseId, evidenceId, filePath, mimeType, uploaderRole, authenticityScore, authenticityFlags, metadataFlags, challenges } = params

  const absolutePath = path.resolve(UPLOAD_DIR, filePath)
  const fileData = await fs.readFile(absolutePath)
  const imagePart = fileToGeminiPart(fileData, mimeType)

  const prompt = buildEvidenceExtractionPrompt({
    documentType: 'image',
    uploaderRole,
    authenticityScore,
    authenticityFlags,
    metadataFlags,
    challenges,
  })

  const { output } = await runAuditedGeminiCall({
    caseId,
    runType: 'EVIDENCE_EXTRACTION',
    prompt,
    structuredInput: { evidenceId, mimeType, uploaderRole, mode: 'multimodal_image' },
    validator: (raw) => EvidenceExtractionOutputSchema.parse(raw),
    modelTier: 'flash',
    parts: [imagePart],
  })

  return output
}

async function extractFromText(params: {
  caseId: string
  evidenceId: string
  text: string
  uploaderRole: string
  authenticityScore?: number
  authenticityFlags: string[]
  metadataFlags: string[]
  challenges: Array<{ reason: string; challengerName: string }>
}): Promise<EvidenceExtractionOutputParsed> {
  const { caseId, evidenceId, text, uploaderRole, authenticityScore, authenticityFlags, metadataFlags, challenges } = params

  const truncated = text.slice(0, 8000)

  const prompt = buildEvidenceExtractionPrompt({
    documentType: 'text',
    uploaderRole,
    extractedText: truncated,
    authenticityScore,
    authenticityFlags,
    metadataFlags,
    challenges,
  })

  const { output } = await runAuditedGeminiCall({
    caseId,
    runType: 'EVIDENCE_EXTRACTION',
    prompt,
    structuredInput: { evidenceId, uploaderRole, mode: 'text', charCount: truncated.length },
    validator: (raw) => EvidenceExtractionOutputSchema.parse(raw),
    modelTier: 'flash',
  })

  return output
}
