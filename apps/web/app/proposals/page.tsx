'use client'

import { useState, useEffect } from 'react'
import { useAccount } from 'wagmi'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { 
  Plus, 
  Search, 
  Filter,
  ArrowUpDown,
  Eye,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react'

interface Proposal {
  id: string
  title: string
  description: string
  status: 'active' | 'voting' | 'completed' | 'expired'
  createdAt: string
  endTime: string
  consensusType: string
  confidence: number
  votesFor: number
  votesAgainst: number
}

export default function ProposalsPage() {
  const { address } = useAccount()
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  
  useEffect(() => {
    fetchProposals()
  }, [])
  
  const fetchProposals = async () => {
    try {
      const response = await fetch('/api/proposals')
      const data = await response.json()
      setProposals(data)
    } catch (error) {
      console.error('Failed to fetch proposals:', error)
    } finally {
      setIsLoading(false)
    }
  }
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return { color: 'bg-green-500/20 text-green-400', icon: Clock, label: 'Active' }
      case 'voting':
        return { color: 'bg-blue-500/20 text-blue-400', icon: Clock, label: 'Voting' }
      case 'completed':
        return { color: 'bg-purple-500/20 text-purple-400', icon: CheckCircle, label: 'Completed' }
      case 'expired':
        return { color: 'bg-red-500/20 text-red-400', icon: XCircle, label: 'Expired' }
      default:
        return { color: 'bg-gray-500/20 text-gray-400', icon: Minus, label: 'Unknown' }
    }
  }
  
  const filteredProposals = proposals.filter(proposal => {
    const matchesSearch = proposal.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          proposal.description.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || proposal.status === statusFilter
    return matchesSearch && matchesStatus
  })
  
  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Proposals</h1>
            <p className="text-gray-400">Browse and participate in consensus proposals</p>
          </div>
          
          <Link
            href="/proposals/create"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-0g-purple to-0g-cyan text-white px-6 py-3 rounded-lg font-semibold hover:opacity-90 transition-all"
          >
            <Plus className="w-4 h-4" />
            Create Proposal
          </Link>
        </div>
        
        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search proposals..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
            />
          </div>
          
          <div className="flex gap-2">
            {['all', 'active', 'voting', 'completed'].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-2 rounded-lg capitalize transition-all ${
                  statusFilter === status
                    ? 'bg-0g-purple text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        
        {/* Proposals List */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-0g-purple mx-auto"></div>
            <p className="text-gray-400 mt-4">Loading proposals...</p>
          </div>
        ) : filteredProposals.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400">No proposals found</p>
            <Link
              href="/proposals/create"
              className="inline-flex items-center gap-2 text-0g-purple hover:underline mt-4"
            >
              Create your first proposal
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredProposals.map((proposal, index) => {
              const StatusIcon = getStatusBadge(proposal.status).icon
              const statusColors = getStatusBadge(proposal.status)
              
              return (
                <motion.div
                  key={proposal.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass-card p-6 hover:glow-effect transition-all"
                >
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${statusColors.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          <span>{statusColors.label}</span>
                        </div>
                        <span className="text-xs text-gray-500">
                          Created {new Date(proposal.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      
                      <h3 className="text-xl font-semibold mb-2">{proposal.title}</h3>
                      <p className="text-gray-400 text-sm mb-3 line-clamp-2">{proposal.description}</p>
                      
                      <div className="flex flex-wrap gap-4 text-sm">
                        <div className="flex items-center gap-1 text-gray-400">
                          <Users className="w-3 h-3" />
                          <span>{proposal.consensusType}</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-400">
                          <Clock className="w-3 h-3" />
                          <span>Ends {new Date(proposal.endTime).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end gap-3">
                      <div className="text-right">
                        <div className="text-sm text-gray-400 mb-1">Confidence</div>
                        <div className="text-2xl font-bold gradient-text">
                          {proposal.confidence.toFixed(1)}%
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <div className="flex items-center gap-1 text-green-400">
                          <ThumbsUp className="w-4 h-4" />
                          <span className="text-sm">{proposal.votesFor}</span>
                        </div>
                        <div className="flex items-center gap-1 text-red-400">
                          <ThumbsDown className="w-4 h-4" />
                          <span className="text-sm">{proposal.votesAgainst}</span>
                        </div>
                      </div>
                      
                      <Link
                        href={`/proposals/${proposal.id}`}
                        className="text-0g-purple hover:underline text-sm flex items-center gap-1"
                      >
                        View Details
                        <Eye className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>Approval</span>
                      <span>{proposal.confidence.toFixed(1)}%</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-0g-purple to-0g-cyan rounded-full transition-all"
                        style={{ width: `${proposal.confidence}%` }}
                      />
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
