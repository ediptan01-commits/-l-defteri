ÖLÇÜ DEFTERİ PRO 2.7.26 - GOOGLE PLAY PRODUCTION RELEASE CANDIDATE

Android uygulama kimliği: com.olcudefteri.app
versionName: 2.7.26
versionCode: 80

Bu ZIP, tam Android Studio / Gradle kaynak projesidir. APK ve AAB üretmek için GitHub deposuna yükleyin ve Actions bölümünden "Olcu Defteri 2.7.26 - APK ve AAB" iş akışını çalıştırın.

Gerekli GitHub Actions secrets:
- ANDROID_KEYSTORE_BASE64: Play App Signing ile kullanılan upload keystore dosyasının Base64 içeriği
- ANDROID_KEYSTORE_PASSWORD: keystore parolası
- ANDROID_KEY_ALIAS: anahtar alias'ı
- ANDROID_KEY_PASSWORD: anahtar parolası

Yeni bir upload keystore üretmeyin. Uygulamanın mevcut Play Console upload key'i kullanılmalıdır; farklı anahtar Play'e yüklemeyi engeller.

Google Play Console ürünleri:
- Tek seferlik ürün: olcu_defteri_pro (INAPP)
- Abonelik ürünü: olcu_defteri_pro_abonelik (SUBS)
- Aylık base plan: monthly
- Yıllık base plan: yearly

Uygulama içi ürün ayrıntıları INAPP ve SUBS için ayrı ayrı sorgulanır. Aylık ve yıllık fiyatlar abonelik ürünü içindeki ilgili base plan teklifinden alınır.

Güvenlik: config.json içindeki Supabase publishable/anon anahtarı istemci uygulamasında kullanılmak üzere tasarlanmıştır; servis rolü/secret anahtarı değildir. Google servis hesabı anahtarı veya özel backend secret'ı uygulama ZIP'ine eklenmemelidir. Üretimde satın alma token'ları sunucu tarafında Google Play Developer API ile doğrulanmalıdır.

