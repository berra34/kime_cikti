import { supabase } from './supabase'
import type { Assignment, Exclusion, GroupMember } from '../types/draw'

const ERROR_MESSAGES: Record<string, string> = {
  GROUP_LOCKED: 'Çekiliş yapıldığı için değişiklik yapılamaz.',
  NOT_OWNER: 'Bu işlemi yalnızca grup sahibi yapabilir.',
  NOT_MEMBER: 'Bu grubun üyesi değilsiniz.',
  NOT_DRAWN: 'Çekiliş henüz yapılmadı.',
  ALREADY_DRAWN: 'Çekiliş zaten yapıldı.',
  NOT_ENOUGH_MEMBERS: 'Çekiliş için grupta en az 3 kişi olmalıdır.',
  DRAW_IMPOSSIBLE: 'Yasaklı eşleştirmeler yüzünden geçerli bir çekiliş oluşturulamıyor.',
}

export function formatDrawError(err: { message?: string; code?: string } | null): string {
  if (!err) return 'Bilinmeyen bir hata oluştu.'
  const msg = err.message ?? ''
  for (const [key, text] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(key)) return text
  }
  if (err.code === '42501') return 'Giriş yapılmamış veya bu işlem için yetkiniz yok.'
  if (err.code === '23503') return 'Seçilen kişi bu grubun üyesi değil.'
  if (err.code === '23514') return 'Geçersiz veri gönderildi.'
  return msg || 'İşlem sırasında bir hata oluştu.'
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await supabase
    .from('group_members')
    .select('group_id, user_id, display_name, joined_at')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })

  if (error) throw new Error(formatDrawError(error))
  return (data ?? []) as GroupMember[]
}

export async function fetchExclusions(groupId: string): Promise<Exclusion[]> {
  const { data, error } = await supabase
    .from('exclusions')
    .select('group_id, user_a, user_b, created_at')
    .eq('group_id', groupId)

  if (error) throw new Error(formatDrawError(error))
  return (data ?? []) as Exclusion[]
}

export async function addExclusion(groupId: string, user1: string, user2: string): Promise<void> {
  const { error } = await supabase.rpc('add_exclusion', {
    p_group_id: groupId,
    p_user_1: user1,
    p_user_2: user2,
  })
  if (error) throw new Error(formatDrawError(error))
}

export async function removeExclusion(groupId: string, user1: string, user2: string): Promise<void> {
  const { error } = await supabase.rpc('remove_exclusion', {
    p_group_id: groupId,
    p_user_1: user1,
    p_user_2: user2,
  })
  if (error) throw new Error(formatDrawError(error))
}

export async function drawNames(groupId: string): Promise<void> {
  const { error } = await supabase.rpc('draw_names', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatDrawError(error))
}

export async function getMyAssignment(groupId: string): Promise<Assignment | null> {
  const { data, error } = await supabase.rpc('get_my_assignment', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatDrawError(error))
  const rows = (data ?? []) as Assignment[]
  return rows[0] ?? null
}
