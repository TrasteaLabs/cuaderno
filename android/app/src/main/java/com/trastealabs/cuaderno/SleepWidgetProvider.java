package com.trastealabs.cuaderno;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** El widget del sueño en la pantalla de inicio (D51). Todo el dibujo está en `SleepWidget`. */
public class SleepWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        SleepWidget.render(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        SleepWidget.render(context);
    }
}
