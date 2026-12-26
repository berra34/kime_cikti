import { supabase } from './supabase'
import { formatSupabaseError } from './errorMessages'
import type { AuthUser } from '../types'

export async function getSessionUser(): Promise<AuthUser | null> {
  const { data } = await supabase.auth.getUser()
  if (!data.user || !data.user.email) return null
  return { id: data.user.id, email: data.user.email }
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthUser> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
  if (error) throw new Error(formatSupabaseError(error))
  if (!data.user?.email) {
    throw new Error('Kayıt oluşturuldu. E-posta doğrulaması açıksa mailini kontrol et.')
  }
  return { id: data.user.id, email: data.user.email }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw new Error(formatSupabaseError(error))
  if (!data.user?.email) throw new Error('Oturum açılamadı.')
  return { id: data.user.id, email: data.user.email }
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(formatSupabaseError(error))
}