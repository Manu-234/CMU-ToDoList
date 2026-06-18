import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BookOpen, Upload, BarChart2, MessageSquare, Trophy,
  FlameIcon, Target, Clock, TrendingUp, Plus, ChevronRight,
} from 'lucide-react'
import { analyticsApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { cn, formatDate, scoreColor } from '@/lib/utils'

interface DashboardData {
  user: { username: string; xp_points: number; level: number; streak_days: number }
  overview: {
    total_attempts: number
    avg_score: number
    total_time_minutes: number
    total_correct: number
    total_questions_answered: number
    accuracy: number
    due_for_revision: number
  }
  history: {
    attempt_id: string
    quiz_title: string
    score: number
    correct: number
    total: number
    date: string
    difficulty: string
  }[]
  achievements: { name: string; description: string; icon: string; earned_at: string }[]
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const { user, fetchMe } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    fetchMe()
    analyticsApi.dashboard().then((res) => setData(res.data)).finally(() => setIsLoading(false))
  }, [])

  const stats = data
    ? [
        { label: 'Quizzes Taken', value: data.overview.total_attempts, icon: BookOpen, color: 'text-brand-400' },
        { label: 'Avg Score', value: `${data.overview.avg_score}%`, icon: TrendingUp, color: scoreColor(data.overview.avg_score) },
        { label: 'Study Time', value: `${data.overview.total_time_minutes}m`, icon: Clock, color: 'text-blue-400' },
        { label: 'Accuracy', value: `${data.overview.accuracy}%`, icon: Target, color: 'text-green-400' },
      ]
    : []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-100">
            Welcome back, <span className="gradient-text">{user?.username}</span> 👋
          </h1>
          <p className="text-zinc-400 mt-1">Here's your learning progress at a glance.</p>
        </div>
        <button
          onClick={() => navigate('/upload')}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Upload PDF
        </button>
      </div>

      {/* XP / Streak / Level */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-yellow-500/10 rounded-xl flex items-center justify-center">
            <Trophy className="w-6 h-6 text-yellow-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-zinc-100">{user?.xp_points ?? 0}</p>
            <p className="text-sm text-zinc-400">Total XP</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-orange-500/10 rounded-xl flex items-center justify-center">
            <FlameIcon className="w-6 h-6 text-orange-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-zinc-100">{user?.streak_days ?? 0}</p>
            <p className="text-sm text-zinc-400">Day Streak</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-brand-500/10 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-brand-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-zinc-100">Level {user?.level ?? 1}</p>
            <p className="text-sm text-zinc-400">Current Level</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-5">
            <Icon className={cn('w-5 h-5 mb-3', color)} />
            <p className="text-2xl font-bold text-zinc-100">{value}</p>
            <p className="text-sm text-zinc-400">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-lg font-semibold text-zinc-100 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Upload PDF', icon: Upload, to: '/upload', color: 'bg-brand-500/10 text-brand-400' },
            { label: 'My Quizzes', icon: BookOpen, to: '/quizzes', color: 'bg-blue-500/10 text-blue-400' },
            { label: 'Analytics', icon: BarChart2, to: '/analytics', color: 'bg-green-500/10 text-green-400' },
            { label: 'AI Tutor', icon: MessageSquare, to: '/tutor', color: 'bg-purple-500/10 text-purple-400' },
          ].map(({ label, icon: Icon, to, color }) => (
            <button
              key={label}
              onClick={() => navigate(to)}
              className="card p-5 hover:border-zinc-700 transition-colors text-left group"
            >
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center mb-3', color)}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-200">{label}</p>
                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition-colors" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Due for revision */}
      {data && data.overview.due_for_revision > 0 && (
        <div className="card p-5 border-yellow-500/30 bg-yellow-500/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
                <Clock className="w-5 h-5 text-yellow-400" />
              </div>
              <div>
                <p className="font-semibold text-zinc-100">
                  {data.overview.due_for_revision} questions due for revision
                </p>
                <p className="text-sm text-zinc-400">Spaced repetition — review now for best retention</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/analytics')}
              className="btn-secondary text-sm"
            >
              Review Now
            </button>
          </div>
        </div>
      )}

      {/* Recent history */}
      {data && data.history.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 mb-4">Recent Activity</h2>
          <div className="card overflow-hidden">
            {data.history.slice(0, 5).map((item, i) => (
              <div
                key={item.attempt_id}
                className={cn(
                  'flex items-center justify-between p-4',
                  i < 4 && 'border-b border-zinc-800',
                )}
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">{item.quiz_title}</p>
                  <p className="text-xs text-zinc-500">{formatDate(item.date)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn('text-sm font-bold', scoreColor(item.score))}>
                    {item.score.toFixed(0)}%
                  </span>
                  <span className="text-xs text-zinc-500">
                    {item.correct}/{item.total}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Achievements */}
      {data && data.achievements.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 mb-4">Achievements</h2>
          <div className="flex flex-wrap gap-3">
            {data.achievements.map((a) => (
              <div key={a.name} className="card px-4 py-3 flex items-center gap-3">
                <span className="text-2xl">{a.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-zinc-100">{a.name}</p>
                  <p className="text-xs text-zinc-400">{a.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
