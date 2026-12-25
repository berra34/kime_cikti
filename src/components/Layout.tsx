import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Gift, LayoutGrid, LogOut, Sparkles } from 'lucide-react'
import { getCurrentUser } from '../lib/groupService'

interface LayoutProps {
  children: ReactNode
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const user = getCurrentUser()

  const handleLogout = () => {
    localStorage.removeItem('kc_user')
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-pine-950 via-pine-900 to-pine-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-emerald-800/50 bg-pine-950/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-900/40 group-hover:scale-105 transition">
              <Gift className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-white">
              Kime <span className="text-amber-400">Çıktı?</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-emerald-100 hover:bg-pine-800 transition"
                >
                  <LayoutGrid className="w-4 h-4 text-amber-400" />
                  <span>Gruplarım</span>
                </Link>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-sm text-emerald-100/80 bg-pine-800/70 px-3 py-1.5 rounded-full border border-emerald-700/50">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-emerald-100/80 hover:text-white hover:bg-pine-800 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Çıkış</span>
                </button>
              </>
            ) : (
              location.pathname !== '/login' && (
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition shadow-md shadow-red-950/50"
                >
                  Giriş Yap
                </Link>
              )
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {children}
      </main>

      <footer className="border-t border-emerald-900/60 py-5 text-center text-xs text-emerald-200/50">
        Kime Çıktı? • Yılbaşı Hediye Çekilişi ve Tahmin Oyunu
      </footer>
    </div>
  )
}