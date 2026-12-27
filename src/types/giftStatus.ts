export type GiftState = 'not_selected' | 'selected' | 'bought' | 'wrapped'

export interface MyGiftStatus {
  state: GiftState
  updated_at: string | null
}

export interface GroupGiftProgress {
  total_members: number
  wrapped_count: number
}

export const GIFT_STATE_OPTIONS: {
  value: GiftState
  label: string
  description: string
}[] = [
  {
    value: 'not_selected',
    label: 'Henüz Seçilmedi',
    description: 'Hediye arayışındayım.',
  },
  {
    value: 'selected',
    label: 'Seçildi',
    description: 'Ne alacağıma karar verdim.',
  },
  {
    value: 'bought',
    label: 'Satın Alındı',
    description: 'Hediyeyi aldım, paketleme kaldı.',
  },
  {
    value: 'wrapped',
    label: 'Paketlendi',
    description: 'Hediyem ağacın altına konmaya hazır!',
  },
]
