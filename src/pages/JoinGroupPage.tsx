import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Ticket } from 'lucide-react'
import { getCurrentUser, joinGroup } from '../lib/groupService'

export function JoinGroupPage() {
  const { code } = useParams<{ code?: string }>()
  const navigate = useNavigate()
  const [inviteInput, setInviteInput] = useState(code ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const user = getCurrentUser()
    if (!user) {
      const target = inviteInput.trim()
        ? `/join/${encodeURIComponent(inviteInput.trim())}`
        : '/join'
      navigate(`/login?redirect=${encodeURIComponent(target)}`)
      return
    }

    const result = joinGroup(inviteInput, user)
    if (result.error || !result.group) {
      setError(result.error || 'Gruba katılırken bir hata oluştu.')
      return
    }

    navigate(`/groups/${result.group.id}`)
  }

  return (
    <div className="max-w-md mx-auto space-y-6 py-4">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-emerald-200/80 hover:text-white transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Gruplarıma Dön
      </Link>

      <div className="rounded-3xl border border-emerald-800/70 bg-pine-900/80 p-6 sm:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto mb-3">
            <Ticket className="w-6 h-6 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Gruba Katıl</h1>
          <p className="text-sm text-emerald-100/70 mt-1">
            Arkadaşının paylaştığı 6 haneli davet kodunu veya linki yapıştır.
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-medium text-emerald-100 mb-1.5">
              Davet Kodu veya Linki
            </label>
            <input
              type="text"
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value)}
              placeholder="Örn: A7K9P2"
              className="w-full px-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white font-mono tracking-wider placeholder:font-sans placeholder:tracking-normal placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition shadow-lg shadow-red-950/40 cursor-pointer"
          >
            Gruba Katıl
          </button>
        </form>
      </div>
    </div>
  )
}