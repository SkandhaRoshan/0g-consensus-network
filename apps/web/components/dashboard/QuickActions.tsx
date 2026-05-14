'use client'

import Link from 'next/link'

export function QuickActions() {
  return (
    <div className="glass-card p-6">
      <h3 className="font-semibold mb-4">Quick Actions</h3>
      <div className="space-y-2">
        <Link href="/proposals/create" className="block p-3 bg-gradient-to-r from-0g-purple/20 to-0g-cyan/20 rounded-lg text-center hover:opacity-80">
          Create New Proposal
        </Link>
      </div>
    </div>
  )
}
