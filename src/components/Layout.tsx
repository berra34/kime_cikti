import type { ReactNode } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { Gift, LayoutGrid, LogOut, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function Layout({ children }: { children?: ReactNode }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex flex-col bg-pine-950 text-emerald-50">
      <header className="sticky top-0 z-30 border-b border-emerald-900/70 bg-pine-950/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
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
                  className="inline-flex items-center gap-1.5 text-sm text-emerald-100/90 hover:text-amber-300 px-2.5 py-1.5 rounded-lg transition"
                >
                  <LayoutGrid className="w-4 h-4 text-amber-400" />
                  <span>Gruplarım</span>
                </Link>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-pine-900 border border-emerald-800/80 text-emerald-100">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  {user.email.split('@')[0]}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-sm text-emerald-200/80 hover:text-red-300 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Çıkış</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="text-sm font-medium px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white transition"
              >
                Giriş Yap
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {children ?? <Outlet />}
      </main>

      <footer className="border-t border-emerald-900/60 py-5 text-center text-xs text-emerald-200/50">
        Kime Çıktı? • Yılbaşı Hediye Çekilişi ve Tahmin Oyunu
      </footer>
    </div>
  )
}