import { supabase } from './supabase'
import type { GuessMember, MyGuess, RevealResult } from '../types/guessing'

export interface GuessProgress {
  submitted_count: number
  total_members: number
}

const ERROR_MESSAGES: Record<string, string> = {
  NOT_OWNER: 'Bu işlemi yalnızca grup sahibi yapabilir.',
  NOT_MEMBER: 'Bu grubun üyesi değilsiniz.',
  INVALID_GROUP_STATUS: 'Grup durumu bu işlem için uygun değil.',
  GIFT_DATE_NOT_REACHED: 'Hediye tarihi gelmeden tahmin aşaması başlatılamaz.',
  GUESSING_LOCKED: 'Sonuçlar açıklandığı için tahminler kilitlendi.',
  GUESSING_NOT_STARTED: 'Tahmin aşaması henüz başlatılmadı.',
  CANNOT_GUESS_SELF: 'Kendinizi tahmin edemezsiniz.',
  INVALID_GUESS_TARGET: 'Seçilen kişi bu grubun üyesi değil.',
  NOT_REVEALED: 'Eşleşmeler henüz açıklanmadı.',
}

export function formatGuessingError(
  err: { message?: string; code?: string } | null
): string {
  if (!err) return 'Bilinmeyen bir hata oluştu.'
  const msg = err.message ?? ''
  for (const [key, text] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(key)) return text
  }
  if (err.code === '42501') return 'Giriş yapılmamış veya bu işlem için yetkiniz yok.'
  if (err.code === '23503') return 'Seçilen kişi bu grubun üyesi değil.'
  if (err.code === '23514') return 'Geçersiz tahmin seçimi.'
  return msg || 'İşlem sırasında bir hata oluştu.'
}

export async function fetchGuessMembers(groupId: string): Promise<GuessMember[]> {
  const { data, error } = await supabase
    .from('group_members')
    .select('user_id, display_name')
    .eq('group_id', groupId)
    .order('display_name', { ascending: true })

  if (error) throw new Error(formatGuessingError(error))
  return (data ?? []) as GuessMember[]
}

export async function startGuessingPhase(groupId: string): Promise<void> {
  const { error } = await supabase.rpc('start_guessing_phase', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGuessingError(error))
}

export async function submitGuess(
  groupId: string,
  guessedGiverId: string
): Promise<MyGuess | null> {
  const { data, error } = await supabase.rpc('submit_guess', {
    p_group_id: groupId,
    p_guessed_giver_id: guessedGiverId,
  })
  if (error) throw new Error(formatGuessingError(error))
  const rows = (data ?? []) as MyGuess[]
  return rows[0] ?? null
}

export async function fetchMyGuess(groupId: string): Promise<MyGuess | null> {
  const { data, error } = await supabase.rpc('get_my_guess', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGuessingError(error))
  const rows = (data ?? []) as MyGuess[]
  return rows[0] ?? null
}

export async function fetchGuessProgress(groupId: string): Promise<GuessProgress | null> {
  const { data, error } = await supabase.rpc('get_guess_progress', {
    p_group_id: groupId,
  })
  if (error || !data) return null
  const row = Array.isArray(data) ? data[0] : data
  if (!row || row.submitted_count == null || row.total_members == null) {
    return null
  }
  return {
    submitted_count: Number(row.submitted_count),
    total_members: Number(row.total_members),
  }
}

export async function revealMatches(groupId: string): Promise<void> {
  const { error } = await supabase.rpc('reveal_matches', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGuessingError(error))
}

export async function fetchRevealResults(groupId: string): Promise<RevealResult[]> {
  const { data, error } = await supabase.rpc('get_reveal_results', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGuessingError(error))
  return (data ?? []) as RevealResult[]
}
