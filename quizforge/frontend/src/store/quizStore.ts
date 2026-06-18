import { create } from 'zustand'
import { quizzesApi } from '@/lib/api'

export interface Question {
  id: string
  order_index: number
  question_type: string
  bloom_level?: string
  difficulty: string
  question_text: string
  options?: string[]
  correct_answer: string
  explanation?: string
  source_page?: number
  source_section?: string
  match_pairs?: { left: string; right: string }[]
}

export interface Quiz {
  id: string
  title: string
  description?: string
  difficulty: string
  mode: string
  question_count: number
  time_limit_minutes?: number
  topics_covered: string[]
  is_adaptive: boolean
  questions: Question[]
  created_at: string
}

export interface AttemptResult {
  attempt_id: string
  score: number
  total_questions: number
  correct_answers: number
  time_taken_seconds?: number
  feedback: {
    question_id: string
    question_text: string
    user_answer: string
    correct_answer: string
    is_correct: boolean
    explanation?: string
    source_page?: number
    source_section?: string
  }[]
  xp_earned: number
  performance_by_topic: Record<string, number>
  weak_areas: string[]
}

interface QuizState {
  quizzes: Quiz[]
  currentQuiz: Quiz | null
  lastResult: AttemptResult | null
  isLoading: boolean
  fetchQuizzes: () => Promise<void>
  generateQuiz: (data: object) => Promise<Quiz>
  loadQuiz: (id: string) => Promise<void>
  submitAttempt: (data: object) => Promise<AttemptResult>
  deleteQuiz: (id: string) => Promise<void>
}

export const useQuizStore = create<QuizState>((set) => ({
  quizzes: [],
  currentQuiz: null,
  lastResult: null,
  isLoading: false,

  fetchQuizzes: async () => {
    set({ isLoading: true })
    try {
      const res = await quizzesApi.list()
      set({ quizzes: res.data })
    } finally {
      set({ isLoading: false })
    }
  },

  generateQuiz: async (data) => {
    set({ isLoading: true })
    try {
      const res = await quizzesApi.generate(data)
      const quiz = res.data as Quiz
      set((state) => ({ quizzes: [quiz, ...state.quizzes], currentQuiz: quiz }))
      return quiz
    } finally {
      set({ isLoading: false })
    }
  },

  loadQuiz: async (id) => {
    const res = await quizzesApi.get(id)
    set({ currentQuiz: res.data })
  },

  submitAttempt: async (data) => {
    const res = await quizzesApi.submitAttempt(data)
    const result = res.data as AttemptResult
    set({ lastResult: result })
    return result
  },

  deleteQuiz: async (id) => {
    await quizzesApi.delete(id)
    set((state) => ({
      quizzes: state.quizzes.filter((q) => q.id !== id),
      currentQuiz: state.currentQuiz?.id === id ? null : state.currentQuiz,
    }))
  },
}))
