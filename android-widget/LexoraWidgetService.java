package com.lexora.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

/**
 * RemoteViewsService used by the Lexora widget to render the word row.
 * Defensive by design: any failure falls back to placeholder content.
 */
public class LexoraWidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new LexoraViewsFactory(getApplicationContext());
    }

    static class LexoraViewsFactory implements RemoteViewsService.RemoteViewsFactory {
        private final Context context;
        private String word = "LEXORA";
        private String meaning = "Abre la app para tu palabra de hoy";

        LexoraViewsFactory(Context context) {
            this.context = context;
        }

        private void reload() {
            try {
                SharedPreferences prefs =
                        context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
                String storedWord = prefs.getString("lexora_widget_word", null);
                String storedMeaning = prefs.getString("lexora_widget_meaning", null);
                if (storedWord != null && storedWord.length() > 0) {
                    word = storedWord.toUpperCase();
                }
                if (storedMeaning != null && storedMeaning.length() > 0) {
                    meaning = storedMeaning;
                }
            } catch (Exception ignored) {
                // keep defaults
            }
        }

        @Override
        public void onCreate() {
            reload();
        }

        @Override
        public void onDataSetChanged() {
            reload();
        }

        @Override
        public void onDestroy() {}

        @Override
        public int getCount() {
            return 1;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_lexora_item);
            try {
                views.setTextViewText(R.id.widget_item_word, word);
                views.setTextViewText(R.id.widget_item_meaning, meaning);
            } catch (Exception ignored) {
                // render empty row instead of crashing the launcher
            }
            return views;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
