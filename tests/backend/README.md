# Backend testleri

Testler gerçek yerel Supabase'e (Postgres, Auth, API) karşı çalışır. Docker Desktop açık olmalıdır.

```bash
cd tests/backend
npm ci
npm run db:start   # ilk seferde imajları indirir
npm run db:reset   # bütün migration'ları sıfırdan uygular
npm test
```

`db:reset` yalnızca bilgisayarınızdaki yerel veritabanını siler, canlı projeye dokunmaz.
