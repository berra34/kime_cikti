import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Calendar, Check, Copy, Crown, Gift, Plus, Trash2, Users, Wallet } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { addWishlistItem, getGroupById, getGroupMembers, getMyWishlist, removeWishlistItem } from '../lib/groupService'
import { supabase } from '../lib/supabase'
import { HintTemplates } from '../components/HintTemplates'
import { DrawPanel } from '../components/DrawPanel'
import { GiftProgressPanel } from '../components/GiftProgressPanel'
import { AnonymousQAPanel } from '../components/AnonymousQAPanel'
import { GuessingPanel } from '../components/GuessingPanel'
import type { Group, GroupMember, GroupStatus, WishlistItem, WishlistKind } from '../types'

const STATUS_LABELS: Record<GroupStatus, string> = {
  lobby: 'Lobi · Katılımcılar Bekleniyor',
  drawn: 'Çekiliş Yapıldı · Hediye Hazırlığı',
  guessing: 'Tahmin Aşaması Açık',
  revealed: 'Sonuçlar Açıklandı',
}

export function GroupDetailPage() {
  const { user, loading: authLoading } = useAuth()
  const { id } = useParams<{ id: string }>()
  const location = useLocation()

  if (authLoading) return <div className="py-16 text-center text-emerald-200/70">Yükleniyor...</div>
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!id) return <div className="py-16 text-center text-red-300">Grup bulunamadı.</div>

  return <GroupDetailContent key={`${user.id}-${id}`} id={id} currentUserId={user.id} />
}

function GroupDetailContent({ id, currentUserId }: { id: string; currentUserId: string }) {
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const [wishlist, setWishlist] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const [itemType, setItemType] = useState<WishlistKind>('wanted')
  const [itemText, setItemText] = useState('')
  const [savingItem, setSavingItem] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([getGroupById(id), getGroupMembers(id), getMyWishlist(id)])
      .then(([g, m, w]) => {
        if (!active) return
        setGroup(g)
        setError(null)
        setMembers(m)
        setWishlist(w)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Grup bilgileri yüklenemedi.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id])

  const groupStatus = group?.status

  useEffect(() => {
    if (!groupStatus || groupStatus === 'revealed') return
    let active = true

    const syncGroup = async () => {
      try {
        const [latestGroup, latestMembers] = await Promise.all([
          getGroupById(id),
          getGroupMembers(id),
        ])
        if (!active) return
        if (latestGroup) {
          setGroup((prev) => {
            if (!prev) return latestGroup
            if (
              prev.status === latestGroup.status &&
              prev.gift_at === latestGroup.gift_at &&
              prev.name === latestGroup.name
            ) {
              return prev
            }
            return latestGroup
          })
        }
        setMembers((prev) => {
          if (
            prev.length === latestMembers.length &&
            prev.every((m, idx) => m.user_id === latestMembers[idx]?.user_id)
          ) {
            return prev
          }
          return latestMembers
        })
      } catch {
        // Arka plan senkronizasyon hatası ekranı etkilemesin
      }
    }

    const channel = supabase
      .channel(`group-sync-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'groups', filter: `id=eq.${id}` },
        () => {
          void syncGroup()
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${id}` },
        () => {
          void syncGroup()
        }
      )
      .subscribe()

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncGroup()
      }
    }, 4000)

    const handleFocus = () => {
      void syncGroup()
    }
    window.addEventListener('focus', handleFocus)

    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
      void supabase.removeChannel(channel)
    }
  }, [id, groupStatus])

  if (loading) return <div className="py-16 text-center text-emerald-200/70">Grup yükleniyor...</div>
  if (!group) return <div className="py-16 text-center text-red-300">{error || 'Grup bulunamadı.'}</div>

  const isOwner = group.owner_id === currentUserId
  const inviteUrl = `${window.location.origin}/join/${group.invite_code}`

  const handleStatusChange = (nextStatus: GroupStatus) => {
    setGroup((prev) => (prev ? { ...prev, status: nextStatus } : prev))
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleAddItem = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!itemText.trim()) return
    setSavingItem(true)
    setError(null)
    try {
      const added = await addWishlistItem(id, itemType, itemText)
      setWishlist((prev) => [...prev, added])
      setItemText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İpucu eklenemedi.')
    } finally {
      setSavingItem(false)
    }
  }

  const handleRemoveItem = async (itemId: string) => {
    setError(null)
    try {
      await removeWishlistItem(itemId)
      setWishlist((prev) => prev.filter((x) => x.id !== itemId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İpucu silinemedi.')
    }
  }

  const wanted = wishlist.filter((x) => x.kind === 'wanted')
  const unwanted = wishlist.filter((x) => x.kind === 'unwanted')

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-emerald-200/75 hover:text-amber-300 transition">
        <ArrowLeft className="w-4 h-4" />
        Gruplarıma Dön
      </Link>

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-950/60 border border-red-500/40 p-3 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-3xl bg-pine-900/80 border border-emerald-800/70 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">{group.name}</h1>
            <span className="rounded-full border border-amber-300/35 bg-amber-500/15 px-3 py-0.5 text-xs font-semibold text-amber-200">
              {STATUS_LABELS[group.status]}
            </span>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-emerald-200/80">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              {new Date(group.gift_at).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })}
            </span>
            {group.budget !== null && (
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Bütçe: {group.budget} TL
              </span>
            )}
          </div>
        </div>

        <button type="button" onClick={handleCopy} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-pine-950 hover:bg-pine-800 border border-emerald-800 text-sm text-emerald-100 transition cursor-pointer">
          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-amber-400" />}
          {copied ? 'Davet Linki Kopyalandı!' : `Davet Kodunu Kopyala (${group.invite_code})`}
        </button>
      </div>

      {/* Çekiliş ve Tahmin Oyunu */}
      <div className="grid lg:grid-cols-2 gap-6 items-start justify-items-center">
        <DrawPanel
          groupId={group.id}
          status={group.status}
          isOwner={isOwner}
          onStatusChange={handleStatusChange}
        />
        {group.status !== 'lobby' && (
          <GuessingPanel
            groupId={group.id}
            currentUserId={currentUserId}
            status={group.status}
            isOwner={isOwner}
            giftAt={group.gift_at}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>

      {/* Hediye İlerleme ve Anonim Soru-Cevap (Çekilişten sonra aktif) */}
      {group.status !== 'lobby' && (
        <div className="grid lg:grid-cols-2 gap-6 items-start justify-items-center">
          <GiftProgressPanel groupId={group.id} />
          <AnonymousQAPanel groupId={group.id} />
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-3xl bg-pine-900/70 border border-emerald-800/70 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              Katılımcılar
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-pine-950 border border-emerald-800 text-emerald-200">{members.length} kişi</span>
          </div>
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.user_id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-pine-950/70 border border-emerald-900/80 text-sm">
                <span className="text-emerald-50">{m.display_name}</span>
                {m.user_id === group.owner_id && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                    <Crown className="w-3.5 h-3.5" /> Kurucu
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-2 rounded-3xl bg-pine-900/70 border border-emerald-800/70 p-5 space-y-5">
          <div>
            <h2 className="font-semibold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-red-400" />
              Kendi Hediye İpuçların
            </h2>
            <p className="text-xs text-emerald-200/70 mt-1">
              Sürprizi bozmadan ilgi alanlarını veya istemediğin türleri yaz; seni çeken kişi bunları görecek.
            </p>
          </div>

          <form onSubmit={handleAddItem} className="space-y-3">
            <div className="flex gap-2">
              <button type="button" onClick={() => setItemType('wanted')} className={`flex-1 py-2 text-xs font-medium rounded-xl border transition cursor-pointer ${itemType === 'wanted' ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200' : 'bg-pine-950 border-emerald-900 text-emerald-200/60'}`}>
                İlgi Alanım / Seveceğim Şeyler
              </button>
              <button type="button" onClick={() => setItemType('unwanted')} className={`flex-1 py-2 text-xs font-medium rounded-xl border transition cursor-pointer ${itemType === 'unwanted' ? 'bg-red-600/25 border-red-400 text-red-200' : 'bg-pine-950 border-emerald-900 text-emerald-200/60'}`}>
                İstemediğim Türler
              </button>
            </div>
            <HintTemplates type={itemType} onSelect={(tpl) => { setItemText(tpl); document.getElementById('hint-input')?.focus() }} />
            <div className="flex gap-2">
              <input id="hint-input" type="text" maxLength={200} value={itemText} onChange={(e) => setItemText(e.target.value)} placeholder={itemType === 'wanted' ? 'Örn: Filtre kahve ve kupa setleri' : 'Örn: Parfüm veya kıyafet olmasın'} className="flex-1 px-3.5 py-2.5 rounded-xl bg-pine-950 border border-emerald-800/80 text-sm text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-amber-400" />
              <button type="submit" disabled={savingItem || !itemText.trim()} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-medium cursor-pointer">
                <Plus className="w-4 h-4" /> Ekle
              </button>
            </div>
          </form>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">İlgi Alanlarım ({wanted.length})</h3>
              {wanted.length === 0 ? <p className="text-xs text-emerald-200/50">Henüz ipucu eklenmedi.</p> : (
                <ul className="space-y-1.5">
                  {wanted.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-pine-950/70 border border-emerald-900/70 text-xs text-emerald-100">
                      <span>{w.item}</span>
                      <button type="button" onClick={() => handleRemoveItem(w.id)} className="text-emerald-200/50 hover:text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-red-300">İstemediklerim ({unwanted.length})</h3>
              {unwanted.length === 0 ? <p className="text-xs text-emerald-200/50">Henüz kayıt eklenmedi.</p> : (
                <ul className="space-y-1.5">
                  {unwanted.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-pine-950/70 border border-red-900/40 text-xs text-red-100">
                      <span>{w.item}</span>
                      <button type="button" onClick={() => handleRemoveItem(w.id)} className="text-emerald-200/50 hover:text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}