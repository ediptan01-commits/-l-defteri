package com.olcudefteri.app;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Google Play uygulama içi güncelleme.
 * - Yeni sürüm varsa esnek güncelleme sorulur: indirme arka planda, bitince "Yeniden başlat" çubuğu.
 * - Yeni sürüm IMMEDIATE_AFTER_DAYS gündür yayındaysa (veya Play Console'da yüksek öncelikliyse) zorunlu güncelleme.
 * - Kullanıcı "Şimdi değil" derse aynı sürüm ASK_AGAIN_HOURS saat boyunca tekrar sorulmaz.
 * Yalnızca Google Play'den yüklenen kurulumlarda çalışır; diğerlerinde sessizce hiçbir şey yapmaz.
 */
final class UpdateHelper {
    interface Ui { void onDownloaded(); void onProgress(int percent); }

    static final int REQ_UPDATE = 704;
    private static final String TAG = "OlcuUpdate";
    private static final int IMMEDIATE_AFTER_DAYS = 5;
    private static final int HIGH_PRIORITY = 4;
    private static final long ASK_AGAIN_HOURS = 48;

    private final Activity activity;
    private final Ui ui;
    private final AppUpdateManager manager;
    private final SharedPreferences prefs;
    private boolean flowShowing;

    private final InstallStateUpdatedListener listener;

    UpdateHelper(Activity activity, Ui ui) {
        this.activity = activity;
        this.ui = ui;
        this.manager = AppUpdateManagerFactory.create(activity);
        this.prefs = activity.getSharedPreferences("app_update", Activity.MODE_PRIVATE);
        this.listener = state -> {
            int st = state.installStatus();
            if (st == InstallStatus.DOWNLOADING && state.totalBytesToDownload() > 0) {
                ui.onProgress((int) (100 * state.bytesDownloaded() / state.totalBytesToDownload()));
            } else if (st == InstallStatus.DOWNLOADED) {
                ui.onDownloaded();
            }
        };
        manager.registerListener(listener);
    }

    /** Açılıştan biraz sonra kontrol eder; ilk ekranın yüklenmesini geciktirmez. */
    void checkSoon() { new Handler(Looper.getMainLooper()).postDelayed(this::check, 2500); }

    private void check() {
        if (activity.isFinishing() || flowShowing) return;
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.installStatus() == InstallStatus.DOWNLOADED) { ui.onDownloaded(); return; }
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) return;
            Integer days = info.clientVersionStalenessDays();
            boolean urgent = info.updatePriority() >= HIGH_PRIORITY || (days != null && days >= IMMEDIATE_AFTER_DAYS);
            if (urgent && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                start(info, AppUpdateType.IMMEDIATE);
            } else if (info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) && shouldAsk(info.availableVersionCode())) {
                start(info, AppUpdateType.FLEXIBLE);
            }
        }).addOnFailureListener(e -> Log.i(TAG, "Güncelleme kontrolü yapılamadı: " + e.getMessage()));
    }

    /** Uygulama öne geldiğinde: indirilmiş güncellemeyi hatırlat, yarıda kalan zorunlu güncellemeyi sürdür. */
    void onResume() {
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.installStatus() == InstallStatus.DOWNLOADED) ui.onDownloaded();
            else if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS)
                start(info, AppUpdateType.IMMEDIATE);
        });
    }

    void onActivityResult(int requestCode, int resultCode) {
        if (requestCode != REQ_UPDATE) return;
        flowShowing = false;
        if (resultCode != Activity.RESULT_OK) Log.i(TAG, "Güncelleme ertelendi: " + resultCode);
    }

    void completeUpdate() { manager.completeUpdate(); }

    void destroy() { manager.unregisterListener(listener); }

    private boolean shouldAsk(int versionCode) {
        String key = "asked_" + versionCode;
        long last = prefs.getLong(key, 0);
        if (System.currentTimeMillis() - last < ASK_AGAIN_HOURS * 3600_000L) return false;
        prefs.edit().putLong(key, System.currentTimeMillis()).apply();
        return true;
    }

    private void start(AppUpdateInfo info, int type) {
        try {
            flowShowing = true;
            manager.startUpdateFlowForResult(info, activity, AppUpdateOptions.newBuilder(type).build(), REQ_UPDATE);
        } catch (Exception e) {
            flowShowing = false;
            Log.w(TAG, "Güncelleme ekranı açılamadı", e);
        }
    }
}
