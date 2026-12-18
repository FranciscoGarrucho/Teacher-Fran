// ==============================================
//  CATÁLOGO: CURSOS Y ACTIVIDADES
// ==============================================
// Cada actividad es una línea. Campos:
//   id       identificador único (sin espacios)
//   course   "1eso" | ["1eso","2eso"] | "todos"
//   unit     unidad/trimestre dentro del aula (ver data/cursos/<curso>.json) — opcional
//   engine   tipo de juego (ver lista abajo). Si no se pone: "quiz"
//   url      solo para creaciones HTML propias: "creaciones/<carpeta>/"
//   emoji, title, desc, date (AAAA-MM-DD, lo más reciente sale en Novedades)
//
// Motores (engine) y dónde van sus datos:
//   quiz        data/quizzes/<id>.json   test y preguntas de escribir
//   match       data/games/<id>.json     emparejar (columnas o memory)
//   order       data/games/<id>.json     ordenar palabras de frases
//   cloze       data/games/<id>.json     completar huecos de un texto
//   dictation   data/games/<id>.json     escuchar y escribir
//   wordsearch  data/games/<id>.json     sopa de letras
//   flashcards  data/games/<id>.json     tarjetas
//   writing     data/games/<id>.json     respuestas abiertas (las lees en la Zona del profesor)
//
// ⚠ Si añades un curso nuevo, añádelo también en apps-script/Code.gs.

const COURSES = {
  "1eso":  { name: "1º ESO",               short: "1º ESO",  emoji: "🌱", color: "#ff6b4a", desc: "Inglés de 1º ESO." },
  "2eso":  { name: "2º ESO",               short: "2º ESO",  emoji: "🚀", color: "#3b82f6", desc: "Inglés de 2º ESO." },
  "3eso":  { name: "3º ESO",               short: "3º ESO",  emoji: "🧭", color: "#8b5cf6", desc: "Inglés de 3º ESO." },
  "4eso":  { name: "4º ESO",               short: "4º ESO",  emoji: "🎓", color: "#d99a00", desc: "Inglés de 4º ESO." },
  "1cfgb": { name: "1º CFGB Electricidad", short: "1º CFGB", emoji: "⚡", color: "#14b8a6", desc: "Inglés técnico para electricistas." },
  "2cfgb": { name: "2º CFGB Electricidad", short: "2º CFGB", emoji: "🔌", color: "#e11d48", desc: "Inglés técnico y profesional." },
  "todos": { name: "Para todos",           short: "Todos",   emoji: "🌍", color: "#23286b", desc: "Actividades para cualquier curso." }
};

const TYPES = {
  quiz: "Quiz", juego: "Juego", match: "Emparejar", order: "Ordenar", cloze: "Huecos",
  dictation: "Dictado", wordsearch: "Sopa de letras", flashcards: "Tarjetas", writing: "Writing",
  actividad: "Actividad", presentacion: "Presentación", lectura: "Lectura"
};

const GAMES = [
  // ---------- 1º ESO ----------

  // ---------- 2º ESO ----------
  { id: "verbos-irregulares-2eso", course: "2eso", emoji: "🎒", title: "Irregular Verbs 2º ESO", desc: "Repasa los verbos irregulares para tu próximo examen.", url: "creaciones/verbos-irregulares-2eso/", type: "juego", date: "2026-12-18" },

  // ---------- 3º ESO ----------

  // ---------- 4º ESO ----------
  { id: "verbos-irregulares-4eso", course: "4eso", emoji: "🚀", title: "Irregular Verbs 4º ESO", desc: "Repasa los verbos irregulares para tu próximo examen.", url: "creaciones/verbos-irregulares-4eso/", type: "juego", date: "2026-12-18" },

  // ---------- CFGB ----------

  // ---------- Para todos ----------
  { id: "christmas-bingo",     course: "todos", emoji: "🎄", title: "Christmas Bingo", desc: "Bingo navideño con bombo y voz. Para proyectar en clase.", url: "creaciones/christmas-bingo/", type: "juego", date: "2026-12-18" }
];

// ---------- utilidades del catálogo ----------
function inCourse(game, courseId) {
  const c = Array.isArray(game.course) ? game.course : [game.course];
  return c.includes(courseId);
}

function gameEngine(g) { return g.url ? (g.type || "actividad") : (g.engine || "quiz"); }

// Enlace a una actividad desde la raíz de la web
function gameHref(g) {
  if (g.url) return g.url;
  if (!g.engine || g.engine === "quiz") return `games/quiz.html?id=${encodeURIComponent(g.id)}`;
  return `games/play.html?id=${encodeURIComponent(g.id)}`;
}
