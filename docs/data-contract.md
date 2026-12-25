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
| `gift_status` | `group_id`, `giver_id`, `state` (`not_selected`, `selected`, `bought`, `wrapped`), `updated_at` | K08. Satır yoksa `not_selected` |
| `guesses` | `group_id`, `guesser_id`, `guessed_giver_id`, `created_at` | K09. Kişi başına tek tahmin |

## Efe için notlar (K07, K08, K09)

- `messages` alıcıyı tutmaz; alıcı `assignments` üzerinden bulunur. `giver_id` gönderenin kimliğidir, **alıcıya dönen veride bulunmamalıdır**.
- `assignments`, `messages`, `gift_status` ve `guesses` tablolarına `select` yetkisi vermeyin. Yalnızca gerekli alanları döndüren `security definer` fonksiyon yazın.
