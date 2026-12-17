/**
 * Teacher Fran · Receptor de progreso
 * ------------------------------------
 * Este código NO va en la web: se pega en script.google.com
 * con tu cuenta del cole (educaand). Ver README.md.
 *
 * Guarda cada partida como una fila en la hoja "Progreso":
 * Fecha | Alias | Curso | Juego | Aciertos | Total | Estrellas
 */

const SHEET_NAME = "Progreso";
const VALID_COURSES = ["1eso", "2eso", "4eso", "cfgb"];

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    const alias  = clean_(data.alias, 20);
    const course = VALID_COURSES.indexOf(data.course) >= 0 ? data.course : "";
    const game   = clean_(data.game, 60);
    const score  = toInt_(data.score);
    const total  = toInt_(data.total);
    const stars  = toInt_(data.stars);

    if (!alias || !course || !game || total <= 0 || score > total) {
      return json_({ ok: false, error: "invalid" });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(10000); // evita choques si toda la clase termina a la vez
    try {
      sheet_().appendRow([new Date(), alias, course, game, score, total, stars]);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: "server" });
  }
}

// Para comprobar que la implementación funciona: abre la URL /exec en el navegador
function doGet() {
  return json_({ ok: true, message: "Teacher Fran progress endpoint" });
}

// ---------- utilidades ----------

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(["Fecha", "Alias", "Curso", "Juego", "Aciertos", "Total", "Estrellas"]);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Limpia texto y evita que alguien meta fórmulas en tu hoja (=, +, -, @)
function clean_(value, maxLen) {
  let s = String(value || "").trim().slice(0, maxLen);
  s = s.replace(/[^\p{L}\p{N}_\- ]/gu, "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function toInt_(v) {
  const n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : Math.min(n, 1000);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
