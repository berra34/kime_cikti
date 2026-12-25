import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { createGroup, getCurrentUser } from '../lib/groupService'

export function CreateGroupPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [budget, setBudget] = useState('')
  const [eventDate, setEventDate] = useState('2026-12-31')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const user = getCurrentUser()
    if (!user) {
      navigate('/login?redirect=/groups/new')
      return
    }

    if (name.trim().length < 3) {
      setError('Grup adı en az 3 karakter olmalıdır.')
      return
    }

    if (!budget.trim()) {
      setError('Lütfen bir hediye bütçesi belirleyin (örn: 500 TL).')
      return
    }

    if (!eventDate) {
      setError('Lütfen hediyeleşme tarihini seçin.')
      return
    }

    const group = createGroup({ name, budget, eventDate }, user)
    navigate(`/groups/${group.id}`)
  }

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm text-emerald-200/80 hover:text-white transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Gruplarıma Dön
      </Link>

      <div className="rounded-3xl border border-emerald-800/70 bg-pine-900/80 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Yeni Grup Oluştur</h1>
            <p className="text-sm text-emerald-100/70">
              Çekiliş kurallarını belirle ve davet linkini al.
            </p>
          </div>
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
              Grup Adı *
            </label>
            <div className="relative">
              <Users className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Bilgisayar Mühendisliği Yılbaşı 2027"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-emerald-100 mb-1.5">
              Hediye Bütçesi *
            </label>
            <div className="relative">
              <Wallet className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Örn: 300 - 500 TL"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-emerald-100 mb-1.5">
              Hediye Günü Tarihi *
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition shadow-lg shadow-red-950/40 cursor-pointer"
          >
            Grubu Oluştur
          </button>
        </form>
      </div>
    </div>
  )
}