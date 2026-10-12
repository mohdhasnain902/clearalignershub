export interface UserType {
  id: string
  email: string
  name: string
  role: string
  monthlyTarget?: number
  mobileNumber?: string
  isActive?: boolean
  createdAt?: string
  roles?: { name: string; description?: string }[]
}

export interface RoleType {
  id: string
  name: string
  description?: string
  createdAt: string
  _count?: { userRoles: number; rolePerms: number }
}

export interface PermissionType {
  id: string
  entity: string
  action: string
  code: string
  description?: string
}

export interface CaseFile {
  id: string
  caseId: string
  uploadedBy: string
  filePath: string
  fileName: string
  fileMime: string | null
  fileSize: number
  fileType: string
  description: string | null
  createdAt: string
  uploadedByUser?: { id: string; name: string; email: string }
}

export interface Case {
  id: string
  caseName: string
  description: string | null
  status: string
  createdBy: string
  patientName: string | null
  patientAge: number | null
  patientNotes: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  createdByUser?: { id: string; name: string; email: string }
  files?: CaseFile[]
}

export interface PaginatedCases {
  cases: Case[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface Stats {
  totalUsers: number
  totalCases: number
  pendingCases: number
  inProgressCases: number
  completedCases: number
}

const API_BASE = '/api'

async function fetcher<T>(url: string, options?: RequestInit): Promise<T> {
  let res = await fetch(`${API_BASE}${url}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  // Token expired? Try silent refresh once, then retry original request
  if (res.status === 401) {
    const refreshed = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    if (refreshed.ok) {
      res = await fetch(`${API_BASE}${url}`, {
        ...options,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
      })
    } else {
      // Refresh failed — clear session and redirect to login
      window.location.href = '/login'
      throw new Error('Session expired')
    }
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(data.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export interface Message {
  id: string
  conversationId: string
  senderId: string
  sender?: { id: string; name: string; email: string }
  content: string
  createdAt: string
}

export interface Conversation {
  id: string
  caseId: string
  createdAt: string
  updatedAt: string
  participants?: { id: string; name: string; email: string }[]
  messages?: Message[]
}

export const authApi = {
  me: () => fetcher<UserType>('/auth/me'),
  login: (email: string, password: string) =>
    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }),
}

export const casesApi = {
  list: (params?: { status?: string; search?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams()
    if (params?.status) sp.set('status', params.status)
    if (params?.search) sp.set('search', params.search)
    if (params?.page) sp.set('page', params.page.toString())
    if (params?.limit) sp.set('limit', params.limit.toString())
    const qs = sp.toString()
    return fetcher<PaginatedCases>(`/cases${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => fetcher<Case>(`/cases/${id}`),
  create: (data: { caseName: string; description?: string; patientName?: string; patientAge?: number; patientNotes?: string }) =>
    fetcher<Case>('/cases', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, any>) =>
    fetcher<Case>(`/cases/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => fetch(`/cases/${id}`, { method: 'DELETE', credentials: 'include' }),
}

export const filesApi = {
  upload: async (caseId: string, file: File, fileType: string, description?: string) => {
    const fd = new FormData()
    fd.append('caseId', caseId)
    fd.append('file', file)
    fd.append('fileType', fileType)
    if (description) fd.append('description', description)
    const res = await fetch('/api/files/upload', { method: 'POST', credentials: 'include', body: fd })
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Upload failed' }))
      throw new Error(data.error || 'Upload failed')
    }
    return res.json()
  },
  listForCase: (caseId: string) => fetcher<CaseFile[]>(`/files/case/${caseId}`),
  download: (id: string) => fetch(`/api/files/${id}/download`, { credentials: 'include' }),
  delete: (id: string) => fetch(`/api/files/${id}`, { method: 'DELETE', credentials: 'include' }),
}

export const chatApi = {
  getConversations: (caseId: string) => fetcher<Conversation[]>(`/chat/conversations?caseId=${caseId}`),
  getMessages: (conversationId: string) => fetcher<Message[]>(`/chat/conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, content: string) =>
    fetcher<Message>(`/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  startConversation: (caseId: string) =>
    fetcher<Conversation>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ caseId }),
    }),
}

export const adminApi = {
  getUsers: () => fetcher<any[]>('/admin/users'),
  inviteUser: (data: { email: string; name: string; role: string; sendEmail?: boolean }) =>
    fetcher<any>('/admin/invite', { method: 'POST', body: JSON.stringify(data) }),
  updateUserRole: (id: string, role: string) =>
    fetcher<any>(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  toggleUserStatus: (id: string, isActive: boolean) =>
    fetcher<any>(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
  getStats: () => fetcher<Stats>('/admin/stats'),
}

export const usersApi = {
  list: () => fetcher<UserType[]>('/users'),
  create: (data: { email: string; password: string; name: string; monthlyTarget?: number; mobileNumber?: string; roleName: string }) =>
    fetcher<any>('/users', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, any>) =>
    fetcher<any>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => fetcher<any>(`/users/${id}`, { method: 'DELETE' }),
}

export const rolesApi = {
  list: () => fetcher<RoleType[]>('/roles'),
  get: (name: string) => fetcher<RoleType>(`/roles/${name}`),
  assignPermission: (name: string, code: string) =>
    fetcher<any>(`/roles/${name}/permissions`, { method: 'POST', body: JSON.stringify({ permissionCode: code }) }),
  removePermission: (name: string, code: string) =>
    fetcher<any>(`/roles/${name}/permissions/${code}`, { method: 'DELETE' }),
  listPermissions: () => fetcher<PermissionType[]>('/roles/permissions/all'),
}


