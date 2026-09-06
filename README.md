# Lexora: Your Daily Word

Crea Lexora, una aplicación web/PWA moderna para aprender vocabulario en inglés.



1. Concepto



Lexora debe enseñar 1 palabra útil de inglés por día, principalmente de nivel B1-B2, con algunas palabras C1 ocasionalmente.



Las palabras deben ser útiles y naturales para conversaciones, escritura, estudios, trabajo, contenido en internet y situaciones cotidianas.



Evita palabras demasiado básicas como “hello”, “house”, “book”, etc., y evita palabras excesivamente raras o poco útiles.



---



2. Gemini



Usa Gemini para generar automáticamente la palabra diaria cuando sea necesario.



Cada usuario debe poder introducir su propia API key de Gemini desde Ajustes → Inteligencia artificial. No debe existir una API key global compartida para todos los usuarios.



En Ajustes debe existir:



- Inteligencia artificial

- Estado: "No configurada" / "Conectada"

- Campo para introducir API key

- Botón "Guardar API key"

- Botón "Probar conexión"

- Botón "Eliminar API key"



Cada usuario utiliza su propia API key y su propia cuota de Gemini.



La API key debe quedar asociada únicamente a ese usuario y no debe compartirse con otros usuarios.



No permitir que el usuario escriba prompts manualmente. Los prompts utilizados por Lexora deben ser internos y automáticos.



Si el usuario no tiene una API key configurada y se necesita Gemini, mostrar un mensaje claro indicando que debe configurarla.



Si la API key es inválida, mostrar un error claro.



Si Gemini alcanza el límite de cuota, mostrar un error claro.



No eliminar automáticamente la API key por errores temporales.



Nunca guardar una API key real dentro del código fuente, GitHub, archivos públicos, logs, URLs o variables expuestas públicamente.



Siempre que sea técnicamente compatible, utilizar backend/Edge Function para realizar las peticiones y proteger la información. Si la arquitectura BYOK requiere realizar la petición directamente desde el cliente, únicamente debe utilizarse la API key perteneciente al usuario actual y nunca una clave global.



La generación debe devolver JSON estructurado con:



{

  "word": "reluctant",

  "pronunciation": "/rɪˈlʌktənt/",

  "part_of_speech": "adjective",

  "level": "B2",

  "meaning_es": "reacio, poco dispuesto",

  "definition_en": "Not willing or eager to do something.",

  "example_en": "She was reluctant to accept the offer.",

  "example_es": "Ella se mostró reacia a aceptar la oferta.",

  "synonyms": ["unwilling", "hesitant"],

  "common_collocations": ["reluctant to admit", "reluctant to accept"],

  "why_useful": "Very common when describing hesitation or unwillingness.",

  "difficulty": 7

}



Validar siempre la respuesta de Gemini antes de mostrarla.



---



3. Una palabra activa



La pantalla principal debe mostrar una única palabra activa.



Crear una tarjeta grande y atractiva con:



- Palabra

- Pronunciación

- Botón de audio

- Traducción

- Definición en inglés

- Ejemplo en inglés

- Traducción del ejemplo

- Sinónimos

- Collocations

- Nivel B1/B2/C1

- Qué tan difícil es

- Por qué es útil



Botones:



"Ya la sé"



"Aprender palabra"



La palabra debe sentirse como el elemento principal de la aplicación.



---



4. “Ya la sé”



Cuando el usuario presione "Ya la sé":



- Marcar la palabra como conocida.

- Guardarla en el historial.

- No volver a mostrarla como palabra nueva.

- Incluirla en la categoría correspondiente.

- No volver a seleccionarla posteriormente como palabra diaria.



Debe existir una separación entre palabras aprendidas y palabras que el usuario ya conocía.



---



5. Una palabra por día



Cada usuario debe tener una sola palabra diaria por fecha.



Si el usuario abre Lexora varias veces durante el mismo día, debe recibir exactamente la misma palabra.



No generar una palabra nueva cada vez que se actualiza la página.



Antes de llamar a Gemini, comprobar si ya existe una palabra diaria para ese usuario y esa fecha.



Si existe, utilizarla.



Si no existe, generar una nueva.



---



6. Invitado y cuenta



Permitir utilizar Lexora sin cuenta mediante "localStorage".



Los usuarios registrados deben utilizar Supabase para guardar y sincronizar su progreso.



Si un usuario invitado crea una cuenta, migrar su progreso local a su cuenta.



No copiar la API key de Gemini de un usuario a otro durante la migración.



---



7. Mis palabras



Crear una sección "Mis palabras".



Mostrar tarjetas con las palabras aprendidas.



Incluir:



- Búsqueda

- Filtro Todas

- B1

- B2

- C1

- Favoritas

- Ordenar por más recientes

- Ordenar por dificultad



Cada palabra debe conservarse en el historial.



Permitir marcar palabras como favoritas.



---



8. Ya las sabía



Crear una categoría separada llamada:



"Ya las sabía"



Aquí deben aparecer las palabras que el usuario marcó como conocidas.



Estas palabras también deben formar parte de la lista de exclusión que se utiliza al generar nuevas palabras con Gemini.



---



9. Repaso



Crear una sección "Repasar".



Implementar un sistema sencillo de repetición espaciada.



Las palabras aprendidas deben aparecer nuevamente para reforzar la memoria.



El sistema debe decidir automáticamente qué palabras necesitan repaso.



No convertir el repaso en una tarea pesada.



---



10. Weekend Challenge



Crear un desafío de fin de semana disponible sábado y domingo.



Debe tener:



- 10 preguntas

- 4 opciones por pregunta

- Una respuesta correcta

- Explicación después de responder

- Resultado final

- Identificación de palabras débiles



Las preguntas deben utilizar principalmente palabras que el usuario ya haya visto.



Gemini puede generar las preguntas utilizando la API key del usuario.



Guardar los resultados del desafío.



---



11. Progreso



Crear una sección "Progreso".



Mostrar:



- Palabras aprendidas

- Palabras que ya conocía

- Racha actual

- Mejor racha

- Tests realizados

- Promedio de tests

- Cantidad de palabras B1

- Cantidad B2

- Cantidad C1



Crear gráficos y estadísticas visualmente atractivos.



La racha debe actualizarse cuando el usuario interactúa con la palabra diaria.



---



12. Home



La pantalla principal debe mostrar:



LEXORA



Tu palabra. Cada día.



Mostrar:



- Racha

- Palabra del día

- Tarjeta principal

- Estado de aprendizaje

- Acciones principales



La interfaz debe estar enfocada en que el usuario aprenda la palabra del día rápidamente.



---



13. Audio



Utilizar Text-to-Speech del navegador para pronunciar las palabras.



Intentar utilizar pronunciación estadounidense o británica cuando esté disponible.



Agregar un botón claramente visible para reproducir el audio.



---



14. Diseño visual



Crear un diseño moderno, limpio y elegante.



Debe sentirse como una aplicación educativa premium y no como un dashboard genérico.



Usar:



- Tarjetas

- Bordes redondeados

- Sombras sutiles

- Animaciones suaves

- Microinteracciones

- Estados visuales

- Transiciones

- Feedback al usuario

- Skeleton loaders



Crear un logotipo con una L relacionada visualmente con aprendizaje, tarjetas o libros.



Crear favicon y recursos necesarios para PWA/APK.



Debe funcionar perfectamente en:



- Móvil

- Tablet

- Desktop



Implementar:



- Light mode

- Dark mode



El diseño debe ser juvenil, moderno y educativo, sin parecer excesivamente corporativo.



---



15. Navegación



En móvil utilizar navegación inferior:



- Home

- Mis palabras

- Repasar

- Progreso

- Ajustes



En desktop utilizar sidebar.



La navegación debe ser clara y rápida.



---



16. Autenticación



Implementar:



- Email/password

- Google OAuth



En web mostrar ambas opciones.



En Capacitor detectar:



Capacitor.isNativePlatform()



En Android ocultar Google OAuth y mantener solamente email/password para evitar problemas con ventanas emergentes dentro del WebView.



---



17. Supabase



Utilizar Supabase para usuarios y datos.



Crear tablas para:



- "profiles"

- "words"

- "daily_words"

- "learned_words"

- "known_words"

- "favorites"

- "progress"

- "streaks"

- "tests"

- "test_answers"



Aplicar RLS correctamente.



Cada usuario solamente debe poder acceder a sus propios datos.



Crear las políticas necesarias.



Si se utiliza "user_roles", implementar correctamente "has_role()" mediante función "security definer".



La configuración relacionada con Gemini debe quedar aislada por usuario.



No utilizar la service role key desde el cliente.



---



18. Capacitor



Preparar el proyecto para convertirse en APK utilizando Capacitor.



Instalar/configurar:



- "@capacitor/core"

- "@capacitor/cli"

- "@capacitor/android"

- "@capacitor/local-notifications"



Configurar:



appId: com.lexora.app

appName: Lexora

webDir: dist/client

androidScheme: https



Evitar el flash blanco inicial.



Configurar correctamente el tema y el splash screen.



La funcionalidad de Gemini BYOK debe funcionar también en Android.



Cuando sea posible, utilizar almacenamiento seguro del dispositivo para la API key en Android.



---



19. Notificaciones



Implementar recordatorio diario mediante notificaciones locales.



Permitir que el usuario seleccione la hora.



Solicitar permisos correctamente mediante las APIs de Capacitor.



No utilizar "Notification.permission" del navegador dentro del WebView como método principal.



---



20. Widget de Android



Crear:



android-widget/



Implementar un widget Android utilizando:



- "AppWidgetProvider"

- "RemoteViewsService"



El widget debe mostrar:



LEXORA



Today's Word



RELUCTANT



reacio



Al tocar el widget debe abrir Lexora.



Integrarlo correctamente con Capacitor.



Crear "apply.sh" para aplicar los cambios necesarios.



Registrar los plugins necesarios en "MainActivity.java".



Utilizar "try/catch" cuando sea necesario para evitar que el widget rompa la aplicación.



---



21. GitHub Actions



Crear:



.github/workflows/android-build.yml



El workflow debe:



1. Utilizar Node 22.

2. Utilizar Java 21 Temurin.

3. Ejecutar "npm install".

4. Ejecutar "npm run build".

5. Preparar correctamente el bundle de TanStack Start.

6. Crear "index.html" prerenderizado si es necesario.

7. Ejecutar:



npx cap add android

npx cap sync android



8. Aplicar la configuración del widget.

9. Ejecutar:



./gradlew assembleDebug



10. Subir el APK como artifact:



Lexora-debug-apk



Ejecutar el workflow en cada push a "main".



---



22. Reglas de TanStack



Utilizar TanStack Start correctamente.



No crear:



src/pages/



No utilizar React Router DOM.



Utilizar:



src/routes/



y:



createFileRoute()



No modificar manualmente:



routeTree.gen.ts



No modificar:



src/integrations/supabase/client.ts



No modificar ".env" directamente.



---



23. Uso eficiente de Gemini



No realizar llamadas innecesarias a Gemini.



Antes de generar la palabra:



1. Comprobar si existe la palabra diaria para la fecha actual.

2. Si existe, devolverla inmediatamente.

3. Si no existe, obtener palabras aprendidas.

4. Obtener palabras marcadas como "Ya la sé".

5. Obtener palabras anteriores.

6. Obtener favoritas e historial cuando sea útil.

7. Crear una lista de exclusión.

8. Utilizar la API key del usuario actual.

9. Solicitar una nueva palabra.

10. Validar el JSON.

11. Comprobar que no sea repetida.

12. Guardarla como palabra diaria.



Priorizar:



UTILITY > NATURALNESS > DIFFICULTY



---



24. Prompt interno de Gemini



Utilizar internamente un prompt similar a:



You are the vocabulary engine for Lexora.



Generate exactly ONE useful English word for an intermediate learner.



Target level: B1-B2, with occasional C1 vocabulary.



The word must be genuinely useful in:

- real conversations

- writing

- media

- studying

- work

- everyday communication



Avoid:

- beginner vocabulary

- extremely obscure words

- archaic vocabulary

- unnecessarily difficult words

- words from the exclusion list



Never select an excluded word.



Return JSON only.



Required fields:

word

pronunciation

part_of_speech

level

meaning_es

definition_en

example_en

example_es

synonyms

common_collocations

why_useful

difficulty



El prompt debe ser interno y el usuario no debe tener que escribirlo.



---



25. Seguridad



Nunca colocar una API key global de Gemini en el código fuente.



Cada usuario debe utilizar únicamente su propia API key.



No guardar claves en GitHub.



No mostrar la API key completa en la interfaz después de guardarla.



No escribir API keys en logs.



No incluir API keys en URLs.



Permitir eliminar la API key desde Ajustes.



Aislar los datos de cada usuario mediante RLS.



Nunca utilizar Supabase service role desde el frontend.



Validar todas las respuestas recibidas de Gemini.



No confiar ciegamente en el JSON generado.



---



26. UX



Implementar estados completos para:



- Loading

- Skeleton

- Error

- Empty

- Success



Agregar animaciones suaves.



Cuando el usuario aprenda una palabra, mostrar feedback visual.



Cuando complete una actividad, mostrar una pequeña celebración.



Mostrar claramente la racha.



La pantalla principal debe mantener el enfoque en la palabra diaria.



No crear una interfaz de administración ni un dashboard genérico.



---



27. Regla principal del producto



El flujo principal debe sentirse así:



1 día → 1 palabra → aprender → guardar → repasar → comprobar el fin de semana



Primero construir la versión web/PWA.



Después preparar Capacitor y Android.



Revisar cuidadosamente:



- TypeScript

- Imports

- Routing

- Supabase

- autenticación

- persistencia

- Gemini

- Capacitor

- Android

- GitHub Actions



La aplicación debe quedar funcional, no solamente visual.



---



28. Configuración final de Gemini



En "Ajustes → Inteligencia artificial", cada usuario debe poder configurar su propia API key de Gemini una sola vez.



Después de configurarla correctamente, Lexora debe utilizarla automáticamente cuando necesite generar contenido.



El usuario no debe introducir prompts.



No utilizar una API key global compartida.



Cada usuario consume la cuota correspondiente a su propia API key.



Permitir probar, guardar y eliminar la API key.



Mantener toda la configuración aislada por usuario.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/32443c61-6051-4627-a2c5-c348c25e07a5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
