# Backend testleri

Testler gerçek yerel Supabase'e (Postgres, Auth, API) karşı çalışır. Docker Desktop açık olmalıdır.

```bash
cd tests/backend
npm ci
npm run db:start   # ilk seferde imajları indirir
npm run db:reset   # bütün migration'ları sıfırdan uygular
npm test
```

| Dosya | Kapsam |
|---|---|
| `k02-schema`, `k03-groups`, `k05-draw` | Şema kuralları, grup yönetimi, çekiliş |
| `k07-messages`, `k07-security` | Soru-cevap akışı; gönderen gizliliği ve erişim |
| `k08-gift-status` | Bireysel durumun gizliliği, toplu ilerleme |
| `k09-guessing` | Tarih, aşama ve yetki kuralları, açıklama öncesi gizlilik, eş zamanlılık |
| `review-k08-k09` | Berra'nın inceleme testleri: K08 ve K09 akışı, K07-K09 için giriş yapmamış erişim |
| `k11-security` | Tablo ve RPC izin listesi, gruplar arası izolasyon, giriş yapmamış erişim, gizli anahtar taraması |

Tek dosya çalıştırmak için: `node --test k09-guessing.test.js`

Yeni bir RPC eklendiğinde `k11-security.test.js` içindeki izin listesi testi hata verir; fonksiyonu listeye ekleyin ve erişim testini yazın.

`db:reset` yalnızca bilgisayarınızdaki yerel veritabanını siler, canlı projeye dokunmaz.
