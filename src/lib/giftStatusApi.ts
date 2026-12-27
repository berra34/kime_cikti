import { supabase } from './supabase'
import type { GiftState, GroupGiftProgress, MyGiftStatus } from '../types/giftStatus'

const ERROR_MESSAGES: Record<string, string> = {
  NOT_MEMBER: 'Bu grubun üyesi değilsiniz.',
  NOT_DRAWN: 'Hediye durumu güncelleyebilmek için önce çekilişin yapılması gerekir.',
  INVALID_GIFT_STATE: 'Geçersiz hediye hazırlık durumu seçildi.',
}

export function formatGiftStatusError(
  err: { message?: string; code?: string } | null
): string {
  if (!err) return 'Bilinmeyen bir hata oluştu.'
  const msg = err.message ?? ''
  for (const [key, text] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(key)) return text
  }
  if (err.code === '42501') return 'Giriş yapılmamış veya bu işlem için yetkiniz yok.'
  if (err.code === '23514') return 'Geçersiz durum değeri gönderildi.'
  return msg || 'İşlem sırasında bir hata oluştu.'
}

export async function fetchMyGiftStatus(groupId: string): Promise<MyGiftStatus> {
  const { data, error } = await supabase.rpc('get_my_gift_status', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGiftStatusError(error))
  const rows = (data ?? []) as MyGiftStatus[]
  return rows[0] ?? { state: 'not_selected', updated_at: null }
}

export async function updateMyGiftStatus(
  groupId: string,
  state: GiftState
): Promise<MyGiftStatus> {
  const { data, error } = await supabase.rpc('update_my_gift_status', {
    p_group_id: groupId,
    p_state: state,
  })
  if (error) throw new Error(formatGiftStatusError(error))
  const rows = (data ?? []) as MyGiftStatus[]
  return rows[0] ?? { state, updated_at: null }
}

export async function fetchGroupGiftProgress(
  groupId: string
): Promise<GroupGiftProgress> {
  const { data, error } = await supabase.rpc('get_group_gift_progress', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatGiftStatusError(error))
  const rows = (data ?? []) as GroupGiftProgress[]
  return rows[0] ?? { total_members: 0, wrapped_count: 0 }
}
