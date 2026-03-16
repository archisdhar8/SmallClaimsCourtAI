// Prompt template for dispute classification (Stage 1 of the AI pipeline)
// This runs on the claimant's narrative (and respondent's if available) to determine
// the most appropriate dispute type for reasoning.

interface ClassificationPromptInput {
  claimantNarrative: string
  respondentNarrative?: string
  currentDisputeType?: string
}

export function buildClassificationPrompt(input: ClassificationPromptInput): string {
  const { claimantNarrative, respondentNarrative, currentDisputeType } = input

  return `You are a neutral dispute classification system. Your job is to analyze the parties' accounts and classify this dispute into the most appropriate category.

AVAILABLE CATEGORIES:
- MONEY_OWED: Loans, personal debts, IOUs, money borrowed and not returned
- GOLF_WAGER: Golf bet, match play wager, stroke play bet, or side game dispute
- ROOMMATE_EXPENSE: Shared living costs between roommates or housemates
- FREELANCE_PAYMENT: Payment for completed work, freelance contracts, independent contractor disputes
- MARKETPLACE_TRANSACTION: Peer-to-peer sale of items, non-delivery, misrepresentation
- GENERAL_DISPUTE: Any other informal personal dispute

${currentDisputeType ? `The user selected "${currentDisputeType}" — consider whether this is correct or whether another category is more appropriate.` : ''}

CLAIMANT'S ACCOUNT:
${claimantNarrative}

${respondentNarrative ? `RESPONDENT'S ACCOUNT:\n${respondentNarrative}` : '(Respondent has not yet submitted their account.)'}

TASK:
Classify this dispute into the single best-fitting category. Provide your reasoning.

IMPORTANT RULES:
1. Return ONLY valid JSON. No markdown, no explanation outside the JSON.
2. The dispute_type must be exactly one of the enum values listed above.
3. If no specific category fits well, use GENERAL_DISPUTE.
4. The confidence should reflect how clearly the facts fit the category.
5. suggested_title should be a neutral, factual 5–15 word description of the dispute.

Return this exact JSON structure:
{
  "dispute_type": "MONEY_OWED",
  "confidence": 0.92,
  "reasoning": "The claimant describes lending money and not being repaid, with a specific dollar amount and documented transfer.",
  "suggested_title": "Unpaid $500 loan from March 2024"
}`
}
