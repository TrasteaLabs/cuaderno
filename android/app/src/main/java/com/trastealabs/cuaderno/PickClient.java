package com.trastealabs.cuaderno;

import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.ValueCallback;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/**
 * El selector de archivos de Capacitor, que además recuerda qué se ha elegido. Así un vídeo de la galería se
 * convierte leyéndolo donde está, sin copiarlo antes entero a la app (un 4K de minuto y medio eran 80 s de copia).
 * Solo se recuerdan los últimos, y solo ellos se pueden leer así.
 */
public class PickClient extends BridgeWebChromeClient {

    private static final int KEEP = 24;
    private static final List<Uri> picked = new ArrayList<>();

    public PickClient(Bridge bridge) {
        super(bridge);
    }

    @Override
    public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
        return super.onShowFileChooser(webView, uris -> {
            remember(uris);
            filePathCallback.onReceiveValue(uris);
        }, fileChooserParams);
    }

    private static synchronized void remember(Uri[] uris) {
        if (uris == null) return;
        for (Uri uri : uris) {
            if (uri == null) continue;
            picked.remove(uri);
            picked.add(uri);
        }
        while (picked.size() > KEEP) picked.remove(0);
    }

    static synchronized boolean has(Uri uri) {
        return picked.contains(uri);
    }

    /** El elegido con ese nombre y ese tamaño (el más reciente); o, si el nombre no cuadra, el único de ese tamaño. */
    static synchronized Uri find(Context context, String name, long size) {
        Uri bySize = null;
        int sameSize = 0;
        for (int i = picked.size() - 1; i >= 0; i--) {
            Uri uri = picked.get(i);
            String[] info = describe(context, uri);
            if (info == null || !String.valueOf(size).equals(info[1])) continue;
            if (name != null && name.equals(info[0])) return uri;
            bySize = bySize == null ? uri : bySize;
            sameSize++;
        }
        return sameSize == 1 ? bySize : null;
    }

    /** Nombre y tamaño de un elegido, o null si ya no se puede leer. */
    private static String[] describe(Context context, Uri uri) {
        try {
            if ("file".equals(uri.getScheme())) {
                File f = new File(uri.getPath());
                return f.exists() ? new String[] { f.getName(), String.valueOf(f.length()) } : null;
            }
            try (Cursor c = context.getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
                if (c == null || !c.moveToFirst()) return null;
                return new String[] { c.getString(0), String.valueOf(c.getLong(1)) };
            }
        } catch (Exception e) {
            return null;
        }
    }
}
