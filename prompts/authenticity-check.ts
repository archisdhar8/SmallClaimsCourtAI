// Gemini vision prompt for evidence authenticity analysis.
// Separate from fact extraction — focuses purely on visual/content integrity signals.

export function buildAuthenticityPrompt(params: {
  mimeType: string
  uploaderRole: string
  extractedText?: string | null
  metadataFlags: string[]
}): string {
  const { mimeType, uploaderRole, extractedText, metadataFlags } = params
  const isImage = mimeType.startsWith('image/')
  const role = uploaderRole === 'CLAIMANT' ? 'claimant' : 'respondent'

  const metaSection = metadataFlags.length > 0
    ? `\nKNOWN METADATA FLAGS (detected locally before this analysis):\n${metadataFlags.map((f) => `  - ${f}`).join('\n')}\n`
    : ''

  const contentSection = isImage
    ? `DOCUMENT TYPE: Image/Screenshot (provided above for visual analysis)`
    : `DOCUMENT TYPE: ${mimeType === 'application/pdf' ? 'PDF' : 'Text document'}
DOCUMENT CONTENT:
${extractedText ? extractedText.slice(0, 6000) : '(no text available)'}`

  return `You are an evidence integrity analyst. Your sole task is to assess whether this evidence appears authentic or shows signs of fabrication or manipulation.

This document was submitted by the ${role} in a dispute resolution proceeding.
${metaSection}
${contentSection}

AUTHENTICITY ASSESSMENT TASK:
Examine this evidence for any of the following integrity concerns:

FOR IMAGES/SCREENSHOTS:
- Font rendering inconsistencies (mixed fonts within the same UI element)
- Color or contrast mismatches between adjacent UI elements
- Pixel artifacts, blurring, or sharp edges inconsistent with the rest of the image
- UI elements that don't match typical app designs (wrong spacing, wrong icons, wrong layout)
- Impossible or implausible data (e.g., future dates, transactions larger than platform limits)
- Text that appears overlaid or pasted rather than rendered natively
- Inconsistent timestamps (e.g., message timestamps going backward)
- Names or amounts that appear in inconsistent formats within the same document

FOR TEXT/PDF DOCUMENTS:
- Internal date inconsistencies (date in body vs header vs metadata)
- Formatting anomalies (inconsistent indentation, mixed fonts/sizes)
- Placeholder text that was never replaced (e.g., [NAME], YOUR NAME HERE)
- Copy-paste artifacts (duplicate sentences, repeated boilerplate)
- Implausible amounts or terms
- Contradiction between stated parties and actual context

SCORING RULES:
- authenticity_score of 1.0 = clearly genuine, no concerns
- authenticity_score of 0.7–0.99 = minor concerns, likely genuine
- authenticity_score of 0.4–0.69 = moderate concerns, possibly manipulated
- authenticity_score of 0.0–0.39 = strong evidence of fabrication or manipulation
- If you cannot assess (e.g., blank document), score 0.5 and note the reason
- Be conservative — only flag genuine visual/content anomalies, not formatting preferences

Return ONLY valid JSON, no markdown fences:
{
  "authenticity_score": 0.95,
  "appears_edited": false,
  "concerns": [],
  "overall_assessment": "Document appears genuine. No visual inconsistencies detected.",
  "most_suspicious_element": null
}`
}
