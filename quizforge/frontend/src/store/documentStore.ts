import { create } from 'zustand'
import { documentsApi } from '@/lib/api'

export interface Document {
  id: string
  title: string
  filename: string
  file_size?: number
  file_type?: string
  page_count: number
  word_count: number
  is_scanned: boolean
  ocr_enabled: boolean
  status: string
  status_message?: string
  processing_progress: number
  topics: string[]
  key_concepts: string[]
  summary?: string
  study_guide?: string
  formula_sheet?: string
  created_at: string
}

interface DocumentState {
  documents: Document[]
  isLoading: boolean
  fetchDocuments: () => Promise<void>
  uploadDocument: (file: File, onProgress?: (p: number) => void) => Promise<Document>
  deleteDocument: (id: string) => Promise<void>
  pollDocument: (id: string, onUpdate: (doc: Document) => void) => () => void
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  isLoading: false,

  fetchDocuments: async () => {
    set({ isLoading: true })
    try {
      const res = await documentsApi.list()
      set({ documents: res.data.documents })
    } finally {
      set({ isLoading: false })
    }
  },

  uploadDocument: async (file, onProgress) => {
    const res = await documentsApi.upload(file, onProgress)
    const doc = res.data as Document
    set((state) => ({ documents: [doc, ...state.documents] }))
    return doc
  },

  deleteDocument: async (id) => {
    await documentsApi.delete(id)
    set((state) => ({ documents: state.documents.filter((d) => d.id !== id) }))
  },

  pollDocument: (id, onUpdate) => {
    const interval = setInterval(async () => {
      try {
        const res = await documentsApi.get(id)
        const doc = res.data as Document
        set((state) => ({
          documents: state.documents.map((d) => (d.id === id ? doc : d)),
        }))
        onUpdate(doc)
        if (doc.status === 'ready' || doc.status === 'failed') {
          clearInterval(interval)
        }
      } catch {
        clearInterval(interval)
      }
    }, 3000)

    return () => clearInterval(interval)
  },
}))
