package com.trastealabs.cuaderno;

/**
 * Los errores de {@code SpeechRecognizer}, traducidos a los de la app (006 P5; plan.md › «El dictado en Android»).
 * Puro, sin Android, para probarlo con JUnit: los números son las constantes {@code ERROR_*} de la documentación.
 */
final class VoiceErrors {
    private VoiceErrors() {}

    static final int ERROR_CLIENT = 5;
    static final int ERROR_SPEECH_TIMEOUT = 6;
    static final int ERROR_NO_MATCH = 7;
    static final int ERROR_INSUFFICIENT_PERMISSIONS = 9;
    static final int ERROR_LANGUAGE_NOT_SUPPORTED = 12;
    static final int ERROR_LANGUAGE_UNAVAILABLE = 13;

    /**
     * 9 → sin permiso; 12 y 13 → sin el idioma; 6 y 7 → se acabó sin oír nada (sin aviso); 5 justo tras cancelar →
     * cancelado; el resto, un fallo.
     */
    static String map(int code, boolean afterCancel) {
        switch (code) {
            case ERROR_INSUFFICIENT_PERMISSIONS:
                return "permission";
            case ERROR_LANGUAGE_NOT_SUPPORTED:
            case ERROR_LANGUAGE_UNAVAILABLE:
                return "no_language";
            case ERROR_SPEECH_TIMEOUT:
            case ERROR_NO_MATCH:
                return "no_speech";
            case ERROR_CLIENT:
                return afterCancel ? "cancelled" : "failed";
            default:
                return "failed";
        }
    }
}
