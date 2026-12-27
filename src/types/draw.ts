export type GroupStatus = 'lobby' | 'drawn' | 'guessing' | 'revealed'

export interface GroupMember {
  group_id: string
  user_id: string
  display_name: string
  joined_at: string
}

export interface Exclusion {
  group_id: string
  user_a: string
  user_b: string
  created_at: string
}

export interface Assignment {
  receiver_id: string
  receiver_name: string
  wanted: string[]
  unwanted: string[]
}
