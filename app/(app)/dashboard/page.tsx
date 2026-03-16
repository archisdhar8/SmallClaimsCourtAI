import Link from 'next/link'
import { Plus, Scale, Clock, CheckCircle, AlertTriangle, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/db'
import {
  formatCurrency,
  formatRelative,
  DISPUTE_TYPE_LABELS,
  CASE_STATUS_LABELS,
  CASE_STATUS_VARIANTS,
} from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Dashboard' }

async function getUserCases(userId: string) {
  return prisma.case.findMany({
    where: {
      OR: [
        { claimantId: userId },
        { participations: { some: { userId } } },
      ],
    },
    include: {
      claimant: { select: { id: true, name: true, email: true } },
      _count: { select: { claims: true, evidence: true, decisions: true } },
      outcome: { select: { paymentStatus: true, paymentDueDate: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  })
}

export default async function DashboardPage() {
  const session = await getSession()
  const userId = session!.user.id

  const cases = await getUserCases(userId)

  // Stats
  const total = cases.length
  const active = cases.filter((c) =>
    ['ACTIVE', 'PENDING_RESPONDENT', 'ANALYSIS_PENDING', 'ANALYSIS_COMPLETE'].includes(c.status)
  ).length
  const settled = cases.filter((c) => c.status === 'SETTLED').length
  const needsAttention = cases.filter((c) =>
    ['PENDING_RESPONDENT', 'ESCALATED'].includes(c.status)
  ).length

  const now = new Date()
  const overdueCases = cases.filter(
    (c) =>
      c.outcome?.paymentStatus === 'PENDING' &&
      c.outcome.paymentDueDate !== null &&
      new Date(c.outcome.paymentDueDate) < now
  ).length

  const firstName = session!.user.name?.split(' ')[0] ?? 'there'

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome back, {firstName}</h1>
          <p className="text-gray-500 mt-1">
            Manage your dispute cases and track their progress.
          </p>
        </div>
        <Link href="/cases/new">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            New case
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <StatCard
          label="Total cases"
          value={total}
          icon={<Scale className="h-5 w-5 text-blue-500" />}
          color="blue"
        />
        <StatCard
          label="Active"
          value={active}
          icon={<Clock className="h-5 w-5 text-amber-500" />}
          color="amber"
        />
        <StatCard
          label="Settled"
          value={settled}
          icon={<CheckCircle className="h-5 w-5 text-green-500" />}
          color="green"
        />
        <StatCard
          label="Needs attention"
          value={needsAttention}
          icon={<AlertTriangle className="h-5 w-5 text-red-500" />}
          color="red"
        />
        <StatCard
          label="Overdue payments"
          value={overdueCases}
          icon={<AlertTriangle className="h-5 w-5 text-red-500" />}
          color="red"
        />
      </div>

      {/* Cases list */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Your cases</h2>
        </div>

        {cases.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            {cases.map((c) => (
              <Link key={c.id} href={`/cases/${c.id}`} className="block group">
                <div className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md hover:border-blue-200 transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="info" className="text-xs shrink-0">
                          {DISPUTE_TYPE_LABELS[c.disputeType] ?? c.disputeType}
                        </Badge>
                        <Badge
                          variant={
                            (CASE_STATUS_VARIANTS[c.status] as
                              | 'default'
                              | 'secondary'
                              | 'success'
                              | 'warning'
                              | 'destructive') ?? 'secondary'
                          }
                          className="text-xs shrink-0"
                        >
                          {CASE_STATUS_LABELS[c.status] ?? c.status}
                        </Badge>
                        {c.outcome?.paymentStatus === 'PENDING' &&
                          c.outcome.paymentDueDate !== null &&
                          new Date(c.outcome.paymentDueDate) < now && (
                            <Badge variant="destructive" className="text-xs shrink-0">
                              Overdue
                            </Badge>
                          )}
                      </div>
                      <h3 className="font-semibold text-gray-900 truncate">{c.title}</h3>
                      <div className="flex items-center gap-4 mt-1.5 text-sm text-gray-500">
                        {c.amountInDispute && (
                          <span className="font-medium text-gray-700">
                            {formatCurrency(c.amountInDispute, c.currency)}
                          </span>
                        )}
                        {c.respondentName && (
                          <span>vs. {c.respondentName}</span>
                        )}
                        <span>{formatRelative(c.updatedAt)}</span>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                        <span>{c._count.claims} claim{c._count.claims !== 1 ? 's' : ''}</span>
                        <span>{c._count.evidence} evidence item{c._count.evidence !== 1 ? 's' : ''}</span>
                        {c._count.decisions > 0 && (
                          <span className="text-blue-600 font-medium">Analysis ready</span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 text-gray-300 group-hover:text-blue-500 shrink-0 mt-1 transition-colors" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Disclaimer */}
      <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
        <p className="text-xs text-amber-800 leading-relaxed">
          <strong>Reminder:</strong> ResolveIt provides AI-assisted analysis for informal disputes
          only. It is not a court, not legally binding, and not legal advice. For legal matters,
          consult a qualified attorney.
        </p>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string
  value: number
  icon: React.ReactNode
  color: 'blue' | 'amber' | 'green' | 'red'
}) {
  const bg = {
    blue: 'bg-blue-50',
    amber: 'bg-amber-50',
    green: 'bg-green-50',
    red: 'bg-red-50',
  }[color]

  return (
    <Card>
      <CardContent className="p-4">
        <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
          {icon}
        </div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-sm text-gray-500 mt-0.5">{label}</div>
      </CardContent>
    </Card>
  )
}

function EmptyState() {
  return (
    <div className="bg-white rounded-xl border-2 border-dashed border-gray-200 p-12 text-center">
      <Scale className="h-12 w-12 text-gray-300 mx-auto mb-4" />
      <h3 className="text-lg font-semibold text-gray-900 mb-2">No cases yet</h3>
      <p className="text-gray-500 mb-6 max-w-sm mx-auto">
        When you have a dispute to resolve, create a case and invite the other party. Both sides
        submit evidence, and our AI produces a neutral analysis.
      </p>
      <Link href="/cases/new">
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Start your first case
        </Button>
      </Link>
    </div>
  )
}
