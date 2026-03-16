'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle,
  ChevronRight,
  ChevronLeft,
  Loader2,
  AlertCircle,
  Banknote,
  Car,
  Hammer,
  Music,
  Home,
  Ticket,
  PawPrint,
  Briefcase,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

// ─── Types ────────────────────────────────────────────────────────────────────

type DisputeTypeValue =
  | 'MONEY_OWED'
  | 'GOLF_WAGER'
  | 'ROOMMATE_EXPENSE'
  | 'FREELANCE_PAYMENT'
  | 'MARKETPLACE_TRANSACTION'
  | 'LENDING_DISPUTE'
  | 'PROPERTY_DAMAGE'
  | 'CONTRACTOR_DISPUTE'
  | 'EVENT_VENDOR_DISPUTE'
  | 'DEPOSIT_DISPUTE'
  | 'TICKET_RESALE_DISPUTE'
  | 'PET_DISPUTE'
  | 'INFORMAL_EMPLOYMENT'
  | 'SHARED_EXPENSE_DISPUTE'
  | 'GENERAL_DISPUTE'

interface DisputeTypeOption {
  value: DisputeTypeValue
  label: string
  icon: React.ReactNode
  desc: string
}

const DISPUTE_TYPES: DisputeTypeOption[] = [
  {
    value: 'MONEY_OWED',
    label: 'Money Owed',
    icon: '💸',
    desc: 'Loan, debt, IOU, or borrowed money',
  },
  {
    value: 'GOLF_WAGER',
    label: 'Golf Wager',
    icon: '⛳',
    desc: 'Match bet, stroke play, or side game',
  },
  {
    value: 'ROOMMATE_EXPENSE',
    label: 'Roommate Expense',
    icon: '🏠',
    desc: 'Rent, utilities, or shared household costs',
  },
  {
    value: 'FREELANCE_PAYMENT',
    label: 'Freelance Payment',
    icon: '💻',
    desc: 'Work completed, payment withheld',
  },
  {
    value: 'MARKETPLACE_TRANSACTION',
    label: 'Marketplace',
    icon: '🛒',
    desc: 'Item not delivered, misrepresented, or refund dispute',
  },
  {
    value: 'LENDING_DISPUTE',
    label: 'Personal Loan',
    icon: <Banknote className="h-6 w-6" />,
    desc: "Money lent to someone who hasn't repaid",
  },
  {
    value: 'PROPERTY_DAMAGE',
    label: 'Property Damage',
    icon: <Car className="h-6 w-6" />,
    desc: 'Damage to your car, home, or belongings',
  },
  {
    value: 'CONTRACTOR_DISPUTE',
    label: 'Contractor Dispute',
    icon: <Hammer className="h-6 w-6" />,
    desc: 'Poor, incomplete, or overcharged work',
  },
  {
    value: 'EVENT_VENDOR_DISPUTE',
    label: 'Event Vendor',
    icon: <Music className="h-6 w-6" />,
    desc: "DJ, photographer, caterer who didn't deliver",
  },
  {
    value: 'DEPOSIT_DISPUTE',
    label: 'Security Deposit',
    icon: <Home className="h-6 w-6" />,
    desc: 'Landlord withholding your deposit',
  },
  {
    value: 'TICKET_RESALE_DISPUTE',
    label: 'Ticket Resale',
    icon: <Ticket className="h-6 w-6" />,
    desc: 'Fake tickets or non-delivery',
  },
  {
    value: 'PET_DISPUTE',
    label: 'Pet Dispute',
    icon: <PawPrint className="h-6 w-6" />,
    desc: 'Vet bills, damage, or pet sale issues',
  },
  {
    value: 'INFORMAL_EMPLOYMENT',
    label: 'Unpaid Services',
    icon: <Briefcase className="h-6 w-6" />,
    desc: 'Babysitting, cleaning, gig work unpaid',
  },
  {
    value: 'SHARED_EXPENSE_DISPUTE',
    label: 'Shared Expenses',
    icon: <Users className="h-6 w-6" />,
    desc: 'Group trips or split costs not paid',
  },
  {
    value: 'GENERAL_DISPUTE',
    label: 'General Dispute',
    icon: '⚖️',
    desc: 'Any other personal conflict',
  },
]

interface FormData {
  // Step 1
  disputeType: DisputeTypeValue | ''
  // Step 2
  title: string
  amountInDispute: string
  currency: string
  respondentName: string
  respondentEmail: string
  // Step 3
  whatHappened: string
  whenItHappened: string
  whatWasAgreed: string
  whatProofExists: string
  requestedRemedy: string
  desiredOutcome: string
}

const INITIAL_FORM: FormData = {
  disputeType: '',
  title: '',
  amountInDispute: '',
  currency: 'USD',
  respondentName: '',
  respondentEmail: '',
  whatHappened: '',
  whenItHappened: '',
  whatWasAgreed: '',
  whatProofExists: '',
  requestedRemedy: '',
  desiredOutcome: '',
}

const STEPS = ['Category', 'Case Info', 'Your Account', 'Review']

// ─── Wizard Shell ─────────────────────────────────────────────────────────────

export function CreateCaseWizard() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<FormData>(INITIAL_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
  }

  const validateStep = (): string | null => {
    if (step === 0 && !form.disputeType) return 'Please select a dispute category.'
    if (step === 1) {
      if (!form.title.trim() || form.title.length < 5) return 'Please enter a case title (at least 5 characters).'
      if (!form.respondentName.trim()) return 'Please enter the other party\'s name.'
    }
    if (step === 2) {
      if (!form.whatHappened.trim() || form.whatHappened.length < 20)
        return 'Please describe what happened (at least 20 characters).'
      if (!form.desiredOutcome.trim() || form.desiredOutcome.length < 10)
        return 'Please describe the outcome you want (at least 10 characters).'
    }
    return null
  }

  const next = () => {
    const err = validateStep()
    if (err) { setError(err); return }
    setStep((s) => s + 1)
    setError(null)
  }

  const back = () => {
    setStep((s) => s - 1)
    setError(null)
  }

  const submit = async () => {
    setIsSubmitting(true)
    setError(null)

    try {
      const payload = {
        disputeType: form.disputeType,
        title: form.title.trim(),
        amountInDispute: form.amountInDispute ? parseFloat(form.amountInDispute) : null,
        currency: form.currency,
        respondentName: form.respondentName.trim() || null,
        respondentEmail: form.respondentEmail.trim() || null,
        whatHappened: form.whatHappened.trim(),
        whenItHappened: form.whenItHappened.trim() || null,
        whatWasAgreed: form.whatWasAgreed.trim() || null,
        whatProofExists: form.whatProofExists.trim() || null,
        requestedRemedy: form.requestedRemedy.trim() || null,
        desiredOutcome: form.desiredOutcome.trim(),
      }

      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Failed to create case. Please try again.')
        return
      }

      router.push(`/cases/${data.case.id}`)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          {STEPS.map((label, i) => (
            <div key={label} className="flex items-center">
              <div
                className={cn(
                  'flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold transition-colors',
                  i < step
                    ? 'bg-blue-600 text-white'
                    : i === step
                    ? 'bg-blue-100 text-blue-700 ring-2 ring-blue-600'
                    : 'bg-gray-100 text-gray-400'
                )}
              >
                {i < step ? <CheckCircle className="h-4 w-4" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={cn(
                    'h-0.5 w-12 sm:w-24 mx-1',
                    i < step ? 'bg-blue-600' : 'bg-gray-200'
                  )}
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-1">
          {STEPS.map((label, i) => (
            <span
              key={label}
              className={cn(
                'text-xs font-medium',
                i === step ? 'text-blue-700' : 'text-gray-400'
              )}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 mb-6 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Steps */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 sm:p-8">
        {step === 0 && <Step1Category form={form} update={update} />}
        {step === 1 && <Step2Info form={form} update={update} />}
        {step === 2 && <Step3Narrative form={form} update={update} />}
        {step === 3 && <Step4Review form={form} />}

        {/* Navigation */}
        <div className="flex justify-between mt-8 pt-6 border-t border-gray-100">
          <Button
            variant="outline"
            onClick={back}
            disabled={step === 0 || isSubmitting}
            className="gap-2"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button onClick={next} className="gap-2">
              Continue
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={submit} disabled={isSubmitting} className="gap-2">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating case…
                </>
              ) : (
                <>
                  Submit case
                  <ChevronRight className="h-4 w-4" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Step 1: Category ─────────────────────────────────────────────────────────

function Step1Category({ form, update }: { form: FormData; update: (f: keyof FormData, v: string) => void }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-1">What type of dispute is this?</h2>
      <p className="text-gray-500 text-sm mb-6">
        Select the category that best describes your situation. This helps the AI apply the right reasoning.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {DISPUTE_TYPES.map((type) => (
          <button
            key={type.value}
            type="button"
            onClick={() => update('disputeType', type.value)}
            className={cn(
              'text-left p-4 rounded-lg border-2 transition-all',
              form.disputeType === type.value
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            )}
          >
            <div className="text-2xl mb-2">{type.icon}</div>
            <div className="font-semibold text-gray-900">{type.label}</div>
            <div className="text-sm text-gray-500 mt-0.5">{type.desc}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Step 2: Case Info ────────────────────────────────────────────────────────

function Step2Info({ form, update }: { form: FormData; update: (f: keyof FormData, v: string) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Case details</h2>
        <p className="text-gray-500 text-sm">Basic information about the dispute and the other party.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">Case title *</Label>
        <Input
          id="title"
          placeholder="e.g. $500 loan from March 2024 — John never repaid"
          value={form.title}
          onChange={(e) => update('title', e.target.value)}
          maxLength={200}
        />
        <p className="text-xs text-gray-400">A brief, factual summary. Both parties will see this.</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="amount">Amount in dispute</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
            <Input
              id="amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.amountInDispute}
              onChange={(e) => update('amountInDispute', e.target.value)}
              className="pl-7"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="currency">Currency</Label>
          <Input
            id="currency"
            placeholder="USD"
            value={form.currency}
            onChange={(e) => update('currency', e.target.value.toUpperCase())}
            maxLength={3}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="respondentName">Other party's name *</Label>
        <Input
          id="respondentName"
          placeholder="Full name of the person you're filing against"
          value={form.respondentName}
          onChange={(e) => update('respondentName', e.target.value)}
          maxLength={100}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="respondentEmail">Other party's email (optional)</Label>
        <Input
          id="respondentEmail"
          type="email"
          placeholder="their@email.com — used to generate their invite link"
          value={form.respondentEmail}
          onChange={(e) => update('respondentEmail', e.target.value)}
        />
        <p className="text-xs text-gray-400">
          We don't automatically email them. You'll get an invite link to share however you like.
        </p>
      </div>
    </div>
  )
}

// ─── Step 3: Narrative ───────────────────────────────────────────────────────

function Step3Narrative({ form, update }: { form: FormData; update: (f: keyof FormData, v: string) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Your account of events</h2>
        <p className="text-gray-500 text-sm">
          Answer each question clearly and factually. The AI uses these structured fields to compare
          both sides and identify the key issues.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="whatHappened">What happened? *</Label>
        <Textarea
          id="whatHappened"
          placeholder="Describe the events factually. What was the situation, what actions did each person take, and how did it lead to this dispute?"
          value={form.whatHappened}
          onChange={(e) => update('whatHappened', e.target.value)}
          className="min-h-[120px]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="whenItHappened">When did this happen?</Label>
        <Input
          id="whenItHappened"
          placeholder="e.g. March 15, 2024 — or — Between January and March 2024"
          value={form.whenItHappened}
          onChange={(e) => update('whenItHappened', e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="whatWasAgreed">What was agreed or expected?</Label>
        <Textarea
          id="whatWasAgreed"
          placeholder="What did both parties agree to? Was there a verbal agreement, written contract, or clear expectation? Describe the terms."
          value={form.whatWasAgreed}
          onChange={(e) => update('whatWasAgreed', e.target.value)}
          className="min-h-[80px]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="whatProofExists">What proof do you have?</Label>
        <Textarea
          id="whatProofExists"
          placeholder="e.g. Venmo transfer showing $500 sent, text messages agreeing to repay, signed receipt, scorecard, invoice — you'll upload files in the next step"
          value={form.whatProofExists}
          onChange={(e) => update('whatProofExists', e.target.value)}
          className="min-h-[80px]"
        />
        <p className="text-xs text-gray-400">
          List your evidence here. You'll upload the actual files from the case page after submitting.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="requestedRemedy">What remedy are you requesting?</Label>
        <Input
          id="requestedRemedy"
          placeholder="e.g. Repayment of $500, completion of work, refund of $200"
          value={form.requestedRemedy}
          onChange={(e) => update('requestedRemedy', e.target.value)}
          maxLength={500}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="desiredOutcome">What outcome do you want? *</Label>
        <Textarea
          id="desiredOutcome"
          placeholder="Describe your ideal resolution. What would it look like if this dispute were fully resolved in your favor?"
          value={form.desiredOutcome}
          onChange={(e) => update('desiredOutcome', e.target.value)}
          className="min-h-[80px]"
        />
      </div>
    </div>
  )
}

// ─── Step 4: Review ───────────────────────────────────────────────────────────

function Step4Review({ form }: { form: FormData }) {
  const type = DISPUTE_TYPES.find((t) => t.value === form.disputeType)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Review your case</h2>
        <p className="text-gray-500 text-sm">
          Double-check everything before submitting. You can edit after submitting but the other party
          will be notified of changes.
        </p>
      </div>

      <div className="space-y-4 divide-y divide-gray-100">
        <ReviewRow label="Dispute type" value={type?.label ?? ''} />
        <ReviewRow label="Case title" value={form.title} />
        {form.amountInDispute && (
          <ReviewRow label="Amount in dispute" value={`${form.currency} ${form.amountInDispute}`} />
        )}
        <ReviewRow label="Other party" value={form.respondentName || '—'} />
        {form.respondentEmail && (
          <ReviewRow label="Their email" value={form.respondentEmail} />
        )}
        <ReviewRow label="What happened" value={form.whatHappened} multiline />
        {form.whenItHappened && <ReviewRow label="When" value={form.whenItHappened} />}
        {form.whatWasAgreed && <ReviewRow label="What was agreed" value={form.whatWasAgreed} multiline />}
        {form.requestedRemedy && <ReviewRow label="Remedy requested" value={form.requestedRemedy} />}
        <ReviewRow label="Desired outcome" value={form.desiredOutcome} multiline />
      </div>

      <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
        <p className="text-sm text-blue-800">
          <strong>Next steps after submitting:</strong> You'll get a secure invite link to share with{' '}
          {form.respondentName || 'the other party'}. They'll submit their version and you can both
          upload evidence. The AI analysis runs once both sides have submitted.
        </p>
      </div>

      <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
        <p className="text-xs text-amber-800">
          By submitting this case you confirm that your account is accurate to the best of your knowledge.
          ResolveIt is not a court and this process does not produce legally binding rulings.
        </p>
      </div>
    </div>
  )
}

function ReviewRow({
  label,
  value,
  multiline = false,
}: {
  label: string
  value: string
  multiline?: boolean
}) {
  return (
    <div className="py-3 first:pt-0">
      <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{label}</dt>
      <dd className={cn('text-sm text-gray-900', multiline && 'whitespace-pre-wrap')}>{value}</dd>
    </div>
  )
}
