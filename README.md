# Kime Çıktı?

Yılbaşı temalı hediye çekilişi ve tahmin oyunu web uygulaması.

## Teknolojiler

- Vite + React + TypeScript
- Tailwind CSS
- React Router
- Supabase

## Kurulum ve Çalıştırma

1. Bağımlılıkları yükleyin:

~~~bash
npm ci
~~~

2. Ortam değişkenlerini hazırlayın:
   `.env.example` dosyasını kopyalayarak `.env` adında yeni bir dosya oluşturun ve Supabase bilgilerinizi girin:

~~~env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
~~~

3. Geliştirme sunucusunu başlatın:

~~~bash
npm run dev
~~~

4. Production derlemesi (build) alın:

~~~bash
npm run build
~~~