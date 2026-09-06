package com.lexora.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Home screen widget showing Lexora's word of the day.
 * Everything is wrapped in try/catch so a widget failure can never crash the app.
 */
public class LexoraWidgetProvider extends AppWidgetProvider {

    private static final String PREFS = "CapacitorStorage";
    private static final String KEY_WORD = "lexora_widget_word";
    private static final String KEY_MEANING = "lexora_widget_meaning";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            try {
                updateWidget(context, manager, appWidgetId);
            } catch (Exception ignored) {
                // never break the launcher or the app
            }
        }
    }

    static void updateWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_lexora);

        String word = "LEXORA";
        String meaning = "Abre la app para tu palabra de hoy";
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String storedWord = prefs.getString(KEY_WORD, null);
            String storedMeaning = prefs.getString(KEY_MEANING, null);
            if (storedWord != null && storedWord.length() > 0) {
                word = storedWord.toUpperCase();
            }
            if (storedMeaning != null && storedMeaning.length() > 0) {
                meaning = storedMeaning;
            }
        } catch (Exception ignored) {
            // fall back to defaults
        }

        views.setTextViewText(R.id.widget_word, word);
        views.setTextViewText(R.id.widget_meaning, meaning);

        try {
            Intent intent = new Intent(context, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pending = PendingIntent.getActivity(context, 0, intent, flags);
            views.setOnClickPendingIntent(R.id.widget_root, pending);
        } catch (Exception ignored) {
            // widget still renders without the tap action
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
