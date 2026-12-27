export type GuessingGroupStatus = 'lobby' | 'drawn' | 'guessing' | 'revealed'

export interface GuessMember {
  user_id: string
  display_name: string
}

export interface MyGuess {
  guessed_giver_id: string
  created_at: string
}

export interface RevealResult {
  receiver_id: string
  receiver_name: string
  actual_giver_id: string
  actual_giver_name: string
  guessed_giver_id: string | null
  guessed_giver_name: string | null
  is_correct: boolean
}
