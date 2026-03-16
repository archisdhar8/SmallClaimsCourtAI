import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: {
    default: 'ResolveIt — AI-Assisted Dispute Resolution',
    template: '%s | ResolveIt',
  },
  description:
    'Resolve small personal disputes faster with structured evidence submission and AI-assisted analysis. Not a court. Not legal advice.',
  keywords: ['dispute resolution', 'small claims', 'AI arbitration', 'conflict resolution'],
  authors: [{ name: 'ResolveIt' }],
  openGraph: {
    title: 'ResolveIt — AI-Assisted Dispute Resolution',
    description: 'Resolve small disputes faster with AI-powered structured analysis.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>{children}</body>
    </html>
  )
}
