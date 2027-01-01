# Calistenia

App móvil (PWA) de entrenamiento de calistenia con poco material, acompañada de un módulo sencillo de comidas, hidratación y sueño. Funciona sin conexión, se instala en la pantalla de inicio de Android/iOS y guarda los datos solo en el dispositivo.

## Funcionalidades

- **Enfoque de 0 material / mínimo material**: por defecto la app arranca con **Solo mi cuerpo (0 material)** y permite elegir en 1 toque entre 3 presets (*Solo mi cuerpo*, *Básico de casa*, *Parque o barra*) o afinar elemento por elemento tanto en el cuestionario inicial como en *Perfil → Material*.
- **Cuestionario inicial rápido (6 pasos)**: datos básicos (peso, altura, IMC), actividad y experiencia, test de nivel con chips rápidos (con opción de ajustar el número exacto), objetivo y días/duración (10–90 min con vista en vivo del reparto), estilo de vida (alimentación, comidas al día, sueño, presets de material y limitaciones) y resumen del plan inicial.
- **Rutina personalizada y flexible** según los días elegidos:
  1 día cuerpo completo · 2–3 días cuerpo completo A/B/C · 4 días torso/pierna · 5 días empuje/tracción/pierna + torso/pierna · 6 días PPL ×2 · 7 días PPL ×2 + recuperación activa.
  - **Adaptación real de duración (10–90 min)**: selector rápido en *Inicio* (`15' / 20' / 30' / 45' / 60'` y ajuste fino con modo suave) para adaptar solo la sesión de hoy sin tocar el resto de la semana.
  - **Modo «Sin material hoy»**: botón táctil en *Inicio* y toggle en la hoja de tiempo para sustituir al instante los ejercicios con equipo por variantes en el suelo solo por hoy.
  - **6 sesiones rápidas sin material (8–15 min)**: *Movilidad y espalda sana*, *Core de acero*, *Cardio sin saltos*, *Espalda y postura en casa*, *Cuerpo completo exprés* y *Circuito metabólico HIIT*, accesibles en 1 toque desde *Inicio* (destacando 3 en días de descanso) y *Rutina*.
  - **Horario y tiempos por día sin perder progreso**: editor dedicado para activar/desactivar días, fijar duración base o distinta por día y mover/intercambiar sesiones de la semana conservando tus niveles y variantes.
  - Series, repeticiones y descansos ajustados según objetivo (fuerza, hipertrofia, resistencia, pérdida de grasa, habilidades, salud). Calentamiento y vuelta a la calma adaptados a cada sesión; finisher por intervalos cuando aplica.
- **Bienestar (comidas, hidratación y sueño)**:
  - Checklist diario de comidas (3, 4 o 5 tomas) con etiquetas rápidas de proteína y verdura/fruta.
  - **¿Qué como ahora?**: 43 ideas rápidas (5–15 min) filtradas por preferencia alimentaria (*Omnívora, Mediterránea, Vegetariana, Vegana, Sin gluten*) y franja horaria.
  - **Guía visual por porciones** (palmas, puños y pulgares) sin pesar comida ni contar calorías, más estimación energética orientativa desplegable.
  - **Hidratación diaria** en vasos (250 ml) con barra de progreso.
  - **Sueño y recuperación**: registro rápido de horas y calidad, horario ideal para acostarse y dejar pantallas, hábitos nocturnos, gráfica de los últimos 7 días, aviso de entreno suave (20 min) cuando duermes poco y **respiración guiada 4–2–6 (2 min)**.
- **108 ejercicios** (+**20 de movilidad**) en 12 familias de movimiento con niveles 1–10 (principiante → avanzado), incluyendo **66 ejercicios sin ningún material**, consejos caseros sin equipo (`En casa sin material`), y filtrado por material disponible y limitaciones (muñecas, hombros, codos, rodillas, lumbar).
- **Biblioteca integrada con buscador instantáneo** dentro de *Rutina → Biblioteca*: búsqueda sin acentos por nombre, músculo o descripción, filtros por familia, nivel, **Sin material** y material propio, badge `Sin material` en cada ejercicio que no requiere equipo y contador en vivo.
- **Figuras animadas con aspecto humano** de cada ejercicio (SVG con cinemática directa + IK), puntos clave numerados sobre la figura, postura correcta, pautas para no lesionarse, errores comunes, trucos caseros y escalera de progresión.
- **Calentamiento y estiramientos** adaptados a los músculos y duración de cada sesión, cada uno con su figura animada.
- **Modo entrenamiento** a pantalla completa: calentamiento guiado, registro de series, **cambio de ejercicio al vuelo** (*Solo hoy* o *En mi rutina*), botón **+1 serie**, **guía por voz opcional** (`🔊`/`🔇` en la cabecera o desde *Perfil*), técnica desplegable para no saturar la pantalla, cuenta atrás de descansos (±15 s, pausa, saltar), cronómetro para isométricos, finisher por intervalos, pitidos, vibración y pantalla siempre encendida. Badge informativo si la sesión está adaptada o es una sesión rápida.
- **Progresión automática** (doble progresión): al completar todas las series en el máximo del rango sube a la siguiente variante; dos sesiones muy por debajo del objetivo bajan un nivel.
- **Progreso**: sesiones por semana, **equilibrio muscular semanal** (Empuje, Tracción, Piernas y Core con diagnóstico automático), **mapa visual de progresiones** desplazable con filtro *Solo sin material*, evolución por ejercicio, récords, peso corporal, tarjeta semanal de bienestar (sueño medio, agua media, comidas y correlación con sensación entrenando) e historial.
- **Recomendaciones**: energía (Mifflin-St Jeor), proteína, hidratación, sueño (integrando tus registros recientes), estrés, volumen, material útil, limitaciones y avisos por historial (estancamiento, descarga, inactividad).
- **Edición directa en Perfil** (hojas de 1 paso para datos básicos, horario, dieta/sueño, objetivo, presets y ajuste de material, y limitaciones), toggle de guía por voz, exportar/importar copia de seguridad en JSON y tema automático/claro/oscuro.

## Probarla

Es una web estática sin dependencias ni compilación:

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

### Instalar en el móvil

**1. Publicar la app en GitHub Pages (una sola vez, desde github.com):**

1. GitHub Pages gratis solo funciona con repositorios públicos. Este repositorio es privado: o lo haces público (*Settings → General → Danger Zone → Change visibility*), o necesitas un plan de pago. Tus datos de entrenamiento no están en el código; se quedan en el móvil.
2. *Settings → Pages → Build and deployment → Source: Deploy from a branch*. Rama `claude/calistenia-mobile-app-s4iqy9` (o `main` cuando la fusiones), carpeta `/ (root)` → *Save*. Alternativa tras fusionar en `main`: *Source: GitHub Actions* y el workflow `.github/workflows/pages.yml` la publica en cada push.
3. En 1–2 minutos estará en `https://alfonsosl.github.io/Calisthenics/`.

**2. Instalar en el móvil:**

- **Android (Chrome)**: abre la dirección → menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari)**: abre la dirección → botón Compartir → *Añadir a pantalla de inicio* → *Añadir*.

La app también explica estos pasos en *Perfil → Instalación*.

### Generar un APK (opcional)

Con [Capacitor](https://capacitorjs.com/) se puede empaquetar la misma web como app nativa:

```bash
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init Calistenia com.tuusuario.calistenia --web-dir .
npx cap add android && npx cap open android   # compilar desde Android Studio
```

## Estructura

```
index.html            Punto de entrada
manifest.webmanifest  Metadatos de instalación (PWA)
sw.js                 Service worker (caché v4, uso sin conexión)
css/styles.css        Estilos (móvil primero, tema claro/oscuro)
js/figures.js         Motor de figuras animadas (SVG, FK + IK)
js/poses.js           Pose de cada ejercicio
js/exercises.js       Base de datos de 108 ejercicios, presets de material y movilidad
js/keys.js            Postura correcta, puntos clave y prevención de lesiones
js/planner.js         Evaluación, generación, sesiones rápidas, equilibrio semanal, progresiones y recomendaciones
js/wellness.js        Bienestar: comidas rápidas, porciones, hidratación, sueño y respiración guiada
js/app.js             Interfaz: cuestionario, inicio, rutina/biblioteca, progreso, perfil y modales
js/workout.js         Modo entrenamiento con temporizadores, cambio al vuelo, +1 serie y voz opcional
```

> Aviso: la app ofrece recomendaciones generales y no sustituye el consejo de profesionales sanitarios.
