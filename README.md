# Ölçü Defteri Pro

İnşaat ustaları için ölçü defteri: proje ve ölçü kaydı, cihaz içinde çalışan şantiye asistanı, sesli giriş, Google ile giriş, PRO abonelik ve reklam.

- **Paket:** `com.olcudefteri.app`
- **Sürüm:** 2.7.26 (versionCode 80)
- **Android:** 8.0 (API 26) ve üzeri, hedef API 36

## Klasör yapısı

```
app/                         Android uygulaması
  src/main/java/...          MainActivity, BillingManager, WebSettingsCompat
  src/main/assets/           Arayüz (index.html, assets/app.js, auth.js, style.css)
  src/main/assets/config.json  Supabase ve Google istemci ayarları (yalnızca herkese açık anahtarlar)
tests/                       Node.js ile çalışan ücretsiz özellik testi
docs/                        Sürüm notları, Google girişi ve Play Console abonelik kurulumu
.github/workflows/           ci.yml (her push) ve build-apk.yml (elle, imzalı sürüm)
index.html, privacy-policy.html, hesap-silme.html, app-ads.txt
                             Web sayfaları ve AdMob doğrulaması (adresleri değişmesin diye kökte)
```

## Test

```bash
node tests/free_features_smoke.js
```

## Derleme

- **Her push:** "Kontrol - test ve debug APK" iş akışı testi çalıştırır ve debug APK üretir.
- **Mağaza sürümü:** Actions → "Olcu Defteri 2.7.26 - APK ve AAB" → *Run workflow*. İmzalı APK ve AAB üretir.

İmzalı sürüm için gereken GitHub secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Mevcut Play Console yükleme anahtarı kullanılmalı; yeni anahtar üretmeyin.

Yerelde: Android SDK 36, Java 17 ve Gradle 9.1 ile `gradle assembleDebug`.

## Yeni sürüm çıkarırken

1. `app/build.gradle` içinde `versionCode` ve `versionName` değerlerini artırın.
2. `.github/workflows/build-apk.yml` içindeki sürüm kontrolü satırlarını ve artifact adını güncelleyin.
3. `docs/surum-notlari.md` dosyasına notları ekleyin.

Kaynağı artık zip olarak yüklemeyin; değişiklikleri doğrudan bu klasörlerde yapın. Eski zip sürümleri git geçmişinde duruyor (`8b55ddd` commit'i).
