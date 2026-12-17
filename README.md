# Teacher Fran · English

Web de inglés de Teacher Fran con un **aula propia para cada curso**:
1º, 2º, 3º y 4º ESO y 1º y 2º CFGB Electricidad.

- Web: https://franciscogarrucho.github.io/Teacher-Fran/
- Aulas: `…/Teacher-Fran/1eso/`, `…/2eso/`, `…/3eso/`, `…/4eso/`, `…/1cfgb/`, `…/2cfgb/` (+ `…/todos/`)
- Zona del profesor: `…/Teacher-Fran/profesor.html`
- Datos: hoja de cálculo de Google + **Apps Script** (`apps-script/Code.gs`).

---

## 🏫 Cómo funciona un aula

Cada alumno entra en **su aula** con su **alias** (de la lista que das de alta) y un **PIN** que crea él mismo
la primera vez usando el **código del curso**. El PIN se guarda cifrado; si lo olvida, lo reseteas.

| Sección | Qué tiene | De dónde sale |
|---|---|---|
| 🏠 Inicio | Bienvenida, avisos, tareas (se marcan solas al hacerlas), "continúa", novedades | Zona del profesor / hoja |
| 📚 Unidades | Actividades por unidad o trimestre, con barra de progreso | `data/cursos/<curso>.json` + `js/catalog.js` |
| 📖 Proyecto lector | Libro, capítulos con resumen, vocabulario y actividades, película | `data/cursos/<curso>.json` → `reading` |
| 🔤 Vocabulario | Listas con audio y 4 juegos automáticos (tarjetas, emparejar, escribir, sopa) | `data/cursos/<curso>.json` → `vocab` |
| ⭐ Mi progreso | Estrellas, insignias, resultados, writings con tu comentario | Sincronizado con la hoja |
| 🏆 Ranking | Clasificación por alias (activable por curso) | Hoja |

---

## ➕ Añadir contenido

### Opción fácil: el creador de la Zona del profesor
**Zona del profesor → 🛠️ Herramientas → Creador de actividades.** Eliges tipo, escribes el contenido
en formato sencillo y te da el archivo `.json` y la línea del catálogo para subir (o pásaselo a Claude).

### Tipos de actividad (`engine`)

| Tipo | Archivo | Formato |
|---|---|---|
| `quiz` | `data/quizzes/<id>.json` | `{ "q": "…", "options": ["CORRECTA","falsa"] }` o `{ "q": "…", "answer": "went" }` |
| `match` | `data/games/<id>.json` | `{ "pairs": [["dog","perro"]], "mode": "columns" o "memory" }` |
| `order` | `data/games/<id>.json` | `{ "sentences": ["I like apples."] }` |
| `cloze` | `data/games/<id>.json` | `{ "text": "I [went] to the [beach|seaside].", "bank": true }` |
| `dictation` | `data/games/<id>.json` | `{ "items": [{ "say": "went", "hint": "go" }] }` |
| `wordsearch` | `data/games/<id>.json` | `{ "words": ["happy","sad"], "hints": {"happy":"feliz"} }` |
| `flashcards` | `data/games/<id>.json` | `{ "cards": [{ "front": "red", "back": "rojo", "emoji": "🔴" }] }` |
| `writing` | `data/games/<id>.json` | `{ "prompts": [{ "q": "…", "minWords": 40 }] }` → lo lees en la Zona del profesor |

Y su línea en `js/catalog.js`:
```js
{ id: "1eso-colours", course: "1eso", unit: "t2", engine: "match", emoji: "🎨", title: "Colours", desc: "…", date: "2027-01-10" },
```
- `course`: un curso, varios (`["1eso","2eso"]`) o `"todos"`.
- `unit`: id de la unidad del aula (`t1`, `t2`, `t3`…) o `"lector"` para el proyecto lector.

### Tus propias páginas HTML
1. Carpeta en `creaciones/` (p. ej. `creaciones/food-bingo/index.html`).
2. Antes de `</body>`: `<script src="../../js/tf.js" data-game="food-bingo"></script>`
   (añade `data-estilo="si"` para usar el diseño de la web).
3. Al terminar: `saveResult("food-bingo", aciertos, total)`.
4. Línea en `js/catalog.js` con `url: "creaciones/food-bingo/"`.

### Unidades, libro y vocabulario de un curso
Edita `data/cursos/<curso>.json`: `welcome`, `units`, `reading` (con `chapters` y `film`) y `vocab`.

---

## 🔑 Hoja de cálculo y Apps Script (versión 3)

| Pestaña | Para qué |
|---|---|
| Cursos | Código de acceso, bienvenida y ranking de cada curso |
| Alumnos | Alias por curso, PIN cifrado, activo, último acceso |
| Progreso | Una fila por partida |
| Respuestas | Writings + tu comentario |
| Avisos | Avisos y tareas por curso |
| Actividades | Mostrar / ocultar / programar actividades |
| Configuración | Contraseña de la Zona del profesor |

Se crean solas y todo se puede gestionar desde la **Zona del profesor**, sin abrir la hoja.

### Actualizar el código
1. Hoja → **Extensiones → Apps Script** → borra todo → pega `apps-script/Code.gs` → Guardar.
2. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.**
   Si pide permisos otra vez, acéptalos (el cierre de curso crea una hoja de archivo en tu Drive).

### Si añades un curso nuevo
Añádelo en `js/catalog.js`, en `apps-script/Code.gs` (`COURSES`), crea `data/cursos/<id>.json`
y una carpeta `<id>/` copiando `1eso/index.html` (cambia `data-course`).

---

## 📁 Estructura

```
index.html                Portada: elegir aula
1eso/ … 2cfgb/ todos/     Aulas (misma página, cambia data-course)
profesor.html             Zona del profesor
games/quiz.html           Motor de quizzes
games/play.html           Resto de motores
creaciones/               Tus páginas HTML
data/cursos/              Unidades, libro y vocabulario de cada aula
data/quizzes/ data/games/ Contenido de las actividades
js/catalog.js             Cursos y actividades
js/progress.js            Sesión, servidor, progreso y cola de envíos
js/aula.js                Aula
js/engines.js             Motores de juego
js/teacher.js             Zona del profesor
js/tf.js                  Línea mágica para creaciones
sw.js                     Funcionamiento sin conexión
apps-script/Code.gs       Servidor (se pega en Apps Script)
```

## 🔒 Protección de datos
- Alias, nunca nombres reales. PIN cifrado. Sin analíticas, anuncios ni servicios externos.
- La lista alias ↔ alumno, fuera de la hoja y sin compartir.
- Al terminar el curso: Zona del profesor → Herramientas → **Cierre de curso**.
- El contenido de las actividades es público en Internet: no pongas nada privado en él.
