import { Link } from 'react-router-dom'
import { Gift, KeyRound, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function HomePage() {
  const { user } = useAuth()

  return (
    <div className="space-y-12 py-4">
      <section className="rounded-3xl bg-gradient-to-br from-pine-900 via-pine-900/90 to-red-950/50 border border-emerald-800/70 p-8 sm:p-12 text-center space-y-6 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5" />
          Yılbaşı Hediye Çekilişi & Tahmin Oyunu
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          Kime Hediye Alacağın <span className="text-amber-400">Gizli Kalsın!</span>
        </h1>
        <p className="max-w-2xl mx-auto text-sm sm:text-base text-emerald-100/80">
          Arkadaş grubunu kur, davet kodunu paylaş, sürprizi bozmadan ilgi alanlarını ekle ve yılbaşı gecesi kimin kime çıktığını tahmin et.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to={user ? '/groups/new' : '/login'}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition"
          >
            <Gift className="w-4 h-4" />
            {user ? 'Yeni Grup Kur' : 'Hemen Başla'}
          </Link>
          <Link
            to={user ? '/join' : '/login'}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-pine-950 hover:bg-pine-800 border border-emerald-800 text-emerald-100 font-medium transition"
          >
            <KeyRound className="w-4 h-4 text-amber-400" />
            Davet Koduyla Katıl
          </Link>
        </div>
      </section>

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-pine-900/70 border border-emerald-800/70 p-5 space-y-2">
          <Users className="w-6 h-6 text-amber-400" />
          <h2 className="font-semibold text-white">Kolay Grup Kurulumu</h2>
          <p className="text-xs text-emerald-200/75">Bütçe ve hediye tarihini belirle, tek tıkla davet linkini gruba at.</p>
        </div>
        <div className="rounded-2xl bg-pine-900/70 border border-emerald-800/70 p-5 space-y-2">
          <Gift className="w-6 h-6 text-red-400" />
          <h2 className="font-semibold text-white">Sürpriz Dostu İpuçları</h2>
          <p className="text-xs text-emerald-200/75">Ürün adı vermeden ilgi alanlarını ve istemediğin hediye türlerini paylaş.</p>
        </div>
        <div className="rounded-2xl bg-pine-900/70 border border-emerald-800/70 p-5 space-y-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h2 className="font-semibold text-white">Tam Gizlilik</h2>
          <p className="text-xs text-emerald-200/75">Eşleşmeler veritabanında güvenle saklanır; herkes sadece kendi sonucunu görür.</p>
        </div>
      </section>
    </div>
  )
}