package com.lexora.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Only the local widget plugin is registered manually; every npm Capacitor
        // plugin is auto-registered by the generated capacitor.plugins.json, so
        // registering them again here could abort startup.
        try {
            registerPlugin(LexoraWidgetPlugin.class);
        } catch (Throwable ignored) {
            // widget pinning is optional; never block launch
        }
        super.onCreate(savedInstanceState);
    }
}
