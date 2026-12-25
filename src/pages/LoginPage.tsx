import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Gift, Lock, Mail } from 'lucide-react'
import { signInWithEmail, signUpWithEmail } from '../lib/authService'
import { isSupabaseConfigured } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from || '/dashboard'

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={from} replace />

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (!email.trim().includes('@')) {
      setError('Geçerli bir e-posta adresi girin.')
      return
    }
    if (password.length < 8) {
      setError('Şifre en az 8 karakter olmalıdır.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signup') {
        await signUpWithEmail(email, password)
      } else {
        await signInWithEmail(email, password)
      }
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş sırasında hata oluştu.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-md mx-auto py-6">
      <div className="rounded-3xl bg-pine-900/80 border border-emerald-800/70 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mb-3">
            <Gift className="w-6 h-6 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {mode === 'login' ? 'Hesabına Giriş Yap' : 'Yeni Hesap Oluştur'}
          </h1>
          <p className="text-sm text-emerald-200/70 mt-1">
            Grup içi görünen adını her gruba katılırken ayrıca belirleyebilirsin.
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-400/40 p-3 text-xs text-amber-200">
            Not: `.env` dosyasında Supabase URL/Key henüz tanımlı değil. Bilgiler eklendiğinde giriş aktif olacaktır.
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-pine-950 border border-emerald-900 mb-5">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null) }}
            className={`py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
              mode === 'login' ? 'bg-red-600 text-white' : 'text-emerald-200/70 hover:text-white'
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(null) }}
            className={`py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
              mode === 'signup' ? 'bg-red-600 text-white' : 'text-emerald-200/70 hover:text-white'
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-950/60 border border-red-500/40 p-3 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">
              E-posta
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-emerald-400/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-emerald-200/80 mb-1.5">
              Şifre (en az 8 karakter)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-emerald-400/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-semibold transition cursor-pointer"
          >
            {submitting
              ? 'İşleniyor...'
              : mode === 'login'
                ? 'Giriş Yap'
                : 'Hesap Oluştur'}
          </button>
        </form>
      </div>
    </div>
  )
}