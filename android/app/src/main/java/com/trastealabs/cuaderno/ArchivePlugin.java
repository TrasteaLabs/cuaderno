package com.trastealabs.cuaderno;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;

/**
 * «Su archivo» (D32): crea en la caché un ZIP cifrado con las fotos, vídeos y grabaciones
 * (leídas directamente de la carpeta de la app) más la página índice y los datos. La app lo
 * comparte después para guardarlo donde se quiera.
 */
@CapacitorPlugin(name = "Archive")
public class ArchivePlugin extends Plugin {

    @PluginMethod
    public void create(PluginCall call) {
        String fileName = call.getString("fileName");
        String password = call.getString("password");
        String root = call.getString("root", "");
        JSArray entries = call.getArray("entries");
        if (fileName == null || password == null || password.isEmpty() || entries == null) {
            call.reject("Faltan datos para crear el archivo");
            return;
        }
        new Thread(() -> {
            File dir = new File(getContext().getCacheDir(), "exports");
            // Como con las copias: no se acumulan exportaciones antiguas dentro de la app.
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            dir.mkdirs();
            File out = new File(dir, fileName);
            File base = new File(getContext().getFilesDir(), root);
            try (AesZipWriter zip = new AesZipWriter(new FileOutputStream(out), password)) {
                int total = entries.length();
                for (int i = 0; i < total; i++) {
                    JSONObject e = entries.getJSONObject(i);
                    String name = e.getString("name");
                    if (e.has("text")) {
                        zip.addText(name, e.getString("text"));
                    } else {
                        File src = new File(base, e.getString("src"));
                        if (src.exists()) zip.addFile(name, src);
                    }
                    if (i % 10 == 0 || i == total - 1) {
                        JSObject p = new JSObject();
                        p.put("done", i + 1);
                        p.put("total", total);
                        notifyListeners("progress", p);
                    }
                }
            } catch (Exception ex) {
                out.delete();
                call.reject("No se pudo crear el archivo: " + ex.getMessage(), ex);
                return;
            }
            JSObject res = new JSObject();
            res.put("uri", "file://" + out.getAbsolutePath());
            res.put("size", out.length());
            call.resolve(res);
        }).start();
    }
}
