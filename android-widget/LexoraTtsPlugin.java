package com.lexora.app;

import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Locale;

/** Uses Android's installed speech engine instead of WebView speech synthesis. */
@CapacitorPlugin(name = "LexoraTts")
public class LexoraTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {
    private TextToSpeech engine;
    private boolean ready = false;
    private PluginCall pendingCall;
    private String pendingText;
    private String pendingAccent;

    @Override
    public void load() {
        engine = new TextToSpeech(getContext().getApplicationContext(), this);
    }

    @Override
    public void onInit(int status) {
        ready = status == TextToSpeech.SUCCESS;
        if (ready && engine != null) {
            engine.setSpeechRate(0.92f);
            engine.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            );
        }

        if (pendingCall != null) {
            PluginCall call = pendingCall;
            String text = pendingText;
            String accent = pendingAccent;
            pendingCall = null;
            pendingText = null;
            pendingAccent = null;
            if (ready && text != null) {
                speakNow(call, text, accent);
            } else {
                call.reject("Android text-to-speech is unavailable");
            }
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text");
        String accent = call.getString("accent", "us");
        if (text == null || text.trim().isEmpty()) {
            call.reject("Missing text");
            return;
        }
        if (!ready) {
            pendingCall = call;
            pendingText = text;
            pendingAccent = accent;
            return;
        }
        speakNow(call, text, accent);
    }

    private void speakNow(PluginCall call, String text, String accent) {
        if (engine == null) {
            call.reject("Android text-to-speech is unavailable");
            return;
        }
        Locale locale = "uk".equalsIgnoreCase(accent) ? Locale.UK : Locale.US;
        int language = engine.setLanguage(locale);
        if (language == TextToSpeech.LANG_MISSING_DATA || language == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.setLanguage(Locale.ENGLISH);
        }
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
        int result = engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, "lexora-pronunciation");
        if (result == TextToSpeech.SUCCESS) {
            call.resolve();
        } else {
            call.reject("Android could not start text-to-speech");
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (engine != null) {
            engine.stop();
            engine.shutdown();
            engine = null;
        }
        super.handleOnDestroy();
    }
}