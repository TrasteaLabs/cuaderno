package com.trastealabs.cuaderno;

import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.RandomAccessFile;

/**
 * Lectura por trozos de los archivos de la app (D42): para cifrar y subir un vídeo grande sin cargarlo
 * entero en memoria. El servidor interno del WebView respeta dónde empieza un rango, pero no dónde acaba.
 */
@CapacitorPlugin(name = "AppFiles")
public class AppFilesPlugin extends Plugin {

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
