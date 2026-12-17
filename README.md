# Teacher Fran · English

Web de inglés de Teacher Fran para **1º, 2º, 3º y 4º ESO y 1º y 2º CFGB Electricidad**.

- Publicada con **GitHub Pages**: https://franciscogarrucho.github.io/Teacher-Fran/
- El progreso se guarda en una **hoja de cálculo de Google** mediante **Apps Script**.
- El alumnado entra con un **alias** (nunca su nombre) y el **código de su curso**.
- Los códigos y la contraseña del profesor están **solo en la hoja**, no en esta web pública.

---

## ➕ Añadir contenido

### Una creación HTML propia (juego, actividad, presentación…) — lo más fácil

1. Crea una carpeta en `creaciones/` (por ejemplo `creaciones/food-bingo/`) con tu `index.html`.
2. Antes de `</body>`, pega **una sola línea**:
   ```html
   <script src="../../js/tf.js" data-game="food-bingo"></script>
   ```
   - Añade `data-estilo="si"` si quieres que use el diseño de la web.
   - Con eso tu página ya tiene menú, control de acceso por curso e icono.
3. Para guardar el progreso, cuando el alumno termine:
   ```js
   saveResult("food-bingo", aciertos, total);
   // opcional: saveResult("food-bingo", 7, 10, { seconds: 95, fails: ["apple → manzana"] });
   ```
4. Añade una línea en `js/catalog.js`:
   ```js
   { id: "food-bingo", course: "1eso", emoji: "🍎", title: "Food Bingo", desc: "…", url: "creaciones/food-bingo/", type: "juego", date: "2027-01-10" },
   ```
   `course` puede ser un curso, varios (`["1eso", "2eso"]`) o `"todos"`.

Ejemplos: `creaciones/plantilla/` (usa el diseño de la web) y `creaciones/memory-animals/` (estilo propio).

Para subir archivos sin programar: en GitHub, carpeta `creaciones` → **Add file → Upload files**.

### Un quiz

1. Crea `data/quizzes/<id>.json` (copia uno existente).
   - Opciones: `{ "q": "…", "options": ["CORRECTA", "falsa", "falsa"] }` — **la primera es la correcta**.
   - Escribir: `{ "q": "Yesterday I ___ (go)", "answer": "went" }` o `"answer": ["don't", "do not"]`.
   - Extras: `"clock": "3:15"`, `"image": "🍎"`, `"img": "foto.png"` (en `data/img/`), `"say": "apple"` (🔊), `"tip": "pista al fallar"`.
   - Al principio del JSON: `"instructions"`, `"limit": 10` (preguntas por partida), `"shuffle": false`.
2. Añade la línea en `js/catalog.js` (sin `url`).

---

## 🔑 Hoja de cálculo y Apps Script

La hoja tiene tres pestañas que el script crea solo:

| Pestaña | Para qué |
|---|---|
| **Progreso** | Una fila por partida: fecha, alias, curso, juego, aciertos, total, estrellas, segundos, fallos |
| **Cursos** | El código de acceso de cada curso. Puedes cambiarlos (se aplica en ~2 min) |
| **Configuración** | La contraseña de la Zona del profesor. **Cámbiala** por una tuya |

### Actualizar el código de Apps Script

1. En la hoja: **Extensiones → Apps Script**, borra todo y pega `apps-script/Code.gs`. Guarda.
2. **Implementar → Gestionar implementaciones → ✏️ editar → Versión: Nueva versión → Implementar.**
   (Así la URL `/exec` no cambia.)

### Si añades un curso nuevo
Añádelo en `js/catalog.js` **y** en `apps-script/Code.gs` (lista `COURSES`), y vuelve a implementar.

---

## 👩‍🏫 Zona del profesor

`profesor.html` (enlace en el pie de todas las páginas). Con la contraseña de la pestaña Configuración:
- Resumen: alumnos activos, partidas, media, tiempo.
- Alumnos (detalle por alumno y lo que más falla), Juegos (preguntas más falladas), Actividad reciente.
- Códigos de acceso para dárselos a cada grupo.
- Filtros por curso, periodo y búsqueda. Exportar CSV e imprimir.
- Con la sesión de profesor abierta se pueden ver y probar todos los cursos.

---

## 📁 Estructura

```
index.html            Portada: acceso, índice de cursos, novedades y buscador
curso.html            Página de cada curso (curso.html?c=1eso…)
profesor.html         Zona del profesor
privacidad.html       Información de datos para el alumnado
404.html              Página no encontrada
games/quiz.html       Motor de quiz
creaciones/           ← tus páginas HTML
data/quizzes/         ← preguntas de los quizzes
data/img/             ← imágenes para los quizzes
js/config.js          URL de Apps Script
js/catalog.js         ← cursos y juegos
js/tf.js              Línea mágica para creaciones
js/progress.js        Acceso, guardado y cola de envíos
js/layout.js          Menú, pie y control de acceso
js/teacher.js         Zona del profesor
css/style.css         Diseño completo · css/nav.css: menú y fuentes
fonts/                Fuentes (Nunito, Fredoka · licencia OFL), sin servicios externos
apps-script/Code.gs   Código para pegar en Apps Script (no forma parte de la web)
```

## 🔒 Protección de datos

- Alias, nunca nombres reales. La lista alias ↔ alumno, fuera de esta hoja y sin compartir.
- Sin analíticas, anuncios ni fuentes externas.
- Al terminar el curso, borra la pestaña Progreso.
- Nota: los códigos impiden entrar en otros cursos y enviar datos falsos, pero el contenido
  de los juegos es público en Internet (no pongas en ellos nada privado).
