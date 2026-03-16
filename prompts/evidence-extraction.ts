// Prompt template for evidence extraction (Stage 2 of the AI pipeline)
// This handles both multimodal (image) and text-based extraction.
// Returns structured facts with confidence scores and flags.

interface EvidenceExtractionPromptInput {
  documentType: 'image' | 'text' | 'pdf'
  uploaderRole: string
  extractedText?: string
  authenticityScore?: number
  authenticityFlags?: string[]
  metadataFlags?: string[]
  challenges?: Array<{ reason: string; challengerName: string }>
}

export function buildEvidenceExtractionPrompt(input: EvidenceExtractionPromptInput): string {
  const { documentType, uploaderRole, extractedText, authenticityScore, authenticityFlags, metadataFlags, challenges } = input

  const roleLabel = uploaderRole === 'CLAIMANT' ? 'claimant (person filing the dispute)' : 'respondent (person defending against the dispute)'

  const contentSection =
    documentType === 'image'
      ? `DOCUMENT TYPE: Image or screenshot\nThe image is provided above. Examine it carefully and extract all factual content relevant to this dispute.`
      : `DOCUMENT TYPE: ${documentType === 'pdf' ? 'PDF (text extracted)' : 'Text document or note'}\nDOCUMENT CONTENT:\n${extractedText ?? '(no text provided)'}`

  // Build integrity context section
  const integrityParts: string[] = []

  if (authenticityScore !== undefined) {
    const label = authenticityScore >= 0.8 ? 'HIGH' : authenticityScore >= 0.5 ? 'MODERATE' : 'LOW'
    integrityParts.push(`Authenticity score: ${Math.round(authenticityScore * 100)}% (${label} confidence in genuineness)`)
    if (authenticityFlags && authenticityFlags.length > 0) {
      integrityParts.push(`Authenticity concerns identified:\n${authenticityFlags.map((f) => `  - ${f}`).join('\n')}`)
    }
  }

  if (metadataFlags && metadataFlags.length > 0) {
    integrityParts.push(`File metadata anomalies:\n${metadataFlags.map((f) => `  - ${f}`).join('\n')}`)
  }

  if (challenges && challenges.length > 0) {
    integrityParts.push(`This evidence has been challenged by the opposing party:\n${challenges.map((c) => `  - ${c.challengerName} states: "${c.reason}"`).join('\n')}`)
  }

  const integritySection = integrityParts.length > 0
    ? `\n═══════════════════════════════════════\nINTEGRITY CONTEXT (pre-analysis checks)\n═══════════════════════════════════════\n${integrityParts.join('\n\n')}\n\nIMPORTANT: If authenticity concerns exist, still extract all visible facts but reduce confidence scores proportionally. Add notes to reliability_flags about each concern.\n`
    : ''

  return `You are a neutral evidence analyst for a dispute resolution platform. Your task is to extract factual information from evidence submitted by a party in a dispute.

SUBMITTING PARTY: This document was uploaded by the ${roleLabel}.

${contentSection}
${integritySection}
EXTRACTION TASK:
Read the document carefully and extract every fact that could be relevant to resolving a dispute. Be literal and factual — do not interpret or argue. Extract what is actually present.

For each fact, determine:
- The specific factual statement
- Any dollar amounts mentioned
- Any dates or timeframes mentioned
- Any persons mentioned by name
- Whether the document contains an admission (party admits to something)
- Whether payment is mentioned or evidenced
- Whether an agreement is referenced
- Whether a repayment claim is made
- Which party (claimant or respondent) this fact appears to help, if clear
- Your confidence in the accuracy of this extraction (0.0–1.0) — reduce if integrity concerns exist

RULES:
1. Return ONLY valid JSON. No markdown fences, no explanation outside JSON.
2. Do not invent facts. Only extract what is directly stated or clearly shown.
3. If the document is unclear or contains no relevant facts, return an empty facts array with a note.
4. Be conservative — prefer lower confidence over inflated confidence.
5. Do not editorialize or argue. Just extract.
6. The reliability_flags array should note anything suspicious (e.g., "timestamp_inconsistency", "appears_edited", "low_image_quality", "challenged_by_opposing_party").
7. If this document has integrity concerns, include "integrity_concerns_noted" in reliability_flags and reduce confidence scores by 20–40%.

Return this exact JSON structure:
{
  "facts": [
    {
      "statement_text": "John transferred $500 to Alice on March 15, 2024 via Venmo",
      "detected_amount": 500,
      "detected_date": "2024-03-15",
      "detected_parties": ["John", "Alice"],
      "admission_flag": false,
      "payment_flag": true,
      "agreement_flag": false,
      "repayment_claim_flag": false,
      "summary": "Venmo transfer of $500 from John to Alice",
      "confidence": 0.95,
      "supports_side": "CLAIMANT"
    }
  ],
  "overall_summary": "This appears to be a Venmo transaction screenshot showing a $500 payment.",
  "document_type": "Payment app screenshot",
  "reliability_flags": []
}`
}
