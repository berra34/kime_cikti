export interface UserProfile {
  id: string
  name: string
  email: string
}

export interface WishlistItem {
  id: string
  type: 'want' | 'avoid'
  text: string
}

export interface Participant {
  id: string
  name: string
  email: string
  isOwner: boolean
  wishlist: WishlistItem[]
}

export interface MatchPair {
  giverId: string
  receiverId: string
}

export interface GuessSubmission {
  userId: string
  /** receiverId -> tahmin edilen giverId */
  predictions: Record<string, string>
  submittedAt: string
}

export interface Group {
  id: string
  name: string
  budget: string
  eventDate: string
  inviteCode: string
  participants: Participant[]
  isRevealed?: boolean
  matches?: MatchPair[]
  guesses?: GuessSubmission[]
}