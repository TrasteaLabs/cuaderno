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
 * Sincronizar con la app cerrada. Android abre `headless.html` en un WebView sin pantalla; esa página es
 * la propia app (src/headless/run.ts). Dos trabajos:
 *
 * - Tras tocar el widget o la notificación del sueño (D67), en cuanto hay conexión: pasa los toques al
 *   cuaderno y sube lo nuevo a la carpeta de Drive.
 * - Cada 15 minutos con la sincronización conectada (D110): además baja lo apuntado en el otro móvil y
 *   vuelve a pintar el widget. Android no garantiza el plazo: en reposo lo retrasa.
 *
 * Si la app está delante, no hace nada: lo hace ella. Nunca hay dos WebViews sin pantalla a la vez: un
 * toque que llega con otro trabajo en marcha va detrás; una vuelta de las de 15 minutos se salta.
 */
public class SleepSyncJob extends JobService {
    private static final String TAG = "CuadernoSync";
    private static final int JOB_ID = 6701;
    /** El de cada 15 minutos (D110). */
    static final int CATCH_UP_JOB_ID = 6702;
    /** El mínimo de Android para un trabajo periódico. */
    private static final long CATCH_UP_EVERY_MS = 15 * 60_000L;
    /** Unos segundos, como la app tras un cambio: dos toques seguidos van juntos. */
    private static final long DELAY_MS = 3_000L;
    private static final long TIMEOUT_MS = 2 * 60_000L;
    private static final String ORIGIN = "https://localhost";

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private HeadlessBridge bridge;
    private JobParameters params;
    private final Runnable timeout = () -> {
        // Cortada a medias, puede haber escrito ya en el cuaderno.
        SleepWidget.markBackground(this);
        finish("{\"state\":\"retry\",\"error\":\"Tiempo agotado\"}");
    };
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

    /**
     * Con la sincronización conectada (D110): programa la vuelta de cada 15 minutos, que sobrevive a un
     * reinicio. Si ya está programada no se toca, para no volver a empezar a contar en cada arranque.
     */
    static void scheduleCatchUp(Context ctx) {
        JobScheduler js = ctx.getSystemService(JobScheduler.class);
        if (js == null || js.getPendingJob(CATCH_UP_JOB_ID) != null) return;
        JobInfo job = new JobInfo.Builder(CATCH_UP_JOB_ID, new ComponentName(ctx, SleepSyncJob.class))
            .setPeriodic(CATCH_UP_EVERY_MS)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .build();
        js.schedule(job);
    }

    /** Al desconectar la sincronización: ya no se mira la carpeta con la app cerrada. */
    static void cancelCatchUp(Context ctx) {
        JobScheduler js = ctx.getSystemService(JobScheduler.class);
        if (js != null) js.cancel(CATCH_UP_JOB_ID);
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        if (MainActivity.isVisible() || !HeadlessBridge.dbFile(this).exists()) return false;
        if (params != null || SleepWidget.isBackgroundBusy()) {
            // Ya hay una vuelta sin pantalla: un toque va detrás (al terminar esa); la de 15 minutos se salta.
            if (p.getJobId() == JOB_ID) again = true;
            return false;
        }
        params = p;
        SleepWidget.setBackgroundBusy(true);
        try {
            start(p.getJobId() == CATCH_UP_JOB_ID);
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
    private void start(boolean catchUp) {
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        bridge = new HeadlessBridge(this, (result) -> main.post(() -> finish(result)));
        web.addJavascriptInterface(bridge, "CuadernoNative");
        String dev = devServer();
        if (dev == null) web.setWebViewClient(new AssetsClient());
        web.loadUrl((dev != null ? dev : ORIGIN) + "/headless.html" + (catchUp ? "?modo=al-dia" : ""));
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
            // La de cada 15 minutos no se reintenta: ya viene la siguiente.
            String state = r.optString("state");
            retry = "retry".equals(state) && p.getJobId() == JOB_ID;
            // La de cada 15 minutos sigue a la sincronización (D110): si se perdió (la app se detuvo a la
            // fuerza), un toque la vuelve a programar; sin sincronizar, se quita.
            if ("sin-sincronizar".equals(state)) cancelCatchUp(this);
            else if (!"sin-cuaderno".equals(state)) scheduleCatchUp(this);
            if (r.optInt("applied") > 0 || r.optInt("sent") > 0 || r.optInt("received") > 0) SleepWidget.markBackground(this);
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
        if (params == null || params.getJobId() != p.getJobId()) return false;
        main.removeCallbacks(timeout);
        params = null;
        cleanup();
        SleepWidget.markBackground(this);
        SleepWidget.setBackgroundBusy(false);
        if (again) {
            again = false;
            schedule(this);
        }
        // Un toque cortado se repite; la de cada 15 minutos sigue con su plazo.
        return p.getJobId() == JOB_ID;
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
