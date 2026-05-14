'use client'

export function RecentProposals({ proposals, isLoading }: any) {
  if (isLoading) {
    return <div className="glass-card p-6">Loading proposals...</div>
  }
  
  return (
    <div className="glass-card p-6">
      <h3 className="font-semibold mb-4">Recent Proposals</h3>
      {proposals.length === 0 ? (
        <p className="text-gray-400">No proposals found</p>
      ) : (
        <div className="space-y-2">
          {proposals.map((proposal: any) => (
            <div key={proposal.id} className="p-3 bg-white/5 rounded-lg">
              {proposal.title}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
