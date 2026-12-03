package com.trastealabs.cuaderno;

import android.location.Address;
import android.location.Geocoder;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.List;
import java.util.Locale;

/**
 * El nombre del sitio donde se está (U4-01), al tocar el botón de ubicación en «Dónde». Usa el
 * servicio de direcciones del propio Android (Geocoder): la app no tiene permiso de internet, pero el
 * sistema sí, así que las coordenadas salen del móvil hacia ese servicio. Solo cuando se pide.
 */
@CapacitorPlugin(name = "Place")
public class PlacePlugin extends Plugin {

    @PluginMethod
    public void name(PluginCall call) {
        Double lat = call.getDouble("lat");
        Double lon = call.getDouble("lon");
        if (lat == null || lon == null) {
            call.reject("Faltan las coordenadas");
            return;
        }
        if (!Geocoder.isPresent()) {
            call.reject("Este móvil no tiene servicio de direcciones");
            return;
        }
        Geocoder geocoder = new Geocoder(getContext(), Locale.forLanguageTag("es-ES"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            geocoder.getFromLocation(lat, lon, 1, new Geocoder.GeocodeListener() {
                @Override
                public void onGeocode(List<Address> list) {
                    resolve(call, list);
                }

                @Override
                public void onError(String message) {
                    call.reject("No se pudo saber el nombre del sitio");
                }
            });
            return;
        }
        new Thread(() -> {
            try {
                @SuppressWarnings("deprecation")
                List<Address> list = geocoder.getFromLocation(lat, lon, 1);
                resolve(call, list);
            } catch (Exception e) {
                call.reject("No se pudo saber el nombre del sitio", e);
            }
        }).start();
    }

    private static void resolve(PluginCall call, List<Address> list) {
        if (list == null || list.isEmpty()) {
            call.reject("No hay nombre para este sitio");
            return;
        }
        Address a = list.get(0);
        JSObject r = new JSObject();
        r.put("feature", a.getFeatureName());
        r.put("street", a.getThoroughfare());
        r.put("number", a.getSubThoroughfare());
        r.put("area", a.getSubLocality());
        r.put("locality", a.getLocality());
        r.put("region", a.getSubAdminArea());
        r.put("country", a.getCountryName());
        call.resolve(r);
    }
}
