# Sayna Tour — Next.js (App Router)

## Ishga tushirish

```bash
npm install
cp .env.example .env.local   # keyin .env.local ichidagi qiymatlarni to'ldiring
npm run dev                  # http://localhost:3000
```

Production uchun: `npm run build && npm start` (yoki Vercel'ga yuklang va Environment Variables bo'limiga `.env.local` dagi qiymatlarni kiriting).

## Tuzilishi

| Fayl | Vazifasi |
|---|---|
| `app/page.tsx` | Bosh sahifa: hero, afzalliklar, video-fikrlar, ariza formasi |
| `app/rahmat/page.tsx` | Rahmat sahifasi: animatsiya + 10 soniyalik sanoq, keyin Telegram kanalga o'tadi |
| `app/api/lead/route.ts` | Formani qabul qiladi → Telegram botga yuboradi → Meta CAPI ga `Lead` yuboradi |
| `components/LeadForm.tsx` | Ism + telefon (+998 niqobi), Pixel `Lead` hodisasi |
| `components/MetaPixel.tsx` | Meta Pixel (PageView) |
| `lib/meta-capi.ts` | Conversions API (telefon va ism SHA-256 bilan shifrlanadi) |
| `lib/telegram.ts` | Telegram botga xabar |
| `public/videos/` | Mijozlar video-fikrlari va ularning muqova rasmlari |

## Telegram bot sozlash

1. @BotFather → `/newbot` → tokenni `TELEGRAM_BOT_TOKEN` ga qo'ying.
2. Arizalar keladigan guruhga botni qo'shing (kanal bo'lsa — admin qiling).
3. Guruhga biror xabar yozing va `https://api.telegram.org/bot<TOKEN>/getUpdates` ni oching — `chat.id` ni `TELEGRAM_CHAT_ID` ga qo'ying.

## Meta Pixel + CAPI

- `NEXT_PUBLIC_META_PIXEL_ID` — Events Manager'dagi Pixel ID.
- `META_CAPI_ACCESS_TOKEN` — Events Manager → Settings → Conversions API → Generate access token.
- Sinash uchun `META_TEST_EVENT_CODE` ga Test Events kodini qo'ying, tekshirib bo'lgach bo'sh qoldiring.
- Pixel va CAPI bir xil `eventID` bilan yuboriladi, shuning uchun Meta bitta ariza deb hisoblaydi.

## Matnlarni o'zgartirish

Matnlar `app/page.tsx` va `app/rahmat/page.tsx` ichida. Ranglar `app/globals.css` boshidagi `:root` da.
Videolarni almashtirish uchun `public/videos/otzivN.mp4` va `otzivN.jpg` fayllarini almashtiring.

## Sotuvlarni Metaga yuborish (Purchase)

1. Har bir ariza Telegramga **«✅ Sotib oldi»** tugmasi bilan keladi.
2. Mijoz to'lov qilgach menejer tugmani bosadi → bot summani so'raydi.
3. Bot xabariga **javob (reply)** qilib summa yoziladi: `1200$` yoki `14 500 000` (so'm, `UZS_PER_USD` kursi bo'yicha dollarga o'giriladi).
4. Sayt Metaga `Purchase` hodisasini yuboradi (telefon SHA-256 bilan shifrlanadi) va tugma «✅ Sotildi — …» ga almashadi.

Sayt internetga joylangandan keyin **bir marta** webhook'ni ulang:

```bash
node scripts/telegram-webhook.mjs https://saynatour.uz
```

## Savol-javobli forma va qo'shimcha hodisalar

- Forma 4 qadamli: qachon, necha kishi, byudjet, keyin ism + telefon (+ ixtiyoriy "qayerga"). Savollarni `components/LeadForm.tsx` boshidagi `QUESTIONS` ro'yxatidan o'zgartirasiz.
- Javoblar Telegramdagi ariza xabarida ko'rinadi.
- Telegramda ikki tugma: **⭐ Sifatli mijoz** → Metaga `QualifiedLead`, **✅ Sotib oldi** → `Purchase`.
- Telefon / Telegram / Instagram havolasi bosilganda Pixel `Contact` hodisasini yuboradi.
- Telefonda ekran pastida "Ariza qoldirish" va qo'ng'iroq tugmasi doim turadi.
