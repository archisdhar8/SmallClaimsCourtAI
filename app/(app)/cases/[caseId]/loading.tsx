export default function CaseLoading() {
  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
      {/* Back + header */}
      <div>
        <div className="h-4 w-28 bg-gray-100 rounded mb-4" />
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="h-5 w-20 bg-gray-100 rounded-full" />
              <div className="h-5 w-16 bg-gray-100 rounded-full" />
            </div>
            <div className="h-7 w-80 bg-gray-200 rounded" />
            <div className="h-4 w-48 bg-gray-100 rounded" />
          </div>
        </div>
      </div>

      {/* Action buttons skeleton */}
      <div className="flex gap-3">
        <div className="h-8 w-28 bg-gray-100 rounded-md" />
        <div className="h-8 w-36 bg-gray-100 rounded-md" />
      </div>

      {/* Tabs skeleton */}
      <div>
        <div className="flex gap-1 mb-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-9 w-24 bg-gray-100 rounded-md" />
          ))}
        </div>

        {/* Two-column card grid skeleton */}
        <div className="grid sm:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-100 bg-white p-5">
              <div className="h-5 w-24 bg-gray-200 rounded mb-4" />
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, j) => (
                  <div key={j} className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-gray-100 shrink-0" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-4 w-32 bg-gray-200 rounded" />
                      <div className="h-3 w-24 bg-gray-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
