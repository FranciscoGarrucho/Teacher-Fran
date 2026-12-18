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
  "1eso":  { name: "1º ESO",               short: "1º ESO",  emoji: "🌱", color: "#ff6b4a", desc: "Vocabulario básico, la hora y El libro de la selva." },
  "2eso":  { name: "2º ESO",               short: "2º ESO",  emoji: "🚀", color: "#3b82f6", desc: "Pasado simple, verbos irregulares y más." },
  "3eso":  { name: "3º ESO",               short: "3º ESO",  emoji: "🧭", color: "#8b5cf6", desc: "Present perfect, vocabulario y comprensión." },
  "4eso":  { name: "4º ESO",               short: "4º ESO",  emoji: "🎓", color: "#d99a00", desc: "On Track y proyecto lector: Dorian Gray." },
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
  { id: "1eso-time",           course: "1eso", unit: "t1", emoji: "🕒", title: "What's the time?",         desc: "Mira el reloj y elige la hora correcta.",      date: "2026-12-17" },
  { id: "memory-animals",      course: ["1eso", "2eso"], unit: "t1", emoji: "🐾", title: "Animal Memory", desc: "Encuentra las parejas: dibujo + palabra.", url: "creaciones/memory-animals/", type: "juego", date: "2026-12-17" },
  { id: "1eso-food-match",     course: "1eso", unit: "t2", engine: "match",      emoji: "🍎", title: "Food Match",          desc: "Une cada comida con su palabra.",               date: "2026-12-17" },
  { id: "1eso-order-basic",    course: "1eso", unit: "t2", engine: "order",      emoji: "🧱", title: "Build the sentence",  desc: "Ordena las palabras.",                          date: "2026-12-17" },
  { id: "1eso-jungle-quiz",    course: "1eso", unit: "lector", emoji: "🐯", title: "The Jungle Book Quiz",  desc: "¿Cuánto recuerdas del libro?",                  date: "2026-12-17" },
  { id: "1eso-jungle-writing", course: "1eso", unit: "lector", engine: "writing", emoji: "✍️", title: "My favourite character", desc: "Escribe sobre tu personaje favorito.", date: "2026-12-17" },

  // ---------- 2º ESO ----------
  { id: "2eso-past-simple",    course: "2eso", unit: "t1", emoji: "⏪", title: "Past Simple Challenge",    desc: "Verbos irregulares en pasado.",                 date: "2026-12-17" },
  { id: "2eso-weekend-cloze",  course: "2eso", unit: "t1", engine: "cloze",      emoji: "📝", title: "My weekend",          desc: "Completa el texto en pasado.",                  date: "2026-12-17" },
  { id: "2eso-dictation",      course: "2eso", unit: "t2", engine: "dictation",  emoji: "🎧", title: "Irregular Dictation", desc: "Escucha y escribe el verbo en pasado.",         date: "2026-12-17" },

  // ---------- 3º ESO ----------
  { id: "3eso-present-perfect",course: "3eso", unit: "t1", emoji: "✍️", title: "Present Perfect vs Past",   desc: "Elige o escribe la forma correcta.",            date: "2026-12-17" },
  { id: "3eso-order-pp",       course: "3eso", unit: "t1", engine: "order",      emoji: "🧱", title: "Present Perfect Builder", desc: "Ordena frases en present perfect.",         date: "2026-12-17" },
  { id: "3eso-wordsearch",     course: "3eso", unit: "t2", engine: "wordsearch", emoji: "🔍", title: "Feelings Word Search", desc: "Encuentra los adjetivos de emociones.",        date: "2026-12-17" },

  // ---------- 4º ESO ----------
  { id: "4eso-dorian-gray",    course: "4eso", unit: "lector", emoji: "🖼️", title: "Dorian Gray Quiz",       desc: "Vocabulario y comprensión del libro.",          date: "2026-12-17" },
  { id: "4eso-dorian-writing", course: "4eso", unit: "lector", engine: "writing", emoji: "🖋️", title: "Dorian Gray: your opinion", desc: "Responde con tus propias palabras.", date: "2026-12-17" },
  { id: "4eso-dorian-match",   course: "4eso", unit: "lector", engine: "match", emoji: "🎭", title: "Who is who?",           desc: "Une cada personaje con su descripción.",         date: "2026-12-17" },

  // ---------- CFGB ----------
  { id: "cfgb-electric-tools", course: ["1cfgb", "2cfgb"], unit: "t1", emoji: "🔧", title: "Electrician's Toolbox", desc: "Herramientas y materiales en inglés.",   date: "2026-12-17" },
  { id: "cfgb-safety-cloze",   course: ["1cfgb", "2cfgb"], unit: "t1", engine: "cloze", emoji: "⛑️", title: "Safety First",   desc: "Normas de seguridad: completa el texto.",   date: "2026-12-17" },
  { id: "2cfgb-order-instructions", course: "2cfgb", unit: "t2", engine: "order", emoji: "📋", title: "Work Instructions", desc: "Ordena instrucciones de trabajo.",       date: "2026-12-17" },

  // ---------- Para todos ----------
  { id: "plantilla",           course: "todos", emoji: "🧩", title: "Ejemplo de creación", desc: "Plantilla para tus propias páginas.", url: "creaciones/plantilla/", type: "actividad", date: "2026-12-17" },
  { id: "christmas-bingo",     course: "todos", emoji: "🎄", title: "Christmas Bingo", desc: "Bingo navideño con bombo y voz. Para proyectar en clase.", url: "creaciones/christmas-bingo/", type: "juego", date: "2026-12-18" },
  { id: "todos-colours",       course: "todos", engine: "flashcards", emoji: "🎨", title: "Colours Flashcards", desc: "Repasa los colores con tarjetas.",          date: "2026-12-17" }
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
