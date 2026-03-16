import { CreateCaseWizard } from '@/components/cases/CreateCaseWizard'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'New Case' }

export default function NewCasePage() {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">File a new case</h1>
        <p className="text-gray-500">
          Walk through four short steps to create your dispute case. After submitting, you'll get
          an invite link to share with the other party.
        </p>
      </div>
      <CreateCaseWizard />
    </div>
  )
}
