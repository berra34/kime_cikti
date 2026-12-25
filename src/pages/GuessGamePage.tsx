import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  Gift,
  Lock,
  Send,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews'
import {
  addDemoParticipants,
  getCurrentUser,
  getGroupById,
  revealGroupResults,
  submitGuess,
} from '../lib/groupService'
import type { Group } from '../types'

interface Countdown {
  days: number
  hours: number
  minutes: number
  seconds: number
  isPast: boolean
}

function getCountdown(targetDate: string): Countdown {
  const target = new Date(`${targetDate}T20:00:00`).getTime()
  const diff = target - Date.now()

  if (Number.isNaN(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true }
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isPast: false,
  }
}

export function GuessGamePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const currentUser = getCurrentUser()

  const [group, setGroup] = useState<Group | null>(null)
  const [loading, setLoading] = useState(true)
  const [countdown, setCountdown] = useState<Countdown>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: false,
  })
  const [predictions, setPredictions] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [showConfirmReveal, setShowConfirmReveal] = useState(false)
  const [visibleRevealCount, setVisibleRevealCount] = useState(0)

  useEffect(() => {
    if (!currentUser) {
      navigate(`/login?redirect=/groups/${id ?? ''}/game`, { replace: true })
      return
    }
    if (id) {
      const found = getGroupById(id)
      setGroup(found)
      if (found) {
        const myGuess = found.guesses?.find((g) => g.userId === currentUser.id)
        if (myGuess) {
          setPredictions(myGuess.predictions)
        }
      }
    }
    setLoading(false)
  }, [id, navigate])

  useEffect(() => {
    if (!group) return
    setCountdown(getCountdown(group.eventDate))
    const timer = setInterval(() => {
      setCountdown(getCountdown(group.eventDate))
    }, 1000)
    return () => clearInterval(timer)
  }, [group?.eventDate])

  useEffect(() => {
    if (!group?.isRevealed || !group.matches?.length) {
      setVisibleRevealCount(0)
      return
    }
    setVisibleRevealCount(0)
    const interval = setInterval(() => {
      setVisibleRevealCount((prev) => {
        if (prev >= (group.matches?.length ?? 0)) {
          clearInterval(interval)
          return prev
        }
        return prev + 1
      })
    }, 450)
    return () => clearInterval(interval)
  }, [group?.isRevealed, group?.matches?.length])

  if (loading) {
    return <LoadingState message="Tahmin oyunu hazırlanıyor..." />
  }

  if (!group || !currentUser) {
    return (
      <ErrorState
        title="Grup bulunamadı"
        message="Tahmin oyununa erişmek istediğin grup bulunamadı."
        onRetry={() => navigate('/dashboard')}
      />
    )
  }

  const me = group.participants.find((p) => p.id === currentUser.id)
  const isOwner = Boolean(me?.isOwner)
  const guesses = group.guesses ?? []
  const completedUserIds = new Set(guesses.map((g) => g.userId))
  const missingParticipants = group.participants.filter(
    (p) => !completedUserIds.has(p.id)
  )
  const mySubmission = guesses.find((g) => g.userId === currentUser.id)
  const completionRatio =
    group.participants.length > 0
      ? Math.round((guesses.length / group.participants.length) * 100)
      : 0

  const getName = (userId: string) =>
    group.participants.find((p) => p.id === userId)?.name ?? 'Bilinmeyen Üye'

  const handlePredictionChange = (receiverId: string, giverId: string) => {
    setPredictions((prev) => ({ ...prev, [receiverId]: giverId }))
    setError(null)
    setSuccessMsg(null)
  }

  const handleSubmitGuesses = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    const missingSelection = group.participants.some((p) => !predictions[p.id])
    if (missingSelection) {
      setError('Lütfen tüm grup üyeleri için bir tahmin seçin.')
      return
    }

    const updated = submitGuess(group.id, currentUser.id, predictions)
    if (updated) {
      setGroup(updated)
      setSuccessMsg('Tahminlerin kaydedildi! Sonuçlar açıklanınca burada görünecek.')
    }
  }

  const handleRevealClick = () => {
    if (missingParticipants.length > 0 && !showConfirmReveal) {
      setShowConfirmReveal(true)
      return
    }
    const updated = revealGroupResults(group.id)
    if (updated) {
      setGroup(updated)
      setShowConfirmReveal(false)
    }
  }

  const handleAddDemos = () => {
    const updated = addDemoParticipants(group.id)
    if (updated) {
      setGroup(updated)
    }
  }

  // Sunucu/backend geldiğinde burası doğrudan sunucu skorlarını gösterecek
  const scores = group.isRevealed && group.matches
    ? group.participants
        .map((participant) => {
          const sub = guesses.find((g) => g.userId === participant.id)
          let correct = 0
          if (sub) {
            for (const pair of group.matches ?? []) {
              if (sub.predictions[pair.receiverId] === pair.giverId) {
                correct += 1
              }
            }
          }
          return { participant, correct }
        })
        .sort((a, b) => b.correct - a.correct)
    : []

  const topScore = scores[0]?.correct ?? 0
  const detectives =
    topScore > 0 ? scores.filter((s) => s.correct === topScore) : []

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/groups/${group.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-emerald-200/80 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Grup Paneline Dön
        </Link>

        {group.participants.length < 3 && !group.isRevealed && (
          <button
            type="button"
            onClick={handleAddDemos}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pine-800 hover:bg-pine-800/80 border border-amber-400/40 text-amber-300 text-xs font-semibold transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Test İçin Demo Üye Ekle
          </button>
        )}
      </div>

      {/* Hediye Gününe Geri Sayım */}
      <section className="rounded-3xl border border-emerald-800/70 bg-gradient-to-br from-pine-900 via-pine-900 to-red-950/30 p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-300 text-xs font-semibold">
          <Clock className="w-3.5 h-3.5" />
          {group.name} • Hediye Gününe Geri Sayım
        </div>

        {countdown.isPast ? (
          <p className="text-xl sm:text-2xl font-bold text-amber-300">
            Hediye Günü Geldi! Tahminler ve büyük açıklama zamanı.
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:gap-4 max-w-md mx-auto">
            {[
              { label: 'Gün', value: countdown.days },
              { label: 'Saat', value: countdown.hours },
              { label: 'Dakika', value: countdown.minutes },
              { label: 'Saniye', value: countdown.seconds },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-pine-950/80 border border-emerald-800/70 py-3 px-2"
              >
                <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono">
                  {String(item.value).padStart(2, '0')}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-emerald-200/60 mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Katılımcı yetersizse */}
      {group.participants.length < 2 ? (
        <EmptyState
          title="Tahmin oyunu için en az 2 katılımcı gerekiyor"
          description="Arkadaşlarını davet linkiyle gruba ekle veya sağ üstteki butonla test için demo üyeler ekle."
        />
      ) : !group.isRevealed ? (
        /* TAHMİN AŞAMASI (Sonuçlar backend izni olmadan gizli) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-3xl border border-emerald-800/70 bg-pine-900/75 p-6 space-y-5">
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                Kim Kime Çıktı? Tahminini Gönder
              </h1>
              <p className="text-xs text-emerald-100/70 mt-1">
                Her katılımcıya hediyesini kimin aldığını tahmin et. Sonuçlar
                grup sahibi onaylayana kadar gizli kalır.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-sm text-red-200">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3 text-sm text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmitGuesses} className="space-y-3.5">
              {group.participants.map((receiver) => (
                <div
                  key={receiver.id}
                  className="rounded-2xl bg-pine-950/70 border border-emerald-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4 text-red-400" />
                    </div>
                    <div>
                      <div className="font-semibold text-white text-sm">
                        {receiver.name}
                      </div>
                      <div className="text-[11px] text-emerald-200/60">
                        Sence hediyesini kim aldı?
                      </div>
                    </div>
                  </div>

                  <select
                    value={predictions[receiver.id] ?? ''}
                    onChange={(e) =>
                      handlePredictionChange(receiver.id, e.target.value)
                    }
                    className="sm:w-52 px-3 py-2 rounded-xl bg-pine-900 border border-emerald-700/70 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="">Kişi seç...</option>
                    {group.participants
                      .filter((giver) => giver.id !== receiver.id)
                      .map((giver) => (
                        <option key={giver.id} value={giver.id}>
                          {giver.name}
                        </option>
                      ))}
                  </select>
                </div>
              ))}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition shadow-lg shadow-red-950/40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {mySubmission ? 'Tahminlerimi Güncelle' : 'Tahminlerimi Gönder'}
              </button>
            </form>
          </section>

          <aside className="lg:col-span-5 space-y-5">
            {/* Tahmin Tamamlanma Durumu */}
            <div className="rounded-3xl border border-emerald-800/70 bg-pine-900/75 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  Tamamlanma Durumu
                </h2>
                <span className="text-xs font-bold text-amber-300">
                  {guesses.length} / {group.participants.length}
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-pine-950 overflow-hidden border border-emerald-800/60">
                <div
                  className="h-full bg-gradient-to-r from-red-500 to-amber-400 transition-all duration-500"
                  style={{ width: `${completionRatio}%` }}
                />
              </div>

              <ul className="space-y-2">
                {group.participants.map((p) => {
                  const done = completedUserIds.has(p.id)
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between text-sm px-3 py-2 rounded-xl bg-pine-950/60 border border-emerald-800/40"
                    >
                      <span className="text-emerald-50">{p.name}</span>
                      {done ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Tamamladı
                        </span>
                      ) : (
                        <span className="text-xs text-amber-300/80">
                          Bekleniyor
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Grup Sahibi Kontrolü */}
            <div className="rounded-3xl border border-amber-500/30 bg-pine-900/80 p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-base">
                <Lock className="w-4 h-4" />
                Eşleşmeleri Açıklama
              </div>

              {isOwner ? (
                <div className="space-y-3">
                  <p className="text-xs text-emerald-100/75 leading-relaxed">
                    Grup sahibi olarak tahmin aşamasını sonlandırıp gerçek
                    eşleşmeleri ve Yılın Dedektifi ödülünü herkese açabilirsin.
                  </p>

                  {showConfirmReveal && missingParticipants.length > 0 && (
                    <div className="rounded-2xl border border-amber-400/50 bg-amber-950/40 p-3.5 space-y-2 text-xs text-amber-200">
                      <div className="flex items-center gap-1.5 font-bold text-amber-300">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Eksik Tahmin Uyarısı
                      </div>
                      <p>
                        Henüz tahminini göndermeyen{' '}
                        <strong>{missingParticipants.length} kişi</strong> var (
                        {missingParticipants.map((p) => p.name).join(', ')}).
                        Yine de sonuçları açıklamak istiyor musun?
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleRevealClick}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-pine-950 font-bold text-sm transition cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    {showConfirmReveal
                      ? 'Evet, Yine de Sonuçları Açıkla'
                      : 'Tahmin Aşamasını Sonlandır & Açıkla'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-emerald-100/70">
                  Sonuçlar şu an kilitli. Grup sahibi tahmin aşamasını
                  sonlandırdığında eşleşmeler burada açılacak.
                </p>
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* EŞLEŞMELERİN AÇIKLANMA EKRANI VE YILIN DEDEKTİFİ ÖDÜLÜ */
        <div className="space-y-8">
          {/* Yılın Dedektifi Ödülü */}
          <section className="rounded-3xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-red-600/15 to-amber-500/15 p-6 sm:p-8 text-center space-y-3 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center mx-auto animate-bounce">
              <Trophy className="w-8 h-8 text-amber-300" />
            </div>
            <div className="text-xs uppercase tracking-widest font-bold text-amber-300">
              Özel Ödül
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              Yılın Dedektifi
            </h2>
            {detectives.length > 0 ? (
              <div className="space-y-1">
                <p className="text-xl sm:text-2xl font-bold text-amber-300">
                  {detectives.map((d) => d.participant.name).join(' & ')}
                </p>
                <p className="text-sm text-emerald-100/80">
                  {topScore} doğru tahmin ile zirvede!
                </p>
              </div>
            ) : (
              <p className="text-sm text-emerald-100/75">
                Kimse doğru tahmin yapamadı — bu yıl herkes çok iyi saklanmış!
              </p>
            )}
          </section>

          {/* Animasyonlu Eşleşme Kartları */}
          <section className="space-y-4">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Büyük Açıklama: Kim Kime Çıktı?
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(group.matches ?? []).map((pair, idx) => {
                const isVisible = idx < visibleRevealCount
                return (
                  <div
                    key={`${pair.giverId}-${pair.receiverId}`}
                    className={`rounded-2xl border border-emerald-800/70 bg-pine-900/85 p-5 flex items-center justify-between gap-3 transition-all duration-700 ${
                      isVisible
                        ? 'opacity-100 translate-y-0 scale-100'
                        : 'opacity-0 translate-y-4 scale-95'
                    }`}
                  >
                    <div className="font-bold text-white truncate">
                      {getName(pair.giverId)}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 shrink-0 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30">
                      <Gift className="w-3.5 h-3.5" />
                      hediye aldı →
                    </div>
                    <div className="font-bold text-emerald-300 truncate text-right">
                      {getName(pair.receiverId)}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Skor Tablosu */}
          <section className="rounded-3xl border border-emerald-800/70 bg-pine-900/70 p-6 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Tahmin Skor Tablosu
            </h3>
            <div className="space-y-2">
              {scores.map((entry, idx) => (
                <div
                  key={entry.participant.id}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-pine-950/70 border border-emerald-800/50"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-pine-800 text-amber-300 text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-white">
                      {entry.participant.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-300">
                    {entry.correct} doğru
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}