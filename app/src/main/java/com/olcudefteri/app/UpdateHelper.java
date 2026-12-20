package com.olcudefteri.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Yeni sürüm bildirimi.
 * Google Play'de yeni sürüm olup olmadığını uygulama içi güncelleme API'siyle öğrenir, ama Play'in penceresi yerine
 * uygulamanın kendi "Yeni sürüm mevcut" penceresini gösterir (window.appUpdateAvailable).
 * "Güncelle": Play'in uygulama içinde indirip kuran ekranı açılır; olmazsa Play Store sayfası açılır.
 * "Daha sonra": aynı sürüm ASK_AGAIN_HOURS saat sorulmaz. Sürüm IMMEDIATE_AFTER_DAYS gündür yayındaysa veya
 * Play'e yüksek öncelikle gönderildiyse pencere "Daha sonra" düğmesi olmadan, her açılışta gösterilir.
 * Yalnızca Google Play'den yüklenen kurulumlarda çalışır; diğerlerinde sessizce hiçbir şey yapmaz.
 */
final class UpdateHelper {
    interface Ui { void onAvailable(int versionCode, String currentVersion, boolean required); }

    static final int REQ_UPDATE = 704;
    private static final String TAG = "OlcuUpdate";
    private static final int IMMEDIATE_AFTER_DAYS = 5;
    private static final int HIGH_PRIORITY = 4;
    private static final long ASK_AGAIN_HOURS = 48;

    private final Activity activity;
    private final Ui ui;
    private final AppUpdateManager manager;
    private final SharedPreferences prefs;
    private AppUpdateInfo lastInfo;
    private boolean flowShowing;

    UpdateHelper(Activity activity, Ui ui) {
        this.activity = activity;
        this.ui = ui;
        this.manager = AppUpdateManagerFactory.create(activity);
        this.prefs = activity.getSharedPreferences("app_update", Activity.MODE_PRIVATE);
    }

    /** Açılıştan biraz sonra kontrol eder; ilk ekranın yüklenmesini geciktirmez. */
    void checkSoon() { new Handler(Looper.getMainLooper()).postDelayed(this::check, 2500); }

    private void check() {
        if (activity.isFinishing() || flowShowing) return;
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) return;
            lastInfo = info;
            Integer days = info.clientVersionStalenessDays();
            boolean required = info.updatePriority() >= HIGH_PRIORITY || (days != null && days >= IMMEDIATE_AFTER_DAYS);
            if (!required && snoozed(info.availableVersionCode())) return;
            ui.onAvailable(info.availableVersionCode(), currentVersion(), required);
        }).addOnFailureListener(e -> Log.i(TAG, "Güncelleme kontrolü yapılamadı: " + e.getMessage()));
    }

    /** "Güncelle" düğmesi. */
    void startUpdate() {
        AppUpdateInfo info = lastInfo;
        if (info != null && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
            try {
                flowShowing = true;
                manager.startUpdateFlowForResult(info, activity, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(), REQ_UPDATE);
                return;
            } catch (Exception e) {
                flowShowing = false;
                Log.w(TAG, "Play güncelleme ekranı açılamadı", e);
            }
        }
        openStore();
    }

    /** "Daha sonra" düğmesi. */
    void later() {
        if (lastInfo != null) prefs.edit().putLong("later_" + lastInfo.availableVersionCode(), System.currentTimeMillis()).apply();
    }

    /** Uygulama öne geldiğinde yarıda kalan güncellemeyi sürdürür. */
    void onResume() {
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS && !flowShowing) {
                lastInfo = info;
                startUpdate();
            }
        });
    }

    void onActivityResult(int requestCode, int resultCode) {
        if (requestCode != REQ_UPDATE) return;
        flowShowing = false;
        if (resultCode != Activity.RESULT_OK) Log.i(TAG, "Güncelleme yapılmadı: " + resultCode);
    }

    private boolean snoozed(int versionCode) {
        long last = prefs.getLong("later_" + versionCode, 0);
        return System.currentTimeMillis() - last < ASK_AGAIN_HOURS * 3600_000L;
    }

    private String currentVersion() {
        try { return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName; }
        catch (Exception e) { return ""; }
    }

    private void openStore() {
        String pkg = activity.getPackageName();
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)).setPackage("com.android.vending"));
        } catch (Exception e) {
            try { activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg))); }
            catch (Exception ignored) { }
        }
    }
}
