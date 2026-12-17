/**
 * Teacher Fran · Servidor de progreso (versión 2)
 * ------------------------------------------------
 * Este código NO va en la web: se pega en el Apps Script de tu hoja
 * de cálculo. Ver README.md.
 *
 * La primera vez que alguien use la web, el script crea solo:
 *   · Pestaña "Cursos": un código de acceso por curso (puedes cambiarlos).
 *   · Pestaña "Configuración": la contraseña de la zona del profesor (cámbiala).
 *   · Pestaña "Progreso": una fila por partida.
 * Los códigos y la contraseña viven SOLO en tu hoja, nunca en la web pública.
 */

const COURSES = {
  "1eso":  "1º ESO",
  "2eso":  "2º ESO",
  "3eso":  "3º ESO",
  "4eso":  "4º ESO",
  "1cfgb": "1º CFGB Electricidad",
  "2cfgb": "2º CFGB Electricidad"
};

const SHEET_PROGRESS = "Progreso";
const SHEET_COURSES  = "Cursos";
const SHEET_CONFIG   = "Configuración";
const HEADERS = ["Fecha", "Alias", "Curso", "Juego", "Aciertos", "Total", "Estrellas", "Segundos", "Fallos", "Id"];
const REPORT_MAX_ROWS = 10000;

// ================= Entradas =================

function doGet(e) {
  return handle_((e && e.parameter) || {});
}

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) {}
  return handle_(p);
}

function handle_(p) {
  try {
    setup_();
    switch (p.action) {
      case "login":  return json_(login_(p));
      case "save":   return json_(save_(p));
      case "report": return json_(report_(p));
      default:       return json_({ ok: true, message: "Teacher Fran v2" });
    }
  } catch (err) {
    return json_({ ok: false, error: "server" });
  }
}

// ================= Acciones =================

// Alumno: comprueba alias + curso + código
function login_(p) {
  const course = String(p.course || "");
  if (!COURSES[course]) return { ok: false, error: "course" };
  if (!checkCode_(course, p.code)) return { ok: false, error: "code" };
  const alias = clean_(p.alias, 20);
  if (!alias) return { ok: false, error: "alias" };
  return { ok: true, alias: alias, course: course };
}

// Alumno: guarda una partida (solo si el código del curso es correcto)
function save_(p) {
  const course = String(p.course || "");
  if (!COURSES[course] || !checkCode_(course, p.code)) return { ok: false, error: "code" };

  const alias   = clean_(p.alias, 20);
  const game    = clean_(p.game, 60);
  const score   = toInt_(p.score);
  const total   = toInt_(p.total);
  const stars   = Math.min(toInt_(p.stars), 3);
  const seconds = toInt_(p.seconds);
  const fails   = (Array.isArray(p.fails) ? p.fails : [])
                    .slice(0, 50).map(function (f) { return clean_(f, 120); })
                    .filter(String).join(" | ");
  const uid     = clean_(p.uid, 40);

  if (!alias || !game || total <= 0 || score > total) return { ok: false, error: "invalid" };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PROGRESS);
    // Evitar duplicados si el navegador reintenta el mismo envío
    if (uid) {
      const last = sh.getLastRow();
      if (last > 1) {
        const found = sh.getRange(2, HEADERS.length, last - 1, 1)
                        .createTextFinder(uid).matchEntireCell(true).findNext();
        if (found) return { ok: true, duplicate: true };
      }
    }
    sh.appendRow([new Date(), alias, course, game, score, total, stars, seconds, fails, uid]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

// Profesor: devuelve todos los datos (requiere contraseña)
function report_(p) {
  if (String(p.password || "") !== getConfig_("Contraseña del profesor")) {
    Utilities.sleep(1500); // frena a quien intente adivinar la contraseña
    return { ok: false, error: "password" };
  }
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PROGRESS);
  const last = sh.getLastRow();
  let rows = [];
  if (last > 1) {
    const first = Math.max(2, last - REPORT_MAX_ROWS + 1);
    rows = sh.getRange(first, 1, last - first + 1, HEADERS.length - 1).getValues()
      .map(function (r) {
        return {
          date: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
          alias: r[1], course: r[2], game: r[3],
          score: r[4], total: r[5], stars: r[6],
          seconds: r[7] || 0, fails: r[8] ? String(r[8]).split(" | ") : []
        };
      });
  }
  const codes = getCodes_();
  const courses = Object.keys(COURSES).map(function (id) {
    return { id: id, name: COURSES[id], code: codes[id] || "" };
  });
  return { ok: true, rows: rows, courses: courses };
}

// ================= Preparación automática =================

function setup_() {
  const cache = CacheService.getScriptCache();
  if (cache.get("setup_v2")) return;

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Progreso (si existe de la versión 1, se amplían las cabeceras)
  let sh = ss.getSheetByName(SHEET_PROGRESS);
  if (!sh) sh = ss.insertSheet(SHEET_PROGRESS);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight("bold");
  sh.setFrozenRows(1);

  // Cursos y códigos
  let sc = ss.getSheetByName(SHEET_COURSES);
  if (!sc) {
    sc = ss.insertSheet(SHEET_COURSES);
    sc.appendRow(["Curso (no cambiar)", "Nombre", "Código de acceso (puedes cambiarlo)"]);
    sc.getRange(1, 1, 1, 3).setFontWeight("bold");
    sc.setFrozenRows(1);
  }
  const existing = sc.getLastRow() > 1
    ? sc.getRange(2, 1, sc.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; })
    : [];
  Object.keys(COURSES).forEach(function (id) {
    if (existing.indexOf(id) < 0) sc.appendRow([id, COURSES[id], randomCode_()]);
  });

  // Configuración
  let cf = ss.getSheetByName(SHEET_CONFIG);
  if (!cf) {
    cf = ss.insertSheet(SHEET_CONFIG);
    cf.appendRow(["Ajuste", "Valor"]);
    cf.appendRow(["Contraseña del profesor", randomCode_() + "-" + randomCode_()]);
    cf.getRange(1, 1, 1, 2).setFontWeight("bold");
  }

  cache.put("setup_v2", "1", 600);
}

// ================= Utilidades =================

function getCodes_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("codes");
  if (hit) return JSON.parse(hit);
  const sc = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_COURSES);
  const codes = {};
  if (sc.getLastRow() > 1) {
    sc.getRange(2, 1, sc.getLastRow() - 1, 3).getValues().forEach(function (r) {
      codes[String(r[0]).trim()] = String(r[2]).trim();
    });
  }
  cache.put("codes", JSON.stringify(codes), 120); // si cambias un código, se aplica en 2 minutos
  return codes;
}

function checkCode_(course, code) {
  const expected = getCodes_()[course];
  return !!expected && String(code || "").trim().toUpperCase() === expected.toUpperCase();
}

function getConfig_(key) {
  const cf = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_CONFIG);
  const values = cf.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === key) return String(values[i][1]).trim();
  }
  return "";
}

function randomCode_() {
  const words = ["LION", "TIGER", "EAGLE", "SHARK", "PANDA", "ZEBRA", "KOALA", "OTTER", "WOLF", "HAWK", "BEAR", "FOX"];
  return words[Math.floor(Math.random() * words.length)] + (100 + Math.floor(Math.random() * 900));
}

// Limpia texto y evita que alguien meta fórmulas en tu hoja (=, +, -, @)
function clean_(value, maxLen) {
  let s = String(value == null ? "" : value).trim().slice(0, maxLen);
  s = s.replace(/[^\p{L}\p{N}_\-\s'’?¿!¡.,:()\/]/gu, "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function toInt_(v) {
  const n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : Math.min(n, 100000);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
