package com.trastealabs.cuaderno;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;

import java.util.Calendar;

import org.junit.Test;

/** El widget del sueño: textos y la foto de un día anterior. */
public class SleepWidgetTest {
    private static long at(int day, int hour, int minute) {
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(2027, Calendar.MARCH, day, hour, minute);
        return c.getTimeInMillis();
    }

    @Test
    public void minutosConDosCifras() {
        assertEquals("4 h 05", SleepWidget.duration(245));
        assertEquals("45 min", SleepWidget.duration(45));
        assertEquals("2 h", SleepWidget.duration(120));
    }

    @Test
    public void haciaLaUnaEnSingular() {
        assertEquals("hacia la", SleepWidget.toward(at(20, 1, 10)));
        assertEquals("hacia las", SleepWidget.toward(at(20, 15, 10)));
    }

    @Test
    public void desdeLaUnaEnSingular() {
        assertEquals("desde la 01:10", SleepWidget.since(at(20, 1, 10)));
        assertEquals("desde las 20:40", SleepWidget.since(at(20, 20, 40)));
    }

    @Test
    public void conFotoDeOtroDiaNoHayDatosDeAyer() {
        SleepWidget.State s = new SleepWidget.State();
        s.mode = SleepWidget.Mode.AWAKE;
        s.since = at(19, 17, 0);
        s.hasDay = true;
        s.dayNaps = 3;
        s.lastNightMinutes = 600;
        s.nextKind = "siesta";
        String before = s.signature();
        SleepWidget.forget(s, at(20, 9, 0));
        // El aviso quitado ayer no vuelve al cambiar de día.
        assertEquals(before, s.signature());
        assertFalse(s.hasDay);
        assertEquals(-1, s.lastNightMinutes);
        assertEquals(0, s.since);
        assertNull(s.nextKind);
        assertEquals("Abrid Cuaderno", SleepWidget.sinceText(s));
        assertEquals("Abrid Cuaderno", SleepWidget.panel(s)[0]);
        assertEquals("", SleepWidget.panel(s)[1]);
    }

    @Test
    public void pasadaLaMedianocheElRatoDespiertoSigue() {
        SleepWidget.State s = new SleepWidget.State();
        s.mode = SleepWidget.Mode.AWAKE;
        s.since = at(19, 23, 40);
        s.hasDay = true;
        s.nextKind = "noche";
        SleepWidget.forget(s, at(20, 0, 10));
        assertEquals(at(19, 23, 40), s.since);
        assertEquals("noche", s.nextKind);
        assertEquals("desde las 23:40", SleepWidget.sinceText(s));
        assertFalse(s.hasDay);
    }

    @Test
    public void conSuenoEnMarchaSeConserva() {
        SleepWidget.State s = new SleepWidget.State();
        s.mode = SleepWidget.Mode.ASLEEP;
        s.since = at(19, 21, 0);
        SleepWidget.forget(s, at(20, 3, 0));
        assertEquals(at(19, 21, 0), s.since);
        assertFalse(SleepWidget.otherDay(at(20, 0, 1), at(20, 23, 59)));
    }

    @Test
    public void laSiestaDuraLoQueDicenSusHoras() {
        long start = at(20, 15, 15);
        long end = at(20, 15, 48);
        assertEquals(33, SleepWidget.napMinutes(start, end + 56_000, 0));
        assertEquals(33, SleepWidget.napMinutes(start + 40_000, end + 20_000, 0));
        assertEquals(23, SleepWidget.napMinutes(start, end, 10 * 60_000));
        assertEquals(0, SleepWidget.napMinutes(start, start + 30_000, 0));
    }

    /** D115: acostarse a las 18:45 empieza como siesta y es la noche a las 2 h 30, como `runningKind` en la app. */
    @Test
    public void elQueEmpiezaPorLaTardePasaANoche() {
        assertEquals("siesta", SleepWidget.runningKind("siesta", at(19, 18, 45), at(19, 20, 0)));
        assertEquals("noche", SleepWidget.runningKind("siesta", at(19, 18, 45), at(19, 21, 15)));
        assertEquals("noche", SleepWidget.runningKind("siesta", at(19, 16, 30), at(20, 0, 10)));
        assertEquals("siesta", SleepWidget.runningKind("siesta", at(19, 16, 30), at(19, 20, 0)));
        assertEquals("siesta", SleepWidget.runningKind("siesta", at(19, 11, 0), at(20, 1, 0)));
        assertEquals("noche", SleepWidget.runningKind("noche", at(20, 3, 0), at(20, 3, 5)));
        // De madrugada, aunque pasen de las 05:00 y se guardara como siesta.
        assertEquals("noche", SleepWidget.runningKind("siesta", at(20, 5, 30), at(20, 6, 30)));
        assertEquals("siesta", SleepWidget.runningKind("siesta", at(20, 6, 10), at(20, 6, 30)));
    }

    /** D115: el reloj de «Durmiendo» no cuenta los despertares; el de «Sin dormir», desde que se despertó. */
    @Test
    public void elRelojNoCuentaLosDespertares() {
        SleepWidget.State s = new SleepWidget.State();
        s.mode = SleepWidget.Mode.ASLEEP;
        s.since = at(19, 21, 0);
        s.awakeMs = 20 * 60000L;
        assertEquals(at(19, 21, 20), SleepWidget.clockStart(s));
        s.mode = SleepWidget.Mode.NIGHT_WAKE;
        s.since = at(20, 3, 0);
        assertEquals(at(20, 3, 0), SleepWidget.clockStart(s));
    }

    /** 030: la noche que se dejó abierta al levantarse no sigue contando en la primera siesta. */
    @Test
    public void laSiestaTrasLaNocheAbiertaEmpiezaDeCero() {
        SleepWidget.State s = night(at(20, 7, 30));
        SleepWidget.backToSleep(s, at(20, 9, 40));
        assertEquals(SleepWidget.Mode.ASLEEP, s.mode);
        assertEquals("siesta", s.kind);
        assertEquals(at(20, 9, 40), SleepWidget.clockStart(s));
        assertEquals(0, s.wakes);
        // Y la noche siguiente tampoco es la misma.
        s = night(at(20, 7, 30));
        SleepWidget.backToSleep(s, at(20, 21, 0));
        assertEquals("noche", s.kind);
        assertEquals(at(20, 21, 0), SleepWidget.clockStart(s));
    }

    @Test
    public void unDespertarDeLaMismaNocheLaSigue() {
        // A las 7:30, 20 minutos.
        SleepWidget.State s = night(at(20, 7, 30));
        SleepWidget.backToSleep(s, at(20, 7, 50));
        assertEquals("noche", s.kind);
        assertEquals(at(19, 21, 0), s.sleepStart);
        assertEquals(at(19, 21, 20), SleepWidget.clockStart(s));
        assertEquals(1, s.wakes);
        // De madrugada, aunque sea de más de 45 minutos.
        s = night(at(20, 2, 0));
        SleepWidget.backToSleep(s, at(20, 3, 30));
        assertEquals(at(19, 21, 0), s.sleepStart);
        assertEquals(1, s.wakes);
    }

    /** Dormida desde las 21:00 y despierta desde esa hora, con la noche abierta. */
    private static SleepWidget.State night(long wokeAt) {
        SleepWidget.State s = new SleepWidget.State();
        s.mode = SleepWidget.Mode.NIGHT_WAKE;
        s.kind = "noche";
        s.sleepStart = at(19, 21, 0);
        s.since = wokeAt;
        return s;
    }
}
