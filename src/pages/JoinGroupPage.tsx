import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, KeyRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { joinGroup } from '../lib/groupService'

export function JoinGroupPage() {
  const { user, loading: authLoading } = useAuth()
  const { code } = useParams<{ code?: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  const [inviteCode, setInviteCode] = useState(code ?? '')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (authLoading) return <div className="py-16 text-center text-emerald-200/70">Yükleniyor...</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    if (!inviteCode.trim()) return setError('Lütfen davet kodunu girin.')
    if (!displayName.trim() || displayName.trim().length > 50) {
      return setError('Görünen adın 1 ile 50 karakter arasında olmalıdır.')
    }
    setSubmitting(true)
    try {
      const group = await joinGroup(inviteCode, displayName)
      navigate(`/groups/${group.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gruba katılınamadı.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-md mx-auto space-y-5">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-emerald-200/75 hover:text-amber-300 transition">
        <ArrowLeft className="w-4 h-4" />
        Gruplarıma Dön
      </Link>
      <div className="rounded-3xl bg-pine-900/80 border border-emerald-800/70 p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center">
            <KeyRound className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Gruba Katıl</h1>
            <p className="text-xs text-emerald-200/70">Davet kodunu ve bu gruptaki adını gir.</p>
          </div>
        </div>
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-950/60 border border-red-500/40 p-3 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Davet Kodu *</label>
            <input type="text" required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Davet kodunu yapıştır" className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white font-mono placeholder:font-sans placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
          </div>
          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Bu Gruptaki Görünen Adın *</label>
            <input type="text" required maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Örn: Buğra" className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
          </div>
          <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-semibold transition cursor-pointer">
            {submitting ? 'Katılınıyor...' : 'Gruba Katıl'}
          </button>
        </form>
      </div>
    </div>
  )
}