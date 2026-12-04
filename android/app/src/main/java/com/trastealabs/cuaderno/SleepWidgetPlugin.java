package com.trastealabs.cuaderno;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.Set;

/**
 * El sueño a la vista (D51), del lado de la app (src/native/sleepWidget.ts): la app recoge lo
 * tocado en el widget o la notificación, lo pasa al cuaderno y le da a Android la foto nueva.
 */
@CapacitorPlugin(name = "SleepWidget")
public class SleepWidgetPlugin extends Plugin {
    private static WeakReference<SleepWidgetPlugin> current = new WeakReference<>(null);

    @Override
    public void load() {
        current = new WeakReference<>(this);
    }

    /** Un toque con la app viva: se le avisa por si está delante (la notificación se ve desde la app). */
    static void notifyQueued() {
        SleepWidgetPlugin p = current.get();
        if (p != null) p.notifyListeners("queued", new JSObject());
    }

    @PluginMethod
    public void queue(PluginCall call) {
        // Con la app sin pantalla pasando la cola (D67), se espera: avisa al terminar («queued»).
        JSONArray q = SleepWidget.isBackgroundBusy() ? new JSONArray() : SleepWidget.queue(getContext());
        JSArray taps = new JSArray();
        for (int i = 0; i < q.length(); i++) {
            JSONObject t = q.optJSONObject(i);
            if (t == null) continue;
            try {
                // `at` como número: JSObject lo conserva entero (ms).
                JSObject tap = new JSObject().put("id", t.optString("id")).put("action", t.optString("action")).put("at", t.optLong("at"));
                // De quién es (017); un toque de antes, sin niño, es del primero.
                if (t.has("child")) tap.put("child", t.optString("child"));
                taps.put(tap);
            } catch (Exception ignored) {
                // Un toque mal guardado no impide pasar el resto.
            }
        }
        JSObject ret = new JSObject();
        ret.put("taps", taps);
        ret.put("background", SleepWidget.takeBackground(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        JSObject snapshot = call.getObject("snapshot");
        JSArray ids = call.getArray("ids");
        if (snapshot == null || ids == null) {
            call.reject("Faltan los toques o la foto");
            return;
        }
        Set<String> set = new HashSet<>();
        try {
            for (int i = 0; i < ids.length(); i++) set.add(ids.getString(i));
        } catch (JSONException e) {
            call.reject("Toques mal formados", e);
            return;
        }
        SleepWidget.ack(getContext(), set, snapshot.toString());
        SleepWidget.render(getContext());
        call.resolve();
    }

    /** Con la sincronización conectada, mirar la carpeta cada 15 minutos con la app cerrada (D110); sin ella, no. */
    @PluginMethod
    public void catchUp(PluginCall call) {
        if (call.getBoolean("on", false)) SleepSyncJob.scheduleCatchUp(getContext());
        else SleepSyncJob.cancelCatchUp(getContext());
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        JSObject snapshot = call.getObject("snapshot");
        if (snapshot == null) {
            call.reject("Falta la foto");
            return;
        }
        SleepWidget.setSnapshot(getContext(), snapshot.toString());
        SleepWidget.render(getContext());
        call.resolve();
    }
}
