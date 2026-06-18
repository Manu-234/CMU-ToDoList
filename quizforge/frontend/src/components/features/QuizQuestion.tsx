import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, XCircle, BookOpen, Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Question } from '@/store/quizStore'

interface QuizQuestionProps {
  question: Question
  questionNumber: number
  totalQuestions: number
  onAnswer: (answer: string) => void
  showFeedback?: boolean
  userAnswer?: string
  timeLeft?: number
}

export function QuizQuestion({
  question,
  questionNumber,
  totalQuestions,
  onAnswer,
  showFeedback = false,
  userAnswer,
  timeLeft,
}: QuizQuestionProps) {
  const [selected, setSelected] = useState<string | null>(userAnswer ?? null)
  const [fillInput, setFillInput] = useState('')
  const [shortInput, setShortInput] = useState('')

  const isCorrect = selected === question.correct_answer

  const handleSelect = (option: string) => {
    if (showFeedback) return
    setSelected(option)
    onAnswer(option)
  }

  const handleTextSubmit = (value: string) => {
    setSelected(value)
    onAnswer(value)
  }

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-zinc-400">
            Question {questionNumber} of {totalQuestions}
          </span>
          <span className={cn(
            'text-xs px-2 py-0.5 rounded-full',
            question.difficulty === 'easy' ? 'bg-green-500/20 text-green-400' :
            question.difficulty === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
            question.difficulty === 'hard' ? 'bg-orange-500/20 text-orange-400' :
            'bg-red-500/20 text-red-400'
          )}>
            {question.difficulty}
          </span>
          {question.bloom_level && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-brand-500/20 text-brand-400">
              {question.bloom_level}
            </span>
          )}
        </div>

        {timeLeft !== undefined && (
          <div className={cn(
            'text-sm font-mono font-bold px-3 py-1 rounded-lg',
            timeLeft <= 10 ? 'text-red-400 bg-red-500/20' : 'text-zinc-300 bg-zinc-800',
          )}>
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
          </div>
        )}
      </div>

      {/* Question text */}
      <p className="text-lg font-medium text-zinc-100 leading-relaxed">
        {question.question_text}
      </p>

      {/* Multiple choice / True-False / Scenario */}
      {(question.question_type === 'multiple_choice' ||
        question.question_type === 'true_false' ||
        question.question_type === 'scenario') &&
        question.options && (
          <div className="space-y-3">
            {question.options.map((option, i) => {
              const isSelected = selected === option
              const isRight = showFeedback && option === question.correct_answer
              const isWrong = showFeedback && isSelected && !isCorrect

              return (
                <button
                  key={i}
                  onClick={() => handleSelect(option)}
                  disabled={showFeedback}
                  className={cn(
                    'w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-all duration-200',
                    !showFeedback && !isSelected && 'border-zinc-700 bg-zinc-800 hover:border-zinc-500 hover:bg-zinc-750 text-zinc-200',
                    !showFeedback && isSelected && 'border-brand-500 bg-brand-500/10 text-brand-300',
                    showFeedback && isRight && 'border-green-500 bg-green-500/10 text-green-300',
                    showFeedback && isWrong && 'border-red-500 bg-red-500/10 text-red-300',
                    showFeedback && !isRight && !isWrong && 'border-zinc-800 bg-zinc-900 text-zinc-500',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs flex-shrink-0">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {option}
                    {showFeedback && isRight && <CheckCircle className="w-4 h-4 ml-auto text-green-400" />}
                    {showFeedback && isWrong && <XCircle className="w-4 h-4 ml-auto text-red-400" />}
                  </div>
                </button>
              )
            })}
          </div>
        )}

      {/* Fill in the blank */}
      {question.question_type === 'fill_blank' && (
        <div className="space-y-3">
          <input
            type="text"
            value={fillInput}
            onChange={(e) => setFillInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fillInput.trim() && handleTextSubmit(fillInput.trim())}
            disabled={showFeedback}
            placeholder="Type your answer..."
            className="input-field"
          />
          {!showFeedback && (
            <button
              onClick={() => fillInput.trim() && handleTextSubmit(fillInput.trim())}
              className="btn-primary"
            >
              Submit Answer
            </button>
          )}
        </div>
      )}

      {/* Short answer */}
      {question.question_type === 'short_answer' && (
        <div className="space-y-3">
          <textarea
            value={shortInput}
            onChange={(e) => setShortInput(e.target.value)}
            disabled={showFeedback}
            placeholder="Type your answer..."
            rows={3}
            className="input-field resize-none"
          />
          {!showFeedback && (
            <button
              onClick={() => shortInput.trim() && handleTextSubmit(shortInput.trim())}
              className="btn-primary"
            >
              Submit Answer
            </button>
          )}
        </div>
      )}

      {/* Match the following */}
      {question.question_type === 'match' && question.match_pairs && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            {question.match_pairs.map((pair, i) => (
              <div key={i} className="px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-zinc-200">
                {pair.left}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {question.match_pairs.map((pair, i) => (
              <div key={i} className="px-4 py-3 bg-brand-500/10 border border-brand-500/30 rounded-xl text-sm text-brand-300">
                {pair.right}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Feedback section */}
      <AnimatePresence>
        {showFeedback && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="space-y-3 pt-4 border-t border-zinc-800"
          >
            {/* Correct/incorrect banner */}
            <div className={cn(
              'flex items-center gap-2 px-4 py-3 rounded-xl',
              isCorrect ? 'bg-green-500/10 border border-green-500/30' : 'bg-red-500/10 border border-red-500/30',
            )}>
              {isCorrect ? (
                <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              )}
              <span className={cn('font-medium text-sm', isCorrect ? 'text-green-300' : 'text-red-300')}>
                {isCorrect ? 'Correct!' : `Incorrect — correct answer: ${question.correct_answer}`}
              </span>
            </div>

            {/* Explanation */}
            {question.explanation && (
              <div className="flex gap-3 px-4 py-3 bg-zinc-800/50 rounded-xl">
                <Lightbulb className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-zinc-300 leading-relaxed">{question.explanation}</p>
              </div>
            )}

            {/* Citation */}
            {(question.source_page || question.source_section) && (
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  Source:{' '}
                  {question.source_page && `Page ${question.source_page}`}
                  {question.source_section && ` · ${question.source_section}`}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
