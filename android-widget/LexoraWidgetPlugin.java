package com.lexora.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the app ask Android to pin the Lexora widget on the home screen with a
 * single tap (Android 8+ launchers that support pinning).
 */
@CapacitorPlugin(name = "LexoraWidget")
public class LexoraWidgetPlugin extends Plugin {

    @PluginMethod
    public void isPinSupported(PluginCall call) {
        JSObject result = new JSObject();
        result.put("supported", supported());
        call.resolve(result);
    }

    @PluginMethod
    public void requestPin(PluginCall call) {
        if (!supported()) {
            call.reject("unsupported");
            return;
        }
        try {
            Context context = getContext();
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            ComponentName provider = new ComponentName(context, LexoraWidgetProvider.class);

            Intent callback = new Intent(context, LexoraWidgetProvider.class);
            callback.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                flags |= PendingIntent.FLAG_MUTABLE;
            }
            PendingIntent pending = PendingIntent.getBroadcast(context, 0, callback, flags);

            boolean requested = manager.requestPinAppWidget(provider, null, pending);
            JSObject result = new JSObject();
            result.put("requested", requested);
            call.resolve(result);
        } catch (Throwable error) {
            call.reject("failed");
        }
    }

    private boolean supported() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
        try {
            return AppWidgetManager.getInstance(getContext()).isRequestPinAppWidgetSupported();
        } catch (Throwable error) {
            return false;
        }
    }
}
