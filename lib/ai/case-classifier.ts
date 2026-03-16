import { runAuditedGeminiCall } from './gemini'
import { buildClassificationPrompt } from '@/prompts/dispute-classification'
import { ClassificationOutputSchema } from '@/schemas/ai-validation'
import type { ClassificationOutputParsed } from '@/schemas/ai-validation'

interface ClassifyInput {
  caseId: string
  claimantNarrative: string
  respondentNarrative?: string | null
  currentDisputeType?: string
}

export async function classifyDispute(input: ClassifyInput): Promise<{
  classification: ClassificationOutputParsed
  runId: string
}> {
  const prompt = buildClassificationPrompt({
    claimantNarrative: input.claimantNarrative,
    respondentNarrative: input.respondentNarrative ?? undefined,
    currentDisputeType: input.currentDisputeType,
  })

  const structuredInput = {
    claimantNarrative: input.claimantNarrative,
    respondentNarrative: input.respondentNarrative,
    currentDisputeType: input.currentDisputeType,
  }

  const { output, runId } = await runAuditedGeminiCall({
    caseId: input.caseId,
    runType: 'CLASSIFICATION',
    prompt,
    structuredInput,
    validator: (raw) => ClassificationOutputSchema.parse(raw),
    modelTier: 'flash',
  })

  return { classification: output, runId }
}
