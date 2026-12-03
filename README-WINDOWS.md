# FURQON Online — Windows 10 / 11 (x64)

Electron asosidagi ilova: veb-versiyadagi hamma imkoniyat + Windows'ga xos ishlar.
Ikki xil paket bor:
- `FURQON-Online-Windows-x64.zip` — **Windows 10 / 11 (64-bit)**, eng yangi dvigatel.
- `FURQON-Online-Win8.1-x86.zip` — **Windows 8.1 (32-bit)**; Windows 7/8/10/11 (32-bit) da ham ishlaydi. Eski dvigatel (Electron 22) ishlatadi, shuning uchun u yangilanish xavfsizligi jihatidan 10/11 versiyadan past — imkon bo'lsa yangi Windows'da x64 versiyani qo'llang.

## O'rnatish (administrator shart emas)
1. kerakli `.zip` ni oching (papkaga chiqaring).
2. `ORNATISH.bat` ni ikki marta bosing → ilova `%LocalAppData%\Programs\FURQON Online` ga o'rnatiladi, ish stoli va Start menyuda yorliq paydo bo'ladi, `.fur` fayllar FURQON bilan bog'lanadi.
3. Endi istalgan `.fur` faylni ikki marta bossangiz (yoki sichqonchaning o'ng tugmasi → "Open with" → FURQON) ilovada ochiladi.

Ilova imzolanmagan, shuning uchun birinchi ishga tushirishda Windows SmartScreen "Windows protected your PC" deb chiqishi mumkin: **More info → Run anyway**.
O'chirish: Sozlamalar → Ilovalar → FURQON Online (yoki papkadagi `uninstall.ps1`).

## Yozuvlar
Dars yozuvlari avtomatik `Videolar\FURQON Recordings` papkasiga saqlanadi va ilovaning "Yozuvlar" bo'limida ko'rinadi (ichki pleyer, tezlik, o'chirish). "Papkada ko'rsatish" tugmasi Explorer'da faylni ochadi.

## Ekran / oyna ulashish va yozish
Jonli darsda "Ekranni ulashish" tugmasini bossangiz, o'zingiz tanlagan ekran yoki oyna (masalan HTML sahifa ochilgan brauzer) o'quvchilarga ko'rinadi. "Yozib olish" oynasida ham "Ekran yoki oyna" ni tanlash va "Yuzimni qo'shish" mumkin. Tanlash oynasida "Kompyuter ovozini ham ulash" belgisi bor (Windows).

## Yangilanish
Veb qismi yangilanganda (GitHub Pages `latest.json`) ilova uni o'zi yuklab oladi — qayta o'rnatish shart emas. Qo'lda: "Yangilanishni tekshirish".
`desktop/config.json` dagi `updateUrl` — yangilanish sayti manzili (workflow uni avtomatik yozadi).

## Yig'ish
- Linux/Mac/Windows'da ko'chma `.zip`: `bash scripts/build-win.sh` (x64, natija: `desktop/dist-win/`) va `bash scripts/build-win81.sh` (Windows 8.1 x86, natija: `desktop/dist-win81/`).
- To'liq o'rnatuvchi (`Setup.exe`, NSIS): GitHub → Actions → **FURQON Windows** → Run workflow (Windows kompyuterda `WIN_TARGETS="nsis zip" bash scripts/build-win.sh` ham ishlaydi).
