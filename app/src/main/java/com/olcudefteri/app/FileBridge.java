package com.olcudefteri.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import androidx.core.content.FileProvider;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * Fotoğrafları uygulamanın özel klasöründe dosya olarak saklar (localStorage kotasını doldurmaz)
 * ve dışa aktarılan dosyaları (yedek, Excel/CSV) Android paylaşım ekranıyla gönderir.
 * JS adı: AndroidFiles
 */
final class FileBridge {
    static final String AUTHORITY = "com.olcudefteri.app.files";
    private final Activity activity;

    FileBridge(Activity activity) { this.activity = activity; }

    private static String safeName(String s, String fallback) {
        String v = s == null ? "" : s.replaceAll("[^A-Za-z0-9._-]", "_");
        if (v.isEmpty() || v.startsWith(".")) v = fallback;
        return v.length() > 120 ? v.substring(0, 120) : v;
    }

    private File photoDir() {
        File d = new File(activity.getFilesDir(), "photos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static byte[] decodeDataUrl(String dataUrl) {
        String s = dataUrl == null ? "" : dataUrl;
        int comma = s.indexOf(',');
        if (s.startsWith("data:") && comma > 0) s = s.substring(comma + 1);
        return Base64.decode(s, Base64.DEFAULT);
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        in.close();
        return out.toByteArray();
    }

    @JavascriptInterface public boolean savePhoto(String id, String dataUrl) {
        try (FileOutputStream out = new FileOutputStream(new File(photoDir(), safeName(id, "photo") + ".jpg"))) {
            out.write(decodeDataUrl(dataUrl));
            return true;
        } catch (Exception e) { return false; }
    }

    @JavascriptInterface public String readPhoto(String id) {
        File f = new File(photoDir(), safeName(id, "photo") + ".jpg");
        if (!f.isFile()) return "";
        try {
            return "data:image/jpeg;base64," + Base64.encodeToString(readAll(new FileInputStream(f)), Base64.NO_WRAP);
        } catch (Exception e) { return ""; }
    }

    @JavascriptInterface public boolean deletePhoto(String id) {
        return new File(photoDir(), safeName(id, "photo") + ".jpg").delete();
    }

    /** base64 içeriği geçici dosyaya yazar ve paylaşım ekranını açar. */
    @JavascriptInterface public boolean shareFile(String fileName, String mime, String base64) {
        try {
            File dir = new File(activity.getCacheDir(), "exports");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, safeName(fileName, "olcu-defteri.dat"));
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(decodeDataUrl(base64)); }
            Uri uri = FileProvider.getUriForFile(activity, AUTHORITY, f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri(f.getName(), uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.runOnUiThread(() -> {
                try { activity.startActivity(Intent.createChooser(send, f.getName())); } catch (Exception ignored) {}
            });
            return true;
        } catch (Exception e) { return false; }
    }

    /** Kamera için geçici çıktı dosyası. */
    Uri newCameraUri() {
        File dir = new File(activity.getCacheDir(), "camera");
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, "foto_" + System.currentTimeMillis() + ".jpg");
        return FileProvider.getUriForFile(activity, AUTHORITY, f);
    }
}
