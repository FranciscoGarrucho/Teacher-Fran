// ==============================================
//  CATÁLOGO DE JUEGOS Y CREACIONES
// ==============================================
// Dos tipos de entrada:
//
//  A) QUIZ (tipo test): crea data/quizzes/<id>.json y añade
//     { id, course, emoji, title, desc }
//
//  B) CREACIÓN HTML PROPIA: mete tu página en creaciones/<carpeta>/index.html
//     y añade { id, course, emoji, title, desc, url: "creaciones/<carpeta>/" }
//
// course puede ser "1eso", "2eso", "4eso", "cfgb" o "todos".

const COURSES = {
  "1eso":  { name: "1º ESO", emoji: "🌱" },
  "2eso":  { name: "2º ESO", emoji: "🚀" },
  "4eso":  { name: "4º ESO", emoji: "🎓" },
  "cfgb":  { name: "CFGB Electricidad", emoji: "⚡" },
  "todos": { name: "Para todos", emoji: "🌍" }
};

const GAMES = [
  // --- Creaciones HTML propias ---
  { id: "plantilla", course: "todos", emoji: "🧩", title: "Ejemplo de creación", desc: "Plantilla para tus propias páginas.", url: "creaciones/plantilla/" },

  // --- Quizzes ---
  { id: "1eso-time",           course: "1eso", emoji: "🕒", title: "What's the time?",       desc: "Mira el reloj y elige la hora correcta." },
  { id: "2eso-past-simple",    course: "2eso", emoji: "⏪", title: "Past Simple Challenge",  desc: "Verbos irregulares en pasado." },
  { id: "4eso-dorian-gray",    course: "4eso", emoji: "🖼️", title: "Dorian Gray Quiz",        desc: "Vocabulario y comprensión del libro." },
  { id: "cfgb-electric-tools", course: "cfgb", emoji: "🔧", title: "Electrician's Toolbox", desc: "Herramientas y materiales en inglés." }
];
