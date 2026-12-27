# Backend güvenlik testi sonuçları (K11)

Tarih: 27 Aralık 2026. Ortam: yerel Supabase (Postgres 17, gerçek Auth ve API). Kapsam: K02, K03, K05, K07, K08, K09. K06 yeni bir veritabanı fonksiyonu eklemez, K05 fonksiyonlarını kullanır.
Test edilen kod: `develop` (`851e95f`) + #25 (`7b1a41f`), #26 (`7665260`), #27 (`14b1304`) ve #28 (`8fdb48d`). Bu PR'lar değişirse testler yeniden çalıştırılmalıdır.
Sonuç: 98 testin tamamı başarılı; 7 tanesi Berra'nın incelemede yazdığı bağımsız testlerdir (`review-k08-k09.test.js`). Testlerde bulunan 1 açık düzeltildi (aşağıda). Çalıştırma adımları: [`tests/backend/README.md`](../tests/backend/README.md).

| Kontrol | Sonuç |
|---|---|
| Bütün tablolarda RLS açık; istemci rollerinin tablo ve fonksiyon yetkileri beklenen listeyle birebir aynı | Başarılı |
| Grup sahibi ve standart üye yetkileri ayrı | Başarılı |
| Giriş yapmamış kullanıcı hiçbir tabloya ve fonksiyona erişemez | Başarılı |
| Farklı grupların verileri birbirine kapalı | Başarılı |
| Grup sahibi dahil kimse eşleşme tablosunu okuyamaz (doğrudan, ilişkili sorgu veya filtreyle) | Başarılı |
| Değiştirilmiş oturum belirteci ve başkasının kimliğiyle istek reddedilir | Başarılı |
| Çekiliş: 3-80 kişilik gruplar, yasaklar, imkansız durum, yetkisiz ve tekrar eden istek | Başarılı |
| Eş zamanlı çekiliş, katılma ve yasak ekleme (her yarış 10 kez) | Başarılı |
| Repoda ve git geçmişinde gizli anahtar yok | Başarılı |
| `messages` tablosu istemciye kapalı | Başarılı |
| K07: hiçbir yanıtta gönderen kimliği yok; mesajı yalnızca göndereni ve alıcısı görür, yalnızca alıcısı cevaplar | Başarılı |
| K07: hata yanıtı bir mesajın var olup olmadığını ele vermez; farklı grupların mesajları karışmaz | Başarılı |
| K08: kişi yalnızca kendi hazırlık durumunu görür ve değiştirir; toplu ilerleme yalnızca iki sayı döndürür ve doğru sayar | Başarılı |
| K09: tahmin aşaması `gift_at` öncesinde başlamaz; aşamalar atlanamaz, geri alınamaz, yalnızca sahibi ilerletir | Başarılı |
| K09: açıklamadan önce sahip dahil kimse eşleşmeleri, başkasının tahminini veya tahmininin doğruluğunu göremez | Başarılı |
| K09: eş zamanlı başlatma, açıklama ve tahmin; açıklama sürerken gelen tahmin reddedilir | Başarılı |

## Bulunan ve düzeltilen açık: hediye tarihini geçmişe çekerek erken açıklama

Grup sahibi `drawn` durumunda `gift_at` alanını geçmişe alıp `start_guessing_phase` tarih kontrolünü aşabiliyor, ardından `reveal_matches` ile bütün eşleşmeleri açabiliyordu.

- **Düzeltme:** `20261227100000_k11_gift_date_guard.sql`. Çekilişten sonra tarih istemciden yalnızca ileri alınabilir; aksi halde `GIFT_DATE_ONLY_FORWARD` döner. Çekilişle aynı anda gelen değişiklik de reddedilir.
- **Doğrulama:** Yeni testler düzeltmeden önce hata verdi, sonra geçti.

## Testlerin güvenilirliği

Korumalar yerel veritabanında tek tek bilerek bozuldu; her seferinde en az bir test hata verdi: çekiliş kilidi, katılma kilidi, iki yönlü yasak, sahip kontrolü, `assignments` erişimi, `group_members` erişimi.

K07-K09 için aynı işlem 12 korumayla yapıldı, hepsi yakalandı: mesajlarda alıcı ve gönderen filtresi, cevaplama yetkisi, kendi hazırlık durumu filtresi, paketlenen sayımı, ilerlemede üyelik kontrolü, tarih kontrolü, başlatma ve tahmin kilitleri, açıklamada sahip kontrolü, açıklama öncesi sonuç engeli, kendi tahmini filtresi.

## Kapsam dışı ve bilinen sınırlar

- Hediye tarihi çekilişten önce serbestçe seçilir; sahip yakın veya geçmiş bir tarih belirleyip çekiliş yaparsa tahmin aşaması hemen başlatılabilir. Üyeler tarihi görür.
- Çekilişten sonra yanlışlıkla çok ileri alınan tarihi sahip geri alamaz; proje yöneticisinin düzeltmesi gerekir.
- Bu testler canlı Supabase projesinde çalıştırılmadı.
- Arayüz bileşenleri test edilmedi; kapsam veritabanı ve API'dir.
- Toplu ilerleme sayısını sürekli izleyen biri, sayının arttığı anı başka bilgilerle birleştirip kimin paketlediğini tahmin edebilir.
- E-posta doğrulaması kapalı olduğu için kişi, kendisine ait olmayan bir e-postayla kayıt olabilir. Grup erişimi e-postaya değil davet koduna bağlıdır. "Şifremi unuttum" akışı SMTP gerektirir.
- Supabase panelini veya `service_role` anahtarını kullanabilen proje yöneticileri eşleşmeleri görebilir.
- Çok sayıda yasak veya 3 kişilik grup, eşleşmelerin mantıkla tahmin edilmesine yol açabilir.

## Yeni modül eklerken

Yeni bir modül yetki açtığında `k11-security.test.js` içindeki yetki listesi testleri hata verir. Bu beklenen davranıştır: yeni yetkiyi listeye bilinçli olarak ekleyin ve erişim testini yazın.
