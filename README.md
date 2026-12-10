# Ölçü Defteri

Şantiye ölçüleri, notlar, malzemeler, yapılacaklar ve teklif/hakediş için Android uygulaması
(Java WebView kabuğu + `app/src/main/assets` altındaki HTML/JS arayüzü).

## Yapı
- `app/` – Android projesi. Arayüz: `app/src/main/assets/index.html`, `assets/app.js`, `assets/auth.js`, `assets/store.js`
- `tests/` – Node ile çalışan testler: `for t in tests/*.js; do node "$t"; done`
- `index.html`, `privacy-policy.html`, `hesap-silme.html`, `app-ads.txt` – GitHub Pages sitesi (kökte kalmalı)
- `docs/` – Play Console ve sürüm notları

## Derleme
- Her push'ta **CI** iş akışı testleri çalıştırır ve imzasız debug APK üretir.
- İmzalı APK/AAB: Actions → "Olcu Defteri - Imzali APK ve AAB" → Run workflow,
  ya da `app/build.gradle` içindeki `versionName` ile aynı etiketi gönder: `git tag v2.8.0 && git push origin v2.8.0`.
  Gerekli secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

## Eski sürümler
v2.7.26'ya kadar olan kaynak zip arşivleri git geçmişinde durur (`git log -- '*.zip'`).
