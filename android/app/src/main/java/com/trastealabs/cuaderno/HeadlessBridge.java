package com.trastealabs.cuaderno;

import android.content.Context;
import android.database.Cursor;
import android.webkit.JavascriptInterface;

import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;

import net.zetetic.database.sqlcipher.SQLiteDatabase;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;

/**
 * Lo que da Android a la página sin pantalla que sincroniza con la app cerrada (D67), como
 * `CuadernoNative` (src/store/db/headlessDriver.ts). Todas las llamadas llegan del mismo hilo del
 * WebView, así que las transacciones de SQLite se quedan en su hilo.
 *
 * La base de datos se abre con SQLCipher (sin cifrar), la misma biblioteca que el plugin de la app:
 * dos copias distintas de SQLite en un mismo proceso pueden estropear el archivo al bloquearlo.
 */
final class HeadlessBridge {
    interface Done {
        void done(String result);
    }

    static final String DB_NAME = "cuadernoSQLite.db";
    private static final String DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

    private final Context ctx;
    private final Done done;
    private SQLiteDatabase db;
    private String lastToken;
    private boolean finished;

    HeadlessBridge(Context ctx, Done done) {
        this.ctx = ctx.getApplicationContext();
        this.done = done;
    }

    static File dbFile(Context ctx) {
        return ctx.getDatabasePath(DB_NAME);
    }

    private SQLiteDatabase db() {
        if (db == null) {
            System.loadLibrary("sqlcipher");
            db = SQLiteDatabase.openDatabase(dbFile(ctx).getPath(), "", null, SQLiteDatabase.OPEN_READWRITE, (net.zetetic.database.sqlcipher.SQLiteDatabaseHook) null);
            // Si la app escribe a la vez, se espera a que termine en vez de fallar.
            try (Cursor c = db.rawQuery("PRAGMA busy_timeout = 10000")) {
                c.moveToFirst();
            }
        }
        return db;
    }

    void close() {
        if (db == null) return;
        try {
            if (db.inTransaction()) db.endTransaction();
            db.close();
        } catch (Exception ignored) {
            // Ya estaba cerrada.
        }
        db = null;
    }

    @JavascriptInterface
    public String sql(String kind, String sql, String params) {
        try {
            SQLiteDatabase d = db();
            switch (kind) {
                case "query":
                    try (Cursor c = d.rawQuery(sql, args(params))) {
                        return new JSONObject().put("rows", rows(c)).toString();
                    }
                case "run":
                    d.execSQL(sql, args(params));
                    break;
                case "exec":
                    d.execSQL(sql);
                    break;
                case "begin":
                    d.beginTransactionNonExclusive();
                    break;
                case "commit":
                    d.setTransactionSuccessful();
                    d.endTransaction();
                    break;
                case "rollback":
                    d.endTransaction();
                    break;
                default:
                    return error("Operación desconocida: " + kind, null);
            }
            return "{}";
        } catch (Exception e) {
            return error(String.valueOf(e.getMessage()), null);
        }
    }

    private static Object[] args(String json) throws JSONException {
        JSONArray a = new JSONArray(json == null || json.isEmpty() ? "[]" : json);
        Object[] out = new Object[a.length()];
        for (int i = 0; i < a.length(); i++) {
            Object v = a.get(i);
            if (v == JSONObject.NULL) out[i] = null;
            else if (v instanceof Number) {
                double d = ((Number) v).doubleValue();
                // Los enteros, como enteros (SQLite los compara distinto que los decimales).
                out[i] = d == Math.rint(d) && Math.abs(d) < 9e15 ? (Object) ((Number) v).longValue() : (Object) d;
            } else out[i] = String.valueOf(v);
        }
        return out;
    }

    private static JSONArray rows(Cursor c) throws JSONException {
        JSONArray out = new JSONArray();
        String[] names = c.getColumnNames();
        while (c.moveToNext()) {
            JSONObject row = new JSONObject();
            for (int i = 0; i < names.length; i++) {
                switch (c.getType(i)) {
                    case Cursor.FIELD_TYPE_INTEGER: row.put(names[i], c.getLong(i)); break;
                    case Cursor.FIELD_TYPE_FLOAT: row.put(names[i], c.getDouble(i)); break;
                    case Cursor.FIELD_TYPE_NULL: row.put(names[i], JSONObject.NULL); break;
                    default: row.put(names[i], c.getString(i));
                }
            }
            out.put(row);
        }
        return out;
    }

    /** Un token de Drive sin preguntar nada: si Google pide elegir cuenta o aceptar, lo hará la app. */
    @JavascriptInterface
    public String token(boolean force) {
        try {
            if (force && lastToken != null) {
                try {
                    GoogleAuthUtil.clearToken(ctx, lastToken);
                } catch (Exception ignored) {
                    // Ya no era válido.
                }
            }
            AuthorizationRequest request = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope(DRIVE_SCOPE)))
                .build();
            AuthorizationResult result = Tasks.await(Identity.getAuthorizationClient(ctx).authorize(request), 30, TimeUnit.SECONDS);
            if (result.hasResolution() || result.getAccessToken() == null) return error("Hay que volver a conectar la cuenta de Google", "auth");
            lastToken = result.getAccessToken();
            return new JSONObject().put("token", lastToken).toString();
        } catch (ExecutionException e) {
            boolean network = e.getCause() instanceof ApiException && ((ApiException) e.getCause()).getStatusCode() == CommonStatusCodes.NETWORK_ERROR;
            return error(String.valueOf(e.getMessage()), network ? "red" : "auth");
        } catch (Exception e) {
            return error(String.valueOf(e.getMessage()), "red");
        }
    }

    @JavascriptInterface
    public String queue() {
        JSONArray q = SleepWidget.queue(ctx);
        JSONArray taps = new JSONArray();
        try {
            for (int i = 0; i < q.length(); i++) {
                JSONObject t = q.optJSONObject(i);
                if (t == null) continue;
                JSONObject tap = new JSONObject().put("id", t.optString("id")).put("action", t.optString("action")).put("at", t.optLong("at"));
                // De quién es (017); un toque de antes, sin niño, es del primero.
                if (t.has("child")) tap.put("child", t.optString("child"));
                taps.put(tap);
            }
            return new JSONObject().put("taps", taps).toString();
        } catch (JSONException e) {
            return "{\"taps\":[]}";
        }
    }

    @JavascriptInterface
    public void ack(String ids, String snapshot) {
        Set<String> set = new HashSet<>();
        try {
            JSONArray a = new JSONArray(ids);
            for (int i = 0; i < a.length(); i++) set.add(a.getString(i));
        } catch (JSONException ignored) {
            // Sin toques: solo la foto.
        }
        SleepWidget.ack(ctx, set, snapshot);
        SleepWidget.render(ctx);
    }

    /** La app se ha abierto durante la vuelta (D110): entonces la deja a ella. */
    @JavascriptInterface
    public boolean visible() {
        return MainActivity.isVisible();
    }

    @JavascriptInterface
    public void finish(String result) {
        synchronized (this) {
            if (finished) return;
            finished = true;
        }
        close();
        done.done(result);
    }

    private static String error(String message, String code) {
        try {
            JSONObject o = new JSONObject().put("error", message);
            if (code != null) o.put("code", code);
            return o.toString();
        } catch (JSONException e) {
            return "{\"error\":\"error\"}";
        }
    }
}
