export const MESSAGE_MAX_LENGTH = 500

export interface AnonymousMessage {
  id: string
  question: string
  answer: string | null
  created_at: string
  answered_at: string | null
}
