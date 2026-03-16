import { z } from 'zod'

// ─── Classification output ────────────────────────────────────────────────────

export const ClassificationOutputSchema = z.object({
  dispute_type: z.enum([
    'MONEY_OWED',
    'GOLF_WAGER',
    'ROOMMATE_EXPENSE',
    'FREELANCE_PAYMENT',
    'MARKETPLACE_TRANSACTION',
    'LENDING_DISPUTE',
    'PROPERTY_DAMAGE',
    'CONTRACTOR_DISPUTE',
    'EVENT_VENDOR_DISPUTE',
    'DEPOSIT_DISPUTE',
    'TICKET_RESALE_DISPUTE',
    'PET_DISPUTE',
    'INFORMAL_EMPLOYMENT',
    'SHARED_EXPENSE_DISPUTE',
    'GENERAL_DISPUTE',
  ]),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().min(1),
  suggested_title: z.string().min(1),
})

// ─── Evidence extraction output ───────────────────────────────────────────────

export const ExtractedFactSchema = z.object({
  statement_text: z.string().min(1),
  detected_amount: z.number().nullable().optional(),
  detected_date: z.string().nullable().optional(),
  detected_parties: z.array(z.string()).optional().default([]),
  admission_flag: z.boolean().default(false),
  payment_flag: z.boolean().default(false),
  agreement_flag: z.boolean().default(false),
  repayment_claim_flag: z.boolean().default(false),
  summary: z.string().min(1),
  confidence: z.number().min(0).max(1),
  supports_side: z.enum(['CLAIMANT', 'RESPONDENT']).nullable().optional(),
})

export const EvidenceExtractionOutputSchema = z.object({
  facts: z.array(ExtractedFactSchema),
  overall_summary: z.string().min(1),
  document_type: z.string().min(1),
  reliability_flags: z.array(z.string()).default([]),
})

// ─── Decision generation output ───────────────────────────────────────────────

export const EvidenceStrengthSchema = z.object({
  claimant_strength: z.enum(['STRONG', 'MODERATE', 'WEAK', 'INSUFFICIENT']),
  respondent_strength: z.enum(['STRONG', 'MODERATE', 'WEAK', 'INSUFFICIENT']),
  claimant_notes: z.string(),
  respondent_notes: z.string(),
})

export const SettlementSuggestionSchema = z.object({
  suggested_amount: z.number().nullable().optional(),
  suggested_terms: z.string().min(1),
  reasoning: z.string().min(1),
  confidence: z.number().min(0).max(1),
})

export const DecisionOutputSchema = z.object({
  neutral_summary: z.string().min(1),
  main_issues: z.array(z.string()).min(1),
  claimant_facts: z.array(z.string()),
  respondent_facts: z.array(z.string()),
  uncontested_facts: z.array(z.string()),
  contested_facts: z.array(z.string()),
  evidence_assessment: EvidenceStrengthSchema,
  recommended_outcome: z.string().nullable(),
  reasoning: z.string().min(1),
  confidence_score: z.number().min(0).max(1),
  needs_human_review: z.boolean(),
  settlement_suggestion: SettlementSuggestionSchema,
  disclaimer: z.string(),
})

// ─── Authenticity check output ────────────────────────────────────────────────

export const AuthenticityOutputSchema = z.object({
  authenticity_score: z.number().min(0).max(1),
  appears_edited: z.boolean(),
  concerns: z.array(z.string()).default([]),
  overall_assessment: z.string().min(1),
  most_suspicious_element: z.string().nullable().optional(),
})

export type AuthenticityOutputParsed = z.infer<typeof AuthenticityOutputSchema>

// ─── Types inferred from schemas ─────────────────────────────────────────────

export type ClassificationOutputParsed = z.infer<typeof ClassificationOutputSchema>
export type ExtractedFactParsed = z.infer<typeof ExtractedFactSchema>
export type EvidenceExtractionOutputParsed = z.infer<typeof EvidenceExtractionOutputSchema>
export type DecisionOutputParsed = z.infer<typeof DecisionOutputSchema>

// ─── API request validation schemas ──────────────────────────────────────────

export const CreateCaseSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  disputeType: z.enum([
    'MONEY_OWED',
    'GOLF_WAGER',
    'ROOMMATE_EXPENSE',
    'FREELANCE_PAYMENT',
    'MARKETPLACE_TRANSACTION',
    'LENDING_DISPUTE',
    'PROPERTY_DAMAGE',
    'CONTRACTOR_DISPUTE',
    'EVENT_VENDOR_DISPUTE',
    'DEPOSIT_DISPUTE',
    'TICKET_RESALE_DISPUTE',
    'PET_DISPUTE',
    'INFORMAL_EMPLOYMENT',
    'SHARED_EXPENSE_DISPUTE',
    'GENERAL_DISPUTE',
  ]),
  amountInDispute: z.number().positive().nullable().optional(),
  currency: z.string().length(3).default('USD'),
  respondentEmail: z.string().email().nullable().optional(),
  respondentName: z.string().max(100).nullable().optional(),
  whatHappened: z.string().min(20, 'Please describe what happened in at least 20 characters'),
  whenItHappened: z.string().max(200).nullable().optional(),
  whatWasAgreed: z.string().max(2000).nullable().optional(),
  whatProofExists: z.string().max(2000).nullable().optional(),
  requestedRemedy: z.string().max(500).nullable().optional(),
  desiredOutcome: z.string().min(10, 'Please describe your desired outcome').max(1000),
})

export const SubmitClaimSchema = z.object({
  whatHappened: z.string().min(20, 'Please describe what happened in at least 20 characters'),
  whenItHappened: z.string().max(200).nullable().optional(),
  whatWasAgreed: z.string().max(2000).nullable().optional(),
  whatProofExists: z.string().max(2000).nullable().optional(),
  requestedRemedy: z.string().max(500).nullable().optional(),
  desiredOutcome: z.string().min(10, 'Please describe your desired outcome').max(1000),
})

export const RegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
})
