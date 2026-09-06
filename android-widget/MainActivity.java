package com.lexora.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register plugins before the bridge starts. Wrapped in try/catch so a
        // missing plugin can never prevent Lexora from launching.
        try {
            registerPlugin(com.capacitorjs.plugins.localnotifications.LocalNotificationsPlugin.class);
            registerPlugin(com.capacitorjs.plugins.preferences.PreferencesPlugin.class);
            registerPlugin(com.capacitorjs.plugins.splashscreen.SplashScreenPlugin.class);
            registerPlugin(com.lexora.app.LexoraWidgetPlugin.class);
        } catch (Throwable ignored) {
            // plugins fall back to Capacitor auto-registration
        }
        super.onCreate(savedInstanceState);
    }
}
