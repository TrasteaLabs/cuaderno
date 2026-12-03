package com.trastealabs.cuaderno;

import android.content.Context;
import android.print.PdfExporter;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

/**
 * La propia página de la app, en PDF. La página se maqueta con HTML y CSS de impresión (@media print).
 * - `savePdf`: escribe el PDF sin diálogo y con el tamaño de página pedido (los álbumes, 21 × 21 cm, D34).
 *   El diálogo de Android forzaría un tamaño de papel (A4) y el álbum saldría encajado en folios.
 * - `print`: el diálogo de impresión de Android, en A4 (el libro de la 0.12.0).
 */
@CapacitorPlugin(name = "Printer")
public class PrintPlugin extends Plugin {

    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name", "Cuaderno");
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(name);
                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                    .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
                manager.print(name, adapter, attributes);
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo abrir la impresión", e);
            }
        });
    }

    @PluginMethod
    public void savePdf(PluginCall call) {
        String name = call.getString("name", "Cuaderno");
        String fileName = call.getString("fileName", "cuaderno.pdf");
        double widthMm = call.getDouble("widthMm", 210.0);
        double heightMm = call.getDouble("heightMm", 210.0);
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(name);
                // Medidas en milésimas de pulgada.
                int w = (int) Math.round(widthMm / 25.4 * 1000);
                int h = (int) Math.round(heightMm / 25.4 * 1000);
                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(new PrintAttributes.MediaSize("CUADERNO_" + w + "x" + h, Math.round(widthMm) + " × " + Math.round(heightMm) + " mm", w, h))
                    .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                    .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                    .build();
                File dir = new File(getContext().getCacheDir(), "pdf");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("No se pudo crear la carpeta");
                File out = new File(dir, fileName);
                PdfExporter.export(adapter, attributes, out, (ok, error) -> {
                    if (!ok) {
                        call.reject(error == null ? "No se pudo crear el PDF" : error);
                        return;
                    }
                    JSObject res = new JSObject();
                    res.put("uri", "file://" + out.getAbsolutePath());
                    res.put("size", out.length());
                    call.resolve(res);
                });
            } catch (Exception e) {
                call.reject("No se pudo crear el PDF", e);
            }
        });
    }
}
