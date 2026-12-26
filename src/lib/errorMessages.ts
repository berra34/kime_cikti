const MESSAGE_MAP: Record<string, string> = {
  INVALID_INVITE: 'Davet kodu geçersiz. Kodu kontrol edip tekrar dene.',
  GROUP_LOCKED: 'Çekiliş yapıldığı için bu gruba artık üye eklenemez veya çıkarılamaz.',
  NOT_OWNER: 'Bu işlemi yalnızca grup kurucusu yapabilir.',
  NOT_MEMBER: 'Bu grubun üyesi değilsin.',
  NOT_DRAWN: 'Çekiliş henüz yapılmadı.',
  ALREADY_DRAWN: 'Bu grupta çekiliş zaten yapılmış.',
  NOT_ENOUGH_MEMBERS: 'Çekiliş için grupta en az 3 kişi olmalıdır.',
  DRAW_IMPOSSIBLE: 'Eklenen yasaklar yüzünden geçerli bir eşleşme yapılamıyor.',
}

const CODE_MAP: Record<string, string> = {
  '23514': 'Girilen bilgiler kurallara uymuyor (boş/çok uzun metin veya negatif bütçe).',
  '23503': 'Seçilen kişi bu grubun üyesi değil.',
  '42501': 'Bu işlem için giriş yapman veya yetkin olması gerekiyor.',
}

export function formatSupabaseError(err: { message?: string; code?: string } | null): string {
  if (!err) return 'Bilinmeyen bir hata oluştu.'
  if (err.message) {
    for (const [key, text] of Object.entries(MESSAGE_MAP)) {
      if (err.message.includes(key)) return text
    }
    if (err.message.includes('Invalid login credentials')) {
      return 'E-posta veya şifre hatalı.'
    }
    if (err.message.includes('User already registered')) {
      return 'Bu e-posta adresiyle zaten kayıtlı bir hesap var.'
    }
  }
  if (err.code && CODE_MAP[err.code]) return CODE_MAP[err.code]
  return err.message || 'İşlem sırasında bir hata oluştu.'
}