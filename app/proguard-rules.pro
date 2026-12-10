# WebView JavaScript bridges are discovered by the @JavascriptInterface annotation.
# Keep the annotated methods and their runtime annotations when R8 is enabled.
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
# Uygulamanın kendi sınıfları küçük; WebView köprüleri ve Billing geri çağrıları
# yansıma ile çağrıldığı için isimleri korunur. Kütüphaneler kendi tüketici kurallarını getirir.
-keep class com.olcudefteri.app.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod,*Annotation*

# WorkManager (AdMob dolaylı kullanır) Room veritabanını yansıma ile oluşturur.
# R8 tam modu bu sınıfları silince uygulama açılışta çöküyordu:
# "Failed to create an instance of androidx.work.impl.WorkDatabase".
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.work.ListenableWorker { public <init>(android.content.Context, androidx.work.WorkerParameters); }
-keep class * extends androidx.startup.Initializer { <init>(); }
-keepclassmembers class * extends androidx.room.RoomDatabase { *; }
