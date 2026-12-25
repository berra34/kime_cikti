# Backend güvenlik testi sonuçları (K11)

Tarih: 24 Aralık 2026. Ortam: yerel Supabase (Postgres 17, gerçek Auth ve API). Kapsam: K02, K03, K05.
Sonuç: 54 testin tamamı başarılı. Çalıştırma adımları: [`tests/backend/README.md`](../tests/backend/README.md).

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
| Gizli soru-cevap akışının erişim testleri | **Bekliyor: K07 henüz yazılmadı** |

## Testlerin güvenilirliği

Korumalar yerel veritabanında tek tek bilerek bozuldu; her seferinde en az bir test hata verdi: çekiliş kilidi, katılma kilidi, iki yönlü yasak, sahip kontrolü, `assignments` erişimi, `group_members` erişimi.

## Kapsam dışı ve bilinen sınırlar

- Canlı Supabase projesi test edilmedi; henüz oluşturulmadı.
- E-posta doğrulaması kapalı olduğu için kişi, kendisine ait olmayan bir e-postayla kayıt olabilir. Grup erişimi e-postaya değil davet koduna bağlıdır. "Şifremi unuttum" akışı SMTP gerektirir.
- Supabase panelini veya `service_role` anahtarını kullanabilen proje yöneticileri eşleşmeleri görebilir.
- Çok sayıda yasak veya 3 kişilik grup, eşleşmelerin mantıkla tahmin edilmesine yol açabilir.

## Yeni modül eklerken

K07, K08 ve K09 yeni bir yetki açtığında `k11-security.test.js` içindeki yetki listesi testleri hata verir. Bu beklenen davranıştır: yeni yetkiyi listeye bilinçli olarak ekleyin ve erişim testini yazın.
