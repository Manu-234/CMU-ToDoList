import { useEffect, useState } from 'react'
import { analyticsApi } from '@/lib/api'
import { motion } from 'framer-motion'
import {
  BarChart2, Target, Clock, CheckCircle, TrendingUp,
  BookOpen, Calendar, Brain,
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { cn, formatDate, scoreColor } from '@/lib/utils'

export default function Analytics() {
  const [data, setData] = useState<any>(null)
  const [revQueue, setRevQueue] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    Promise.all([analyticsApi.dashboard(), analyticsApi.revisionQueue()])
      .then(([dash, rev]) => {
        setData(dash.data)
        setRevQueue(rev.data)
      })
      .finally(() => setIsLoading(false))
  }, [])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) return null

  const { overview, weekly_scores, history } = data

  const statCards = [
    { label: 'Total Quizzes', value: overview.total_attempts, icon: BookOpen, color: 'text-brand-400', bg: 'bg-brand-500/10' },
    { label: 'Average Score', value: `${overview.avg_score}%`, icon: TrendingUp, color: scoreColor(overview.avg_score), bg: 'bg-green-500/10' },
    { label: 'Accuracy', value: `${overview.accuracy}%`, icon: Target, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Study Time', value: `${overview.total_time_minutes}m`, icon: Clock, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-zinc-100">Learning Analytics</h1>
        <p className="text-zinc-400 mt-1">Track your progress and identify areas for improvement.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-5"
          >
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center mb-3', bg)}>
              <Icon className={cn('w-5 h-5', color)} />
            </div>
            <p className="text-2xl font-bold text-zinc-100">{value}</p>
            <p className="text-sm text-zinc-400 mt-0.5">{label}</p>
          </motion.div>
        ))}
      </div>

      {/* Score trend */}
      {weekly_scores.length > 1 && (
        <div className="card p-6">
          <h2 className="font-semibold text-zinc-100 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-400" />
            Score Trend (Last 7 Days)
          </h2>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={weekly_scores}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="date" stroke="#71717a" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} stroke="#71717a" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', borderRadius: '8px' }}
                labelStyle={{ color: '#e4e4e7' }}
                itemStyle={{ color: '#a78bfa' }}
              />
              <Line type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Quiz history */}
      {history.length > 0 && (
        <div className="card p-6">
          <h2 className="font-semibold text-zinc-100 mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-brand-400" />
            Quiz History
          </h2>
          <div className="space-y-3">
            {history.map((item: any) => (
              <div key={item.attempt_id} className="flex items-center justify-between py-3 border-b border-zinc-800 last:border-0">
                <div>
                  <p className="text-sm font-medium text-zinc-100">{item.quiz_title}</p>
                  <p className="text-xs text-zinc-500">{formatDate(item.date)} · {item.difficulty}</p>
                </div>
                <div className="text-right">
                  <p className={cn('text-base font-bold', scoreColor(item.score))}>
                    {item.score.toFixed(0)}%
                  </p>
                  <p className="text-xs text-zinc-500">{item.correct}/{item.total}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Revision queue */}
      {revQueue.length > 0 && (
        <div className="card p-6">
          <h2 className="font-semibold text-zinc-100 mb-4 flex items-center gap-2">
            <Brain className="w-4 h-4 text-yellow-400" />
            Due for Revision ({revQueue.length} questions)
          </h2>
          <div className="space-y-3">
            {revQueue.map((item) => (
              <div key={item.schedule_id} className="bg-zinc-800 rounded-xl p-4">
                <p className="text-sm text-zinc-200">{item.question_text}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-red-400">{item.times_incorrect} incorrect answers</span>
                  <span className="text-xs text-zinc-500">Due: {formatDate(item.due_date)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {overview.total_attempts === 0 && (
        <div className="card p-16 text-center">
          <BarChart2 className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
          <p className="text-zinc-400">No quiz attempts yet. Take a quiz to see your analytics!</p>
        </div>
      )}
    </div>
  )
}
