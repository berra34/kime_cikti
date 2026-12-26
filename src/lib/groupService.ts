import { supabase } from './supabase'
import { formatSupabaseError } from './errorMessages'
import type { Group, GroupMember, WishlistItem, WishlistKind } from '../types'

export async function getMyGroups(): Promise<Group[]> {
  const { data, error } = await supabase
    .from('groups')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(formatSupabaseError(error))
  return (data ?? []) as Group[]
}

export async function getGroupById(groupId: string): Promise<Group | null> {
  const { data, error } = await supabase
    .from('groups')
    .select('*')
    .eq('id', groupId)
    .maybeSingle()
  if (error) throw new Error(formatSupabaseError(error))
  return (data as Group | null) ?? null
}

export async function getGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await supabase
    .from('group_members')
    .select('*')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })
  if (error) throw new Error(formatSupabaseError(error))
  return (data ?? []) as GroupMember[]
}

export async function createGroup(params: {
  name: string
  displayName: string
  giftAt: string
  budget: number | null
}): Promise<Group> {
  const { data, error } = await supabase.rpc('create_group', {
    p_name: params.name.trim(),
    p_display_name: params.displayName.trim(),
    p_gift_at: params.giftAt,
    p_budget: params.budget,
  })
  if (error) throw new Error(formatSupabaseError(error))
  return data as Group
}

export async function joinGroup(inviteCode: string, displayName: string): Promise<Group> {
  const { data, error } = await supabase.rpc('join_group', {
    p_invite_code: inviteCode.trim(),
    p_display_name: displayName.trim(),
  })
  if (error) throw new Error(formatSupabaseError(error))
  return data as Group
}

export async function getMyWishlist(groupId: string): Promise<WishlistItem[]> {
  const { data, error } = await supabase
    .from('wishlists')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(formatSupabaseError(error))
  return (data ?? []) as WishlistItem[]
}

export async function addWishlistItem(
  groupId: string,
  kind: WishlistKind,
  item: string,
): Promise<WishlistItem> {
  const { data, error } = await supabase
    .from('wishlists')
    .insert({ group_id: groupId, kind, item: item.trim() })
    .select()
    .single()
  if (error) throw new Error(formatSupabaseError(error))
  return data as WishlistItem
}

export async function removeWishlistItem(itemId: string): Promise<void> {
  const { data, error } = await supabase
    .from('wishlists')
    .delete()
    .eq('id', itemId)
    .select()
  if (error) throw new Error(formatSupabaseError(error))
  if (!data || data.length === 0) {
    throw new Error('Bu ipucu silinemedi veya silme yetkin bulunmuyor.')
  }
}