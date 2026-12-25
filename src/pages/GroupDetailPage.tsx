import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Crown,
  Gift,
  Plus,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews'
import { HintTemplates } from '../components/HintTemplates'
import {
  addWishlistItem,
  getCurrentUser,
  getGroupById,
  removeWishlistItem,
} from '../lib/groupService'
import type { Group } from '../types'

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [group, setGroup] = useState<Group | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [itemText, setItemText] = useState('')
  const [itemType, setItemType] = useState<'want' | 'avoid'>('want')
  const [formError, setFormError] = useState<string | null>(null)

  const currentUser = getCurrentUser()

  useEffect(() => {
    if (!currentUser) {
      navigate(`/login?redirect=/groups/${id ?? ''}`, { replace: true })
      return
    }
    if (id) {
      setGroup(getGroupById(id))
    }
    setLoading(false)
  }, [id, navigate])

  if (loading) {
    return <LoadingState message="Grup paneli yükleniyor..." />
  }

  if (!group || !currentUser) {
    return (
      <ErrorState
        title="Grup bulunamadı"
        message="Bu grup silinmiş olabilir veya erişim iznin bulunmuyor."
        onRetry={() => navigate('/dashboard')}
      />
    )
  }

  const inviteUrl = `${window.location.origin}/join/${group.inviteCode}`
  const me = group.participants.find((p) => p.id === currentUser.id)
  const wants = me?.wishlist.filter((i) => i.type === 'want') ?? []
  const avoids = me?.wishlist.filter((i) => i.type === 'avoid') ?? []

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (itemText.trim().length < 2) {
      setFormError('Lütfen en az 2 karakterlik bir ipucu yazın.')
      return
    }

    const updated = addWishlistItem(group.id, currentUser.id, itemType, itemText)
    if (updated) {
      setGroup(updated)
      setItemText('')
    }
  }

  const handleDeleteItem = (itemId: string) => {
    const updated = removeWishlistItem(group.id, currentUser.id, itemId)
    if (updated) {
      setGroup(updated)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-emerald-200/80 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Gruplarıma Dön
        </Link>

        <Link
          to={`/groups/${group.id}/game`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition shadow-md shadow-red-950/40"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          Tahmin Oyunu & Sonuçlar
        </Link>
      </div>

      <section className="rounded-3xl border border-emerald-800/70 bg-pine-900/80 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {group.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-emerald-100/80">
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-red-400" />
                Bütçe: {group.budget}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-400" />
                Hediye Günü: {group.eventDate}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" />
                {group.participants.length} Katılımcı
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="px-3.5 py-2 rounded-xl bg-pine-950 border border-emerald-800 text-xs font-mono text-amber-300 truncate max-w-xs">
              {inviteUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-pine-950 text-sm font-bold transition cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Kopyalandı!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Davet Linkini Kopyala
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-3xl border border-emerald-800/70 bg-pine-900/70 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              Katılımcılar
            </h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-pine-950 border border-emerald-800 text-emerald-200">
              {group.participants.length} kişi
            </span>
          </div>

          <ul className="space-y-3">
            {group.participants.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-pine-950/70 border border-emerald-800/50 p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white truncate">
                      {p.name}
                    </span>
                    {p.isOwner && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30">
                        <Crown className="w-3 h-3" />
                        Kurucu
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-emerald-200/60 truncate">
                    {p.email}
                  </p>
                </div>
                <span className="text-xs text-emerald-200/70 shrink-0">
                  {p.wishlist.length} ipucu
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-7 rounded-3xl border border-emerald-800/70 bg-pine-900/70 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-red-400" />
              İlgi Alanlarım ve İstenmeyenler
            </h2>
            <p className="text-xs text-emerald-100/70 mt-1">
              Doğrudan ürün siparişi vermek yerine ilgi alanlarını ve hoşlanmadığın tarzları yaz ki hediyenin sürprizi bozulmasın!
            </p>
          </div>

          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleAddItem} className="space-y-3" noValidate>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setItemType('want')}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                  itemType === 'want'
                    ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                    : 'bg-pine-950 border-emerald-800 text-emerald-200/60 hover:text-white'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                İlgi Alanlarım
              </button>
              <button
                type="button"
                onClick={() => setItemType('avoid')}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                  itemType === 'avoid'
                    ? 'bg-red-600/25 border-red-400 text-red-200'
                    : 'bg-pine-950 border-emerald-800 text-emerald-200/60 hover:text-white'
                }`}
              >
                <ThumbsDown className="w-4 h-4" />
                İstemediklerim
              </button>
            </div>

            <HintTemplates type={itemType} onSelect={(tpl) => { setItemText(tpl); document.getElementById("hint-input")?.focus() }} />
            <div className="flex gap-2">
              <input id="hint-input" type="text"
                value={itemText}
                onChange={(e) => setItemText(e.target.value)}
                placeholder={
                  itemType === 'want'
                    ? 'Örn: Kahve kültürü, bilim kurgu, kutu oyunları, kamp...'
                    : 'Örn: Kokulu ürünler, kıyafet, masaüstü süs eşyaları...'
                }
                className="flex-1 px-4 py-2.5 rounded-xl bg-pine-950 border border-emerald-800 text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Ekle
              </button>
            </div>
          </form>

          {wants.length === 0 && avoids.length === 0 ? (
            <EmptyState
              title="Henüz ipucu eklemedin"
              description="Yukarıdan ilgi alanlarını veya hoşlanmadığın hediye türlerini ekleyerek arkadaşlarına sürprizi bozmadan yol gösterebilirsin."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl bg-pine-950/70 border border-emerald-800/60 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                  <ThumbsUp className="w-4 h-4" />
                  İlgi Alanlarım ({wants.length})
                </h3>
                {wants.length === 0 ? (
                  <p className="text-xs text-emerald-200/50">Henüz eklenmedi.</p>
                ) : (
                  <ul className="space-y-2">
                    {wants.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm text-emerald-50 bg-pine-900/80 px-3 py-2 rounded-xl"
                      >
                        <span className="break-words">{item.text}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-emerald-200/50 hover:text-red-400 transition cursor-pointer shrink-0"
                          aria-label="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-pine-950/70 border border-red-900/50 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-red-300 flex items-center gap-1.5">
                  <ThumbsDown className="w-4 h-4" />
                  İstemediklerim ({avoids.length})
                </h3>
                {avoids.length === 0 ? (
                  <p className="text-xs text-emerald-200/50">Henüz eklenmedi.</p>
                ) : (
                  <ul className="space-y-2">
                    {avoids.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm text-red-100 bg-red-950/40 px-3 py-2 rounded-xl"
                      >
                        <span className="break-words">{item.text}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-red-200/50 hover:text-red-400 transition cursor-pointer shrink-0"
                          aria-label="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}