package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;

/**
 * Escribe un PDF desde el adaptador de impresión del WebView sin abrir el diálogo, con el tamaño de
 * página que se pida (los álbumes, 21 × 21 cm: D34). Vive en `android.print` porque los constructores
 * de LayoutResultCallback y WriteResultCallback solo son visibles desde este paquete.
 */
public class PdfExporter {

    public interface Callback {
        void done(boolean ok, String error);
    }

    public static void export(final PrintDocumentAdapter adapter, PrintAttributes attributes, final File out, final Callback cb) {
        final CancellationSignal cancel = new CancellationSignal();
        adapter.onStart();
        adapter.onLayout(null, attributes, cancel, new PrintDocumentAdapter.LayoutResultCallback() {
            @Override
            public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                final ParcelFileDescriptor pfd;
                try {
                    pfd = ParcelFileDescriptor.open(out, ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE);
                } catch (Exception e) {
                    adapter.onFinish();
                    cb.done(false, e.getMessage());
                    return;
                }
                adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, pfd, cancel, new PrintDocumentAdapter.WriteResultCallback() {
                    @Override
                    public void onWriteFinished(PageRange[] pages) {
                        close(pfd);
                        adapter.onFinish();
                        cb.done(true, null);
                    }

                    @Override
                    public void onWriteFailed(CharSequence error) {
                        close(pfd);
                        adapter.onFinish();
                        cb.done(false, error == null ? "No se pudo escribir el PDF" : error.toString());
                    }

                    @Override
                    public void onWriteCancelled() {
                        close(pfd);
                        adapter.onFinish();
                        cb.done(false, "Cancelado");
                    }
                });
            }

            @Override
            public void onLayoutFailed(CharSequence error) {
                adapter.onFinish();
                cb.done(false, error == null ? "No se pudo maquetar el PDF" : error.toString());
            }

            @Override
            public void onLayoutCancelled() {
                adapter.onFinish();
                cb.done(false, "Cancelado");
            }
        }, null);
    }

    private static void close(ParcelFileDescriptor pfd) {
        try {
            pfd.close();
        } catch (Exception ignored) {
            // Nada que hacer.
        }
    }
}
