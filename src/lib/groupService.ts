import type {
  Group,
  GuessSubmission,
  MatchPair,
  Participant,
  UserProfile,
  WishlistItem,
} from '../types'

const GROUPS_KEY = 'kc_groups'
const USER_KEY = 'kc_user'

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export function getCurrentUser(): UserProfile | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as UserProfile
  } catch {
    return null
  }
}

export function getAllGroups(): Group[] {
  const raw = localStorage.getItem(GROUPS_KEY)
  if (!raw) return []
  try {
    return JSON.parse(raw) as Group[]
  } catch {
    return []
  }
}

function saveAllGroups(groups: Group[]) {
  localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

export function getUserGroups(userId: string): Group[] {
  return getAllGroups().filter((g) =>
    g.participants.some((p) => p.id === userId)
  )
}

export function getGroupById(groupId: string): Group | null {
  return getAllGroups().find((g) => g.id === groupId) ?? null
}

export function createGroup(
  data: { name: string; budget: string; eventDate: string },
  owner: UserProfile
): Group {
  const groups = getAllGroups()
  const newGroup: Group = {
    id: generateId(),
    name: data.name.trim(),
    budget: data.budget.trim(),
    eventDate: data.eventDate,
    inviteCode: generateInviteCode(),
    participants: [
      {
        id: owner.id,
        name: owner.name,
        email: owner.email,
        isOwner: true,
        wishlist: [],
      },
    ],
    isRevealed: false,
    matches: [],
    guesses: [],
  }
  saveAllGroups([newGroup, ...groups])
  return newGroup
}

export function joinGroup(
  rawCode: string,
  user: UserProfile
): { group?: Group; error?: string } {
  const cleaned = rawCode.trim().split('/').pop()?.toUpperCase() || ''
  if (!cleaned) {
    return { error: 'Lütfen geçerli bir davet kodu veya bağlantısı girin.' }
  }

  const groups = getAllGroups()
  const target = groups.find((g) => g.inviteCode.toUpperCase() === cleaned)
  if (!target) {
    return { error: 'Bu davet koduna ait bir grup bulunamadı.' }
  }

  const alreadyIn = target.participants.some((p) => p.id === user.id)
  if (!alreadyIn) {
    target.participants.push({
      id: user.id,
      name: user.name,
      email: user.email,
      isOwner: false,
      wishlist: [],
    })
    saveAllGroups(groups)
  }

  return { group: target }
}

export function addWishlistItem(
  groupId: string,
  userId: string,
  type: 'want' | 'avoid',
  text: string
): Group | null {
  const groups = getAllGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group) return null

  const participant = group.participants.find((p) => p.id === userId)
  if (!participant) return null

  const item: WishlistItem = {
    id: generateId(),
    type,
    text: text.trim(),
  }
  participant.wishlist.push(item)
  saveAllGroups(groups)
  return { ...group }
}

export function removeWishlistItem(
  groupId: string,
  userId: string,
  itemId: string
): Group | null {
  const groups = getAllGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group) return null

  const participant = group.participants.find((p) => p.id === userId)
  if (!participant) return null

  participant.wishlist = participant.wishlist.filter((i) => i.id !== itemId)
  saveAllGroups(groups)
  return { ...group }
}

/** Backend gelene kadar tahmin oyununu test edebilmek için örnek katılımcı ekler */
export function addDemoParticipants(groupId: string): Group | null {
  const groups = getAllGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group) return null

  const demos: Participant[] = [
    { id: 'demo-elif', name: 'Elif Yılmaz', email: 'elif@ornek.com', isOwner: false, wishlist: [] },
    { id: 'demo-kaan', name: 'Kaan Demir', email: 'kaan@ornek.com', isOwner: false, wishlist: [] },
    { id: 'demo-zeynep', name: 'Zeynep Kaya', email: 'zeynep@ornek.com', isOwner: false, wishlist: [] },
  ]

  for (const demo of demos) {
    if (!group.participants.some((p) => p.id === demo.id)) {
      group.participants.push(demo)
    }
  }

  saveAllGroups(groups)
  return { ...group }
}

export function submitGuess(
  groupId: string,
  userId: string,
  predictions: Record<string, string>
): Group | null {
  const groups = getAllGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group || group.isRevealed) return null

  const guesses = group.guesses ?? []
  const submission: GuessSubmission = {
    userId,
    predictions,
    submittedAt: new Date().toISOString(),
  }

  const existingIdx = guesses.findIndex((g) => g.userId === userId)
  if (existingIdx >= 0) {
    guesses[existingIdx] = submission
  } else {
    guesses.push(submission)
  }

  group.guesses = guesses
  saveAllGroups(groups)
  return { ...group }
}

export function revealGroupResults(groupId: string): Group | null {
  const groups = getAllGroups()
  const group = groups.find((g) => g.id === groupId)
  if (!group || group.participants.length < 2) return null

  if (!group.matches || group.matches.length === 0) {
    const ids = group.participants.map((p) => p.id)
    const matches: MatchPair[] = ids.map((giverId, index) => ({
      giverId,
      receiverId: ids[(index + 1) % ids.length],
    }))
    group.matches = matches
  }

  group.isRevealed = true
  saveAllGroups(groups)
  return { ...group }
}