import { Link } from 'react-router-dom'
import { ArrowRight, Gift, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { getCurrentUser } from '../lib/groupService'

export function HomePage() {
  const user = getCurrentUser()

  return (
    <div className="space-y-16 py-6 sm:py-10">
      <section className="text-center max-w-3xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs sm:text-sm font-medium">
          <Sparkles className="w-4 h-4" />
          Yılbaşı Çekilişi Artık Çok Daha Eğlenceli
        </div>

        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight leading-tight">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-amber-300 to-red-400">
            Kime Çıktı?
          </span>
        </h1>

        <p className="text-emerald-100/80 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
          Arkadaş grubunu kur, davet linkini paylaş, istek ve istenmeyen hediye
          listeni ekle. Hediye günü geldiğinde kimin kime çıktığını tahmin et!
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to={user ? '/dashboard' : '/login'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-semibold shadow-lg shadow-red-950/50 transition"
          >
            {user ? 'Gruplarıma Git' : 'Hemen Başla'}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/join"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-pine-800/80 hover:bg-pine-800 border border-emerald-700/60 text-emerald-50 font-semibold transition"
          >
            Davet Koduyla Katıl
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-emerald-800/60 bg-pine-900/70 p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center">
            <Users className="w-5 h-5 text-red-400" />
          </div>
          <h2 className="text-lg font-bold text-white">1. Grubunu Kur</h2>
          <p className="text-sm text-emerald-100/75 leading-relaxed">
            Bütçe ve hediye gününü belirle, tek tıkla kopyalanan davet linkiyle
            tüm arkadaşlarını gruba topla.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-800/60 bg-pine-900/70 p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Gift className="w-5 h-5 text-amber-400" />
          </div>
          <h2 className="text-lg font-bold text-white">2. Listeni Hazırla</h2>
          <p className="text-sm text-emerald-100/75 leading-relaxed">
            Sevdiğin fikirleri istek listene, hiç istemediğin şeyleri ise
            istenmeyen hediyeler listene yaz.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-800/60 bg-pine-900/70 p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <h2 className="text-lg font-bold text-white">3. Tahmin Et & Eğlen</h2>
          <p className="text-sm text-emerald-100/75 leading-relaxed">
            Eşleşmeler gizli kalsın, büyük gün geldiğinde tahminlerini gönder ve
            gerçek sonuçları hep birlikte gör.
          </p>
        </div>
      </section>
    </div>
  )
}