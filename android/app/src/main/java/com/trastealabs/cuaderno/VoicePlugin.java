package com.trastealabs.cuaderno;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * El dictado del campo de la conversación (006 P5; plan.md › «El dictado en Android»). Reconoce el español **dentro
 * del móvil** con {@code SpeechRecognizer.createOnDeviceSpeechRecognizer} (Android 12 o más): es el único reconocedor
 * que garantiza que el audio no sale de aquí. Solo devuelve texto ({@code partial}, {@code final}, {@code end},
 * {@code error}); el audio no lo toca la app: ni lo guarda ni lo pasa a nada. El dictado con servidor (H14) no está
 * aprobado: {@code start} rechaza {@code onDevice: false}. Todos los métodos del reconocedor, en el hilo principal
 * (lo pide la documentación).
 *
 * Desde la P8 también lee en voz alta (H15) con {@link TextToSpeech}: {@code speakAvailable}, {@code speak},
 * {@code stopSpeaking} y el evento {@code spoken}. Solo con una voz {@code es} que no pide red
 * ({@code Voice.isNetworkConnectionRequired() == false}) y que está instalada; sin ella no hay lectura. Lee solo
 * cuando se toca: pasar a segundo plano o cerrar la corta. El audio sintetizado no se guarda en ningún fichero.
 */
@CapacitorPlugin(name = "Voice", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") })
public class VoicePlugin extends Plugin {
    private static final String LANGUAGE = "es-ES";
    /** Lo que se espera a que el servicio conteste tras parar (o a que diga qué idiomas tiene) antes de darlo por acabado. */
    private static final long GUARD_MS = 2500;

    private final Handler main = new Handler(Looper.getMainLooper());

    private SpeechRecognizer recognizer;
    /** El que pide bajar el idioma; se destruye al cerrar. */
    private SpeechRecognizer downloader;
    /** En Android 12, si al empezar faltaba el idioma: entonces ya no se ofrece el botón (hasta volver a la app). */
    private boolean languageMissing;
    /** Se canceló mientras el diálogo del permiso estaba abierto: al concederse, no se arranca. */
    private boolean cancelPending;
    /** Se pidió parar: un ERROR_CLIENT que llegue entonces no es un fallo. */
    private boolean stopRequested;

    /** La voz del móvil para leer (H15): se crea al primer uso. */
    private TextToSpeech tts;
    /** Quienes esperan a que el motor de voz esté listo. */
    private final List<Runnable> ttsWaiting = new ArrayList<>();
    private boolean ttsReady;
    /** La voz {@code es} sin red y ya instalada, o {@code null} si no hay. */
    private Voice ttsVoice;
    /** Cada lectura tiene su número: lo que llegue de una anterior (cortada por una nueva) no cuenta. */
    private int speakGeneration;
    private boolean speaking;

    private Intent intent() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, LANGUAGE);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        return i;
    }

    private static JSObject state(String s) {
        JSObject o = new JSObject();
        o.put("state", s);
        return o;
    }

    private static JSObject noLanguage(boolean canDownload) {
        JSObject o = state("no_language");
        o.put("canDownload", canDownload);
        return o;
    }

    private static boolean hasSpanish(List<String> languages) {
        if (languages == null) return false;
        for (String l : languages) {
            if (l != null && (l.equals("es") || l.startsWith("es-") || l.startsWith("es_"))) return true;
        }
        return false;
    }

    @PluginMethod
    public void availability(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            call.resolve(state("unsupported"));
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                call.resolve(state("unsupported"));
                return;
            }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                call.resolve(languageMissing ? noLanguage(false) : state("ready"));
                return;
            }
            SpeechRecognizer probe = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            AtomicBoolean done = new AtomicBoolean(false);
            // Si el servicio no contesta, se sabrá al empezar.
            main.postDelayed(() -> {
                if (done.compareAndSet(false, true)) {
                    probe.destroy();
                    call.resolve(state("ready"));
                }
            }, GUARD_MS);
            probe.checkRecognitionSupport(intent(), getContext().getMainExecutor(), new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(RecognitionSupport support) {
                    if (!done.compareAndSet(false, true)) return;
                    probe.destroy();
                    if (hasSpanish(support.getInstalledOnDeviceLanguages())) call.resolve(state("ready"));
                    else if (hasSpanish(support.getSupportedOnDeviceLanguages()) || hasSpanish(support.getPendingOnDeviceLanguages())) call.resolve(noLanguage(true));
                    else call.resolve(noLanguage(false));
                }

                @Override
                public void onError(int error) {
                    // No se puede saber (ERROR_CANNOT_CHECK_SUPPORT): se sabrá al empezar.
                    if (!done.compareAndSet(false, true)) return;
                    probe.destroy();
                    call.resolve(state("ready"));
                }
            });
        });
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!call.getBoolean("onDevice", true)) {
            call.reject("El dictado con servidor no está aprobado");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            call.reject("Este móvil no reconoce la voz dentro de él");
            return;
        }
        cancelPending = false;
        // El permiso se pide aquí, al primer toque de «Dictar», y no antes (H12).
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "afterMicPermission");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void afterMicPermission(PluginCall call) {
        if (cancelPending) {
            // Se salió de la conversación con el diálogo abierto: el micrófono no se abre para nadie.
            cancelPending = false;
            emitError(VoiceErrors.map(VoiceErrors.ERROR_CLIENT, true));
            emit("end", new JSObject());
            call.resolve();
            return;
        }
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            begin(call);
            return;
        }
        emitError("permission");
        emit("end", new JSObject());
        call.resolve();
    }

    private void begin(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            finish(false);
            if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                call.reject("Este móvil no reconoce la voz dentro de él");
                return;
            }
            SpeechRecognizer r = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            recognizer = r;
            stopRequested = false;
            r.setRecognitionListener(new Listener(r));
            r.startListening(intent());
            call.resolve();
        });
    }

    /** Lo dicho hasta ahí se reconoce y llega como {@code final}. */
    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopWithGuard();
            call.resolve();
        });
    }

    /**
     * Para (lo dicho se reconoce y llega como {@code final}) y, si el servicio no contesta en {@link #GUARD_MS}, lo da
     * por acabado: lo ya reconocido se queda en el campo y la app no se queda «escuchando».
     */
    private void stopWithGuard() {
        SpeechRecognizer r = recognizer;
        if (r == null) return;
        stopRequested = true;
        r.stopListening();
        main.postDelayed(() -> {
            if (recognizer == r) {
                r.cancel();
                finish(true);
            }
        }, GUARD_MS);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) {
                recognizer.cancel();
                emitError(VoiceErrors.map(VoiceErrors.ERROR_CLIENT, true));
                finish(true);
            } else {
                // Puede estar abierto el diálogo del permiso: que al volver no arranque.
                cancelPending = true;
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void downloadLanguage(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.unavailable("Este móvil no deja bajar el idioma desde la app");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (downloader == null) downloader = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            downloader.triggerModelDownload(intent());
            call.resolve();
        });
    }

    /** Los ajustes del sistema: los de la app (el permiso) o los del reconocimiento de voz (el idioma). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        String what = call.getString("what", "permission");
        List<Intent> tries = new ArrayList<>();
        if ("language".equals(what)) tries.add(new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS));
        else tries.add(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        tries.add(new Intent(Settings.ACTION_SETTINGS));
        for (Intent i : tries) {
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(i);
                call.resolve();
                return;
            } catch (ActivityNotFoundException ignored) {
                // El siguiente.
            }
        }
        call.reject("No se han podido abrir los ajustes");
    }


    /** El máximo que traga una sola lectura; lo que pase se parte en frases. */
    private static final int MAX_CHUNK = 3500;

    /** ¿Vale esta voz? Español, sin red y ya instalada (la de un idioma que falta por bajar no suena). */
    static boolean isLocalSpanish(String language, boolean networkRequired, boolean notInstalled) {
        return "es".equalsIgnoreCase(language) && !networkRequired && !notInstalled;
    }

    /** Parte el texto en trozos de {@code max} o menos, mejor por el final de una frase y si no por un espacio. */
    static List<String> splitForSpeech(String text, int max) {
        List<String> parts = new ArrayList<>();
        String rest = text == null ? "" : text.trim();
        while (rest.length() > max) {
            int cut = -1;
            for (int i = max; i > max / 2; i--) {
                char c = rest.charAt(i - 1);
                if (c == '.' || c == '!' || c == '?' || c == '\n') {
                    cut = i;
                    break;
                }
            }
            if (cut < 0) cut = rest.lastIndexOf(' ', max);
            if (cut <= 0) cut = max;
            parts.add(rest.substring(0, cut).trim());
            rest = rest.substring(cut).trim();
        }
        if (!rest.isEmpty()) parts.add(rest);
        return parts;
    }

    /** La voz local en español, la de España primero; {@code null} si el móvil no tiene ninguna. */
    private Voice pickVoice() {
        Voice found = null;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return null;
            for (Voice v : voices) {
                Locale l = v.getLocale();
                boolean notInstalled = v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
                if (l == null || !isLocalSpanish(l.getLanguage(), v.isNetworkConnectionRequired(), notInstalled)) continue;
                if ("ES".equalsIgnoreCase(l.getCountry())) return v;
                if (found == null) found = v;
            }
        } catch (RuntimeException ignored) {
            // Un motor que no da sus voces: sin lectura.
        }
        return found;
    }

    /** Pasa a {@code then} (en el hilo principal) cuando el motor de voz está listo; si no arranca, queda sin voz. */
    private void withTts(Runnable then) {
        if (ttsReady) {
            then.run();
            return;
        }
        ttsWaiting.add(then);
        if (tts != null) return;
        tts = new TextToSpeech(getContext(), status -> main.post(() -> {
            // Se cerró la actividad mientras el motor arrancaba: no hay a quién avisar.
            if (tts == null) {
                ttsWaiting.clear();
                return;
            }
            if (status == TextToSpeech.SUCCESS) {
                tts.setOnUtteranceProgressListener(new SpeechListener());
                ttsVoice = pickVoice();
                ttsReady = true;
            } else {
                tts.shutdown();
                tts = null;
            }
            List<Runnable> waiting = new ArrayList<>(ttsWaiting);
            ttsWaiting.clear();
            for (Runnable r : waiting) r.run();
        }));
    }

    @PluginMethod
    public void speakAvailable(PluginCall call) {
        getActivity().runOnUiThread(() -> withTts(() -> {
            JSObject o = new JSObject();
            o.put("available", ttsReady && ttsVoice != null);
            call.resolve(o);
        }));
    }

    /** Lee el texto con la voz local; {@code spoken} avisa de que acabó, se cortó o falló. Una lectura nueva corta la anterior. */
    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        getActivity().runOnUiThread(() -> withTts(() -> {
            if (!ttsReady || ttsVoice == null) {
                call.reject("Este móvil no tiene una voz en español que lea sin red");
                return;
            }
            List<String> parts = splitForSpeech(text, Math.min(MAX_CHUNK, TextToSpeech.getMaxSpeechInputLength()));
            if (parts.isEmpty()) {
                call.resolve();
                return;
            }
            speakGeneration++;
            tts.stop();
            tts.setVoice(ttsVoice);
            speaking = true;
            for (int i = 0; i < parts.size(); i++) {
                int mode = i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
                int result = tts.speak(parts.get(i), mode, null, speakGeneration + ":" + (i == parts.size() - 1 ? "last" : i));
                if (result != TextToSpeech.SUCCESS) {
                    // Lo ya encolado no puede seguir sonando sin que la interfaz lo sepa.
                    speakGeneration++;
                    tts.stop();
                    speaking = false;
                    call.reject("No se ha podido leer");
                    return;
                }
            }
            call.resolve();
        }));
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopSpeech();
            call.resolve();
        });
    }

    /** Corta la lectura (si la hay) y avisa con {@code spoken}. */
    private void stopSpeech() {
        speakGeneration++;
        if (tts != null) tts.stop();
        if (speaking) {
            speaking = false;
            emit("spoken", new JSObject());
        }
    }

    /** Lo que cuenta el motor de voz: solo vale lo de la lectura de ahora. */
    private final class SpeechListener extends UtteranceProgressListener {
        private boolean current(String id) {
            return id != null && id.startsWith(speakGeneration + ":");
        }

        private void ended(String id, boolean onlyLast) {
            main.post(() -> {
                if (!current(id) || (onlyLast && !id.endsWith(":last"))) return;
                speaking = false;
                emit("spoken", new JSObject());
            });
        }

        @Override
        public void onStart(String utteranceId) {}

        @Override
        public void onDone(String utteranceId) {
            ended(utteranceId, true);
        }

        @Override
        public void onError(String utteranceId) {
            main.post(() -> {
                if (!current(utteranceId)) return;
                // Un trozo falló: los siguientes de la cola no deben seguir sonando con el botón diciendo «Leer».
                speakGeneration++;
                if (tts != null) tts.stop();
                speaking = false;
                emit("spoken", new JSObject());
            });
        }

        @Override
        public void onStop(String utteranceId, boolean interrupted) {
            // Cortada por el sistema (otra app con el audio): se da por acabada. Las nuestras ya llevan otro número.
            ended(utteranceId, false);
        }
    }

    /** Al pasar a segundo plano (una llamada, bloquear): para y deja lo reconocido; y la lectura, cortada. */
    @Override
    protected void handleOnPause() {
        stopWithGuard();
        stopSpeech();
        super.handleOnPause();
    }

    /** Al volver (quizá de bajar el idioma en los ajustes del sistema), en Android 12 se vuelve a ofrecer el dictado. */
    @Override
    protected void handleOnResume() {
        languageMissing = false;
        super.handleOnResume();
    }

    @Override
    protected void handleOnDestroy() {
        finish(false);
        if (downloader != null) {
            downloader.destroy();
            downloader = null;
        }
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
            ttsReady = false;
        }
        ttsWaiting.clear();
        super.handleOnDestroy();
    }

    private void emit(String event, JSObject data) {
        notifyListeners(event, data);
    }

    private void emitError(String code) {
        JSObject o = new JSObject();
        o.put("code", code);
        emit("error", o);
    }

    /** Destruye el reconocedor; con {@code end}, avisa de que se acabó. */
    private void finish(boolean end) {
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
        if (end) emit("end", new JSObject());
    }

    private static String first(Bundle results) {
        if (results == null) return null;
        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return list == null || list.isEmpty() ? null : list.get(0);
    }

    /** Lo que cuenta el reconocedor; lo de uno ya terminado (o cancelado) se ignora. */
    private final class Listener implements RecognitionListener {
        private final SpeechRecognizer owner;

        Listener(SpeechRecognizer owner) {
            this.owner = owner;
        }

        private boolean stale() {
            return owner != recognizer;
        }

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {}

        @Override
        public void onBufferReceived(byte[] buffer) {
            // La app nunca toca el audio: ni lo guarda ni lo pasa a nada.
        }

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onPartialResults(Bundle partialResults) {
            String text = first(partialResults);
            if (stale() || text == null) return;
            JSObject o = new JSObject();
            o.put("text", text);
            emit("partial", o);
        }

        @Override
        public void onResults(Bundle results) {
            if (stale()) return;
            String text = first(results);
            if (text != null && !text.isEmpty()) {
                JSObject o = new JSObject();
                o.put("text", text);
                emit("final", o);
            } else {
                emitError("no_speech");
            }
            finish(true);
        }

        @Override
        public void onError(int error) {
            if (stale()) return;
            // Tras pedir parar (el botón o una llamada), un ERROR_CLIENT no es un fallo: se acaba sin aviso.
            String code = VoiceErrors.map(error, stopRequested);
            if ("no_language".equals(code)) languageMissing = true;
            emitError(code);
            finish(true);
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }
}
