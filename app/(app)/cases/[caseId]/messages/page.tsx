'use client'

import { useState, useEffect, useRef, use } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { ArrowLeft, Send, Loader2, AlertCircle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn, formatDate } from '@/lib/utils'

interface Sender {
  id: string
  name: string | null
  email: string
}

interface Message {
  id: string
  content: string
  createdAt: string
  sender: Sender
}

export default function MessagesPage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = use(params)
  const { data: session } = useSession()
  const userId = session?.user?.id

  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  async function fetchMessages(silent = false) {
    if (!silent) setIsLoading(true)
    try {
      const res = await fetch(`/api/cases/${caseId}/messages`)
      if (res.ok) {
        const data = await res.json()
        setMessages(data.messages ?? [])
      }
    } catch {
      if (!silent) setError('Failed to load messages')
    } finally {
      if (!silent) setIsLoading(false)
    }
  }

  // Initial load
  useEffect(() => { fetchMessages() }, [caseId])

  // Poll every 8 seconds for new messages
  useEffect(() => {
    const interval = setInterval(() => fetchMessages(true), 8000)
    return () => clearInterval(interval)
  }, [caseId])

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    const content = draft.trim()
    if (!content || isSending) return
    setIsSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/cases/${caseId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      setDraft('')
      setMessages((prev) => [...prev, data.message])
      textareaRef.current?.focus()
    } catch {
      setError('Failed to send message')
    } finally {
      setIsSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      sendMessage()
    }
  }

  // Group messages: show date separator when date changes
  const grouped = messages.reduce<Array<{ date: string; items: Message[] }>>((acc, msg) => {
    const date = new Date(msg.createdAt).toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    })
    const last = acc[acc.length - 1]
    if (last && last.date === date) {
      last.items.push(msg)
    } else {
      acc.push({ date, items: [msg] })
    }
    return acc
  }, [])

  return (
    <div className="max-w-3xl mx-auto flex flex-col" style={{ height: 'calc(100vh - 140px)' }}>
      {/* Header */}
      <div className="flex-none pb-4 border-b border-gray-100">
        <Link href={`/cases/${caseId}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="h-4 w-4" />
          Back to case
        </Link>
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Messages</h1>
          <span className="text-xs text-gray-400">Auto-refreshes every 8 seconds</span>
        </div>

        {/* Evidence notice */}
        <div className="mt-3 flex items-start gap-2 rounded-md bg-blue-50 border border-blue-200 p-3">
          <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          <p className="text-xs text-blue-800 leading-relaxed">
            All messages are timestamped and tamper-evident. The AI will read this thread during analysis —
            any admissions, offers, or agreements here will be considered as evidence.
          </p>
        </div>
      </div>

      {/* Message thread */}
      <div className="flex-1 overflow-y-auto py-4 space-y-1 min-h-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 text-sm">No messages yet.</p>
            <p className="text-gray-300 text-xs mt-1">Start the conversation below.</p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.date}>
              {/* Date separator */}
              <div className="flex items-center gap-3 py-3">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-xs text-gray-400">{group.date}</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>
              {group.items.map((msg, i) => {
                const isMe = msg.sender.id === userId
                const prevMsg = i > 0 ? group.items[i - 1] : null
                const showSender = !prevMsg || prevMsg.sender.id !== msg.sender.id

                return (
                  <div
                    key={msg.id}
                    className={cn('flex', isMe ? 'justify-end' : 'justify-start', showSender ? 'mt-3' : 'mt-0.5')}
                  >
                    <div className={cn('max-w-[70%]', isMe ? 'items-end' : 'items-start', 'flex flex-col')}>
                      {showSender && (
                        <span className={cn('text-xs text-gray-400 mb-1 px-1', isMe ? 'text-right' : 'text-left')}>
                          {isMe ? 'You' : (msg.sender.name ?? msg.sender.email)}
                        </span>
                      )}
                      <div
                        className={cn(
                          'rounded-2xl px-4 py-2 text-sm leading-relaxed break-words',
                          isMe
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                        )}
                      >
                        {msg.content}
                      </div>
                      <span className="text-xs text-gray-300 mt-0.5 px-1">
                        {new Date(msg.createdAt).toLocaleTimeString('en-US', {
                          hour: 'numeric', minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="flex-none flex items-center gap-2 text-sm text-red-600 py-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Compose */}
      <div className="flex-none pt-3 border-t border-gray-100">
        <div className="flex gap-2 items-end">
          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write a message… (Ctrl+Enter to send)"
            className="resize-none min-h-[64px] max-h-[160px] text-sm"
            rows={2}
          />
          <Button
            onClick={sendMessage}
            disabled={!draft.trim() || isSending}
            size="sm"
            className="h-10 w-10 p-0 shrink-0"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <p className="text-xs text-gray-300 mt-1.5">Ctrl+Enter to send</p>
      </div>
    </div>
  )
}
