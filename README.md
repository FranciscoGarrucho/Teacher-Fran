# Teacher Fran · English Games

Web de juegos de inglés para mi alumnado (1º ESO, 2º ESO, 4º ESO y CFGB Electricidad).

- La web (HTML/CSS/JS) se publica con **Cloudflare Pages** desde este repositorio.
- El progreso (alias, juego, aciertos) se guarda en una **hoja de cálculo del Drive del cole** mediante **Apps Script**.
- En la web **no se guardan datos personales**: el alumnado entra con un alias, no con su nombre.

## Estructura

```
index.html                 Portada: alias, índice de cursos, novedades y buscador
curso.html                 Página de cada curso (curso.html?c=1eso…)
js/layout.js               Menú común de todas las páginas
css/style.css              Estilos (fuentes en fonts/, sin servicios externos)
creaciones/                ← tus páginas HTML propias
games/quiz.html            Motor de quiz (sirve para todos los juegos tipo test)
js/config.js               ← aquí va la URL de Apps Script
js/catalog.js              ← lista de cursos y juegos
js/progress.js             Guardado de progreso
js/quiz.js                 Lógica del quiz (incluye relojes analógicos)
data/quizzes/*.json        ← preguntas de cada juego
apps-script/Code.gs        Código para pegar en Apps Script (no forma parte de la web)
```

## Añadir contenido

### Una creación HTML propia (juego, actividad, presentación…)

1. Crea una carpeta en `creaciones/` (copia `creaciones/plantilla/`) y pon dentro tu `index.html`.
2. Añade una línea en `js/catalog.js` con `url: "creaciones/<carpeta>/"` y el curso (o `"todos"`).
3. ¿Quieres guardar el progreso? Incluye `config.js` y `progress.js` (ver la plantilla) y llama a
   `saveResult("id", aciertos, total)` cuando el alumno termine.

Para subirla sin programar: en GitHub, entra en la carpeta `creaciones` → **Add file → Upload files**.

### Un quiz tipo test

1. Crea `data/quizzes/<id>.json` (copia uno existente). **La primera opción de cada pregunta es la correcta**; el juego las baraja solo.
2. Añade una línea en `js/catalog.js` con ese mismo `id` y el curso.

## Conectar con la hoja de cálculo (una sola vez)

1. Con tu cuenta del cole, crea una hoja de cálculo nueva en Drive (p. ej. "Progreso Teacher Fran").
2. En la hoja: **Extensiones → Apps Script**. Borra lo que haya y pega el contenido de `apps-script/Code.gs`. Guarda.
3. **Implementar → Nueva implementación → Tipo: Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
4. Autoriza los permisos y copia la URL que termina en `/exec`.
5. Pega esa URL en `js/config.js` (`APPS_SCRIPT_URL`).

Si al implementar no aparece "Cualquier persona", el dominio educaand lo tiene bloqueado y habrá que usar otra solución.

## Protección de datos

- Alias, nunca nombres reales. La lista alias ↔ alumno, en un archivo aparte del Drive del cole, sin compartir.
- Al terminar el curso, borrar la hoja de progreso que ya no se necesite.
