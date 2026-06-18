import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Redirect to /auth on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/auth'
    }
    return Promise.reject(err)
  },
)

// ── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: { email: string; username: string; password: string; full_name?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  update: (data: object) => api.patch('/auth/me', data),
}

// ── Documents ─────────────────────────────────────────────────────────────────

export const documentsApi = {
  upload: (file: File, onProgress?: (p: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    return api.post('/documents/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (e.total && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100))
        }
      },
    })
  },
  list: () => api.get('/documents/'),
  get: (id: string) => api.get(`/documents/${id}`),
  delete: (id: string) => api.delete(`/documents/${id}`),
}

// ── Quizzes ───────────────────────────────────────────────────────────────────

export const quizzesApi = {
  generate: (data: object) => api.post('/quizzes/generate', data),
  list: () => api.get('/quizzes/'),
  get: (id: string) => api.get(`/quizzes/${id}`),
  delete: (id: string) => api.delete(`/quizzes/${id}`),
  submitAttempt: (data: object) => api.post('/quizzes/attempt', data),
  flashcards: (id: string) => api.get(`/quizzes/${id}/flashcards`),
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export const analyticsApi = {
  dashboard: () => api.get('/analytics/dashboard'),
  revisionQueue: () => api.get('/analytics/revision-queue'),
}

// ── Tutor ─────────────────────────────────────────────────────────────────────

export const tutorApi = {
  chat: (message: string, document_id?: string) =>
    api.post('/tutor/chat', { message, document_id }),
  clearHistory: () => api.delete('/tutor/chat/history'),
}

export default api
