import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { casesApi, filesApi } from '../api'

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [caseData, setCaseData] = useState<any>(null)
  const [files, setFiles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'uploads' | 'results' | 'info'>('info')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // File upload state
  const [uploading, setUploading] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadDesc, setUploadDesc] = useState('')
  const [uploadType, setUploadType] = useState('scan')

  useEffect(() => {
    if (!id) return
    loadCase()
  }, [id])

  const loadCase = async () => {
    if (!id) return
    try {
      setLoading(true)
      const data = await casesApi.get(id)
      setCaseData(data)
      const fileList = await filesApi.listForCase(id)
      setFiles(fileList)
    } catch {
      setError('Failed to load case')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadFile || !id) return
    setUploading(true)
    setError('')
    setSuccess('')
    try {
      const result = await filesApi.upload(id, uploadFile, uploadType, uploadDesc || undefined)
      setFiles((prev) => [result, ...prev])
      setUploadFile(null)
      setUploadDesc('')
      setSuccess('File uploaded successfully')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      setError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <div className="text-center py-16"><div className="text-[--olive-primary] text-sm animate-pulse">Loading case...</div></div>
  if (!caseData) return <div className="text-center py-16"><p className="text-red-400">Case not found</p></div>

  const isAdmin = user?.role === 'admin'
  const statusColors: Record<string, string> = {
    pending: 'badge-pending',
    in_progress: 'badge-in_progress',
    review: 'badge-review',
    completed: 'badge-completed',
  }
  const filteredFiles = files.filter(
    (f) => f.fileType === (activeTab === 'results' ? 'design' : activeTab === 'uploads' ? 'scan' : '')
  )

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="btn btn-ghost btn-sm inline-flex items-center gap-1 text-[--fg-muted] hover:text-[--charcoal] transition-colors">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        Back
      </Link>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Case header */}
      <div className="modal">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-[--charcoal]">{caseData.caseName}</h1>
              <span className={`badge ${statusColors[caseData.status] || ''}`}>
                {caseData.status.replace('_', ' ')}
              </span>
            </div>
            {caseData.description && <p className="text-[--fg-muted] text-sm mt-2">{caseData.description}</p>}
          </div>
          {isAdmin && (
            <select
              value={caseData.status}
              onChange={(e) => id && casesApi.update(id, { status: e.target.value }).then(loadCase)}
              className="input"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="review">Review</option>
              <option value="completed">Completed</option>
            </select>
          )}
        </div>
      </div>

      {/* Info + Files tabs */}
      <div className="grid-main">
        {/* Left: Info panel */}
        <div className="space-y-4">
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-4">CASE DETAILS</h3>
            <div className="space-y-3">
              <InfoRow label="Patient" value={caseData.patientName || '—'} />
              <InfoRow label="Age" value={caseData.patientAge ? `${caseData.patientAge}y` : '—'} />
              <InfoRow label="Created by" value={caseData.createdByUser?.name || '—'} />
              <InfoRow label="Created" value={new Date(caseData.createdAt).toLocaleString()} />
              <InfoRow label="Updated" value={new Date(caseData.updatedAt).toLocaleString()} />
              {caseData.patientNotes && <InfoRow label="Patient Notes" value={caseData.patientNotes} />}
              {isAdmin && caseData.notes && <InfoRow label="Internal Notes" value={caseData.notes} />}
            </div>
          </div>

          {/* Upload form */}
          <div className="card">
            <h3 className="text-sm-mono text-[--fg-muted] tracking-widest mb-4">UPLOAD FILE</h3>
            <form onSubmit={handleFileUpload} className="space-y-3">
              <div>
                <label className="label">File type</label>
                <select value={uploadType} onChange={(e) => setUploadType(e.target.value)} className="input">
                  <option value="scan">3D Scan (STL/PLY/OBJ)</option>
                  <option value="photo">Photo/Image</option>
                  <option value="design">3D Design (Result)</option>
                  <option value="document">Document</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="label">File *</label>
                <input type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="w-full text-xs text-[--fg-muted]" accept="*/*" />
              </div>
              <div>
                <label className="label">Description (optional)</label>
                <input value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} className="input" placeholder="Note about this file..." />
              </div>
              <button type="submit" disabled={!uploadFile || uploading} className="btn btn-primary w-full">
                {uploading ? 'Uploading...' : 'Upload File'}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Files tab */}
        <div>
          <div className="tabs mb-4">
            {(['info', 'uploads', 'results'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`tab ${activeTab === tab ? 'tab-active' : ''}`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'info' && (
            <div className="card">
              <h3 className="text-[--charcoal] text-sm font-bold mb-3">Case Information</h3>
              <p className="text-[--fg-muted] text-sm">{caseData.description || 'No description provided.'}</p>
              {caseData.patientNotes && (
                <div className="mt-4 pt-4 border-t border-[--border-light]">
                  <h4 className="text-xs-mono text-[--fg-muted] tracking-widest mb-2">PATIENT NOTES</h4>
                  <p className="text-sm text-[--charcoal]">{caseData.patientNotes}</p>
                </div>
              )}
              {isAdmin && caseData.notes && (
                <div className="mt-4 pt-4 border-t border-[--border-light]">
                  <h4 className="text-xs-mono text-[--fg-muted] tracking-widest mb-2">INTERNAL NOTES</h4>
                  <p className="text-sm text-[--charcoal]">{caseData.notes}</p>
                </div>
              )}
            </div>
          )}

          {(activeTab === 'uploads' || activeTab === 'results') && (
            <div className="card">
              <h3 className="text-[--charcoal] text-sm font-bold mb-3">
                {activeTab === 'uploads' ? 'Uploaded Files (Scans & Photos)' : 'Design Results'}
              </h3>
              {filteredFiles.length === 0 ? (
                <p className="text-[--fg-muted] text-sm text-center py-8">No {activeTab} yet</p>
              ) : (
                <div className="space-y-2">
                  {filteredFiles.map((f) => (
                    <div key={f.id} className="flex items-center gap-3 p-3 bg-[--bg-sage]/50 rounded-lg">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${f.fileType === 'design' ? 'bg-[--olive-primary]/20 text-[--olive-primary]' : f.fileType === 'photo' ? 'bg-[--color-success]/20 text-[--color-success]' : 'bg-[--olive-primary]/20 text-[--olive-primary]'}`}>
                        {f.fileType === 'design' ? (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                        ) : f.fileType === 'photo' ? (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                        ) : (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[--charcoal] text-sm font-medium truncate">{f.fileName}</p>
                        <p className="text-[--fg-muted] text-xs">{(f.fileSize / 1024).toFixed(1)} KB · {new Date(f.createdAt).toLocaleDateString()} · by {f.uploadedByUser?.name || 'Unknown'}</p>
                        {f.description && <p className="text-[--fg-muted] text-xs mt-1 truncate">{f.description}</p>}
                      </div>
                      <a href={`/api/files/${f.id}/download`} download className="text-xs text-[--olive-primary] hover:underline">Download</a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-xs-mono text-[--fg-muted]">{label.toUpperCase()}</span>
      <span className="text-sm text-[--charcoal] text-right">{value}</span>
    </div>
  )
}