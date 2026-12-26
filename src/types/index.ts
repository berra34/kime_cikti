export type GroupStatus = 'lobby' | 'drawn' | 'guessing' | 'revealed'
export type WishlistKind = 'wanted' | 'unwanted'

export interface AuthUser {
  id: string
  email: string
}

export interface Group {
  id: string
  name: string
  owner_id: string
  invite_code: string
  budget: number | null
  gift_at: string
  status: GroupStatus
  drawn_at: string | null
  created_at: string
}

export interface GroupMember {
  group_id: string
  user_id: string
  display_name: string
  joined_at: string
}

export interface WishlistItem {
  id: string
  group_id: string
  user_id: string
  kind: WishlistKind
  item: string
  created_at: string
}

export interface Exclusion {
  group_id: string
  user_a: string
  user_b: string
  created_at: string
}

export interface MyAssignment {
  receiver_id: string
  receiver_name: string
  wanted: string[]
  unwanted: string[]
}