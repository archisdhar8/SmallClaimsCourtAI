import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format currency amounts
export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined) return 'N/A'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Format a date for display
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return format(d, 'MMM d, yyyy')
}

// Format a date as relative time ("3 days ago")
export function formatRelative(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return formatDistanceToNow(d, { addSuffix: true })
}

// Format file size for display
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Map DisputeType enum to display labels
export const DISPUTE_TYPE_LABELS: Record<string, string> = {
  MONEY_OWED: 'Money Owed',
  GOLF_WAGER: 'Golf Wager',
  ROOMMATE_EXPENSE: 'Roommate Expense',
  FREELANCE_PAYMENT: 'Freelance Payment',
  MARKETPLACE_TRANSACTION: 'Marketplace Transaction',
  LENDING_DISPUTE: 'Personal Loan',
  PROPERTY_DAMAGE: 'Property Damage',
  CONTRACTOR_DISPUTE: 'Contractor Dispute',
  EVENT_VENDOR_DISPUTE: 'Event Vendor',
  DEPOSIT_DISPUTE: 'Security Deposit',
  TICKET_RESALE_DISPUTE: 'Ticket Resale',
  PET_DISPUTE: 'Pet Dispute',
  INFORMAL_EMPLOYMENT: 'Unpaid Services',
  SHARED_EXPENSE_DISPUTE: 'Shared Expense',
  GENERAL_DISPUTE: 'General Dispute',
}

// Map CaseStatus enum to display labels
export const CASE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_RESPONDENT: 'Waiting for Respondent',
  ACTIVE: 'Active',
  ANALYSIS_PENDING: 'Analysis In Progress',
  ANALYSIS_COMPLETE: 'Analysis Complete',
  SETTLED: 'Settled',
  UNRESOLVED: 'Unresolved',
  ESCALATED: 'Escalated for Review',
  CLOSED: 'Closed',
}

// Map CaseStatus to badge variant
export const CASE_STATUS_VARIANTS: Record<string, 'default' | 'secondary' | 'success' | 'warning' | 'destructive'> = {
  DRAFT: 'secondary',
  PENDING_RESPONDENT: 'warning',
  ACTIVE: 'default',
  ANALYSIS_PENDING: 'warning',
  ANALYSIS_COMPLETE: 'default',
  SETTLED: 'success',
  UNRESOLVED: 'secondary',
  ESCALATED: 'destructive',
  CLOSED: 'secondary',
}

// Generate a random invite token
export function generateInviteToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

// Truncate text to a max length
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength - 3) + '...'
}

// Safe JSON parse — returns null on failure
export function safeJsonParse<T = unknown>(text: string): T | null {
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

// Build the invite URL for sharing
export function buildInviteUrl(token: string): string {
  const base = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'
  return `${base}/join/${token}`
}
