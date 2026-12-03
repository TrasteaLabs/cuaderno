package com.trastealabs.cuaderno;

import android.annotation.SuppressLint;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Scanner;

/**
 * Sincronizar con la app cerrada (D67): tras tocar el widget o la notificación del sueño, en cuanto hay
 * conexión, Android abre `headless.html` en un WebView sin pantalla. Esa
 * página es la propia app: pasa los toques al cuaderno y sube lo nuevo a la carpeta de Drive. Si la app
 * está delante, no hace nada: lo hace ella.
 */
public class SleepSyncJob extends JobService {
    private static final String TAG = "CuadernoSync";
    private static final int JOB_ID = 6701;
    /** Unos segundos, como la app tras un cambio: dos toques seguidos van juntos. */
    private static final long DELAY_MS = 3_000L;
    private static final long TIMEOUT_MS = 2 * 60_000L;
    private static final String ORIGIN = "https://localhost";

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private HeadlessBridge bridge;
    private JobParameters params;
    private final Runnable timeout = () -> finish("{\"state\":\"retry\",\"error\":\"Tiempo agotado\"}");
    /** Un toque mientras se está subiendo otro: va en otra vuelta al terminar (no se corta la que está en marcha). */
    private static volatile boolean again;

    /** Tras cada toque: vuelve a contar desde ahora, así varios toques seguidos van juntos. */
    static void schedule(Context ctx) {
        // Volver a programarlo pararía el que está en marcha a medias.
        if (SleepWidget.isBackgroundBusy()) {
            again = true;
            return;
        }
        JobScheduler js = ctx.getSystemService(JobScheduler.class);
        if (js == null) return;
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(ctx, SleepSyncJob.class))
            .setMinimumLatency(DELAY_MS)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setBackoffCriteria(60_000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
            .setPersisted(true)
            .build();
        js.schedule(job);
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        if (MainActivity.isVisible() || !HeadlessBridge.dbFile(this).exists()) return false;
        params = p;
        SleepWidget.setBackgroundBusy(true);
        try {
            start();
        } catch (Exception e) {
            // Sin WebView (se está actualizando): se reintenta más tarde.
            Log.w(TAG, "No se pudo abrir la página sin pantalla", e);
            SleepWidget.setBackgroundBusy(false);
            params = null;
            return false;
        }
        main.postDelayed(timeout, TIMEOUT_MS);
        return true;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void start() {
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        bridge = new HeadlessBridge(this, (result) -> main.post(() -> finish(result)));
        web.addJavascriptInterface(bridge, "CuadernoNative");
        String dev = devServer();
        if (dev == null) web.setWebViewClient(new AssetsClient());
        web.loadUrl((dev != null ? dev : ORIGIN) + "/headless.html");
    }

    private void finish(String result) {
        if (params == null) return;
        main.removeCallbacks(timeout);
        JobParameters p = params;
        params = null;
        cleanup();
        boolean retry = false;
        try {
            JSONObject r = new JSONObject(result);
            retry = "retry".equals(r.optString("state"));
            if (r.optInt("applied") > 0 || r.optInt("sent") > 0) SleepWidget.markBackground(this);
        } catch (Exception ignored) {
            // Un resultado ilegible no se reintenta: la app lo hará al abrirse.
        }
        Log.i(TAG, result);
        SleepWidget.setBackgroundBusy(false);
        SleepWidget.render(this);
        // Si la app sigue viva detrás, que vuelva a leer el cuaderno al volver a ella.
        SleepWidgetPlugin.notifyQueued();
        jobFinished(p, retry);
        if (again) {
            again = false;
            schedule(this);
        }
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        main.removeCallbacks(timeout);
        params = null;
        cleanup();
        SleepWidget.setBackgroundBusy(false);
        return true;
    }

    private void cleanup() {
        if (bridge != null) bridge.close();
        bridge = null;
        if (web != null) {
            web.stopLoading();
            web.removeJavascriptInterface("CuadernoNative");
            web.destroy();
        }
        web = null;
    }

    /** En desarrollo (`CAP_DEV_SERVER=1`), la página se sirve desde Vite, como el resto de la app. */
    private String devServer() {
        try (InputStream in = getAssets().open("capacitor.config.json"); Scanner s = new Scanner(in, StandardCharsets.UTF_8.name()).useDelimiter("\\A")) {
            JSONObject server = new JSONObject(s.hasNext() ? s.next() : "{}").optJSONObject("server");
            String url = server != null ? server.optString("url", "") : "";
            return url.isEmpty() ? null : url.replaceAll("/+$", "");
        } catch (Exception e) {
            return null;
        }
    }

    /** Sirve la app de dentro de la APK (assets/public), con el mismo origen que la app. */
    private final class AssetsClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!"localhost".equals(url.getHost())) return null;
            String path = url.getPath() == null || url.getPath().equals("/") ? "/index.html" : url.getPath();
            try {
                String ext = MimeTypeMap.getFileExtensionFromUrl(path);
                String mime = "js".equals(ext) || "mjs".equals(ext) ? "text/javascript" : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return new WebResourceResponse(mime != null ? mime : "application/octet-stream", "utf-8", getAssets().open("public" + path));
            } catch (Exception e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "No encontrado", null, null);
            }
        }
    }
}
