package com.trastealabs.cuaderno;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * ZIP cifrado con AES-256 (formato WinZip AE-2), sin comprimir: las fotos y los vídeos ya van
 * comprimidos. Lo abren 7-Zip, WinZip, el Archivador de macOS con Keka y otros. Admite ZIP64
 * (archivos de más de 4 GB en total o más de 65.535 entradas). Se escribe por trozos: nunca
 * carga un archivo entero en memoria. (D32, «Su archivo».)
 *
 * Especificación: https://www.winzip.com/en/support/aes-encryption/ y APPNOTE.TXT de PKWARE.
 */
public final class AesZipWriter implements AutoCloseable {

    private static final int BUF = 64 * 1024;
    private static final long MAX32 = 0xFFFFFFFFL;
    /** Desde qué tamaño o posición se usa ZIP64. Solo se cambia en las pruebas, para forzarlo. */
    static long zip64From = MAX32;

    private final CountingOutputStream out;
    private final char[] password;
    private final SecureRandom random = new SecureRandom();
    private final List<Entry> entries = new ArrayList<>();
    private final int dosTime;
    private final int dosDate;

    private static final class Entry {
        byte[] name;
        long size;
        long stored;
        long offset;
    }

    public AesZipWriter(OutputStream sink, String password) {
        this.out = new CountingOutputStream(sink);
        this.password = password.toCharArray();
        Calendar c = Calendar.getInstance();
        dosTime = (c.get(Calendar.HOUR_OF_DAY) << 11) | (c.get(Calendar.MINUTE) << 5) | (c.get(Calendar.SECOND) / 2);
        dosDate = ((c.get(Calendar.YEAR) - 1980) << 9) | ((c.get(Calendar.MONTH) + 1) << 5) | c.get(Calendar.DAY_OF_MONTH);
    }

    /** Añade un archivo del disco. */
    public void addFile(String name, java.io.File file) throws IOException, GeneralSecurityException {
        try (InputStream in = new FileInputStream(file)) {
            add(name, in, file.length());
        }
    }

    /** Añade un texto (la página índice, los datos). */
    public void addText(String name, String text) throws IOException, GeneralSecurityException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        add(name, new java.io.ByteArrayInputStream(bytes), bytes.length);
    }

    private void add(String name, InputStream in, long size) throws IOException, GeneralSecurityException {
        Entry e = new Entry();
        e.name = name.getBytes(StandardCharsets.UTF_8);
        e.size = size;
        e.stored = size + 16 + 2 + 10; // sal + verificador + datos + código de autenticación
        e.offset = out.count;
        boolean zip64 = e.stored >= zip64From;

        // Cabecera local
        ByteArrayOutputStream h = new ByteArrayOutputStream();
        le32(h, 0x04034b50);
        le16(h, zip64 ? 45 : 51);
        le16(h, 0x0001 | 0x0800); // cifrado, nombres en UTF-8
        le16(h, 99); // método: AES
        le16(h, dosTime);
        le16(h, dosDate);
        le32(h, 0); // AE-2: sin CRC
        le32(h, zip64 ? MAX32 : e.stored);
        le32(h, zip64 ? MAX32 : e.size);
        le16(h, e.name.length);
        le16(h, (zip64 ? 20 : 0) + 11);
        h.write(e.name);
        if (zip64) {
            le16(h, 0x0001);
            le16(h, 16);
            le64(h, e.size);
            le64(h, e.stored);
        }
        aesExtra(h);
        out.write(h.toByteArray());

        // Claves (PBKDF2-HMAC-SHA1, 1000 iteraciones), como manda AE-2 para AES-256
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        SecretKeyFactory f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1");
        byte[] derived = f.generateSecret(new PBEKeySpec(password, salt, 1000, (32 + 32 + 2) * 8)).getEncoded();
        byte[] encKey = java.util.Arrays.copyOfRange(derived, 0, 32);
        byte[] macKey = java.util.Arrays.copyOfRange(derived, 32, 64);
        out.write(salt);
        out.write(derived, 64, 2);

        // AES en modo contador con el contador en little-endian desde 1 (propio de WinZip)
        Cipher aes = Cipher.getInstance("AES/ECB/NoPadding");
        aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(encKey, "AES"));
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(macKey, "HmacSHA1"));

        byte[] buf = new byte[BUF];
        byte[] counter = new byte[16];
        byte[] stream = new byte[BUF];
        long block = 0;
        long remaining = size;
        while (remaining > 0) {
            int want = (int) Math.min(BUF, remaining);
            int n = 0;
            // Se llena el trozo entero: el contador solo cuadra si los trozos son múltiplos de 16.
            while (n < want) {
                int r = in.read(buf, n, want - n);
                if (r < 0) throw new IOException("El archivo se ha acortado mientras se leía");
                n += r;
            }
            int blocks = (n + 15) / 16;
            byte[] ctrs = new byte[blocks * 16];
            for (int i = 0; i < blocks; i++) {
                long c = ++block;
                for (int b = 0; b < 8; b++) counter[b] = (byte) (c >>> (8 * b));
                System.arraycopy(counter, 0, ctrs, i * 16, 16);
            }
            int got = aes.update(ctrs, 0, ctrs.length, stream, 0);
            if (got != ctrs.length) throw new GeneralSecurityException("AES incompleto");
            for (int i = 0; i < n; i++) buf[i] ^= stream[i];
            mac.update(buf, 0, n);
            out.write(buf, 0, n);
            remaining -= n;
        }
        out.write(mac.doFinal(), 0, 10);
        entries.add(e);
    }

    @Override
    public void close() throws IOException {
        long cdStart = out.count;
        for (Entry e : entries) {
            boolean bigSize = e.stored >= zip64From;
            boolean bigOffset = e.offset >= zip64From;
            ByteArrayOutputStream z = new ByteArrayOutputStream();
            if (bigSize) {
                le64(z, e.size);
                le64(z, e.stored);
            }
            if (bigOffset) le64(z, e.offset);
            int z64 = z.size();
            ByteArrayOutputStream c = new ByteArrayOutputStream();
            le32(c, 0x02014b50);
            le16(c, (3 << 8) | 63); // hecho en Unix, versión 6.3
            le16(c, z64 > 0 ? 45 : 51);
            le16(c, 0x0001 | 0x0800);
            le16(c, 99);
            le16(c, dosTime);
            le16(c, dosDate);
            le32(c, 0);
            le32(c, bigSize ? MAX32 : e.stored);
            le32(c, bigSize ? MAX32 : e.size);
            le16(c, e.name.length);
            le16(c, (z64 > 0 ? 4 + z64 : 0) + 11);
            le16(c, 0); // comentario
            le16(c, 0); // disco
            le16(c, 0); // atributos internos
            le32(c, 0644 << 16); // permisos de lectura
            le32(c, bigOffset ? MAX32 : e.offset);
            c.write(e.name);
            if (z64 > 0) {
                le16(c, 0x0001);
                le16(c, z64);
                c.write(z.toByteArray());
            }
            aesExtra(c);
            out.write(c.toByteArray());
        }
        long cdSize = out.count - cdStart;
        boolean zip64 = entries.size() >= 0xFFFF || cdStart >= zip64From || cdSize >= zip64From;
        ByteArrayOutputStream end = new ByteArrayOutputStream();
        if (zip64) {
            long z64Start = out.count;
            le32(end, 0x06064b50);
            le64(end, 44);
            le16(end, 45);
            le16(end, 45);
            le32(end, 0);
            le32(end, 0);
            le64(end, entries.size());
            le64(end, entries.size());
            le64(end, cdSize);
            le64(end, cdStart);
            le32(end, 0x07064b50);
            le32(end, 0);
            le64(end, z64Start);
            le32(end, 1);
        }
        le32(end, 0x06054b50);
        le16(end, 0);
        le16(end, 0);
        le16(end, zip64 ? 0xFFFF : entries.size());
        le16(end, zip64 ? 0xFFFF : entries.size());
        le32(end, zip64 ? MAX32 : cdSize);
        le32(end, zip64 ? MAX32 : cdStart);
        le16(end, 0);
        out.write(end.toByteArray());
        out.flush();
        out.close();
        java.util.Arrays.fill(password, '\0');
    }

    /** Campo extra 0x9901 de AES: AE-2, «AE», AES-256 y método real «sin comprimir». */
    private static void aesExtra(ByteArrayOutputStream h) {
        le16(h, 0x9901);
        le16(h, 7);
        le16(h, 2);
        h.write('A');
        h.write('E');
        h.write(3);
        le16(h, 0);
    }

    private static void le16(ByteArrayOutputStream o, int v) {
        o.write(v & 0xFF);
        o.write((v >>> 8) & 0xFF);
    }

    private static void le32(ByteArrayOutputStream o, long v) {
        for (int i = 0; i < 4; i++) o.write((int) ((v >>> (8 * i)) & 0xFF));
    }

    private static void le64(ByteArrayOutputStream o, long v) {
        for (int i = 0; i < 8; i++) o.write((int) ((v >>> (8 * i)) & 0xFF));
    }

    private static final class CountingOutputStream extends OutputStream {
        private final OutputStream inner;
        long count;

        CountingOutputStream(OutputStream inner) {
            this.inner = new java.io.BufferedOutputStream(inner, 256 * 1024);
        }

        @Override
        public void write(int b) throws IOException {
            inner.write(b);
            count++;
        }

        @Override
        public void write(byte[] b, int off, int len) throws IOException {
            inner.write(b, off, len);
            count += len;
        }

        @Override
        public void flush() throws IOException {
            inner.flush();
        }

        @Override
        public void close() throws IOException {
            inner.close();
        }
    }
}
