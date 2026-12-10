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
