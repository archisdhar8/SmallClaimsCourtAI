'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Scale, Loader2, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DISPUTE_TYPE_LABELS, formatCurrency } from '@/lib/utils'

interface InviteInfo {
  id: string
  title: string
  disputeType: string
  amountInDispute: number | null
  currency: string
  respondentName: string | null
  claimant: { name: string | null; email: string }
}

export default function JoinCasePage() {
  const params = useParams()
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const token = params.token as string

  const [invite, setInvite] = useState<InviteInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isJoining, setIsJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joined, setJoined] = useState(false)

  useEffect(() => {
    fetch(`/api/join/${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error)
        else setInvite(data.invite)
      })
      .catch(() => setError('Failed to load invite details'))
      .finally(() => setIsLoading(false))
  }, [token])

  const handleJoin = async () => {
    if (!session) {
      router.push(`/register?redirect=/join/${token}`)
      return
    }

    setIsJoining(true)
    setError(null)

    try {
      const res = await fetch(`/api/join/${token}`, { method: 'POST' })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Failed to join case')
        return
      }

      setJoined(true)
      setTimeout(() => router.push(`/cases/${data.caseId}`), 1500)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setIsJoining(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="py-6 px-4 border-b bg-white">
        <div className="max-w-7xl mx-auto flex items-center gap-2">
          <Scale className="h-5 w-5 text-blue-600" />
          <span className="font-bold text-lg text-gray-900">ResolveIt</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-4">
          {error ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                  <h2 className="text-lg font-semibold text-gray-900 mb-2">Invalid invite</h2>
                  <p className="text-gray-500 mb-6">{error}</p>
                  <Link href="/">
                    <Button variant="outline">Go to homepage</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : joined ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h2 className="text-lg font-semibold text-gray-900 mb-2">You've joined the case</h2>
                  <p className="text-gray-500">Redirecting to the case page…</p>
                </div>
              </CardContent>
            </Card>
          ) : invite ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 mb-1">
                    <Scale className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-medium text-gray-500">Dispute Resolution Invite</span>
                  </div>
                  <CardTitle>{invite.title}</CardTitle>
                  <CardDescription>
                    {invite.claimant.name ?? invite.claimant.email} has invited you to respond to a{' '}
                    {DISPUTE_TYPE_LABELS[invite.disputeType] ?? invite.disputeType} dispute.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Badge variant="info">{DISPUTE_TYPE_LABELS[invite.disputeType] ?? invite.disputeType}</Badge>
                    {invite.amountInDispute && (
                      <Badge variant="secondary">
                        {formatCurrency(invite.amountInDispute, invite.currency)} in dispute
                      </Badge>
                    )}
                  </div>

                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 text-sm text-blue-800">
                    <p className="font-medium mb-1">What happens when you join:</p>
                    <ul className="space-y-1 text-blue-700 list-disc list-inside">
                      <li>You'll see the claimant's account of events</li>
                      <li>You submit your own version and evidence</li>
                      <li>The AI produces a neutral analysis of both sides</li>
                      <li>Both of you see the result together</li>
                    </ul>
                  </div>

                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                    ResolveIt is not a court and provides AI-assisted analysis only. Participation is
                    voluntary and does not create any legal obligation.
                  </div>

                  {sessionStatus === 'authenticated' ? (
                    <Button onClick={handleJoin} disabled={isJoining} className="w-full gap-2">
                      {isJoining ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Joining case…
                        </>
                      ) : (
                        <>
                          Accept invite and join case
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  ) : (
                    <div className="space-y-2">
                      <Link href={`/register?redirect=/join/${token}`} className="block">
                        <Button className="w-full gap-2">
                          Create a free account to join
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Link href={`/login?redirect=/join/${token}`} className="block">
                        <Button variant="outline" className="w-full">
                          Sign in to an existing account
                        </Button>
                      </Link>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      </main>
    </div>
  )
}
