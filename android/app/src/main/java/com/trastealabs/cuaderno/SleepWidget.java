package com.trastealabs.cuaderno;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * El sueño a la vista (D51): el widget de la pantalla de inicio y la notificación fija.
 *
 * La app guarda aquí una foto del estado (`snapshot`, de `widgetSnapshot` en src/domain/sleepWidget.ts)
 * y Android la dibuja sin la app: el reloj lo cuenta el sistema (Chronometer). Lo que se toca se
 * apunta en una cola con su hora; el widget y la notificación lo aplican sobre la foto al momento, y
 * la app lo pasa al cuaderno al abrirse (`planTap`). Aquí nunca se escribe en el cuaderno: con la app
 * cerrada lo hace la propia app, sin pantalla (`SleepSyncJob`, D67).
 */
final class SleepWidget {
    private SleepWidget() {}

    static final String ACTION_TAP = "com.trastealabs.cuaderno.sueno.TOQUE";
    static final String ACTION_REFRESH = "com.trastealabs.cuaderno.sueno.REPINTAR";
    static final String ACTION_DISMISSED = "com.trastealabs.cuaderno.sueno.QUITADA";
    static final String EXTRA_ACTION = "accion";

    private static final String PREFS = "sleep_widget";
    private static final String K_SNAPSHOT = "snapshot";
    private static final String K_QUEUE = "queue";
    private static final String K_DISMISSED = "dismissed";
    private static final String CHANNEL = "sueno_a_la_vista";
    private static final String NOTIF_TAG = "sueno";
    private static final int NOTIF_ID = 1;
    private static final long MIN = 60_000L;
    private static final Object LOCK = new Object();
    private static final String K_BACKGROUND = "background";
    /** La app sin pantalla está pasando la cola (D67): mientras, la app no la toca. */
    private static volatile boolean backgroundBusy;

    enum Mode { NONE, UNBORN, AWAKE, ASLEEP, NIGHT_WAKE }

    /** El estado que se dibuja: la foto de la app más lo tocado que aún no ha pasado al cuaderno. */
    static final class State {
        Mode mode = Mode.NONE;
        String kind = "siesta";
        /** Desde cuándo cuenta el reloj (0 si no se sabe). */
        long since;
        /** Dormida desde (en un despertar de la noche, cuándo empezó la noche). */
        long sleepStart;
        int wakes;
        /** Lo que ha estado despierto dentro de este sueño, en ms: el reloj de «Durmiendo» no lo cuenta (D115). */
        long awakeMs;
        String notify = "always";
        /** El niño de la foto (017): su id ("" en una foto de antes) y, con hermanos, su nombre de pila ("" si no). */
        String child = "";
        String name = "";
        String nextKind;
        long nextLo;
        long nextHi;
        /** Resumen del día (D52): siestas terminadas, sus minutos y la noche que acabó esta mañana (-1 si no se sabe). */
        boolean hasDay;
        int dayNaps;
        long dayNapMinutes;
        long lastNightMinutes = -1;
        int lastNightWakes;

        /** La foto es de otro día (la app no se ha abierto desde entonces). */
        boolean stale;
        /** Desde cuándo, según esa foto: un aviso quitado ayer sigue siendo el mismo aviso. */
        long noted;

        String signature() {
            return mode + "|" + (stale && noted > 0 ? noted : since);
        }
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ── La cola ──────────────────────────────────────────────────────────────

    /** Apunta un toque si encaja con lo que se ve (un doble toque o un botón viejo no hacen nada). */
    static boolean addTap(Context ctx, String action) {
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            State s = compute(ctx, now);
            if (!allowed(s, action)) return false;
            JSONArray queue = queue(ctx);
            try {
                JSONObject tap = new JSONObject().put("id", UUID.randomUUID().toString()).put("action", action).put("at", now);
                // De quién es (017): el niño de la foto que se ve. Una foto vieja, sin id, deja el toque sin niño (el primero).
                if (!s.child.isEmpty()) tap.put("child", s.child);
                queue.put(tap);
            } catch (JSONException e) {
                return false;
            }
            prefs(ctx).edit().putString(K_QUEUE, queue.toString()).commit();
            return true;
        }
    }

    static JSONArray queue(Context ctx) {
        try {
            return new JSONArray(prefs(ctx).getString(K_QUEUE, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    /** La app ha pasado al cuaderno estos toques: se quitan y se pone su foto nueva, todo a la vez. */
    static void ack(Context ctx, Set<String> ids, String snapshot) {
        synchronized (LOCK) {
            JSONArray queue = queue(ctx);
            JSONArray rest = new JSONArray();
            for (int i = 0; i < queue.length(); i++) {
                JSONObject t = queue.optJSONObject(i);
                if (t != null && !ids.contains(t.optString("id"))) rest.put(t);
            }
            prefs(ctx).edit().putString(K_QUEUE, rest.toString()).putString(K_SNAPSHOT, snapshot).commit();
        }
    }

    static void setBackgroundBusy(boolean busy) {
        backgroundBusy = busy;
    }

    static boolean isBackgroundBusy() {
        return backgroundBusy;
    }

    /** La app sin pantalla ha escrito en el cuaderno: la app, al volver, lo vuelve a leer. */
    static void markBackground(Context ctx) {
        prefs(ctx).edit().putBoolean(K_BACKGROUND, true).commit();
    }

    static boolean takeBackground(Context ctx) {
        synchronized (LOCK) {
            boolean was = prefs(ctx).getBoolean(K_BACKGROUND, false);
            if (was) prefs(ctx).edit().remove(K_BACKGROUND).commit();
            return was;
        }
    }

    static void setSnapshot(Context ctx, String snapshot) {
        synchronized (LOCK) {
            prefs(ctx).edit().putString(K_SNAPSHOT, snapshot).commit();
        }
    }

    static void markDismissed(Context ctx) {
        State s = compute(ctx, System.currentTimeMillis());
        prefs(ctx).edit().putString(K_DISMISSED, s.signature()).apply();
    }

    // ── El estado ────────────────────────────────────────────────────────────

    static boolean allowed(State s, String action) {
        switch (action) {
            case "sleep": return s.mode == Mode.AWAKE;
            case "wake":
            case "nightWake": return s.mode == Mode.ASLEEP;
            case "backToSleep": return s.mode == Mode.NIGHT_WAKE;
            case "endNight": return s.mode == Mode.NIGHT_WAKE || s.mode == Mode.ASLEEP;
            default: return false;
        }
    }

    /** Noche o siesta al dormirse, como `classifySleep` sin hora de fin: de 19:00 a 04:59, noche. */
    static String classify(long at) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        int h = c.get(Calendar.HOUR_OF_DAY);
        return h >= 19 || h < 5 ? "noche" : "siesta";
    }

    /** Lo que duró una siesta, al minuto: de las 15:15 a las 15:48 son 33, como en la app (D115). */
    static long napMinutes(long start, long end, long awakeMs) {
        return Math.max(0, end / MIN - start / MIN - Math.round(awakeMs / (double) MIN));
    }

    /**
     * Un sueño en marcha a esa hora, como `runningKind` en la app (D115): el que se guardó al dormirse, o noche si ya no
     * puede ser una siesta (empezó de madrugada, llega de la tarde a pasar la medianoche, o desde las 18:00 dura 2 h 30 o
     * llega a las 23:00).
     */
    static String runningKind(String kind, long start, long now) {
        return "noche".equals(kind) || start <= 0 || !nightSpan(start, now) ? kind : "noche";
    }

    /** Un trozo que solo puede ser de noche, por sus horas: como `nightSpan` en la app (D115). */
    private static boolean nightSpan(long start, long end) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(start);
        int h = c.get(Calendar.HOUR_OF_DAY);
        if (h < 6) return true;
        if (h < 16) return false;
        long midnight = midnightOf(start);
        return end > midnight || (h >= 18 && (end >= midnight - 60 * MIN || end - start >= 150 * MIN));
    }

    /** La medianoche de la noche a la que toca: desde el mediodía, la que viene. */
    private static long midnightOf(long at) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        if (c.get(Calendar.HOUR_OF_DAY) >= 12) c.add(Calendar.DAY_OF_MONTH, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    /**
     * Si volverse a dormir a esa hora sigue la noche o ya es otro sueño, como la app al pasar el toque (D115): sigue tras
     * un despertar de 45 min o menos, y tras uno más largo si los dos trozos son de la misma noche. La que se dejó abierta
     * por la mañana no llega hasta la siesta.
     */
    static boolean continues(long start, long wokeAt, long at) {
        if (at - wokeAt <= 45 * MIN) return true;
        return midnightOf(start) == midnightOf(at) && nightSpan(start, wokeAt) && nightSpan(at, at + 180 * MIN);
    }

    /** «Se ha dormido»: un sueño nuevo. */
    static void fallAsleep(State s, long at) {
        s.mode = Mode.ASLEEP;
        s.kind = classify(at);
        s.since = at;
        s.sleepStart = at;
        s.wakes = 0;
        s.awakeMs = 0;
    }

    /** «Se ha dormido» con la noche abierta: la sigue, o empieza otro sueño si ya había terminado. */
    static void backToSleep(State s, long at) {
        if (!continues(s.sleepStart, s.since, at)) {
            fallAsleep(s, at);
            return;
        }
        s.mode = Mode.ASLEEP;
        s.awakeMs += Math.max(0, at - s.since);
        s.since = s.sleepStart;
        s.wakes++;
    }

    static State compute(Context ctx, long now) {
        State s = new State();
        String raw = prefs(ctx).getString(K_SNAPSHOT, null);
        if (raw == null) return s;
        JSONObject snap;
        try {
            snap = new JSONObject(raw);
        } catch (JSONException e) {
            return s;
        }
        s.notify = snap.optString("notify", "always");
        s.child = snap.optString("child", "");
        s.name = snap.optString("name", "");
        if (!snap.optBoolean("born", true)) {
            s.mode = Mode.UNBORN;
            return s;
        }
        JSONObject sleep = snap.optJSONObject("sleep");
        if (sleep != null) {
            s.kind = sleep.optString("kind", "siesta");
            s.sleepStart = sleep.optLong("start");
            s.wakes = sleep.optInt("wakes");
            s.awakeMs = sleep.optLong("awakeMs");
            if (!sleep.isNull("openWake")) {
                s.mode = Mode.NIGHT_WAKE;
                s.since = sleep.optLong("openWake");
            } else {
                s.mode = Mode.ASLEEP;
                s.since = s.sleepStart;
            }
        } else {
            s.mode = Mode.AWAKE;
            s.since = snap.isNull("awakeSince") ? 0 : snap.optLong("awakeSince");
        }

        JSONObject day = snap.optJSONObject("day");
        if (day != null) {
            s.hasDay = true;
            s.dayNaps = day.optInt("naps");
            s.dayNapMinutes = day.optLong("napMinutes");
            JSONObject night = day.optJSONObject("lastNight");
            if (night != null) {
                s.lastNightMinutes = night.optLong("minutes");
                s.lastNightWakes = night.optInt("wakes");
            }
        }

        // Lo tocado, en orden, sobre la foto.
        JSONArray queue = queue(ctx);
        List<Long> sleepTaps = new ArrayList<>();
        for (int i = 0; i < queue.length(); i++) {
            JSONObject t = queue.optJSONObject(i);
            if (t == null) continue;
            String action = t.optString("action");
            long at = t.optLong("at");
            // Lo tocado con la foto de otro hermano (aún sin pasar al cuaderno) no se pinta sobre esta.
            String tapChild = t.optString("child", "");
            if (!s.child.isEmpty() && !tapChild.isEmpty() && !tapChild.equals(s.child)) continue;
            if (!allowed(s, action)) continue;
            switch (action) {
                case "sleep":
                    fallAsleep(s, at);
                    sleepTaps.add(at);
                    break;
                case "wake":
                    // Con un botón pintado cuando aún parecía una siesta, si ya es la noche no la termina (D115).
                    if ("noche".equals(runningKind(s.kind, s.sleepStart, at))) {
                        s.kind = "noche";
                        s.mode = Mode.NIGHT_WAKE;
                        s.since = at;
                        break;
                    }
                    // Una siesta terminada desde el widget cuenta ya en el resumen.
                    if (!"noche".equals(s.kind) && s.sleepStart > 0) {
                        s.dayNaps++;
                        s.dayNapMinutes += napMinutes(s.sleepStart, at, s.awakeMs);
                    }
                    s.mode = Mode.AWAKE;
                    s.since = at;
                    break;
                case "nightWake":
                    s.mode = Mode.NIGHT_WAKE;
                    s.since = at;
                    break;
                case "backToSleep":
                    backToSleep(s, at);
                    // Si ha empezado otro sueño, la propuesta de la foto ya no vale.
                    if (s.sleepStart == at) sleepTaps.add(at);
                    break;
                case "endNight":
                    // Si estaba despierta, la noche terminó cuando se despertó.
                    if (s.mode == Mode.ASLEEP) s.since = at;
                    s.mode = Mode.AWAKE;
                    break;
            }
        }

        if (s.mode == Mode.ASLEEP || s.mode == Mode.NIGHT_WAKE) s.kind = runningKind(s.kind, s.sleepStart, now);

        // Lo que viene (D111): una sola propuesta, la del último despertar de la foto. Si desde entonces se ha
        // tocado «Se ha dormido», ya no vale (sale de otro despertar): nada hasta que la app pinte la nueva.
        if (s.mode == Mode.AWAKE && sleepTaps.isEmpty()) {
            JSONArray expected = snap.optJSONArray("expected");
            for (int i = 0; expected != null && i < expected.length(); i++) {
                JSONObject e = expected.optJSONObject(i);
                if (e == null) continue;
                long lo = e.optLong("lo");
                long hi = e.optLong("hi");
                if (hi < now) continue;
                s.nextKind = e.optString("kind", "siesta");
                s.nextLo = lo;
                s.nextHi = hi;
                break;
            }
        }
        if (otherDay(snap.optLong("at"), now)) forget(s, now);
        return s;
    }

    static boolean otherDay(long a, long b) {
        Calendar x = Calendar.getInstance();
        x.setTimeInMillis(a);
        Calendar y = Calendar.getInstance();
        y.setTimeInMillis(b);
        return x.get(Calendar.YEAR) != y.get(Calendar.YEAR) || x.get(Calendar.DAY_OF_YEAR) != y.get(Calendar.DAY_OF_YEAR);
    }

    /** Con una foto de otro día y sin sueño en marcha, sus cuentas y un rato despierto de hace más de 12 h no se dan como de hoy. */
    static void forget(State s, long now) {
        if (s.mode != Mode.AWAKE) return;
        s.stale = true;
        s.noted = s.since;
        s.hasDay = false;
        s.dayNaps = 0;
        s.dayNapMinutes = 0;
        s.lastNightMinutes = -1;
        s.lastNightWakes = 0;
        // Despierto desde las 23:40 y ya son las 00:10: sigue siendo el mismo rato. Más de 12 h despierto no puede ser.
        if (now - s.since < 12 * 3_600_000L) return;
        s.since = 0;
        s.nextKind = null;
    }

    // ── Textos ───────────────────────────────────────────────────────────────

    /** «desde las 20:40», y «desde la 1:10», que es una. */
    static String since(long ms) {
        String t = clock(ms);
        return (t.startsWith("01:") ? "desde la " : "desde las ") + t;
    }

    static String clock(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        return String.format(Locale.ROOT, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }

    /** «15:10–15:40», siempre un rango (D30). */
    static String range(long lo, long hi) {
        String a = clock(lo);
        String b = clock(hi);
        return a.equals(b) ? a : a + "–" + b;
    }

    /** «hacia las 15:10», «hacia la 01:10». */
    static String toward(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        return c.get(Calendar.HOUR_OF_DAY) == 1 ? "hacia la" : "hacia las";
    }

    /** Lo que hace, en una palabra, como en Napper (D52): «Siesta», «Noche» o «Sin dormir» (016: en neutro, sin saber si es niña o niño). */
    /** Con hermanos (017), el nombre delante: «Hugo · Siesta». */
    static String named(State s, String text) {
        return s.name.isEmpty() ? text : s.name + " · " + text;
    }

    static String label(State s) {
        return named(s, plainLabel(s));
    }

    static String plainLabel(State s) {
        switch (s.mode) {
            case AWAKE: return "Sin dormir";
            case ASLEEP: return "noche".equals(s.kind) ? "Noche" : "Siesta";
            case NIGHT_WAKE: return "Sin dormir";
            case UNBORN: return "Sueño";
            default: return "Cuaderno";
        }
    }

    /** «4 h 05», «45 min». */
    static String duration(long minutes) {
        long h = minutes / 60;
        long m = minutes % 60;
        if (h == 0) return m + " min";
        return m == 0 ? h + " h" : String.format(Locale.ROOT, "%d h %02d", h, m);
    }

    /** El resumen del widget ancho: siestas de hoy, la noche y la siguiente siesta. */
    static String[] panel(State s) {
        String naps = !s.hasDay ? "Abrid Cuaderno" : s.dayNaps == 0 ? "Sin siestas aún" : s.dayNaps + (s.dayNaps == 1 ? " siesta · " : " siestas · ") + duration(s.dayNapMinutes);
        String night;
        if ((s.mode == Mode.ASLEEP || s.mode == Mode.NIGHT_WAKE) && "noche".equals(s.kind)) {
            night = "Esta noche, " + (s.wakes == 0 ? "sin despertares" : s.wakes + (s.wakes == 1 ? " despertar" : " despertares"));
        } else if (s.lastNightMinutes >= 0) {
            night = "Anoche " + duration(s.lastNightMinutes) + (s.lastNightWakes > 0 ? " · " + s.lastNightWakes + (s.lastNightWakes == 1 ? " despertar" : " despertares") : "");
        } else {
            night = s.hasDay ? "Anoche, sin apuntar" : "";
        }
        String next = s.mode == Mode.AWAKE && s.nextKind != null ? ("noche".equals(s.nextKind) ? "Noche " : "Siesta ") + toward(s.nextLo) + " " + range(s.nextLo, s.nextHi) : null;
        return new String[] { naps, night, next };
    }

    /** Desde cuándo cuenta el reloj: durmiendo, solo lo dormido, como en la app (D115). */
    static long clockStart(State s) {
        return s.mode == Mode.ASLEEP ? s.since + s.awakeMs : s.since;
    }

    static String nextText(State s) {
        return ("noche".equals(s.nextKind) ? "noche " : "siesta ") + toward(s.nextLo) + " " + range(s.nextLo, s.nextHi);
    }

    static String sinceText(State s) {
        switch (s.mode) {
            case AWAKE:
                return s.since > 0 ? since(s.since) : s.stale ? "Abrid Cuaderno" : "Aún no hay nada apuntado";
            case ASLEEP: {
                String t = since(s.since);
                if ("noche".equals(s.kind) && s.wakes > 0) t += " · " + s.wakes + (s.wakes == 1 ? " despertar" : " despertares");
                return t;
            }
            case NIGHT_WAKE:
                return since(s.since);
            case UNBORN:
                return "Cuando nazca";
            default:
                return "Abrid Cuaderno para empezar";
        }
    }

    /**
     * Los botones de cada momento: texto y acción. Uno solo, «Se ha dormido» o «Se ha despertado»
     * (D52), como en la app. De noche, «Se ha despertado» abre un despertar dentro de la noche, y
     * solo entonces sale un segundo, pequeño, para terminarla.
     */
    static String[][] buttons(State s) {
        switch (s.mode) {
            case AWAKE: return new String[][] { { "Se ha dormido", "sleep" } };
            case ASLEEP:
                return "noche".equals(s.kind)
                    ? new String[][] { { "Se ha despertado", "nightWake" } }
                    : new String[][] { { "Se ha despertado", "wake" } };
            case NIGHT_WAKE:
                return new String[][] {
                    { "Se ha dormido", "backToSleep" },
                    { "noche".equals(s.kind) ? "Se ha levantado" : "Fin de la siesta", "endNight" },
                };
            default: return new String[0][];
        }
    }

    // ── Dibujo ───────────────────────────────────────────────────────────────

    /** Repinta los widgets y la notificación, y programa el siguiente repintado si hace falta. */
    static void render(Context ctx) {
        long now = System.currentTimeMillis();
        State s = compute(ctx, now);
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SleepWidgetProvider.class));
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, s, now, mgr.getAppWidgetOptions(id)));
        notification(ctx, s);
        scheduleRefresh(ctx, s, now);
    }

    private static RemoteViews views(Context ctx, State s, long now, Bundle options) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android elige el mayor que cabe: el cuadrado (2×2 o más), la tira en un hueco bajo y
            // ancho (4×1) y el mínimo en uno bajo y estrecho (2×1). Los tamaños son lo que necesita
            // cada diseño, no las celdas. Medido en un OPPO con ColorOS (P8): informa un 2×2 como 148×148 dp
            // y un 4×2 como 279×178, así que el cuadrado pide 140 de alto (con 160 nunca salía: un 2×2
            // caía en el mínimo y un 3×2 en la tira).
            Map<SizeF, RemoteViews> sizes = new HashMap<>();
            sizes.put(new SizeF(250f, 110f), build(ctx, s, now, Shape.WIDE));
            sizes.put(new SizeF(100f, 140f), build(ctx, s, now, Shape.SQUARE));
            sizes.put(new SizeF(200f, 40f), build(ctx, s, now, Shape.STRIP));
            sizes.put(new SizeF(90f, 40f), build(ctx, s, now, Shape.MINI));
            return new RemoteViews(sizes);
        }
        int w = options == null ? 110 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110);
        int h = options == null ? 110 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
        Shape shape = w >= 250 && h >= 110 ? Shape.WIDE : h <= 0 || h >= 140 ? Shape.SQUARE : w >= 200 ? Shape.STRIP : Shape.MINI;
        return build(ctx, s, now, shape);
    }

    private enum Shape { WIDE, SQUARE, STRIP, MINI }

    private static RemoteViews build(Context ctx, State s, long now, Shape shape) {
        boolean strip = shape == Shape.STRIP;
        int layout = shape == Shape.WIDE ? R.layout.widget_sleep_wide : shape == Shape.SQUARE ? R.layout.widget_sleep : strip ? R.layout.widget_sleep_strip : R.layout.widget_sleep_mini;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);
        v.setOnClickPendingIntent(R.id.widget_root, openApp(ctx));
        boolean awakeIcon = s.mode == Mode.AWAKE || s.mode == Mode.NIGHT_WAKE;
        v.setImageViewResource(R.id.widget_icon, awakeIcon ? R.drawable.ic_stat_sun : R.drawable.ic_stat_moon);

        long base = s.since > 0 ? SystemClock.elapsedRealtime() - (now - clockStart(s)) : 0;
        boolean clockRuns = s.since > 0 && (s.mode == Mode.AWAKE || s.mode == Mode.ASLEEP || s.mode == Mode.NIGHT_WAKE);
        boolean withNext = s.mode == Mode.AWAKE && s.nextKind != null;

        // Por defecto, todo oculto salvo la etiqueta.
        v.setViewVisibility(R.id.widget_label, View.VISIBLE);
        v.setViewVisibility(R.id.widget_label_chrono, View.GONE);
        v.setViewVisibility(R.id.widget_pre, View.GONE);
        v.setViewVisibility(R.id.widget_big_chrono, View.GONE);
        v.setViewVisibility(R.id.widget_big_text, View.GONE);
        v.setViewVisibility(R.id.widget_small, View.GONE);
        v.setChronometer(R.id.widget_label_chrono, 0, null, false);
        v.setChronometer(R.id.widget_big_chrono, 0, null, false);

        v.setTextViewText(R.id.widget_label, label(s));
        if (shape == Shape.WIDE) {
            // Ancho (D52): a la izquierda qué hace, el reloj y desde cuándo; a la derecha, el día.
            if (clockRuns) {
                v.setViewVisibility(R.id.widget_big_chrono, View.VISIBLE);
                v.setChronometer(R.id.widget_big_chrono, base, null, true);
            }
            v.setViewVisibility(R.id.widget_small, View.VISIBLE);
            v.setTextViewText(R.id.widget_small, sinceText(s));
            String[] p = panel(s);
            v.setTextViewText(R.id.widget_p1, p[0]);
            v.setTextViewText(R.id.widget_p2, p[1]);
            v.setViewVisibility(R.id.widget_p2, p[1].isEmpty() ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.widget_p3, p[2] == null ? View.GONE : View.VISIBLE);
            if (p[2] != null) v.setTextViewText(R.id.widget_p3, p[2]);
        } else if (shape == Shape.MINI) {
            // Mínimo: el reloj (o qué pasa, si no hay reloj) y un solo botón.
            if (clockRuns) {
                v.setViewVisibility(R.id.widget_label, View.GONE);
                v.setViewVisibility(R.id.widget_big_chrono, View.VISIBLE);
                v.setChronometer(R.id.widget_big_chrono, base, null, true);
            }
        } else if (strip) {
            // Tira: una línea arriba (qué hace y desde cuándo, o la siesta) y el reloj grande.
            v.setTextViewText(R.id.widget_label, withNext ? named(s, "Sin dormir · " + nextText(s)) : label(s) + " · " + sinceText(s));
            if (clockRuns) {
                v.setViewVisibility(R.id.widget_big_chrono, View.VISIBLE);
                v.setChronometer(R.id.widget_big_chrono, base, null, true);
            }
        } else if (withNext) {
            // Desde las 8 semanas: la hora de la siesta es lo grande; el reloj va en la etiqueta.
            if (clockRuns) {
                v.setViewVisibility(R.id.widget_label, View.GONE);
                v.setViewVisibility(R.id.widget_label_chrono, View.VISIBLE);
                v.setChronometer(R.id.widget_label_chrono, base, "Sin dormir · %s", true);
            }
            v.setViewVisibility(R.id.widget_pre, View.VISIBLE);
            v.setTextViewText(R.id.widget_pre, ("noche".equals(s.nextKind) ? "noche " : "siesta ") + toward(s.nextLo));
            v.setViewVisibility(R.id.widget_big_text, View.VISIBLE);
            v.setTextViewText(R.id.widget_big_text, range(s.nextLo, s.nextHi));
        } else {
            if (clockRuns) {
                v.setViewVisibility(R.id.widget_big_chrono, View.VISIBLE);
                v.setChronometer(R.id.widget_big_chrono, base, null, true);
            }
            if (s.mode != Mode.NIGHT_WAKE) {
                // En un despertar de la noche no cabe: van los dos botones.
                v.setViewVisibility(R.id.widget_small, View.VISIBLE);
                v.setTextViewText(R.id.widget_small, sinceText(s));
            }
        }

        String[][] btns = buttons(s);
        int[] ids = { R.id.widget_btn1, R.id.widget_btn2 };
        for (int i = 0; i < ids.length; i++) {
            // El segundo botón (terminar la noche) solo cabe apilado, en el cuadrado: en la tira y en el
            // ancho dejaba sin sitio al texto o al primero (visto en un OPPO con ColorOS, P8). Sigue en la notificación.
            if (i >= btns.length || (i == 1 && shape != Shape.SQUARE)) {
                v.setViewVisibility(ids[i], View.GONE);
                continue;
            }
            v.setViewVisibility(ids[i], View.VISIBLE);
            v.setTextViewText(ids[i], btns[i][0]);
            String action = btns[i][1];
            int bg = i == 1 ? R.drawable.widget_btn_ghost
                : ("wake".equals(action) || "nightWake".equals(action)) ? R.drawable.widget_btn_day : R.drawable.widget_btn_night;
            v.setInt(ids[i], "setBackgroundResource", bg);
            v.setTextColor(ids[i], ContextCompat.getColor(ctx, i == 1 ? R.color.widget_ink : R.color.widget_ink_on_seg));
            v.setOnClickPendingIntent(ids[i], tapIntent(ctx, action));
        }
        return v;
    }

    // ── Notificación fija ────────────────────────────────────────────────────

    private static void notification(Context ctx, State s) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        boolean asleep = s.mode == Mode.ASLEEP || s.mode == Mode.NIGHT_WAKE;
        boolean show = (s.mode == Mode.AWAKE || asleep)
            && !"never".equals(s.notify)
            && !("asleep".equals(s.notify) && !asleep);
        if (!show) {
            nm.cancel(NOTIF_TAG, NOTIF_ID);
            return;
        }
        // Si se quitó deslizándola, no vuelve hasta el siguiente cambio (dormirse o despertarse).
        SharedPreferences p = prefs(ctx);
        String dismissed = p.getString(K_DISMISSED, null);
        if (dismissed != null) {
            if (dismissed.equals(s.signature())) return;
            p.edit().remove(K_DISMISSED).apply();
        }
        if (!nm.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        ensureChannel(ctx);

        long now = System.currentTimeMillis();
        String text = s.mode == Mode.AWAKE && s.nextKind != null
            ? nextText(s) + (s.since > 0 ? " · " + sinceText(s) : "")
            : sinceText(s);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(s.mode == Mode.ASLEEP ? R.drawable.ic_stat_moon : R.drawable.ic_stat_sun)
            .setContentTitle(label(s))
            .setContentText(text)
            .setColor(ContextCompat.getColor(ctx, R.color.widget_accent))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openApp(ctx))
            .setDeleteIntent(broadcast(ctx, ACTION_DISMISSED, null, 21));
        if (s.since > 0) {
            // El reloj lo cuenta Android, junto a «Cuaderno», sin la app.
            b.setWhen(clockStart(s)).setShowWhen(true).setUsesChronometer(true);
        } else {
            b.setShowWhen(false);
        }
        for (String[] btn : buttons(s)) b.addAction(0, btn[0], tapIntent(ctx, btn[1]));
        try {
            nm.notify(NOTIF_TAG, NOTIF_ID, b.build());
        } catch (SecurityException ignored) {
            // Sin permiso de notificaciones: el widget sigue funcionando.
        }
    }

    private static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Sueño a la vista", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Lo que lleva durmiendo o sin dormir, con el botón para apuntarlo. Sin sonido.");
        ch.setShowBadge(false);
        ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    // ── Repintado programado ─────────────────────────────────────────────────

    /** Cuando pasa el rango de la siesta. Sin alarma exacta: con algo de margen. */
    private static void scheduleRefresh(Context ctx, State s, long now) {
        long at = Long.MAX_VALUE;
        if (s.mode == Mode.AWAKE && s.nextKind != null) at = Math.min(at, s.nextHi + 60_000);
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        PendingIntent pi = broadcast(ctx, ACTION_REFRESH, null, 22);
        if (at == Long.MAX_VALUE) am.cancel(pi);
        else am.set(AlarmManager.RTC, at, pi);
    }

    // ── Intenciones ──────────────────────────────────────────────────────────

    private static final String[] ACTIONS = { "sleep", "wake", "nightWake", "backToSleep", "endNight" };

    private static PendingIntent tapIntent(Context ctx, String action) {
        int code = 0;
        for (int i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].equals(action)) code = i + 1;
        return broadcast(ctx, ACTION_TAP, action, code);
    }

    private static PendingIntent broadcast(Context ctx, String intentAction, String extra, int code) {
        Intent i = new Intent(ctx, SleepWidgetReceiver.class).setAction(intentAction);
        if (extra != null) i.putExtra(EXTRA_ACTION, extra);
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Fuera de los botones: abre «Sueño de hoy» (la app atiende cuaderno://sueno/hoy). */
    private static PendingIntent openApp(Context ctx) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("cuaderno://sueno/hoy"), ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, 30, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Un toque corto al apuntar, para notar que ha entrado (el widget no vibra solo). */
    static void tick(Context ctx) {
        try {
            Vibrator vib = ctx.getSystemService(Vibrator.class);
            if (vib == null || !vib.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) vib.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK));
            else vib.vibrate(VibrationEffect.createOneShot(20, VibrationEffect.DEFAULT_AMPLITUDE));
        } catch (Exception ignored) {
            // Sin permiso o sin motor de vibración: no pasa nada.
        }
    }
}
