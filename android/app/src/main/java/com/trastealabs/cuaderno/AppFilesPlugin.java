package com.trastealabs.cuaderno;

import android.os.Handler;
import android.os.Looper;
import android.util.Base64;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Los archivos de la app por trozos, sin cargarlos enteros en memoria.
 * - readRange (D42): lee un trozo, para cifrar y subir un vídeo grande. El servidor interno del WebView
 *   respeta dónde empieza un rango, pero no dónde acaba.
 * - beginWrite, el canal `cuadernoBytes` y endWrite: escriben un archivo grande que llega del WebView en
 *   bytes, no en base64 por el puente (un vídeo de 600 MB tardaba más de un minuto). Solo si el WebView
 *   sabe pasar bytes; si no, `window.cuadernoBytes` no existe y la app escribe como siempre.
 */
@CapacitorPlugin(name = "AppFiles")
public class AppFilesPlugin extends Plugin {

    static final String CHANNEL = "cuadernoBytes";

    /** Un solo hilo: los trozos se escriben en el orden en que llegan. */
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    // Solo se tocan desde `writer`.
    private File target;
    private FileOutputStream out;
    private long written;

    @Override
    public void load() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER)) return;
        try {
            WebViewCompat.addWebMessageListener(bridge.getWebView(), CHANNEL, bridge.getAllowedOriginRules(), (view, message, origin, isMainFrame, reply) -> {
                if (!isMainFrame) return;
                if (message.getType() != WebMessageCompat.TYPE_ARRAY_BUFFER) {
                    answer(reply, "error:Se esperaban bytes");
                    return;
                }
                byte[] bytes = message.getArrayBuffer();
                writer.execute(() -> {
                    try {
                        if (out == null) throw new IllegalStateException("No hay ningún archivo abierto");
                        out.write(bytes);
                        written += bytes.length;
                        answer(reply, "ok:" + written);
                    } catch (Exception e) {
                        discard();
                        answer(reply, "error:" + e.getMessage());
                    }
                });
            });
        } catch (Exception ignored) {
            // Sin canal: la app escribe como siempre.
        }
    }

    private void answer(JavaScriptReplyProxy reply, String text) {
        main.post(() -> {
            try {
                reply.postMessage(text);
            } catch (Exception ignored) {
                // La página ya no está.
            }
        });
    }

    /** Cierra y quita lo que estuviera a medias. Desde `writer`. */
    private void discard() {
        try {
            if (out != null) out.close();
        } catch (Exception ignored) {
        }
        if (target != null) target.delete();
        out = null;
        target = null;
        written = 0;
    }

    @PluginMethod
    public void beginWrite(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty() || path.contains("..")) {
            call.reject("Ruta no válida");
            return;
        }
        writer.execute(() -> {
            try {
                // Uno cada vez: lo que hubiera a medias se quita.
                discard();
                File file = new File(getContext().getFilesDir(), path);
                File dir = file.getParentFile();
                if (dir != null) dir.mkdirs();
                out = new FileOutputStream(file);
                target = file;
                call.resolve();
            } catch (Exception e) {
                discard();
                call.reject("No se pudo abrir el archivo: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void endWrite(PluginCall call) {
        // getLong ignora los números que caben en un int: se leen así.
        long size = call.getData().optLong("size", -1);
        boolean abort = call.getData().optBoolean("abort", false);
        writer.execute(() -> {
            try {
                if (abort || out == null) {
                    discard();
                    if (abort) call.resolve();
                    else call.reject("No hay ningún archivo abierto");
                    return;
                }
                out.getFD().sync();
                out.close();
                long got = written;
                out = null;
                if (got != size) {
                    discard();
                    call.reject("El archivo ha llegado incompleto (" + got + " de " + size + ")");
                    return;
                }
                target = null;
                written = 0;
                call.resolve();
            } catch (Exception e) {
                discard();
                call.reject("No se pudo terminar el archivo: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void readRange(PluginCall call) {
        String path = call.getString("path");
        // getLong ignora los números que caben en un int: se leen así.
        long offset = call.getData().optLong("offset", 0);
        int length = call.getData().optInt("length", 0);
        if (path == null || path.contains("..") || offset < 0 || length < 0) {
            call.reject("Ruta o rango no válidos");
            return;
        }
        new Thread(() -> {
            try (RandomAccessFile f = new RandomAccessFile(new File(getContext().getFilesDir(), path), "r")) {
                long available = Math.max(0, f.length() - offset);
                byte[] buf = new byte[(int) Math.min(length, available)];
                f.seek(offset);
                f.readFully(buf);
                JSObject out = new JSObject();
                out.put("data", Base64.encodeToString(buf, Base64.NO_WRAP));
                call.resolve(out);
            } catch (Exception e) {
                call.reject("No se pudo leer el archivo: " + e.getMessage());
            }
        }).start();
    }
}
