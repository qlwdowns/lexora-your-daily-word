# Lexora en Android (Capacitor)

La app web ya funciona como PWA instalable. Para generar la app de Android:

```bash
npm install
npm run build            # genera dist/client
npx cap add android      # solo la primera vez
npx cap sync android
./android-widget/apply.sh   # widget + tema + registro de plugins
cd android && ./gradlew assembleDebug
```

El APK queda en `android/app/build/outputs/apk/debug/`.

## Qué incluye

- `capacitor.config.ts`: id `com.lexora.app`, nombre Lexora, `webDir: dist/client`.
- Notificaciones locales diarias (recordatorio configurable en Ajustes).
- Widget de pantalla de inicio con la palabra del día (`android-widget/`).
- Tema oscuro de arranque para evitar el flash blanco inicial.
- Google Sign-In se oculta automáticamente en Android nativo; en el móvil se usa
  email y contraseña.

## Compilación automática

`.github/workflows/android-build.yml` compila el APK de depuración en cada push a
`main` y lo sube como artefacto. Añade en los secretos del repositorio
`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
