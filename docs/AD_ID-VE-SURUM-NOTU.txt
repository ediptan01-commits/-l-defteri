Olcu Defteri 2.7.26 / versionCode 80

2.7.26: Google giriş düzeltmesi korunmuştur: ilk seçici 10 saniyede yanıt vermezse ikinci Google seçicisi denenir, bu da yanıt vermezse güvenli tarayıcı akışına geçilir. Bu paket üretim sürümü adayıdır; versionCode 80 dahili testte kullanılan 77 sürümünden yüksektir. Bu kaynak kodu tek başına Google Cloud ve Supabase OAuth ayarlarını değiştirmez.

Google Credential Manager yerel hesap seçicisi için 10 saniyelik süre sınırı vardır. Yanıt gelmezse Sign in with Google akışı açılır. Bu ikinci seçici 10 saniyede yanıt vermezse güvenli Supabase PKCE tarayıcı girişine geçilir. Yetkilendirme kodu doğrulaması da 10 saniyede yanıt vermezse hata gösterir.

Google Cloud OAuth kurulumu yine gereklidir: aynı projede Web istemci kimliği, paket adı com.olcudefteri.app ile Android istemcileri ve Play uygulama imzalama sertifikalarının SHA-1 değerleri. OAuth uygulaması Test durumundaysa kullanılacak hesap Test kullanıcılarına eklenmelidir.

R8 ve kaynak küçültme kapalıdır. Bu arşiv kaynak kodu ve GitHub Actions iş akışını içerir; AAB burada derlenmemiştir.
