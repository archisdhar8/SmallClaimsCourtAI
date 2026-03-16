'use client'

import { Component, ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <AlertTriangle className="h-10 w-10 text-amber-400" />
          <p className="text-gray-700 font-medium">Something went wrong</p>
          <p className="text-sm text-gray-500 max-w-xs">{this.state.message || 'An unexpected error occurred.'}</p>
          <Button variant="outline" size="sm" onClick={() => this.setState({ hasError: false, message: '' })}>
            Try again
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}
