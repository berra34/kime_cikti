# Veri sözleşmesi

Frontend ile backend'in ortak dili. Tablo, alan veya fonksiyon değişirse bu dosya aynı PR'da güncellenir.

## Temel kurallar

- Bütün tarihler `timestamptz` tipindedir; istemciye ISO 8601 olarak gelir (`2026-12-31T17:00:00+00:00`).
- Kullanıcı kimliği her zaman oturumdan (`auth.uid()`) alınır. Hiçbir fonksiyon "ben şu kullanıcıyım" parametresi kabul etmez.
- Bütün tablolarda RLS açıktır ve **yeni tablo ile fonksiyonlar varsayılan olarak kapalıdır**. Yeni bir fonksiyon eklediğinizde yetkisini açıkça verin:
  ```sql
  grant execute on function public.fonksiyon_adi(uuid) to authenticated;
  ```
- API'den çağrılmaması gereken yardımcı fonksiyonlar `private` şemasına konur.
- `security definer` fonksiyonlarda `set search_path = ''` kullanılır, çağıranın yetkisi fonksiyonun içinde kontrol edilir.

## Grup durumu

`lobby` → `drawn` → `guessing` → `revealed`

| Durum | Anlamı |
|---|---|
| `lobby` | Üyeler katılıyor, çekiliş yapılmadı |
| `drawn` | Çekiliş yapıldı, üye listesi kilitli |
| `guessing` | Hediye günü tahmin aşaması (K09) |
| `revealed` | Eşleşmeler açıklandı (K09) |

`lobby` dışındaki durumlarda üye eklenemez ve silinemez (`GROUP_LOCKED`). Bu kural veritabanındadır, atlanamaz.

## Tablolar

| Tablo | Alanlar | Not |
|---|---|---|
| `groups` | `id`, `name` (1-80), `owner_id`, `invite_code`, `budget` (TL, boş olabilir), `gift_at`, `status`, `drawn_at`, `created_at` | |
| `group_members` | `group_id`, `user_id`, `display_name` (1-50), `joined_at` | Anahtar: `(group_id, user_id)`. İsim gruba özeldir |
| `wishlists` | `id`, `group_id`, `user_id`, `kind` (`wanted` / `unwanted`), `item` (1-200), `created_at` | Her istek ayrı satırdır |
| `exclusions` | `group_id`, `user_a`, `user_b`, `created_at` | İki yönlü yasak; `user_a < user_b` |
| `assignments` | `group_id`, `giver_id`, `receiver_id`, `created_at` | **Gizli.** Hiçbir zaman doğrudan açılmaz |
| `messages` | `id`, `group_id`, `giver_id`, `question` (1-500), `answer` (1-500), `created_at`, `answered_at` | **Gizli.** K07 |
| `gift_status` | `group_id`, `giver_id`, `state` (`not_selected`, `selected`, `bought`, `wrapped`), `updated_at` | **Gizli.** K08. Satır yoksa `not_selected` |
| `guesses` | `group_id`, `guesser_id`, `guessed_giver_id`, `created_at` | **Gizli.** K09. Kişi başına tek tahmin |

## Gizli tablolar (K07, K08, K09)

- `messages` alıcıyı tutmaz; alıcı `assignments` üzerinden bulunur. `giver_id` gönderenin kimliğidir, **alıcıya dönen veride bulunmamalıdır**.
- `assignments`, `messages`, `gift_status` ve `guesses` tablolarına `select` yetkisi vermeyin. Yalnızca gerekli alanları döndüren `security definer` fonksiyon yazın.

## Giriş (K03)

Giriş yöntemi e-posta ve şifredir (en az 8 karakter). Kullanıcı sonraki günlerde ve başka cihazda aynı bilgilerle hesabına döner. Anonim giriş kapalıdır.

```ts
await supabase.auth.signUp({ email, password })
await supabase.auth.signInWithPassword({ email, password })
await supabase.auth.signOut()
```

## Grup fonksiyonları (K03)

```ts
// Grubu kurar, çağıranı sahibi ve ilk üyesi yapar. p_budget isteğe bağlıdır.
const { data: group, error } = await supabase.rpc('create_group', {
  p_name, p_display_name, p_gift_at, p_budget,
})

// Davet kodunu grubun invite_code alanından alın; linki frontend oluşturur.
// Zaten üye olan kişi için hata vermez, grubu döndürür.
await supabase.rpc('join_group', { p_invite_code, p_display_name })
```

İkisi de `groups` satırını döndürür.

## Doğrudan tablo işlemleri (K03)

| Tablo | Kim neyi yapabilir |
|---|---|
| `groups` | Üyeler okur. Sahibi `name`, `budget`, `gift_at` alanlarını `lobby` ve `drawn` durumunda değiştirir. Çekilişten sonra `gift_at` yalnızca ileri alınabilir (`GIFT_DATE_ONLY_FORWARD`) |
| `group_members` | Üyeler birbirini okur. Herkes yalnızca kendi `display_name` alanını değiştirir |
| `wishlists` | Herkes yalnızca kendi satırlarını okur, ekler, değiştirir ve siler. `user_id` göndermeyin, otomatik dolar |
| `exclusions` | Yalnızca grup sahibi okur |

**Dikkat:** Yetkisiz bir `update` veya `delete` hata vermez, sıfır satır etkiler. Sonucu anlamak için `.select()` ekleyip dönen satırı kontrol edin.

## Çekiliş (K05)

```ts
// Yalnızca grup sahibi, yalnızca lobby durumunda. Sıra önemsizdir, yasak iki yönlüdür.
await supabase.rpc('add_exclusion', { p_group_id, p_user_1, p_user_2 })
await supabase.rpc('remove_exclusion', { p_group_id, p_user_1, p_user_2 })

// Yalnızca grup sahibi. Sonuç döndürmez; başarılıysa grup drawn olur.
await supabase.rpc('draw_names', { p_group_id })

// Her üye yalnızca kendi sonucunu alır. Tek elemanlı dizi döner:
// [{ receiver_id, receiver_name, wanted: string[], unwanted: string[] }]
await supabase.rpc('get_my_assignment', { p_group_id })
```

Çekiliş en az 3 kişi ister. 3 kişilik grupta ise herkes kendi sonucundan diğer eşleşmeleri çıkarabilir; gerçek gizlilik için en az 4 kişi gerekir.

## Anonim soru-cevap (K07)

```ts
// Çekilişte bana çıkan kişiye soru sorar. Alıcı parametre değildir, sunucu bulur.
await supabase.rpc('ask_anonymous_question', { p_group_id, p_question })
await supabase.rpc('get_my_sent_questions', { p_group_id })      // sorduklarım
await supabase.rpc('get_my_received_questions', { p_group_id })  // bana sorulanlar
// Yalnızca sorunun alıcısı cevaplar. Yeniden cevaplamak eski cevabın üzerine yazar.
await supabase.rpc('answer_anonymous_question', { p_message_id, p_answer })
```

Dördü de aynı alanları içeren bir dizi döndürür: `[{ id, question, answer, created_at, answered_at }]`. **Gönderenin kimliği hiçbir yanıtta yoktur.** Metinler baştaki ve sondaki boşluklar kırpıldıktan sonra 1-500 karakter olmalıdır. Listeler eskiden yeniye sıralıdır.

## Hediye hazırlık durumu (K08)

```ts
// İkisi de [{ state, updated_at }] döndürür. Kayıt yoksa state 'not_selected', updated_at null olur.
await supabase.rpc('get_my_gift_status', { p_group_id })
await supabase.rpc('update_my_gift_status', { p_group_id, p_state })

// Gruptaki herkes görür: [{ total_members, wrapped_count }]
await supabase.rpc('get_group_gift_progress', { p_group_id })
```

Kişi yalnızca kendi durumunu görür. Toplu ilerleme yalnızca `wrapped` olanları sayar, kimin paketlediğini söylemez.

## Tahmin oyunu ve açıklama (K09)

```ts
// Yalnızca grup sahibi. drawn → guessing. Sunucu saati gift_at'e ulaşmış olmalıdır.
await supabase.rpc('start_guessing_phase', { p_group_id })       // [{ status, gift_at }]
// Yalnızca grup sahibi. guessing → revealed. Tahminler kilitlenir.
await supabase.rpc('reveal_matches', { p_group_id })             // [{ status }]

// "Bana hediyeyi bu kişi aldı." Yalnızca guessing durumunda; tekrar gönderilirse değişir.
await supabase.rpc('submit_guess', { p_group_id, p_guessed_giver_id })
await supabase.rpc('get_my_guess', { p_group_id })               // tahmin yoksa boş dizi
// İkisi de [{ guessed_giver_id, created_at }] döndürür; doğru olup olmadığını söylemez.

// Bütün üyeler, yalnızca revealed durumunda. Her alıcı için bir satır:
// [{ receiver_id, receiver_name, actual_giver_id, actual_giver_name,
//    guessed_giver_id, guessed_giver_name, is_correct }]
await supabase.rpc('get_reveal_results', { p_group_id })
```

Tahmin yapmayan kişinin `guessed_*` alanları `null`, `is_correct` değeri `false` olur.

## Hatalar

| `error` | Anlamı |
|---|---|
| `message: INVALID_INVITE` | Davet kodu geçersiz |
| `message: GROUP_LOCKED` | Çekiliş yapıldı, gruba katılınamaz |
| `message: NOT_OWNER` | İşlemi yalnızca grup sahibi yapabilir (grup yoksa da bu döner) |
| `message: NOT_MEMBER` | Çağıran grubun üyesi değil |
| `message: NOT_DRAWN` | Çekiliş henüz yapılmadı |
| `message: NOT_AUTHENTICATED` | Oturum yok (`code: 42501`) |
| `message: NOT_FOUND_OR_FORBIDDEN` | Mesaj yok veya çağıran alıcısı değil (`code: 42501`) |
| `message: INVALID_QUESTION_LENGTH`, `INVALID_ANSWER_LENGTH` | Metin 1-500 karakter değil (`code: 23514`) |
| `message: INVALID_GIFT_STATE` | Geçersiz hazırlık durumu (`code: 23514`) |
| `message: GIFT_DATE_NOT_REACHED` | Hediye tarihi henüz gelmedi |
| `message: GIFT_DATE_ONLY_FORWARD` | Çekilişten sonra hediye tarihi öne çekilemez |
| `message: INVALID_GROUP_STATUS` | Grup bu geçiş için doğru aşamada değil |
| `message: GUESSING_NOT_STARTED` | Tahmin aşaması başlamadı |
| `message: GUESSING_LOCKED` | Eşleşmeler açıklandı, tahmin değiştirilemez |
| `message: CANNOT_GUESS_SELF` | Kişi kendini tahmin edemez (`code: 23514`) |
| `message: INVALID_GUESS_TARGET` | Tahmin edilen kişi grupta değil (`code: 23503`) |
| `message: NOT_REVEALED` | Eşleşmeler henüz açıklanmadı |
| `message: ALREADY_DRAWN` | Çekiliş zaten yapıldı |
| `message: NOT_ENOUGH_MEMBERS` | Grupta 3 kişiden az var |
| `message: DRAW_IMPOSSIBLE` | Yasaklar yüzünden geçerli dağılım yok |
| `code: 23514` | Alan kuralı ihlali (boş veya uzun metin, negatif bütçe) |
| `code: 23503` | Kişi o grubun üyesi değil |
| `code: 42501` | Giriş yapılmamış veya yetki yok |
