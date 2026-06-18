import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BookOpen, Settings2, Plus, ChevronRight,
  Trophy, BarChart2, RotateCcw, CheckCircle, XCircle,
  Clock, Brain, Zap,
} from 'lucide-react'
import { useQuizStore, type Quiz, type Question } from '@/store/quizStore'
import { useDocumentStore } from '@/store/documentStore'
import { QuizQuestion } from '@/components/features/QuizQuestion'
import { cn, difficultyColor, scoreColor, formatDate } from '@/lib/utils'

type Screen = 'list' | 'generate' | 'quiz' | 'results'

interface GenerateForm {
  document_id: string
  num_questions: number
  difficulty: string
  mode: string
  question_types: string[]
  bloom_levels: string[]
  time_limit_minutes: number | ''
  is_adaptive: boolean
}

const QUESTION_TYPES = ['multiple_choice', 'true_false', 'fill_blank', 'short_answer', 'match', 'scenario']
const BLOOM_LEVELS = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create']

export default function QuizPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { quizzes, currentQuiz, lastResult, isLoading, fetchQuizzes, generateQuiz, loadQuiz, submitAttempt, deleteQuiz } = useQuizStore()
  const { documents, fetchDocuments } = useDocumentStore()

  const [screen, setScreen] = useState<Screen>('list')
  const [currentQIndex, setCurrentQIndex] = useState(0)
  const [answers, setAnswers] = useState<{ question_id: string; answer: string; time_taken_seconds: number }[]>([])
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now())
  const [showFeedback, setShowFeedback] = useState(false)
  const [timer, setTimer] = useState<number | null>(null)
  const [startTime, setStartTime] = useState<number>(Date.now())

  const [form, setForm] = useState<GenerateForm>({
    document_id: '',
    num_questions: 10,
    difficulty: 'medium',
    mode: 'practice',
    question_types: ['multiple_choice'],
    bloom_levels: [],
    time_limit_minutes: '',
    is_adaptive: false,
  })

  useEffect(() => {
    fetchQuizzes()
    fetchDocuments()
    const prefill = (location.state as { documentId?: string } | null)?.documentId
    if (prefill) setForm((f) => ({ ...f, document_id: prefill }))
  }, [])

  // Timer for exam mode
  useEffect(() => {
    if (screen !== 'quiz' || !currentQuiz?.time_limit_minutes) return
    setTimer(currentQuiz.time_limit_minutes * 60)
    const interval = setInterval(() => {
      setTimer((t) => {
        if (t === null || t <= 1) {
          clearInterval(interval)
          handleFinishQuiz()
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [screen, currentQuiz])

  const handleGenerate = async () => {
    const payload = {
      ...form,
      num_questions: Number(form.num_questions),
      time_limit_minutes: form.time_limit_minutes === '' ? null : Number(form.time_limit_minutes),
      bloom_levels: form.bloom_levels.length ? form.bloom_levels : undefined,
    }
    const quiz = await generateQuiz(payload)
    setCurrentQIndex(0)
    setAnswers([])
    setStartTime(Date.now())
    setScreen('quiz')
  }

  const handleAnswer = (answer: string) => {
    const timeTaken = Math.round((Date.now() - questionStartTime) / 1000)
    const qId = currentQuiz!.questions[currentQIndex].id
    setAnswers((prev) => [...prev.filter((a) => a.question_id !== qId), { question_id: qId, answer, time_taken_seconds: timeTaken }])

    if (currentQuiz?.mode === 'practice') {
      setShowFeedback(true)
    }
  }

  const handleNext = () => {
    setShowFeedback(false)
    setQuestionStartTime(Date.now())
    if (currentQIndex + 1 < (currentQuiz?.questions.length ?? 0)) {
      setCurrentQIndex(currentQIndex + 1)
    } else {
      handleFinishQuiz()
    }
  }

  const handleFinishQuiz = async () => {
    if (!currentQuiz) return
    const totalTime = Math.round((Date.now() - startTime) / 1000)
    await submitAttempt({
      quiz_id: currentQuiz.id,
      answers,
      time_taken_seconds: totalTime,
    })
    setScreen('results')
  }

  const readyDocs = documents.filter((d) => d.status === 'ready')
  const currentQuestion = currentQuiz?.questions[currentQIndex]
  const currentAnswer = answers.find((a) => a.question_id === currentQuestion?.id)?.answer

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">

        {/* ── LIST SCREEN ── */}
        {screen === 'list' && (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-zinc-100">My Quizzes</h1>
                <p className="text-zinc-400 mt-1">Generate and manage your AI-powered quizzes.</p>
              </div>
              <button onClick={() => setScreen('generate')} className="btn-primary">
                <Plus className="w-4 h-4" /> Generate Quiz
              </button>
            </div>

            {quizzes.length === 0 ? (
              <div className="card p-16 text-center">
                <Brain className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                <p className="text-zinc-400 mb-4">No quizzes yet. Upload a PDF and generate your first quiz!</p>
                <button onClick={() => setScreen('generate')} className="btn-primary">
                  <Plus className="w-4 h-4" /> Generate Quiz
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quizzes.map((quiz) => (
                  <QuizCard
                    key={quiz.id}
                    quiz={quiz}
                    onStart={async () => { await loadQuiz(quiz.id); setCurrentQIndex(0); setAnswers([]); setStartTime(Date.now()); setScreen('quiz') }}
                    onDelete={() => deleteQuiz(quiz.id)}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ── GENERATE SCREEN ── */}
        {screen === 'generate' && (
          <motion.div key="generate" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
            <div className="flex items-center gap-3">
              <button onClick={() => setScreen('list')} className="btn-secondary text-sm">← Back</button>
              <h1 className="text-2xl font-bold text-zinc-100">Generate Quiz</h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Document selection */}
              <div className="card p-6 space-y-4">
                <h2 className="font-semibold text-zinc-100">Select Document</h2>
                {readyDocs.length === 0 ? (
                  <p className="text-zinc-400 text-sm">No ready documents. <a href="/upload" className="text-brand-400">Upload one first →</a></p>
                ) : (
                  <div className="space-y-2">
                    {readyDocs.map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => setForm((f) => ({ ...f, document_id: doc.id }))}
                        className={cn(
                          'w-full text-left px-4 py-3 rounded-xl border text-sm transition-all',
                          form.document_id === doc.id
                            ? 'border-brand-500 bg-brand-500/10 text-brand-300'
                            : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-zinc-500',
                        )}
                      >
                        <p className="font-medium">{doc.title}</p>
                        <p className="text-xs text-zinc-500">{doc.page_count} pages · {doc.topics.slice(0, 2).join(', ')}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="card p-6 space-y-5">
                <h2 className="font-semibold text-zinc-100">Quiz Settings</h2>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">Questions</label>
                    <input
                      type="number"
                      min={3} max={30}
                      value={form.num_questions}
                      onChange={(e) => setForm((f) => ({ ...f, num_questions: parseInt(e.target.value) || 10 }))}
                      className="input-field py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">Difficulty</label>
                    <select value={form.difficulty} onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))} className="input-field py-2 text-sm">
                      {['easy', 'medium', 'hard', 'expert'].map((d) => (
                        <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Mode</label>
                  <select value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))} className="input-field py-2 text-sm">
                    {['practice', 'exam', 'flashcard', 'rapid_fire', 'revision'].map((m) => (
                      <option key={m} value={m}>{m.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-2">Question Types</label>
                  <div className="flex flex-wrap gap-2">
                    {QUESTION_TYPES.map((qt) => (
                      <button
                        key={qt}
                        onClick={() => setForm((f) => ({
                          ...f,
                          question_types: f.question_types.includes(qt)
                            ? f.question_types.filter((x) => x !== qt)
                            : [...f.question_types, qt],
                        }))}
                        className={cn(
                          'text-xs px-3 py-1.5 rounded-full border transition-all',
                          form.question_types.includes(qt)
                            ? 'border-brand-500 bg-brand-500/20 text-brand-300'
                            : 'border-zinc-700 text-zinc-400 hover:border-zinc-500',
                        )}
                      >
                        {qt.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-2">Bloom's Taxonomy (optional)</label>
                  <div className="flex flex-wrap gap-2">
                    {BLOOM_LEVELS.map((b) => (
                      <button
                        key={b}
                        onClick={() => setForm((f) => ({
                          ...f,
                          bloom_levels: f.bloom_levels.includes(b)
                            ? f.bloom_levels.filter((x) => x !== b)
                            : [...f.bloom_levels, b],
                        }))}
                        className={cn(
                          'text-xs px-3 py-1.5 rounded-full border transition-all',
                          form.bloom_levels.includes(b)
                            ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                            : 'border-zinc-700 text-zinc-400 hover:border-zinc-500',
                        )}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={!form.document_id || isLoading}
              className="btn-primary w-full py-4 text-base"
            >
              {isLoading ? 'Generating with AI...' : '✨ Generate Quiz with AI'}
            </button>
          </motion.div>
        )}

        {/* ── QUIZ SCREEN ── */}
        {screen === 'quiz' && currentQuiz && currentQuestion && (
          <motion.div key="quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
            {/* Progress bar */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-zinc-300">{currentQuiz.title}</p>
                <p className="text-sm text-zinc-400">
                  {currentQIndex + 1} / {currentQuiz.questions.length}
                </p>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-brand-500 rounded-full"
                  animate={{ width: `${((currentQIndex + 1) / currentQuiz.questions.length) * 100}%` }}
                />
              </div>
            </div>

            <QuizQuestion
              question={currentQuestion}
              questionNumber={currentQIndex + 1}
              totalQuestions={currentQuiz.questions.length}
              onAnswer={handleAnswer}
              showFeedback={showFeedback}
              userAnswer={currentAnswer}
              timeLeft={timer ?? undefined}
            />

            {/* Navigation */}
            <div className="flex justify-between">
              <button onClick={() => setScreen('list')} className="btn-secondary text-sm">
                ✕ Quit Quiz
              </button>
              <button
                onClick={handleNext}
                disabled={!currentAnswer && !showFeedback}
                className="btn-primary"
              >
                {currentQIndex + 1 < currentQuiz.questions.length ? 'Next Question' : 'Finish Quiz'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* ── RESULTS SCREEN ── */}
        {screen === 'results' && lastResult && (
          <motion.div key="results" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
            {/* Score header */}
            <div className="card p-8 text-center">
              <div className={cn(
                'text-6xl font-bold mb-2',
                scoreColor(lastResult.score),
              )}>
                {lastResult.score.toFixed(0)}%
              </div>
              <p className="text-zinc-400">
                {lastResult.correct_answers} out of {lastResult.total_questions} correct
              </p>
              <div className="flex items-center justify-center gap-2 mt-3">
                <Trophy className="w-4 h-4 text-yellow-400" />
                <span className="text-yellow-400 font-semibold">+{lastResult.xp_earned} XP earned</span>
              </div>

              {lastResult.weak_areas.length > 0 && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <p className="text-sm text-red-400">
                    Weak areas: {lastResult.weak_areas.join(', ')}
                  </p>
                </div>
              )}
            </div>

            {/* Per-question feedback */}
            <div>
              <h2 className="text-lg font-semibold text-zinc-100 mb-3">Question Review</h2>
              <div className="space-y-3">
                {lastResult.feedback.map((fb, i) => (
                  <div key={fb.question_id} className={cn(
                    'card p-4',
                    fb.is_correct ? 'border-green-500/20' : 'border-red-500/20',
                  )}>
                    <div className="flex items-start gap-3">
                      {fb.is_correct
                        ? <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
                        : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />}
                      <div>
                        <p className="text-sm font-medium text-zinc-100">Q{i + 1}: {fb.question_text}</p>
                        <p className="text-xs text-zinc-400 mt-1">Your answer: <span className={fb.is_correct ? 'text-green-400' : 'text-red-400'}>{fb.user_answer}</span></p>
                        {!fb.is_correct && (
                          <p className="text-xs text-zinc-400">Correct: <span className="text-green-400">{fb.correct_answer}</span></p>
                        )}
                        {fb.explanation && <p className="text-xs text-zinc-500 mt-1">{fb.explanation}</p>}
                        {(fb.source_page || fb.source_section) && (
                          <p className="text-xs text-zinc-600 mt-1">📄 Page {fb.source_page} · {fb.source_section}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setScreen('list')} className="btn-secondary flex-1">Back to Quizzes</button>
              <button onClick={() => navigate('/analytics')} className="btn-primary flex-1">
                <BarChart2 className="w-4 h-4" /> View Analytics
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  )
}

function QuizCard({ quiz, onStart, onDelete }: { quiz: Quiz; onStart: () => void; onDelete: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-5 hover:border-zinc-700 transition-colors"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="font-semibold text-zinc-100">{quiz.title}</p>
          <p className="text-xs text-zinc-500 mt-0.5">{formatDate(quiz.created_at)}</p>
        </div>
        <span className={cn('text-xs px-2 py-0.5 rounded-full', difficultyColor(quiz.difficulty))}>
          {quiz.difficulty}
        </span>
      </div>

      <div className="flex gap-3 text-xs text-zinc-400 mb-4">
        <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{quiz.question_count} questions</span>
        <span className="flex items-center gap-1"><Zap className="w-3 h-3" />{quiz.mode}</span>
        {quiz.time_limit_minutes && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{quiz.time_limit_minutes}m</span>}
      </div>

      <div className="flex gap-2">
        <button onClick={onStart} className="btn-primary text-sm flex-1">Start Quiz</button>
        <button onClick={onDelete} className="btn-secondary text-sm px-3 text-red-400 hover:text-red-300">✕</button>
      </div>
    </motion.div>
  )
}
