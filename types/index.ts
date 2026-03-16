// ─── Re-export Prisma types ───────────────────────────────────────────────────
export type {
  User,
  Case,
  CaseParticipation,
  Claim,
  Evidence,
  EvidenceFact,
  AIAnalysisRun,
  SettlementSuggestion,
  DecisionDraft,
  AuditLog,
} from '@prisma/client'

// SQLite does not support Prisma enums — these are plain string constants.
// The Zod schemas in /schemas/ai-validation.ts enforce allowed values.
export const DisputeType = {
  MONEY_OWED: 'MONEY_OWED',
  GOLF_WAGER: 'GOLF_WAGER',
  ROOMMATE_EXPENSE: 'ROOMMATE_EXPENSE',
  FREELANCE_PAYMENT: 'FREELANCE_PAYMENT',
  MARKETPLACE_TRANSACTION: 'MARKETPLACE_TRANSACTION',
  GENERAL_DISPUTE: 'GENERAL_DISPUTE',
} as const

export const CaseStatus = {
  DRAFT: 'DRAFT',
  PENDING_RESPONDENT: 'PENDING_RESPONDENT',
  ACTIVE: 'ACTIVE',
  ANALYSIS_PENDING: 'ANALYSIS_PENDING',
  ANALYSIS_COMPLETE: 'ANALYSIS_COMPLETE',
  SETTLED: 'SETTLED',
  UNRESOLVED: 'UNRESOLVED',
  ESCALATED: 'ESCALATED',
  CLOSED: 'CLOSED',
} as const

export const PartyRole = {
  CLAIMANT: 'CLAIMANT',
  RESPONDENT: 'RESPONDENT',
} as const

export const EvidenceType = {
  IMAGE: 'IMAGE',
  SCREENSHOT: 'SCREENSHOT',
  PDF: 'PDF',
  TEXT: 'TEXT',
  OTHER: 'OTHER',
} as const

export const ProcessingStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETE: 'COMPLETE',
  FAILED: 'FAILED',
} as const

export const RunType = {
  CLASSIFICATION: 'CLASSIFICATION',
  EVIDENCE_EXTRACTION: 'EVIDENCE_EXTRACTION',
  DECISION_GENERATION: 'DECISION_GENERATION',
} as const

// ─── AI Output Types ──────────────────────────────────────────────────────────

export interface ClassificationOutput {
  dispute_type: string
  confidence: number
  reasoning: string
  suggested_title: string
}

export interface ExtractedFact {
  statement_text: string
  detected_amount?: number | null
  detected_date?: string | null
  detected_parties?: string[]
  admission_flag: boolean
  payment_flag: boolean
  agreement_flag: boolean
  repayment_claim_flag: boolean
  summary: string
  confidence: number
  supports_side?: 'CLAIMANT' | 'RESPONDENT' | null
}

export interface EvidenceExtractionOutput {
  facts: ExtractedFact[]
  overall_summary: string
  document_type: string
  reliability_flags: string[]
}

export interface EvidenceStrengthAssessment {
  claimant_strength: 'STRONG' | 'MODERATE' | 'WEAK' | 'INSUFFICIENT'
  respondent_strength: 'STRONG' | 'MODERATE' | 'WEAK' | 'INSUFFICIENT'
  claimant_notes: string
  respondent_notes: string
}

export interface DecisionOutput {
  neutral_summary: string
  main_issues: string[]
  claimant_facts: string[]
  respondent_facts: string[]
  uncontested_facts: string[]
  contested_facts: string[]
  evidence_assessment: EvidenceStrengthAssessment
  recommended_outcome: string | null
  reasoning: string
  confidence_score: number
  needs_human_review: boolean
  settlement_suggestion: {
    suggested_amount?: number | null
    suggested_terms: string
    reasoning: string
    confidence: number
  }
  disclaimer: string
}

// ─── Dispute Type Guide (from /knowledge/dispute_types/*.json) ────────────────

export interface DisputeGuide {
  dispute_type: string
  display_name: string
  description: string
  key_questions: string[]
  required_evidence: string[]
  optional_evidence: string[]
  evidence_weighting: Record<string, number>
  common_edge_cases: string[]
  settlement_logic: {
    factors: string[]
    typical_range?: string
    notes: string
  }
  escalation_conditions: string[]
  decision_template: {
    findings_format: string
    outcome_options: string[]
    confidence_notes: string
  }
}

// ─── API Request / Response types ────────────────────────────────────────────

export interface CreateCaseInput {
  title: string
  disputeType: string
  amountInDispute?: number | null
  currency?: string
  respondentEmail?: string
  respondentName?: string
  whatHappened: string
  whenItHappened?: string
  whatWasAgreed?: string
  whatProofExists?: string
  requestedRemedy?: string
  desiredOutcome: string
}

export interface CaseWithDetails {
  id: string
  title: string
  disputeType: string
  status: string
  amountInDispute: number | null
  currency: string
  claimantId: string
  respondentEmail: string | null
  respondentName: string | null
  inviteToken: string | null
  aiAnalysisEnabled: boolean
  createdAt: Date
  updatedAt: Date
  claimant: {
    id: string
    email: string
    name: string | null
  }
  claims: Array<{
    id: string
    partyRole: string
    whatHappened: string
    whenItHappened: string | null
    whatWasAgreed: string | null
    requestedRemedy: string | null
    desiredOutcome: string
    submittedAt: Date
  }>
  evidence: Array<{
    id: string
    uploaderRole: string
    originalName: string
    fileType: string
    fileSize: number
    processingStatus: string
    uploadedAt: Date
  }>
  _count: {
    claims: number
    evidence: number
    decisions: number
  }
}

// ─── File storage abstraction ─────────────────────────────────────────────────

export interface StoredFile {
  filename: string        // UUID-based stored name
  originalName: string
  filePath: string        // Relative path under uploads root
  mimeType: string
  fileSize: number
  url: string             // URL to access the file
}

export interface StorageProvider {
  save(file: Buffer, filename: string, mimeType: string, subdir: string): Promise<StoredFile>
  delete(filePath: string): Promise<void>
  getUrl(filePath: string): string
}
