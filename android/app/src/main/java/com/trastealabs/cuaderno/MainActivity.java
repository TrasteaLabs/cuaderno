package com.trastealabs.cuaderno;

import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static volatile boolean visible;

    /** Con la app delante, lo tocado lo pasa ella: la sincronización sin pantalla no hace falta (D67). */
    static boolean isVisible() {
        return visible;
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins propios: impresión a PDF (el libro), el archivo cifrado (D32) y vídeos y fotos HEIC (U2-04) el nombre del sitio (U4-01) la cuenta de Google de la sincronización (D39) y la lectura por trozos (D42).
        registerPlugin(PrintPlugin.class);
        registerPlugin(ArchivePlugin.class);
        registerPlugin(MediaPlugin.class);
        registerPlugin(PlacePlugin.class);
        registerPlugin(GoogleAuthPlugin.class);
        registerPlugin(AppFilesPlugin.class);
        // El widget y la notificación fija del sueño (D51).
        registerPlugin(SleepWidgetPlugin.class);
        // El dictado de la conversación, dentro del móvil (006 P5).
        registerPlugin(VoicePlugin.class);
        // La pantalla encendida mientras se enseña el resumen al pediatra (006 P7).
        registerPlugin(ScreenPlugin.class);
        // El actualizador desde GitHub (021, D107).
        registerPlugin(UpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        // La compilación `perf` (encargo 001) no es depurable, pero su WebView se abre a CDP para medirla. Va
        // después de super.onCreate: Capacitor fija la depuración del WebView al crear el puente.
        if ("perf".equals(BuildConfig.BUILD_TYPE)) WebView.setWebContentsDebuggingEnabled(true);
        // El selector de archivos de Capacitor, que además recuerda lo elegido: un vídeo se convierte sin copiarlo antes.
        bridge.getWebView().setWebChromeClient(new PickClient(bridge));
    }
}
