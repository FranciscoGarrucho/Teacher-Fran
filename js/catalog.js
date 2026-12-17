// ==============================================
//  CATÁLOGO DE JUEGOS Y CREACIONES
// ==============================================
// Dos tipos de entrada:
//
//  A) QUIZ (tipo test): crea data/quizzes/<id>.json y añade
//     { id, course, emoji, title, desc, date }
//
//  B) CREACIÓN HTML PROPIA: mete tu página en creaciones/<carpeta>/index.html
//     y añade { id, course, emoji, title, desc, date, type, url: "creaciones/<carpeta>/" }
//
// course: un curso ("2eso"), varios (["1cfgb", "2cfgb"]) o "todos".
// type (opcional): "quiz", "juego", "actividad", "presentacion", "lectura"
// date: fecha en que lo añades (AAAA-MM-DD). Lo más reciente sale en "Novedades".
//
// ⚠ Si añades un curso nuevo aquí, añádelo también en apps-script/Code.gs.

const COURSES = {
  "1eso":  { name: "1º ESO",               emoji: "🌱", desc: "Vocabulario básico, la hora, proyecto lector." },
  "2eso":  { name: "2º ESO",               emoji: "🚀", desc: "Pasado simple, verbos irregulares y más." },
  "3eso":  { name: "3º ESO",               emoji: "🧭", desc: "Gramática, vocabulario y comprensión." },
  "4eso":  { name: "4º ESO",               emoji: "🎓", desc: "On Track y proyecto lector: Dorian Gray." },
  "1cfgb": { name: "1º CFGB Electricidad", emoji: "⚡", desc: "Inglés técnico para electricistas." },
  "2cfgb": { name: "2º CFGB Electricidad", emoji: "🔌", desc: "Inglés técnico y profesional." },
  "todos": { name: "Para todos",           emoji: "🌍", desc: "Actividades para cualquier curso." }
};

const TYPES = {
  quiz: "Quiz",
  juego: "Juego",
  actividad: "Actividad",
  presentacion: "Presentación",
  lectura: "Lectura"
};

const GAMES = [
  // --- Creaciones HTML propias ---
  { id: "plantilla",      course: "todos",          emoji: "🧩", title: "Ejemplo de creación", desc: "Plantilla para tus propias páginas.",      url: "creaciones/plantilla/",      type: "actividad", date: "2026-12-17" },
  { id: "memory-animals", course: ["1eso", "2eso"], emoji: "🐾", title: "Animal Memory",       desc: "Encuentra las parejas: dibujo + palabra.", url: "creaciones/memory-animals/", type: "juego",     date: "2026-12-17" },

  // --- Quizzes ---
  { id: "3eso-present-perfect", course: "3eso",     emoji: "✍️", title: "Present Perfect vs Past", desc: "Elige o escribe la forma correcta.",       date: "2026-12-17" },
  { id: "1eso-time",           course: "1eso",             emoji: "🕒", title: "What's the time?",       desc: "Mira el reloj y elige la hora correcta.", date: "2026-12-17" },
  { id: "2eso-past-simple",    course: "2eso",             emoji: "⏪", title: "Past Simple Challenge",  desc: "Verbos irregulares en pasado.",           date: "2026-12-17" },
  { id: "4eso-dorian-gray",    course: "4eso",             emoji: "🖼️", title: "Dorian Gray Quiz",        desc: "Vocabulario y comprensión del libro.",    date: "2026-12-17" },
  { id: "cfgb-electric-tools", course: ["1cfgb", "2cfgb"], emoji: "🔧", title: "Electrician's Toolbox", desc: "Herramientas y materiales en inglés.",     date: "2026-12-17" }
];

// ¿Este juego pertenece a este curso?
function inCourse(game, courseId) {
  const c = Array.isArray(game.course) ? game.course : [game.course];
  return c.includes(courseId);
}
