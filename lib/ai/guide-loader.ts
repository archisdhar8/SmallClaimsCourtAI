import path from 'path'
import fs from 'fs/promises'
import type { DisputeGuide } from '@/types'

// Map Prisma enum values to filenames
const GUIDE_FILES: Record<string, string> = {
  MONEY_OWED: 'money_owed.json',
  GOLF_WAGER: 'golf_wager.json',
  ROOMMATE_EXPENSE: 'roommate_expense.json',
  FREELANCE_PAYMENT: 'freelance_payment.json',
  MARKETPLACE_TRANSACTION: 'marketplace_transaction.json',
  LENDING_DISPUTE: 'lending_dispute.json',
  PROPERTY_DAMAGE: 'property_damage.json',
  CONTRACTOR_DISPUTE: 'contractor_dispute.json',
  EVENT_VENDOR_DISPUTE: 'event_vendor_dispute.json',
  DEPOSIT_DISPUTE: 'deposit_dispute.json',
  TICKET_RESALE_DISPUTE: 'ticket_resale_dispute.json',
  PET_DISPUTE: 'pet_dispute.json',
  INFORMAL_EMPLOYMENT: 'informal_employment.json',
  SHARED_EXPENSE_DISPUTE: 'shared_expense_dispute.json',
  GENERAL_DISPUTE: 'general_dispute.json',
}

const KNOWLEDGE_DIR = path.join(process.cwd(), 'knowledge', 'dispute_types')

// Cache loaded guides in memory (they never change at runtime)
const guideCache = new Map<string, DisputeGuide>()

export async function loadDisputeGuide(disputeType: string): Promise<DisputeGuide> {
  if (guideCache.has(disputeType)) {
    return guideCache.get(disputeType)!
  }

  const filename = GUIDE_FILES[disputeType] ?? GUIDE_FILES['GENERAL_DISPUTE']
  const filePath = path.join(KNOWLEDGE_DIR, filename)

  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    const guide = JSON.parse(raw) as DisputeGuide
    guideCache.set(disputeType, guide)
    return guide
  } catch (err) {
    console.error(`[guide-loader] Failed to load guide for ${disputeType}:`, err)
    // Fallback: load general dispute guide
    if (disputeType !== 'GENERAL_DISPUTE') {
      return loadDisputeGuide('GENERAL_DISPUTE')
    }
    throw new Error(`Could not load dispute guide for type: ${disputeType}`)
  }
}

// Load all guides at once (useful for listing available types)
export async function loadAllGuides(): Promise<DisputeGuide[]> {
  const guides = await Promise.all(
    Object.keys(GUIDE_FILES).map((type) => loadDisputeGuide(type))
  )
  return guides
}

// Format guide as a concise prompt context string
export function formatGuideForPrompt(guide: DisputeGuide): string {
  return `
DISPUTE TYPE: ${guide.display_name}
DESCRIPTION: ${guide.description}

KEY QUESTIONS TO RESOLVE:
${guide.key_questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

REQUIRED EVIDENCE TYPES:
${guide.required_evidence.map((e) => `- ${e}`).join('\n')}

COMMON EDGE CASES TO CONSIDER:
${guide.common_edge_cases.map((e) => `- ${e}`).join('\n')}

SETTLEMENT LOGIC:
${guide.settlement_logic.notes}
Factors: ${guide.settlement_logic.factors.join(', ')}

ESCALATION CONDITIONS (flag these for human review):
${guide.escalation_conditions.map((e) => `- ${e}`).join('\n')}

DECISION TEMPLATE NOTES:
${guide.decision_template.confidence_notes}
Outcome options: ${guide.decision_template.outcome_options.join(' | ')}
`.trim()
}
