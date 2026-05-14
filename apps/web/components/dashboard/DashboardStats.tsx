'use client'

import { motion } from 'framer-motion'

interface DashboardStatsProps {
  stats: any
  isLoading: boolean
}

export function DashboardStats({ stats, isLoading }: DashboardStatsProps) {
  if (isLoading) {
    return <div className="grid grid-cols-1 md:grid-cols-3 gap-6">Loading stats...</div>
  }
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="glass-card p-6">
        <h3>Active Proposals</h3>
        <p className="text-2xl font-bold">{stats.activeProposals}</p>
      </div>
      <div className="glass-card p-6">
        <h3>Total Votes</h3>
        <p className="text-2xl font-bold">{stats.totalVotes}</p>
      </div>
      <div className="glass-card p-6">
        <h3>Consensus Rate</h3>
        <p className="text-2xl font-bold">{stats.consensusRate}%</p>
      </div>
    </div>
  )
}
