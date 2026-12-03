package com.trastealabs.cuaderno;

import android.app.Activity;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Collections;

/**
 * Permiso para la carpeta de Drive de la app (D39), con el servicio de autorización de Google Play.
 * La app nunca ve la contraseña: Android muestra su propia ventana para elegir la cuenta y aceptar.
 * Google reconoce la app por su paquete y la huella de la clave de firma (cliente OAuth de Android).
 */
@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;

    @Override
    public void load() {
        // Se registra al crear la actividad, como exige Android para recibir el resultado.
        launcher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::onConsent);
    }

    @PluginMethod
    public void authorize(PluginCall call) {
        String scope = call.getString("scope");
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        if (scope == null) {
            call.reject("Falta el permiso que se pide");
            return;
        }
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(scope)))
            .build();
        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(result -> {
                if (!result.hasResolution()) {
                    resolve(call, result);
                    return;
                }
                // Hace falta que alguien elija la cuenta o acepte: solo si lo ha pedido con un toque.
                if (!interactive || result.getPendingIntent() == null) {
                    call.reject("Hay que volver a conectar la cuenta de Google", "consent");
                    return;
                }
                if (pending != null) pending.reject("Se ha empezado otra conexión", "cancel");
                pending = call;
                launcher.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
            })
            .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage()), "error", e));
    }

    private void onConsent(ActivityResult activityResult) {
        PluginCall call = pending;
        pending = null;
        if (call == null) return;
        if (activityResult.getResultCode() != Activity.RESULT_OK) {
            call.reject("cancelado", "cancel");
            return;
        }
        try {
            AuthorizationResult result = Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(activityResult.getData());
            resolve(call, result);
        } catch (ApiException e) {
            call.reject(String.valueOf(e.getMessage()), "error", e);
        }
    }

    private void resolve(PluginCall call, AuthorizationResult result) {
        String token = result.getAccessToken();
        if (token == null) {
            call.reject("Google no ha dado el permiso", "error");
            return;
        }
        JSObject out = new JSObject();
        out.put("accessToken", token);
        call.resolve(out);
    }

    /** Olvida un token (caducado o al desconectar), para que el siguiente sea nuevo. */
    @PluginMethod
    public void clearToken(PluginCall call) {
        String token = call.getString("token");
        if (token == null) {
            call.resolve();
            return;
        }
        new Thread(() -> {
            try {
                GoogleAuthUtil.clearToken(getContext(), token);
            } catch (Exception ignored) {
                // Ya no era válido.
            }
            call.resolve();
        }).start();
    }
}
