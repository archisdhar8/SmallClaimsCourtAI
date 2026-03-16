import Link from 'next/link'
import {
  Scale,
  FileText,
  Users,
  Brain,
  ChevronRight,
  CheckCircle,
  Shield,
  Zap,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const DISPUTE_TYPES = [
  { label: 'Money Owed', icon: '💸', desc: 'Loans, debts, IOUs between friends' },
  { label: 'Golf Wagers', icon: '⛳', desc: 'Match results and betting disputes' },
  { label: 'Roommate Expenses', icon: '🏠', desc: 'Rent, utilities, shared costs' },
  { label: 'Freelance Payment', icon: '💻', desc: 'Work delivered, payment withheld' },
  { label: 'Marketplace Deals', icon: '🛒', desc: 'Items sold, not delivered, or misrepresented' },
  { label: 'General Disputes', icon: '⚖️', desc: 'Any informal personal conflict' },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'File your case',
    desc: 'Describe what happened, what you agreed, and what you want. Upload screenshots, receipts, or any evidence.',
    icon: FileText,
  },
  {
    step: '02',
    title: 'Invite the other party',
    desc: "Share a secure link. They submit their version and evidence — no account required to accept the invite.",
    icon: Users,
  },
  {
    step: '03',
    title: 'AI analyzes the dispute',
    desc: 'Our system extracts key facts from all evidence, identifies the core issues, and applies dispute-specific reasoning.',
    icon: Brain,
  },
  {
    step: '04',
    title: 'Get a structured resolution',
    desc: 'Both parties receive a neutral analysis, evidence assessment, settlement suggestion, and (if evidence is clear) a recommended outcome.',
    icon: Scale,
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-gray-100 bg-white/95 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <Scale className="h-6 w-6 text-blue-600" />
              <span className="text-lg font-bold text-gray-900">ResolveIt</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/login">
                <Button variant="ghost" size="sm">Sign in</Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get started free</Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero-gradient text-white py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <Badge className="mb-6 bg-blue-500/20 text-blue-200 border-blue-400/30 hover:bg-blue-500/20">
            AI-Assisted Dispute Resolution · Not a Court · Not Legal Advice
          </Badge>
          <h1 className="text-5xl sm:text-6xl font-bold mb-6 text-balance leading-tight">
            Resolve disputes clearly,
            <br />
            <span className="text-blue-300">without going to court.</span>
          </h1>
          <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto text-balance">
            When a friend owes you money, a client won't pay, or a wager goes sideways — ResolveIt
            gives both sides a fair, structured platform to present evidence and reach a clear
            resolution.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button size="lg" className="bg-white text-blue-900 hover:bg-blue-50 gap-2 px-8">
                Start a case for free
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="#how-it-works">
              <Button
                size="lg"
                variant="outline"
                className="border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white px-8"
              >
                See how it works
              </Button>
            </Link>
          </div>
          <p className="mt-6 text-sm text-blue-200">
            Free to use · No lawyers required · Powered by Gemini AI
          </p>
        </div>
      </section>

      {/* Dispute types */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Built for everyday conflicts</h2>
            <p className="text-gray-500 text-lg">
              Six dispute categories with specialized AI reasoning guides.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {DISPUTE_TYPES.map((type) => (
              <div
                key={type.label}
                className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-blue-200 transition-all"
              >
                <div className="text-3xl mb-3">{type.icon}</div>
                <h3 className="font-semibold text-gray-900 mb-1">{type.label}</h3>
                <p className="text-sm text-gray-500">{type.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">How it works</h2>
            <p className="text-gray-500 text-lg">
              Eight structured stages from filing to resolution.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {HOW_IT_WORKS.map((item) => (
              <div key={item.step} className="relative">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-5xl font-bold text-gray-100">{item.step}</span>
                  <item.icon className="h-6 w-6 text-blue-600 -ml-8" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust signals */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-8">
            <div className="flex gap-4">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Shield className="h-5 w-5 text-blue-600" />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Transparent AI</h3>
                <p className="text-sm text-gray-500">
                  Every analysis shows the exact evidence it relied on. No black boxes.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <CheckCircle className="h-5 w-5 text-blue-600" />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Neutral by design</h3>
                <p className="text-sm text-gray-500">
                  Both sides get equal space to submit evidence. The AI is instructed to stay
                  neutral.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-blue-600" />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Fast resolution</h3>
                <p className="text-sm text-gray-500">
                  Most disputes reach an AI-generated analysis in minutes, not months.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="py-12 px-4 bg-amber-50 border-t border-amber-200">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm text-amber-800 leading-relaxed">
            <strong>Important:</strong> ResolveIt is an AI-assisted dispute resolution tool for
            informal personal disputes. It is <strong>not a court</strong>, does not produce legally
            binding rulings, and is <strong>not legal advice</strong>. For disputes involving
            significant sums, legal rights, or criminal matters, please consult a licensed attorney
            or your local small claims court.
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Ready to resolve your dispute?
          </h2>
          <p className="text-gray-500 mb-8">
            Create a free account and file your case in under 5 minutes.
          </p>
          <Link href="/register">
            <Button size="lg" className="gap-2 px-10">
              Start a case
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-700">
            <Scale className="h-5 w-5 text-blue-600" />
            <span className="font-semibold">ResolveIt</span>
          </div>
          <p className="text-xs text-gray-400">
            © {new Date().getFullYear()} ResolveIt. Not a court. Not legal advice.
          </p>
        </div>
      </footer>
    </div>
  )
}
