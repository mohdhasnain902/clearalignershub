import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { casesApi } from '../api'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function AllCasesPage() {
  const { user } = useAuth()
  const [cases, setCases] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      const data = await casesApi.list({
        status: statusFilter || undefined,
        search: searchTerm || undefined,
      })
      const priorityOrder: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
      const sorted = (data.cases || []).sort((a: any, b: any) =>
        (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2)
      )
      setCases(sorted)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [statusFilter, searchTerm])

  if (!user) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-display text-[--charcoal]">All Cases</h1>
      </div>

      <div className="toolbar">
        <input type="text" placeholder="Search cases..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="input" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input" style={{ width: 'auto', paddingRight: '2.5rem' }}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="review">Review</option>
          <option value="completed">Completed</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input" style={{ width: 'auto', paddingRight: '2.5rem' }}>
          <option value="">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {loading ? (
        <div className="grid-cards">{[...Array(4)].map((_, i) => <div key={i} className="skeleton" style={{ height: '8rem' }} />)}</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[--bg-sage]">
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Case</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Patient</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Priority</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Status</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Files</th>
                <th className="text-left py-3 px-4 text-[--fg-muted] font-mono text-xs">Date</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-b border-[--bg-sage]/50 hover:bg-[--bg-sage]/30 transition-colors">
                  <td className="py-3 px-4">
                    <Link to={`/dashboard/cases/${c.id}`} className="text-[--olive-primary] hover:underline font-medium">{c.caseName}</Link>
                  </td>
                  <td className="py-3 px-4 text-[--fg-muted]">{c.patientName || '—'}</td>
                  <td className="py-3 px-4">
                    <span className={`badge ${c.priority === 'urgent' ? 'badge-error' : c.priority === 'high' ? 'badge-warning' : c.priority === 'medium' ? 'badge-info' : 'badge-ghost'}`}>{c.priority || 'medium'}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="badge badge-review capitalize">{c.status?.replace('_', ' ') || 'pending'}</span>
                  </td>
                  <td className="py-3 px-4 text-[--fg-muted]">{c.files?.length || 0}</td>
                  <td className="py-3 px-4 text-[--fg-muted]">{new Date(c.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {cases.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-[--fg-muted]">No cases found</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}