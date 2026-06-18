import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  FileText, Trash2, BookOpen, Loader2, CheckCircle,
  AlertCircle, ChevronRight, Scan, Plus,
} from 'lucide-react'
import { FileUpload } from '@/components/features/FileUpload'
import { useDocumentStore, type Document } from '@/store/documentStore'
import { cn, formatBytes, formatDate } from '@/lib/utils'

const statusIcon: Record<string, React.ReactNode> = {
  ready: <CheckCircle className="w-4 h-4 text-green-400" />,
  failed: <AlertCircle className="w-4 h-4 text-red-400" />,
  uploading: <Loader2 className="w-4 h-4 text-zinc-400 animate-spin" />,
  processing: <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />,
  ocr_processing: <Scan className="w-4 h-4 text-yellow-400 animate-spin" />,
  extracting: <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />,
  embedding: <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />,
}

export default function Upload() {
  const navigate = useNavigate()
  const { documents, fetchDocuments, deleteDocument, pollDocument } = useDocumentStore()
  const [pollingIds, setPollingIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    fetchDocuments()
  }, [])

  const startPolling = (docId: string) => {
    if (pollingIds.has(docId)) return
    setPollingIds((prev) => new Set(prev).add(docId))
    const stop = pollDocument(docId, (doc) => {
      if (doc.status === 'ready' || doc.status === 'failed') {
        setPollingIds((prev) => {
          const next = new Set(prev)
          next.delete(docId)
          return next
        })
        stop()
      }
    })
  }

  const handleUploadComplete = (docId: string) => {
    startPolling(docId)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this document and all its quizzes?')) return
    await deleteDocument(id)
  }

  const processingDocs = documents.filter((d) => d.status !== 'ready' && d.status !== 'failed')
  const readyDocs = documents.filter((d) => d.status === 'ready')
  const failedDocs = documents.filter((d) => d.status === 'failed')

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-zinc-100">Upload Documents</h1>
        <p className="text-zinc-400 mt-1">
          Upload PDFs or DOCX files. OCR is applied automatically for scanned documents.
        </p>
      </div>

      {/* Upload area */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-zinc-100 mb-4">Add New Documents</h2>
        <FileUpload onUploadComplete={handleUploadComplete} />
      </div>

      {/* Processing documents */}
      {processingDocs.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 mb-4">Processing</h2>
          <div className="space-y-3">
            {processingDocs.map((doc) => (
              <ProcessingCard key={doc.id} doc={doc} />
            ))}
          </div>
        </div>
      )}

      {/* Ready documents */}
      {readyDocs.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 mb-4">
            Your Documents ({readyDocs.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {readyDocs.map((doc) => (
              <DocumentCard
                key={doc.id}
                doc={doc}
                onDelete={handleDelete}
                onGenerateQuiz={() => navigate('/quizzes', { state: { documentId: doc.id } })}
              />
            ))}
          </div>
        </div>
      )}

      {/* Failed */}
      {failedDocs.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-red-400 mb-4">Failed</h2>
          <div className="space-y-3">
            {failedDocs.map((doc) => (
              <div key={doc.id} className="card p-4 border-red-500/30 bg-red-500/5 flex items-center gap-4">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-zinc-100">{doc.title}</p>
                  <p className="text-xs text-red-400">{doc.status_message}</p>
                </div>
                <button onClick={() => handleDelete(doc.id)} className="text-zinc-500 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {documents.length === 0 && (
        <div className="text-center py-16">
          <FileText className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
          <p className="text-zinc-400">No documents yet. Upload your first PDF above!</p>
        </div>
      )}
    </div>
  )
}

function ProcessingCard({ doc }: { doc: Document }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="card p-4"
    >
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 bg-zinc-800 rounded-xl flex items-center justify-center flex-shrink-0">
          {statusIcon[doc.status] ?? <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-zinc-100">{doc.title}</p>
          <p className="text-xs text-zinc-400">{doc.status_message}</p>
          <div className="mt-2 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-brand-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${doc.processing_progress}%` }}
            />
          </div>
        </div>
        <span className="text-xs text-zinc-500">{doc.processing_progress.toFixed(0)}%</span>
      </div>
      {doc.ocr_enabled && (
        <div className="flex items-center gap-1.5 mt-3 text-xs text-yellow-400">
          <Scan className="w-3 h-3" />
          Scanned PDF detected — OCR enabled
        </div>
      )}
    </motion.div>
  )
}

function DocumentCard({
  doc,
  onDelete,
  onGenerateQuiz,
}: {
  doc: Document
  onDelete: (id: string) => void
  onGenerateQuiz: () => void
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-5 hover:border-zinc-700 transition-colors"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-green-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
          <FileText className="w-5 h-5 text-green-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-zinc-100 truncate">{doc.title}</p>
          <p className="text-xs text-zinc-500">
            {doc.page_count} pages · {doc.word_count.toLocaleString()} words ·{' '}
            {doc.file_size ? formatBytes(doc.file_size) : ''}
          </p>

          {/* Topics */}
          {doc.topics.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {doc.topics.slice(0, 3).map((t) => (
                <span key={t} className="text-xs px-2 py-0.5 bg-zinc-800 rounded-full text-zinc-400">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => onDelete(doc.id)} className="text-zinc-600 hover:text-red-400 transition-colors flex-shrink-0">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Expandable summary */}
      {doc.summary && (
        <div className="mt-3">
          <p className={cn('text-xs text-zinc-400 leading-relaxed', !expanded && 'line-clamp-2')}>
            {doc.summary}
          </p>
          {doc.summary.length > 120 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-brand-400 mt-1 hover:underline"
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2 mt-4">
        <button onClick={onGenerateQuiz} className="btn-primary text-sm flex-1">
          <BookOpen className="w-3.5 h-3.5" />
          Generate Quiz
        </button>
        <button
          onClick={onGenerateQuiz}
          className="btn-secondary text-sm px-3"
          title="View study guide"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  )
}
