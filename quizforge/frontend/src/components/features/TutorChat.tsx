import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Bot, User, Loader2, BookOpen } from 'lucide-react'
import { tutorApi } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: { excerpt: string }[]
}

interface TutorChatProps {
  documentId?: string
  documentTitle?: string
}

export function TutorChat({ documentId, documentTitle }: TutorChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: documentTitle
        ? `Hi! I'm your AI tutor. I've loaded **${documentTitle}**. Ask me anything about it — I can explain concepts, give examples, or generate practice questions!`
        : "Hi! I'm your AI tutor. You can ask me anything! For document-specific help, select a document on the left.",
    },
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    const text = input.trim()
    if (!text || isLoading) return

    const userMsg: Message = { role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setIsLoading(true)

    try {
      const res = await tutorApi.chat(text, documentId)
      const { response, sources } = res.data
      setMessages((prev) => [...prev, { role: 'assistant', content: response, sources }])
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-[600px] bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-800 flex items-center gap-3">
        <div className="w-8 h-8 bg-brand-600/20 rounded-full flex items-center justify-center">
          <Bot className="w-4 h-4 text-brand-400" />
        </div>
        <div>
          <p className="font-semibold text-sm text-zinc-100">AI Tutor</p>
          {documentTitle && (
            <p className="text-xs text-zinc-400 flex items-center gap-1">
              <BookOpen className="w-3 h-3" />
              {documentTitle}
            </p>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn('flex gap-3', msg.role === 'user' ? 'flex-row-reverse' : '')}
            >
              {/* Avatar */}
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0',
                  msg.role === 'assistant' ? 'bg-brand-600/20' : 'bg-zinc-700',
                )}
              >
                {msg.role === 'assistant' ? (
                  <Bot className="w-4 h-4 text-brand-400" />
                ) : (
                  <User className="w-4 h-4 text-zinc-300" />
                )}
              </div>

              {/* Bubble */}
              <div className={cn('max-w-[80%] space-y-2', msg.role === 'user' ? 'items-end' : 'items-start')}>
                <div
                  className={cn(
                    'px-4 py-3 rounded-2xl text-sm leading-relaxed',
                    msg.role === 'assistant'
                      ? 'bg-zinc-800 text-zinc-100 rounded-tl-sm'
                      : 'bg-brand-600 text-white rounded-tr-sm',
                  )}
                >
                  {msg.content}
                </div>

                {/* Source excerpts */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="space-y-1">
                    {msg.sources.map((s, j) => (
                      <div
                        key={j}
                        className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-zinc-400"
                      >
                        <span className="text-brand-400 font-medium">Source: </span>
                        {s.excerpt}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-brand-600/20 flex items-center justify-center">
              <Bot className="w-4 h-4 text-brand-400" />
            </div>
            <div className="flex items-center gap-2 px-4 py-3 bg-zinc-800 rounded-2xl rounded-tl-sm">
              <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />
              <span className="text-sm text-zinc-400">Thinking...</span>
            </div>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-zinc-800">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask anything about the document..."
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="w-10 h-10 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl flex items-center justify-center transition-colors"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}
