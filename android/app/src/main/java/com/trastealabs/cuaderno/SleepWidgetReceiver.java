package com.trastealabs.cuaderno;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Los toques del widget y de la notificación fija del sueño (D51), y los momentos en que hay que
 * volver a dibujarlos: al reiniciar el móvil (el reloj de Android empieza de cero), al actualizar la
 * app, al cambiar la hora y cuando pasa el rango de la siesta.
 */
public class SleepWidgetReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;
        switch (action) {
            case SleepWidget.ACTION_TAP: {
                String tap = intent.getStringExtra(SleepWidget.EXTRA_ACTION);
                if (tap != null && SleepWidget.addTap(context, tap)) {
                    SleepWidget.tick(context);
                    SleepWidgetPlugin.notifyQueued();
                    SleepSyncJob.schedule(context);
                }
                break;
            }
            case SleepWidget.ACTION_DISMISSED:
                SleepWidget.markDismissed(context);
                return;
            default:
                // Repintar, reinicio, actualización o cambio de hora.
                break;
        }
        SleepWidget.render(context);
    }
}
