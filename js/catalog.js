// ==============================================
//  CATÁLOGO DE JUEGOS
// ==============================================
// Para añadir un juego nuevo:
//   1. Crea su archivo de preguntas en data/quizzes/<id>.json
//   2. Añade una línea aquí en el curso que toque.

const COURSES = {
  "1eso": { name: "1º ESO", emoji: "🌱" },
  "2eso": { name: "2º ESO", emoji: "🚀" },
  "4eso": { name: "4º ESO", emoji: "🎓" },
  "cfgb": { name: "CFGB Electricidad", emoji: "⚡" }
};

const GAMES = [
  { id: "1eso-time",           course: "1eso", emoji: "🕒", title: "What's the time?",       desc: "Mira el reloj y elige la hora correcta." },
  { id: "2eso-past-simple",    course: "2eso", emoji: "⏪", title: "Past Simple Challenge",  desc: "Verbos irregulares en pasado." },
  { id: "4eso-dorian-gray",    course: "4eso", emoji: "🖼️", title: "Dorian Gray Quiz",        desc: "Vocabulario y comprensión del libro." },
  { id: "cfgb-electric-tools", course: "cfgb", emoji: "🔧", title: "Electrician's Toolbox", desc: "Herramientas y materiales en inglés." }
];
