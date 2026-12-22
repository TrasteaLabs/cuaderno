package com.trastealabs.cuaderno;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.os.Handler;
import android.os.Looper;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.effect.Presentation;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.DefaultEncoderFactory;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.Effects;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;
import androidx.media3.transformer.VideoEncoderSettings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.google.common.collect.ImmutableList;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Vídeos y fotos que el WebView no sabe tratar (U2-04, U2-07):
 * - transcode: pasa un vídeo a 1080p (el lado corto) en H.264 + AAC y, si se pide, solo un fragmento;
 *   deja también su miniatura. Así un minuto en 4K pasa de unos 350 MB a unos 60 MB.
 * - toJpeg: pasa una foto HEIC/HEIF a JPEG con el tamaño de archivo de la app, y su miniatura.
 * - saveToGallery: deja en la galería (Imágenes/Cuaderno o Películas/Cuaderno) lo que se hace con la
 *   cámara desde la app, para que nunca dependa solo de ella (D36). Desde Android 10 no pide permiso.
 * Las rutas llegan como URI file:// de la carpeta de la app. El vídeo de origen puede ser también uno recién
 * elegido en el selector (content://, `picked`): se lee donde está, sin copiarlo antes a la app.
 */
@UnstableApi
@CapacitorPlugin(name = "Media")
public class MediaPlugin extends Plugin {

    private static final int SHORT_SIDE = 1080;
    private static final int VIDEO_BITRATE = 8_000_000;
    private static final int THUMB_SIDE = 640;

    private Transformer running;

    /** La URI de un archivo recién elegido en el selector, por su nombre y su tamaño; sin `uri` si no se encuentra. */
    @PluginMethod
    public void picked(PluginCall call) {
        String name = call.getString("name");
        long size = call.getData().optLong("size", -1);
        new Thread(() -> {
            Uri uri = size > 0 ? PickClient.find(getContext(), name, size) : null;
            JSObject r = new JSObject();
            if (uri != null) r.put("uri", uri.toString());
            call.resolve(r);
        }).start();
    }

    @PluginMethod
    public void transcode(PluginCall call) {
        String src = call.getString("src");
        String dest = call.getString("dest");
        String thumb = call.getString("thumb");
        // getLong de Capacitor ignora los números que caben en un int: se leen del JSON.
        long startMs = call.getData().optLong("startMs", 0L);
        long maxMs = call.getData().optLong("maxMs", 0L);
        Long endMs = call.getData().has("endMs") ? call.getData().optLong("endMs") : null;
        if (src == null || dest == null || thumb == null) {
            call.reject("Faltan datos para preparar el vídeo");
            return;
        }
        // De la carpeta de la app, o uno recién elegido en el selector (y solo esos).
        boolean direct = !src.startsWith("file:") && !src.startsWith("/");
        Uri srcUri = direct ? Uri.parse(src) : Uri.fromFile(fileOf(src));
        File out = fileOf(dest);
        File thumbOut = fileOf(thumb);
        if (direct ? !PickClient.has(srcUri) : !fileOf(src).exists()) {
            call.reject("No se encuentra el vídeo");
            return;
        }

        // Tamaño que se ve (con el giro aplicado) para reducir el lado corto a 1080.
        int w = 0, h = 0;
        long durationMs = 0;
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(getContext(), srcUri);
            durationMs = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
            w = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
            h = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            int rot = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
            if (rot == 90 || rot == 270) {
                int t = w;
                w = h;
                h = t;
            }
        } catch (Exception ignored) {
            // Sin datos: se transcodifica sin cambiar el tamaño.
        } finally {
            try {
                mmr.release();
            } catch (Exception ignored) {
            }
        }

        // Sin fragmento elegido (la app no lo sabe abrir) y más largo de la cuenta, o sin decir cuánto dura: solo el principio.
        boolean tooLong = endMs == null && maxMs > 0 && (durationMs <= 0 || durationMs - startMs > maxMs + 900);
        if (tooLong) endMs = startMs + maxMs;

        MediaItem.Builder item = new MediaItem.Builder().setUri(srcUri);
        if (startMs > 0 || endMs != null) {
            MediaItem.ClippingConfiguration.Builder clip = new MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs);
            if (endMs != null) clip.setEndPositionMs(endMs);
            item.setClippingConfiguration(clip.build());
        }
        ImmutableList.Builder<androidx.media3.common.Effect> video = ImmutableList.builder();
        int shortSide = Math.min(w, h);
        // Solo se reduce: un vídeo que ya es pequeño no se agranda.
        if (shortSide > SHORT_SIDE) video.add(Presentation.createForShortSide(SHORT_SIDE));
        EditedMediaItem edited = new EditedMediaItem.Builder(item.build())
                .setEffects(new Effects(ImmutableList.of(), video.build()))
                .build();

        Handler main = new Handler(Looper.getMainLooper());
        main.post(() -> {
            out.getParentFile().mkdirs();
            Transformer transformer = new Transformer.Builder(getContext())
                    .setVideoMimeType(MimeTypes.VIDEO_H264)
                    .setAudioMimeType(MimeTypes.AUDIO_AAC)
                    .setEncoderFactory(new DefaultEncoderFactory.Builder(getContext())
                            .setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setBitrate(VIDEO_BITRATE).build())
                            .build())
                    .addListener(new Transformer.Listener() {
                        @Override
                        public void onCompleted(Composition composition, ExportResult result) {
                            running = null;
                            JSObject r = describe(out, thumbOut);
                            r.put("size", out.length());
                            r.put("durationMs", result.durationMs);
                            call.resolve(r);
                        }

                        @Override
                        public void onError(Composition composition, ExportResult result, ExportException e) {
                            running = null;
                            out.delete();
                            call.reject("No se pudo preparar el vídeo: " + e.getErrorCodeName(), tooLong ? "LARGO" : null, e);
                        }
                    })
                    .build();
            running = transformer;
            transformer.start(edited, out.getAbsolutePath());
            ProgressHolder holder = new ProgressHolder();
            main.postDelayed(new Runnable() {
                @Override
                public void run() {
                    if (running != transformer) return;
                    if (transformer.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
                        JSObject p = new JSObject();
                        p.put("progress", holder.progress);
                        notifyListeners("progress", p);
                    }
                    main.postDelayed(this, 400);
                }
            }, 400);
        });
    }

    @PluginMethod
    public void toJpeg(PluginCall call) {
        String src = call.getString("src");
        String dest = call.getString("dest");
        String thumb = call.getString("thumb");
        int maxSide = call.getInt("maxSide", 2560);
        int quality = call.getInt("quality", 86);
        if (src == null || dest == null || thumb == null) {
            call.reject("Faltan datos para preparar la foto");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            call.reject("Este Android no sabe leer esta foto");
            return;
        }
        new Thread(() -> {
            try {
                File in = fileOf(src);
                Bitmap bm = ImageDecoder.decodeBitmap(ImageDecoder.createSource(in), (decoder, info, s) -> {
                    int w = info.getSize().getWidth();
                    int h = info.getSize().getHeight();
                    float k = Math.min(1f, (float) maxSide / Math.max(w, h));
                    decoder.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                });
                File out = fileOf(dest);
                out.getParentFile().mkdirs();
                try (FileOutputStream os = new FileOutputStream(out)) {
                    bm.compress(Bitmap.CompressFormat.JPEG, quality, os);
                }
                saveThumb(bm, fileOf(thumb));
                JSObject r = new JSObject();
                r.put("size", out.length());
                r.put("width", bm.getWidth());
                r.put("height", bm.getHeight());
                bm.recycle();
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se pudo leer la foto", e);
            }
        }).start();
    }

    @PluginMethod
    public void saveToGallery(PluginCall call) {
        String src = call.getString("src");
        String name = call.getString("name");
        String mime = call.getString("mime");
        if (src == null || name == null || mime == null) {
            call.reject("Faltan datos para guardar en la galería");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Este Android necesita un permiso que la app no pide");
            return;
        }
        new Thread(() -> {
            boolean video = mime.startsWith("video/");
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Cuaderno");
            v.put(MediaStore.MediaColumns.DATE_TAKEN, System.currentTimeMillis());
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri collection = video
                    ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            Uri item = null;
            try {
                item = cr.insert(collection, v);
                if (item == null) throw new java.io.IOException("Sin sitio en la galería");
                try (InputStream in = new FileInputStream(fileOf(src)); OutputStream out = cr.openOutputStream(item)) {
                    if (out == null) throw new java.io.IOException("No se pudo escribir en la galería");
                    byte[] buf = new byte[1 << 16];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(item, done, null, null);
                call.resolve();
            } catch (Exception e) {
                if (item != null) cr.delete(item, null, null);
                call.reject("No se pudo guardar en la galería", e);
            }
        }).start();
    }

    /** Tamaño que se ve (con el giro) del vídeo ya hecho, y su miniatura. */
    private JSObject describe(File video, File thumb) {
        JSObject r = new JSObject();
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(video.getAbsolutePath());
            int w = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
            int h = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
            int rot = parse(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
            boolean turned = rot == 90 || rot == 270;
            r.put("width", turned ? h : w);
            r.put("height", turned ? w : h);
            Bitmap frame = mmr.getFrameAtTime(500_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
            if (frame != null) {
                saveThumb(frame, thumb);
                frame.recycle();
                r.put("thumb", true);
            }
        } catch (Exception ignored) {
            // Sin miniatura: la app enseña el icono de vídeo.
        } finally {
            try {
                mmr.release();
            } catch (Exception ignored) {
            }
        }
        return r;
    }

    private static void saveThumb(Bitmap bm, File thumb) throws java.io.IOException {
        float k = Math.min(1f, (float) THUMB_SIDE / Math.max(bm.getWidth(), bm.getHeight()));
        Bitmap small = Bitmap.createScaledBitmap(bm, Math.max(1, Math.round(bm.getWidth() * k)), Math.max(1, Math.round(bm.getHeight() * k)), true);
        thumb.getParentFile().mkdirs();
        try (FileOutputStream os = new FileOutputStream(thumb)) {
            small.compress(Bitmap.CompressFormat.JPEG, 80, os);
        }
        if (small != bm) small.recycle();
    }

    private static File fileOf(String uri) {
        String path = uri.startsWith("file:") ? Uri.parse(uri).getPath() : uri;
        return new File(path);
    }

    private static int parse(String s) {
        try {
            return s == null ? 0 : Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

}
