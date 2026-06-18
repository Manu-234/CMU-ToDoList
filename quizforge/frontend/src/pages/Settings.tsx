import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Bell, Shield, Palette, LogOut, Save } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/lib/api'

export default function Settings() {
  const { user, fetchMe, logout } = useAuthStore()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    setError('')
    try {
      await authApi.update({ full_name: fullName })
      await fetchMe()
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setError('Failed to save. Please try again.')
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold text-zinc-100">Settings</h1>
        <p className="text-zinc-400 mt-1">Manage your account and preferences.</p>
      </div>

      {/* Profile */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-zinc-100 flex items-center gap-2">
          <User className="w-4 h-4 text-brand-400" /> Profile
        </h2>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field"
              placeholder="Your name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Username</label>
            <input
              type="text"
              value={user?.username ?? ''}
              disabled
              className="input-field opacity-50 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Email</label>
            <input
              type="email"
              value={user?.email ?? ''}
              disabled
              className="input-field opacity-50 cursor-not-allowed"
            />
          </div>
        </div>

        <button onClick={handleSave} className="btn-primary">
          <Save className="w-4 h-4" />
          {saved ? 'Saved!' : 'Save Changes'}
        </button>
      </div>

      {/* Stats */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-zinc-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-brand-400" /> Account Stats
        </h2>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-zinc-800 rounded-xl p-4">
            <p className="text-2xl font-bold text-zinc-100">{user?.xp_points ?? 0}</p>
            <p className="text-xs text-zinc-400">Total XP</p>
          </div>
          <div className="bg-zinc-800 rounded-xl p-4">
            <p className="text-2xl font-bold text-zinc-100">Level {user?.level ?? 1}</p>
            <p className="text-xs text-zinc-400">Current Level</p>
          </div>
          <div className="bg-zinc-800 rounded-xl p-4">
            <p className="text-2xl font-bold text-zinc-100">{user?.streak_days ?? 0}</p>
            <p className="text-xs text-zinc-400">Day Streak</p>
          </div>
        </div>
      </div>

      {/* Sign out */}
      <div className="card p-6">
        <h2 className="font-semibold text-zinc-100 mb-4 flex items-center gap-2">
          <LogOut className="w-4 h-4 text-red-400" /> Account Actions
        </h2>
        <button
          onClick={handleLogout}
          className="px-4 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors text-sm font-medium"
        >
          Sign Out
        </button>
      </div>
    </div>
  )
}
