import { useEffect, useState } from 'react'
import { Bot, FileText } from 'lucide-react'
import { TutorChat } from '@/components/features/TutorChat'
import { useDocumentStore } from '@/store/documentStore'
import { cn } from '@/lib/utils'

export default function Tutor() {
  const { documents, fetchDocuments } = useDocumentStore()
  const [selectedDocId, setSelectedDocId] = useState<string | undefined>()

  useEffect(() => { fetchDocuments() }, [])

  const readyDocs = documents.filter((d) => d.status === 'ready')
  const selectedDoc = readyDocs.find((d) => d.id === selectedDocId)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-zinc-100">AI Tutor</h1>
        <p className="text-zinc-400 mt-1">
          Ask anything about your uploaded documents. The tutor uses your material as the source of truth.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Document selector */}
        <div className="lg:col-span-1">
          <div className="card p-4">
            <h2 className="text-sm font-semibold text-zinc-300 mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Document Context
            </h2>

            <button
              onClick={() => setSelectedDocId(undefined)}
              className={cn(
                'w-full text-left px-3 py-2 rounded-lg text-sm mb-2 transition-all',
                !selectedDocId
                  ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
                  : 'text-zinc-400 hover:bg-zinc-800',
              )}
            >
              🌐 General Knowledge
            </button>

            {readyDocs.map((doc) => (
              <button
                key={doc.id}
                onClick={() => setSelectedDocId(doc.id)}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-all',
                  selectedDocId === doc.id
                    ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
                    : 'text-zinc-400 hover:bg-zinc-800',
                )}
              >
                <p className="truncate font-medium">{doc.title}</p>
                <p className="text-xs text-zinc-500">{doc.page_count} pages</p>
              </button>
            ))}

            {readyDocs.length === 0 && (
              <p className="text-xs text-zinc-500 mt-2">
                Upload and process a PDF to enable document-specific tutoring.
              </p>
            )}
          </div>

          {/* Example prompts */}
          <div className="card p-4 mt-4">
            <h2 className="text-sm font-semibold text-zinc-300 mb-3">Example Prompts</h2>
            <div className="space-y-2 text-xs text-zinc-400">
              <p className="bg-zinc-800 rounded-lg px-3 py-2 cursor-default">"Explain [concept] like I'm 10"</p>
              <p className="bg-zinc-800 rounded-lg px-3 py-2 cursor-default">"What is the difference between X and Y?"</p>
              <p className="bg-zinc-800 rounded-lg px-3 py-2 cursor-default">"Give me 5 practice questions on [topic]"</p>
              <p className="bg-zinc-800 rounded-lg px-3 py-2 cursor-default">"Summarize the key points from page 10"</p>
            </div>
          </div>
        </div>

        {/* Chat */}
        <div className="lg:col-span-3">
          <TutorChat
            documentId={selectedDocId}
            documentTitle={selectedDoc?.title}
          />
        </div>
      </div>
    </div>
  )
}
