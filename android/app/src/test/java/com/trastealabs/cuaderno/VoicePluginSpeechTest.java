package com.trastealabs.cuaderno;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.junit.Test;

/**
 * 006 P8 (H15): leer en voz alta. Lo que no necesita el motor de voz del móvil: qué voz vale (español, sin red, ya
 * instalada) y cómo se parte un texto largo. Sin red y sin Android: solo las funciones estáticas del plugin.
 */
public class VoicePluginSpeechTest {

    // ---- Qué voz vale ----

    @Test
    public void valeUnaVozEspanolaLocalYInstalada() {
        assertTrue(VoicePlugin.isLocalSpanish("es", false, false));
        assertTrue(VoicePlugin.isLocalSpanish("ES", false, false));
    }

    @Test
    public void unaVozQuePideRedNoVale() {
        assertFalse(VoicePlugin.isLocalSpanish("es", true, false));
    }

    @Test
    public void unaVozQueFaltaPorInstalarNoVale() {
        assertFalse(VoicePlugin.isLocalSpanish("es", false, true));
    }

    @Test
    public void otroIdiomaNoVale() {
        assertFalse(VoicePlugin.isLocalSpanish("en", false, false));
        assertFalse(VoicePlugin.isLocalSpanish("gl", false, false));
        assertFalse(VoicePlugin.isLocalSpanish("", false, false));
        assertFalse(VoicePlugin.isLocalSpanish(null, false, false));
    }

    // ---- Cómo se parte el texto ----

    @Test
    public void unTextoCortoVaEntero() {
        assertEquals(List.of("Al mes pesaba 4,18 kg."), VoicePlugin.splitForSpeech("Al mes pesaba 4,18 kg.", 100));
    }

    @Test
    public void sinTextoNoHayTrozos() {
        assertTrue(VoicePlugin.splitForSpeech("", 100).isEmpty());
        assertTrue(VoicePlugin.splitForSpeech("   \n ", 100).isEmpty());
        assertTrue(VoicePlugin.splitForSpeech(null, 100).isEmpty());
    }

    @Test
    public void unTextoLargoSeParteDespuesDeUnaFrase() {
        String text = "Primera frase larga. Segunda frase larga. Tercera.";
        List<String> parts = VoicePlugin.splitForSpeech(text, 30);
        assertEquals(List.of("Primera frase larga.", "Segunda frase larga. Tercera."), parts);
    }

    @Test
    public void sinFinDeFraseSeParteEnUnEspacioYNuncaEnMitadDePalabra() {
        List<String> parts = VoicePlugin.splitForSpeech("uno dos tres cuatro cinco seis siete", 14);
        assertEquals(List.of("uno dos tres", "cuatro cinco", "seis siete"), parts);
    }

    @Test
    public void unaPalabraMasLargaQueElTopeSeCortaEnElTope() {
        List<String> parts = VoicePlugin.splitForSpeech("abcdefghijklmnop", 10);
        assertEquals(List.of("abcdefghij", "klmnop"), parts);
    }

    @Test
    public void ningunTrozoPasaDelTopeYNoSePierdeNadaDelTexto() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 400; i++) sb.append("Una frase de relleno número ").append(i).append(". ");
        String text = sb.toString().trim();
        List<String> parts = VoicePlugin.splitForSpeech(text, 3500);
        assertTrue(parts.size() > 1);
        StringBuilder joined = new StringBuilder();
        for (String p : parts) {
            assertTrue(p.length() <= 3500);
            assertFalse(p.isEmpty());
            if (joined.length() > 0) joined.append(' ');
            joined.append(p);
        }
        assertEquals(text, joined.toString());
    }
}
