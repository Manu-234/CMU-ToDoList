import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileText, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { cn, formatBytes } from '@/lib/utils'

interface UploadedFile {
  file: File
  progress: number
  status: 'uploading' | 'processing' | 'done' | 'error'
  docId?: string
  message?: string
}

interface FileUploadProps {
  onUploadComplete: (docId: string) => void
}

export function FileUpload({ onUploadComplete }: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([])

  const processFile = useCallback(async (file: File) => {
    const entry: UploadedFile = { file, progress: 0, status: 'uploading' }
    setFiles((prev) => [...prev, entry])

    const update = (patch: Partial<UploadedFile>) =>
      setFiles((prev) =>
        prev.map((f) => (f.file === file ? { ...f, ...patch } : f)),
      )

    try {
      const { documentsApi } = await import('@/lib/api')
      const res = await documentsApi.upload(file, (p) => update({ progress: p }))
      const docId = res.data.id
      update({ progress: 100, status: 'processing', docId, message: 'Processing document...' })
      onUploadComplete(docId)

      // Poll for readiness
      const interval = setInterval(async () => {
        try {
          const docRes = await documentsApi.get(docId)
          const doc = docRes.data
          update({ message: doc.status_message || '' })
          if (doc.status === 'ready') {
            update({ status: 'done', message: 'Ready!' })
            clearInterval(interval)
          } else if (doc.status === 'failed') {
            update({ status: 'error', message: doc.status_message || 'Processing failed' })
            clearInterval(interval)
          }
        } catch {
          clearInterval(interval)
        }
      }, 3000)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Upload failed'
      update({ status: 'error', message: msg })
    }
  }, [onUploadComplete])

  const onDrop = useCallback(
    (accepted: File[]) => {
      accepted.forEach(processFile)
    },
    [processFile],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    maxSize: 50 * 1024 * 1024,
    multiple: true,
  })

  const removeFile = (file: File) =>
    setFiles((prev) => prev.filter((f) => f.file !== file))

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200',
          isDragActive
            ? 'border-brand-500 bg-brand-500/10'
            : 'border-zinc-700 hover:border-zinc-500 hover:bg-zinc-800/50',
        )}
      >
        <input {...getInputProps()} />
        <motion.div
          animate={isDragActive ? { scale: 1.05 } : { scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div
            className={cn(
              'w-16 h-16 rounded-2xl flex items-center justify-center transition-colors',
              isDragActive ? 'bg-brand-500/20' : 'bg-zinc-800',
            )}
          >
            <Upload
              className={cn('w-7 h-7', isDragActive ? 'text-brand-400' : 'text-zinc-400')}
            />
          </div>
          <div>
            <p className="text-lg font-semibold text-zinc-100">
              {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
            </p>
            <p className="text-sm text-zinc-400 mt-1">
              or <span className="text-brand-400 font-medium">click to browse</span>
            </p>
            <p className="text-xs text-zinc-500 mt-2">Supports PDF, DOCX • Max 50 MB</p>
          </div>
        </motion.div>
      </div>

      {/* File list */}
      <AnimatePresence>
        {files.map(({ file, progress, status, message }) => (
          <motion.div
            key={file.name}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-zinc-900 border border-zinc-800 rounded-xl p-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-zinc-800 rounded-lg flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-zinc-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-100 truncate">{file.name}</p>
                <p className="text-xs text-zinc-500">{formatBytes(file.size)}</p>

                {/* Progress bar */}
                {status === 'uploading' && (
                  <div className="mt-2">
                    <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-brand-500 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ ease: 'linear' }}
                      />
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">{progress}% uploaded</p>
                  </div>
                )}

                {status === 'processing' && (
                  <div className="flex items-center gap-2 mt-2">
                    <Loader2 className="w-3 h-3 text-brand-400 animate-spin" />
                    <p className="text-xs text-brand-400">{message}</p>
                  </div>
                )}

                {status === 'done' && (
                  <div className="flex items-center gap-2 mt-2">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    <p className="text-xs text-green-400">Document ready</p>
                  </div>
                )}

                {status === 'error' && (
                  <div className="flex items-center gap-2 mt-2">
                    <AlertCircle className="w-3 h-3 text-red-400" />
                    <p className="text-xs text-red-400">{message}</p>
                  </div>
                )}
              </div>

              <button
                onClick={() => removeFile(file)}
                className="text-zinc-500 hover:text-zinc-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
