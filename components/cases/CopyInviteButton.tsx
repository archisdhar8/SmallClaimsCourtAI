'use client'

import { useState } from 'react'
import { Copy, CheckCircle, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  inviteUrl: string
  respondentName: string | null
}

export function CopyInviteButton({ inviteUrl, respondentName }: Props) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Fallback: select the text
      const el = document.createElement('textarea')
      el.value = inviteUrl
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        onClick={handleCopy}
        variant={copied ? 'success' : 'outline'}
        size="sm"
        className="gap-2 whitespace-nowrap"
      >
        {copied ? (
          <>
            <CheckCircle className="h-4 w-4" />
            Link copied!
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" />
            Copy invite link
          </>
        )}
      </Button>
      <p className="text-xs text-gray-400 text-right">
        Share this with {respondentName ?? 'the other party'}
      </p>
    </div>
  )
}
