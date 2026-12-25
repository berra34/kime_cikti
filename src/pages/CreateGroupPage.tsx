import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Gift } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { createGroup } from '../lib/groupService'

export function CreateGroupPage() {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [budget, setBudget] = useState('')
  const [giftAt, setGiftAt] = useState('2026-12-31T20:00')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (authLoading) {
    return <div className="py-16 text-center text-emerald-200/70">Yükleniyor...</div>
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || name.trim().length > 80) {
      setError('Grup adı 1 ile 80 karakter arasında olmalıdır.')
      return
    }
    if (!displayName.trim() || displayName.trim().length > 50) {
      setError('Görünen adın 1 ile 50 karakter arasında olmalıdır.')
      return
    }

    let parsedBudget: number | null = null
    if (budget.trim() !== '') {
      const num = Number(budget)
      if (Number.isNaN(num) || num < 0) {
        setError('Bütçe 0 veya pozitif bir sayı olmalıdır.')
        return
      }
      parsedBudget = num
    }

    const dateObj = new Date(giftAt)
    if (!giftAt || Number.isNaN(dateObj.getTime())) {
      setError('Geçerli bir hediye günü ve saati seçin.')
      return
    }

    setSubmitting(true)
    try {
      const group = await createGroup({
        name,
        displayName,
        giftAt: dateObj.toISOString(),
        budget: parsedBudget,
      })
      navigate(`/groups/${group.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grup oluşturulamadı.')
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-emerald-200/75 hover:text-amber-300 transition">
        <ArrowLeft className="w-4 h-4" />
        Gruplarıma Dön
      </Link>

      <div className="rounded-3xl bg-pine-900/80 border border-emerald-800/70 p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
            <Gift className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Yeni Grup Kur</h1>
            <p className="text-xs text-emerald-200/70">Grubu oluşturduktan sonra davet linkini paylaşabilirsin.</p>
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
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Grup Adı *</label>
            <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: Bizim Ekip Yılbaşı 2026" className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
          </div>

          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Bu Gruptaki Görünen Adın *</label>
            <input type="text" required maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Örn: Buğra" className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Hediye Günü ve Saati *</label>
              <input type="datetime-local" required value={giftAt} onChange={(e) => setGiftAt(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white focus:outline-none focus:border-amber-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">Bütçe Limiti (TL, isteğe bağlı)</label>
              <input type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Örn: 500" className="w-full px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-semibold transition cursor-pointer mt-2">
            {submitting ? 'Oluşturuluyor...' : 'Grubu Oluştur'}
          </button>
        </form>
      </div>
    </div>
  )
}