'use client'

import { useState, useEffect } from 'react'
import { useAccount, useConnect, useDisconnect } from 'wagmi'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { 
  Plus, 
  FileText, 
  Users, 
  CheckCircle, 
  Clock,
  TrendingUp,
  Shield,
  Database,
  ExternalLink,
  RefreshCw
} from 'lucide-react'
import { DashboardStats } from '@/components/dashboard/DashboardStats'
import { RecentProposals } from '@/components/dashboard/RecentProposals'
import { ActiveAgents } from '@/components/dashboard/ActiveAgents'
import { QuickActions } from '@/components/dashboard/QuickActions'

export default function DashboardPage() {
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  
  const [isLoading, setIsLoading] = useState(true)
  const [stats, setStats] = useState({
    activeProposals: 0,
    totalVotes: 0,
    consensusRate: 0,
    activeAgents: 0,
    totalStorage: '0 GB',
    tvl: '$0'
  })
  
  const [recentProposals, setRecentProposals] = useState([])
  
  useEffect(() => {
    if (isConnected) {
      fetchDashboardData()
    }
  }, [isConnected])
  
  const fetchDashboardData = async () => {
    setIsLoading(true)
    try {
      const [statsRes, proposalsRes] = await Promise.all([
        fetch('/api/dashboard/stats'),
        fetch('/api/proposals/recent?limit=5')
      ])
      
      const statsData = await statsRes.json()
      const proposalsData = await proposalsRes.json()
      
      setStats(statsData)
      setRecentProposals(proposalsData)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  if (!isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass-card p-12 text-center max-w-md mx-auto">
          <Shield className="w-16 h-16 text-0g-purple mx-auto mb-6" />
          <h1 className="text-2xl font-bold mb-4">Connect Your Wallet</h1>
          <p className="text-gray-400 mb-8">
            Connect your wallet to access the 0G Consensus Dashboard and start participating in DAO governance
          </p>
          <div className="space-y-3">
            {connectors.map((connector) => (
              <button
                key={connector.id}
                onClick={() => connect({ connector })}
                className="w-full bg-gradient-to-r from-0g-purple to-0g-cyan text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition-all"
              >
                Connect {connector.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }
  
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-white/10 bg-white/5 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Shield className="w-8 h-8 text-0g-purple" />
              <span className="font-bold text-xl">0G Consensus</span>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="text-sm">
                <span className="text-gray-400">{address?.slice(0, 6)}...{address?.slice(-4)}</span>
              </div>
              <button
                onClick={() => disconnect()}
                className="text-sm text-gray-400 hover:text-white transition"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      </header>
      
      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Welcome back, Agent</h1>
          <p className="text-gray-400">Monitor and manage your consensus proposals</p>
        </div>
        
        {/* Stats Grid */}
        <DashboardStats stats={stats} isLoading={isLoading} />
        
        <div className="grid lg:grid-cols-3 gap-8 mt-8">
          {/* Recent Proposals */}
          <div className="lg:col-span-2">
            <RecentProposals proposals={recentProposals} isLoading={isLoading} />
          </div>
          
          {/* Quick Actions */}
          <div className="space-y-6">
            <QuickActions />
            <ActiveAgents />
          </div>
        </div>
        
        {/* Refresh Button */}
        <div className="flex justify-center mt-8">
          <button
            onClick={fetchDashboardData}
            className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>
    </div>
  )
}
