import { GoogleGenerativeAI, GenerativeModel, Part } from '@google/generative-ai'
import { prisma } from '@/lib/db'
import { safeJsonParse } from '@/lib/utils'

// ─── Client initialization ────────────────────────────────────────────────────

function getGeminiClient(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set')
  }
  return new GoogleGenerativeAI(apiKey)
}

const FLASH_MODEL = process.env.GEMINI_FLASH_MODEL ?? 'gemini-1.5-flash'
const PRO_MODEL = process.env.GEMINI_PRO_MODEL ?? 'gemini-1.5-pro'

export function getFlashModel(): GenerativeModel {
  return getGeminiClient().getGenerativeModel({ model: FLASH_MODEL })
}

export function getProModel(): GenerativeModel {
  return getGeminiClient().getGenerativeModel({ model: PRO_MODEL })
}

// ─── Core call with retry + JSON extraction ───────────────────────────────────

interface GeminiCallOptions {
  model?: 'flash' | 'pro'
  caseId?: string
  runType?: string
  structuredInput?: Record<string, unknown>
  maxRetries?: number
  parts?: Part[]
}

export async function callGemini(
  prompt: string,
  options: GeminiCallOptions = {}
): Promise<{ raw: string; tokensUsed?: number }> {
  const { model = 'flash', maxRetries = 3, parts } = options
  const geminiModel = model === 'pro' ? getProModel() : getFlashModel()

  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const contentParts: Part[] = parts
        ? [...parts, { text: prompt }]
        : [{ text: prompt }]

      const result = await geminiModel.generateContent({ contents: [{ role: 'user', parts: contentParts }] })
      const raw = result.response.text()
      const tokensUsed = result.response.usageMetadata?.totalTokenCount

      return { raw, tokensUsed }
    } catch (err) {
      lastError = err as Error
      if (attempt < maxRetries) {
        // Exponential backoff: 1s, 2s, 4s
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt - 1) * 1000))
      }
    }
  }

  throw lastError ?? new Error('Gemini call failed after retries')
}

// ─── JSON-returning call with Zod validation ─────────────────────────────────

export async function callGeminiForJson<T>(
  prompt: string,
  validator: (raw: unknown) => T,
  options: GeminiCallOptions = {}
): Promise<{ output: T; raw: string; tokensUsed?: number }> {
  const { raw, tokensUsed } = await callGemini(prompt, options)

  // Strip markdown code fences if present
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  const parsed = safeJsonParse(cleaned)
  if (!parsed) {
    throw new Error(`Gemini returned invalid JSON. Raw: ${raw.slice(0, 200)}`)
  }

  const output = validator(parsed)
  return { output, raw, tokensUsed }
}

// ─── Audit-logged AI run ──────────────────────────────────────────────────────

export async function runAuditedGeminiCall<T>(params: {
  caseId: string
  runType: 'CLASSIFICATION' | 'EVIDENCE_EXTRACTION' | 'AUTHENTICITY_CHECK' | 'DECISION_GENERATION'
  prompt: string
  structuredInput: Record<string, unknown>
  validator: (raw: unknown) => T
  modelTier?: 'flash' | 'pro'
  parts?: Part[]
}): Promise<{ output: T; runId: string }> {
  const { caseId, runType, prompt, structuredInput, validator, modelTier = 'flash', parts } = params
  const modelName = modelTier === 'pro' ? PRO_MODEL : FLASH_MODEL

  // Create the run record before calling (captures prompt + input for audit)
  const run = await prisma.aIAnalysisRun.create({
    data: {
      caseId,
      runType,
      promptUsed: prompt,
      structuredInput: JSON.stringify(structuredInput),
      modelName,
      status: 'PROCESSING',
    },
  })

  try {
    const { output, raw, tokensUsed } = await callGeminiForJson(prompt, validator, {
      model: modelTier,
      parts,
    })

    await prisma.aIAnalysisRun.update({
      where: { id: run.id },
      data: {
        rawResponse: raw,
        parsedOutput: JSON.stringify(output),
        status: 'COMPLETE',
        tokensUsed: tokensUsed ?? null,
        completedAt: new Date(),
      },
    })

    return { output, runId: run.id }
  } catch (err) {
    await prisma.aIAnalysisRun.update({
      where: { id: run.id },
      data: {
        status: 'FAILED',
        errorMessage: (err as Error).message,
        completedAt: new Date(),
      },
    })
    throw err
  }
}

// ─── Image helper — convert file to Gemini Part ───────────────────────────────

export function fileToGeminiPart(data: Buffer, mimeType: string): Part {
  return {
    inlineData: {
      data: data.toString('base64'),
      mimeType,
    },
  }
}
