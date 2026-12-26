import { supabase } from './supabase'
import type { AnonymousMessage } from '../types/messages'

const ERROR_MESSAGES: Record<string, string> = {
  NOT_MEMBER: 'Bu grubun üyesi değilsiniz.',
  NOT_DRAWN: 'Soru sorabilmek için önce çekilişin yapılması gerekir.',
  INVALID_QUESTION_LENGTH: 'Soru 1 ile 500 karakter arasında olmalıdır.',
  INVALID_ANSWER_LENGTH: 'Cevap 1 ile 500 karakter arasında olmalıdır.',
  NOT_FOUND_OR_FORBIDDEN: 'Bu soruyu cevaplama yetkiniz yok veya soru bulunamadı.',
}

export function formatMessageError(err: { message?: string; code?: string } | null): string {
  if (!err) return 'Bilinmeyen bir hata oluştu.'
  const msg = err.message ?? ''
  for (const [key, text] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(key)) return text
  }
  if (err.code === '42501') return 'Giriş yapılmamış veya bu işlem için yetkiniz yok.'
  if (err.code === '23514') return 'Metin 1 ile 500 karakter arasında olmalıdır.'
  return msg || 'İşlem sırasında bir hata oluştu.'
}

export async function fetchMySentQuestions(groupId: string): Promise<AnonymousMessage[]> {
  const { data, error } = await supabase.rpc('get_my_sent_questions', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatMessageError(error))
  return (data ?? []) as AnonymousMessage[]
}

export async function fetchMyReceivedQuestions(groupId: string): Promise<AnonymousMessage[]> {
  const { data, error } = await supabase.rpc('get_my_received_questions', {
    p_group_id: groupId,
  })
  if (error) throw new Error(formatMessageError(error))
  return (data ?? []) as AnonymousMessage[]
}

export async function askAnonymousQuestion(
  groupId: string,
  question: string
): Promise<AnonymousMessage | null> {
  const { data, error } = await supabase.rpc('ask_anonymous_question', {
    p_group_id: groupId,
    p_question: question.trim(),
  })
  if (error) throw new Error(formatMessageError(error))
  const rows = (data ?? []) as AnonymousMessage[]
  return rows[0] ?? null
}

export async function answerAnonymousQuestion(
  messageId: string,
  answer: string
): Promise<AnonymousMessage | null> {
  const { data, error } = await supabase.rpc('answer_anonymous_question', {
    p_message_id: messageId,
    p_answer: answer.trim(),
  })
  if (error) throw new Error(formatMessageError(error))
  const rows = (data ?? []) as AnonymousMessage[]
  return rows[0] ?? null
}
