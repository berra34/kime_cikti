import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, Gift, Lock, Mail, User } from 'lucide-react'
import type { UserProfile } from '../types'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [isRegister, setIsRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (isRegister && name.trim().length < 2) {
      setError('Lütfen en az 2 karakterlik bir ad soyad girin.')
      return
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Lütfen geçerli bir e-posta adresi girin.')
      return
    }

    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalıdır.')
      return
    }

    const profile: UserProfile = {
      id: email.trim().toLowerCase(),
      name: isRegister ? name.trim() : email.split('@')[0],
      email: email.trim().toLowerCase(),
    }

    localStorage.setItem('kc_user', JSON.stringify(profile))
    const redirect = searchParams.get('redirect') || '/dashboard'
    navigate(redirect, { replace: true })
  }

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="rounded-3xl border border-emerald-800/70 bg-pine-900/80 p-6 sm:p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto mb-3">
            <Gift className="w-6 h-6 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {isRegister ? 'Hesap Oluştur' : 'Tekrar Hoş Geldin'}
          </h1>
          <p className="text-sm text-emerald-100/70 mt-1">
            {isRegister
              ? 'Yılbaşı çekilişine katılmak için bilgilerini gir.'
              : 'Gruplarını görmek için hesabına giriş yap.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isRegister && (
            <div>
              <label className="block text-sm font-medium text-emerald-100 mb-1.5">
                Ad Soyad
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: Buğra İlgü"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-emerald-100 mb-1.5">
              E-posta
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-emerald-100 mb-1.5">
              Şifre
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-emerald-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition shadow-lg shadow-red-950/40 cursor-pointer"
          >
            {isRegister ? 'Kayıt Ol' : 'Giriş Yap'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-emerald-100/70">
          {isRegister ? 'Zaten hesabın var mı?' : 'Henüz hesabın yok mu?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister)
              setError(null)
            }}
            className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
          >
            {isRegister ? 'Giriş Yap' : 'Kayıt Ol'}
          </button>
        </div>
      </div>
    </div>
  )
}