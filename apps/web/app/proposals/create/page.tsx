'use client'

import { useState } from 'react'
import { useAccount, useWalletClient } from 'wagmi'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { 
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  AlertCircle,
  CheckCircle
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

const CONSENSUS_TYPES = [
  { value: 'MAJORITY', label: 'Simple Majority (>50%)', desc: 'Standard majority voting' },
  { value: 'SUPER_MAJORITY', label: 'Super Majority (>66%)', desc: 'Requires 2/3 approval' },
  { value: 'UNANIMOUS', label: 'Unanimous (100%)', desc: 'Full agreement required' },
  { value: 'WEIGHTED', label: 'Reputation Weighted', desc: 'Votes weighted by reputation' },
  { value: 'QUADRATIC', label: 'Quadratic', desc: 'Quadratic voting formula' }
]

export default function CreateProposalPage() {
  const { address } = useAccount()
  const { data: walletClient } = useWalletClient()
  const router = useRouter()
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    contextHash: '',
    duration: 86400, // 1 day in seconds
    debateDuration: 3600, // 1 hour
    consensusType: 'MAJORITY',
    minAgents: 3,
    maxAgents: 5,
    consensusThreshold: 60,
    executionDelay: 3600
  })
  
  const [selectedAgents, setSelectedAgents] = useState<string[]>([])
  const [availableAgents, setAvailableAgents] = useState([
    { id: 'agent1', name: 'Financial Analyst AI', reputation: 2500, specialization: 'Finance' },
    { id: 'agent2', name: 'Technical Expert AI', reputation: 2200, specialization: 'Tech' },
    { id: 'agent3', name: 'Risk Assessor AI', reputation: 2300, specialization: 'Risk' },
    { id: 'agent4', name: 'Compliance Officer AI', reputation: 2100, specialization: 'Compliance' }
  ])
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!address) {
      toast.error('Please connect your wallet first')
      return
    }
    
    if (selectedAgents.length < formData.minAgents) {
      toast.error(`Need at least ${formData.minAgents} agents`)
      return
    }
    
    setIsSubmitting(true)
    
    try {
      // Upload context to 0G Storage
      const contextData = {
        title: formData.title,
        description: formData.description,
        proposer: address,
        timestamp: Date.now()
      }
      
      const contextResponse = await fetch('/api/storage/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contextData)
      })
      
      const { rootHash } = await contextResponse.json()
      
      // Create on-chain proposal
      const proposalResponse = await fetch('/api/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          contextHash: rootHash,
          agents: selectedAgents,
          proposer: address
        })
      })
      
      const { proposalId } = await proposalResponse.json()
      
      toast.success('Proposal created successfully!')
      router.push(`/proposals/${proposalId}`)
      
    } catch (error) {
      console.error('Failed to create proposal:', error)
      toast.error('Failed to create proposal')
    } finally {
      setIsSubmitting(false)
    }
  }
  
  const addAgent = (agentId: string) => {
    if (!selectedAgents.includes(agentId) && selectedAgents.length < formData.maxAgents) {
      setSelectedAgents([...selectedAgents, agentId])
    }
  }
  
  const removeAgent = (agentId: string) => {
    setSelectedAgents(selectedAgents.filter(id => id !== agentId))
  }
  
  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/proposals"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-white transition mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Proposals
          </Link>
          
          <h1 className="text-3xl font-bold mb-2">Create New Proposal</h1>
          <p className="text-gray-400">Define the parameters for multi-agent consensus</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold mb-4">Basic Information</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                  placeholder="Enter proposal title"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Description</label>
                <textarea
                  required
                  rows={5}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                  placeholder="Describe the proposal in detail..."
                />
              </div>
            </div>
          </div>
          
          {/* Consensus Configuration */}
          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold mb-4">Consensus Configuration</h2>
            
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Consensus Type</label>
                <select
                  value={formData.consensusType}
                  onChange={(e) => setFormData({ ...formData, consensusType: e.target.value })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                >
                  {CONSENSUS_TYPES.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  {CONSENSUS_TYPES.find(t => t.value === formData.consensusType)?.desc}
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Consensus Threshold (%)</label>
                <input
                  type="number"
                  min="51"
                  max="100"
                  value={formData.consensusThreshold}
                  onChange={(e) => setFormData({ ...formData, consensusThreshold: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Voting Duration (hours)</label>
                <input
                  type="number"
                  min="1"
                  max="168"
                  value={formData.duration / 3600}
                  onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) * 3600 })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Debate Duration (hours)</label>
                <input
                  type="number"
                  min="0.5"
                  max="24"
                  step="0.5"
                  value={formData.debateDuration / 3600}
                  onChange={(e) => setFormData({ ...formData, debateDuration: parseFloat(e.target.value) * 3600 })}
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-0g-purple"
                />
              </div>
            </div>
          </div>
          
          {/* Agent Selection */}
          <div className="glass-card p-6">
            <h2 className="text-xl font-semibold mb-4">Agent Selection</h2>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2">Available Agents</label>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {availableAgents
                    .filter(agent => !selectedAgents.includes(agent.id))
                    .map(agent => (
                      <div
                        key={agent.id}
                        className="flex justify-between items-center p-3 bg-white/5 rounded-lg cursor-pointer hover:bg-white/10 transition"
                        onClick={() => addAgent(agent.id)}
                      >
                        <div>
                          <div className="font-medium">{agent.name}</div>
                          <div className="text-xs text-gray-500">
                            Rep: {agent.reputation} | {agent.specialization}
                          </div>
                        </div>
                        <Plus className="w-4 h-4 text-green-400" />
                      </div>
                    ))}
                </div>
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-medium">Selected Agents</label>
                  <span className="text-xs text-gray-500">
                    {selectedAgents.length} / {formData.maxAgents}
                  </span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {selectedAgents.map(agentId => {
                    const agent = availableAgents.find(a => a.id === agentId)
                    return (
                      <div
                        key={agentId}
                        className="flex justify-between items-center p-3 bg-0g-purple/20 border border-0g-purple/30 rounded-lg"
                      >
                        <div>
                          <div className="font-medium">{agent?.name}</div>
                          <div className="text-xs text-gray-400">
                            Rep: {agent?.reputation}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAgent(agentId)}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )
                  })}
                  
                  {selectedAgents.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No agents selected
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="mt-4 flex justify-between text-sm text-gray-500">
              <span>Min agents required: {formData.minAgents}</span>
              <span>Max agents allowed: {formData.maxAgents}</span>
            </div>
          </div>
          
          {/* Warning */}
          {selectedAgents.length < formData.minAgents && (
            <div className="flex items-start gap-3 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-yellow-500">Minimum Agents Required</div>
                <div className="text-sm text-yellow-500/70">
                  You need at least {formData.minAgents} agents to create this proposal.
                  Selected: {selectedAgents.length}
                </div>
              </div>
            </div>
          )}
          
          {/* Submit Button */}
          <div className="flex gap-4">
            <button
              type="submit"
              disabled={isSubmitting || selectedAgents.length < formData.minAgents}
              className="flex-1 bg-gradient-to-r from-0g-purple to-0g-cyan text-white py-3 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-all"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  Creating Proposal...
                </div>
              ) : (
                'Create Proposal'
              )}
            </button>
            
            <Link
              href="/proposals"
              className="px-6 py-3 bg-white/10 rounded-lg font-semibold hover:bg-white/20 transition-all"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
