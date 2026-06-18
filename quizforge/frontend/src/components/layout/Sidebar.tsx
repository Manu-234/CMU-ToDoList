import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Upload, BookOpen, BarChart2,
  MessageSquare, Settings, LogOut, Zap, Trophy,
  FlameIcon,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/upload', label: 'Upload PDF', icon: Upload },
  { to: '/quizzes', label: 'My Quizzes', icon: BookOpen },
  { to: '/analytics', label: 'Analytics', icon: BarChart2 },
  { to: '/tutor', label: 'AI Tutor', icon: MessageSquare },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-zinc-950 border-r border-zinc-800 flex flex-col z-40">
      {/* Logo */}
      <div className="p-6 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-lg text-white">QuizForge AI</span>
        </div>
      </div>

      {/* User card */}
      {user && (
        <div className="p-4 border-b border-zinc-800">
          <div className="bg-zinc-900 rounded-xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-600/20 rounded-full flex items-center justify-center text-brand-400 font-bold">
              {user.username[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.username}</p>
              <p className="text-xs text-zinc-400">Level {user.level}</p>
            </div>
          </div>

          {/* XP + Streak */}
          <div className="mt-3 flex gap-2">
            <div className="flex-1 bg-zinc-900 rounded-lg px-3 py-2 flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-yellow-400" />
              <span className="text-xs text-zinc-300">{user.xp_points} XP</span>
            </div>
            <div className="flex-1 bg-zinc-900 rounded-lg px-3 py-2 flex items-center gap-2">
              <FlameIcon className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-xs text-zinc-300">{user.streak_days}d streak</span>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-brand-600/20 text-brand-400 border border-brand-600/30'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800',
              )
            }
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-4 border-t border-zinc-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </aside>
  )
}
