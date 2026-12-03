package com.trastealabs.cuaderno;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** 006 P5: los errores de SpeechRecognizer, traducidos a los de la app (plan.md › «El dictado en Android»). */
public class VoiceErrorsTest {

    @Test
    public void sinPermiso() {
        assertEquals("permission", VoiceErrors.map(9, false));
    }

    @Test
    public void sinIdioma() {
        assertEquals("no_language", VoiceErrors.map(12, false));
        assertEquals("no_language", VoiceErrors.map(13, false));
    }

    @Test
    public void callarse() {
        assertEquals("no_speech", VoiceErrors.map(6, false));
        assertEquals("no_speech", VoiceErrors.map(7, false));
    }

    @Test
    public void cancelado() {
        assertEquals("cancelled", VoiceErrors.map(5, true));
        assertEquals("failed", VoiceErrors.map(5, false));
    }

    @Test
    public void elResto() {
        for (int code : new int[] {1, 2, 3, 4, 8, 10, 11, 14, 15, 99, -1}) {
            assertEquals("código " + code, "failed", VoiceErrors.map(code, false));
        }
    }
}
