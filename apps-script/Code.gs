/**
 * ═══════════════════════════════════════════════════════════════
 *  Teacher Fran · Servidor (versión 3)
 * ═══════════════════════════════════════════════════════════════
 *  Se pega en el Apps Script de tu hoja de cálculo (Extensiones → Apps Script).
 *  NO forma parte de la web. Ver README.md.
 *
 *  La primera vez que alguien use la web se crean solas estas pestañas:
 *    Cursos         código de acceso, bienvenida y ranking de cada curso
 *    Alumnos        alias de cada curso + PIN (cifrado) que crea el alumno
 *    Progreso       una fila por partida
 *    Respuestas     textos de los alumnos (writing) + tu comentario
 *    Avisos         avisos y tareas de cada curso
 *    Actividades    mostrar / ocultar / programar actividades por curso
 *    Configuración  contraseña de la zona del profesor
 *    Verbos         apps de verbos irregulares: una fila por alumno y app
 *    Simulacros verbos  cada simulacro de las apps de verbos
 *
 *  Puedes editar todo desde la hoja o desde la Zona del profesor de la web.
 * ═══════════════════════════════════════════════════════════════
 */

const VERSION = 4;

const COURSES = {
  "1eso":  "1º ESO",
  "2eso":  "2º ESO",
  "3eso":  "3º ESO",
  "4eso":  "4º ESO",
  "1cfgb": "1º CFGB Electricidad",
  "2cfgb": "2º CFGB Electricidad"
};

const SHEETS = {
  courses:    { name: "Cursos",        headers: ["Curso (no cambiar)", "Nombre", "Código de acceso", "Mensaje de bienvenida", "Ranking (SÍ/NO)"] },
  students:   { name: "Alumnos",       headers: ["Curso", "Alias", "PIN (cifrado)", "Activo (SÍ/NO)", "Alta", "Último acceso"] },
  progress:   { name: "Progreso",      headers: ["Fecha", "Alias", "Curso", "Juego", "Aciertos", "Total", "Estrellas", "Segundos", "Fallos", "Id"] },
  answers:    { name: "Respuestas",    headers: ["Fecha", "Alias", "Curso", "Actividad", "Pregunta", "Respuesta", "Comentario del profesor", "Id"] },
  notices:    { name: "Avisos",        headers: ["Id", "Curso (o todos)", "Tipo (aviso/tarea)", "Título", "Texto", "Actividad vinculada", "Fecha límite", "Visible desde", "Activo (SÍ/NO)"] },
  activities: { name: "Actividades",   headers: ["Actividad (id)", "Curso (o todos)", "Visible (SÍ/NO)", "Visible desde"] },
  config:     { name: "Configuración", headers: ["Ajuste", "Valor"] },
  verbs:      { name: "Verbos",        headers: ["Curso", "Alias", "App", "Versión", "Examen", "Puntos", "Dominio %", "Dominados", "Ejercicios", "Progreso %", "Simulacros", "Mejor nota", "Última nota", "Difíciles", "Última conexión", "Datos (no tocar)"] },
  verbSims:   { name: "Simulacros verbos", headers: ["Fecha", "Alias", "Curso", "App", "Versión", "Examen", "Nota", "Aciertos", "Total", "Fallos"] }
};

const STUDENT_TOKEN_DAYS = 180;
const TEACHER_TOKEN_HOURS = 12;
const MAX_FAILS = 5;          // intentos de PIN antes de bloquear
const LOCK_MINUTES = 10;

// ═════════════════ Entradas ═════════════════

function doGet(e) { return handle_((e && e.parameter) || {}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) {}
  return handle_(p);
}

function handle_(p) {
  try {
    setup_();
    const a = String(p.action || "");
    const studentActions = { save: save_, me: me_, ranking: ranking_, answer: answer_, verbos: verbos_ };
    const teacherActions = {
      report: tReport_, setCourse: tSetCourse_, addStudents: tAddStudents_, resetPin: tResetPin_,
      setStudent: tSetStudent_, saveNotice: tSaveNotice_, deleteNotice: tDeleteNotice_,
      setActivity: tSetActivity_, comment: tComment_, archive: tArchive_, setPassword: tSetPassword_,
      verbosProfe: tVerbos_
    };

    if (a === "login") return json_(login_(p));
    if (a === "tlogin") return json_(tLogin_(p));

    if (studentActions[a]) {
      const who = verifyToken_(p.token, "s");
      if (!who) return json_({ ok: false, error: "session" });
      return json_(studentActions[a](p, who));
    }
    if (teacherActions[a]) {
      if (!verifyToken_(p.token, "t")) return json_({ ok: false, error: "session" });
      return json_(teacherActions[a](p));
    }
    return json_({ ok: true, version: VERSION });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "server" });
  }
}

// ═════════════════ Alumnado ═════════════════

// Entrar: curso + alias + PIN. La primera vez (sin PIN) también pide el código del curso.
function login_(p) {
  const course = String(p.course || "");
  if (!COURSES[course]) return { ok: false, error: "course" };
  const alias = clean_(p.alias, 20);
  const pin = String(p.pin || "").trim();

  const failKey = "fail_" + course + "_" + alias.toLowerCase();
  const cache = CacheService.getScriptCache();
  const fails = parseInt(cache.get(failKey) || "0", 10);
  if (fails >= MAX_FAILS) return { ok: false, error: "locked" };

  const st = table_("students");
  const row = st.rows.find(function (r) { return r.data[0] === course && String(r.data[1]).toLowerCase() === alias.toLowerCase(); });
  if (!row) { fail_(cache, failKey, fails); return { ok: false, error: "alias" }; }
  if (!isYes_(row.data[3])) return { ok: false, error: "inactive" };

  const realAlias = String(row.data[1]);
  let created = false;

  if (!row.data[2]) {
    // Primera vez: crear PIN (requiere código del curso)
    if (!p.code) return { ok: false, error: "needcode" };
    if (!checkCode_(course, p.code)) { fail_(cache, failKey, fails); return { ok: false, error: "code" }; }
    if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: "pinformat" };
    st.sheet.getRange(row.index, 3).setValue(hashPin_(course, realAlias, pin));
    created = true;
  } else if (hashPin_(course, realAlias, pin) !== String(row.data[2])) {
    fail_(cache, failKey, fails);
    return { ok: false, error: "pin", left: MAX_FAILS - fails - 1 };
  }

  cache.remove(failKey);
  st.sheet.getRange(row.index, 6).setValue(new Date());
  return { ok: true, created: created, alias: realAlias, course: course, token: makeToken_("s", course, realAlias, STUDENT_TOKEN_DAYS * 24) };
}

// Guardar una partida
function save_(p, who) {
  const game = clean_(p.game, 60);
  const score = toInt_(p.score), total = toInt_(p.total);
  if (!game || total <= 0 || score > total) return { ok: false, error: "invalid" };
  const fails = (Array.isArray(p.fails) ? p.fails : []).slice(0, 50)
    .map(function (f) { return clean_(f, 140); }).filter(String).join(" | ");
  const uid = clean_(p.uid, 40);

  return withLock_(function () {
    const sh = sheet_("progress");
    if (uid && existsId_(sh, 10, uid)) return { ok: true, duplicate: true };
    sh.appendRow([new Date(), who.alias, who.course, game, score, total,
      Math.min(toInt_(p.stars), 3), toInt_(p.seconds), fails, uid]);
    return { ok: true };
  });
}

// Guardar una respuesta abierta (writing)
function answer_(p, who) {
  const activity = clean_(p.activity, 60);
  const question = clean_(p.question, 300);
  const text = cleanLong_(p.text, 5000);
  const uid = clean_(p.uid, 40);
  if (!activity || !text) return { ok: false, error: "invalid" };

  return withLock_(function () {
    const sh = sheet_("answers");
    if (uid && existsId_(sh, 8, uid)) return { ok: true, duplicate: true };
    sh.appendRow([new Date(), who.alias, who.course, activity, question, text, "", uid || Utilities.getUuid()]);
    return { ok: true };
  });
}

// Todo lo que necesita el aula del alumno
function me_(p, who) {
  const course = who.course;
  const aliasLc = who.alias.toLowerCase();

  // Progreso propio
  const plays = table_("progress").rows
    .filter(function (r) { return r.data[2] === course && String(r.data[1]).toLowerCase() === aliasLc; })
    .map(function (r) {
      return { date: iso_(r.data[0]), game: r.data[3], score: r.data[4], total: r.data[5], stars: r.data[6], seconds: r.data[7] };
    });

  // Respuestas propias (con comentario del profe)
  const answers = table_("answers").rows
    .filter(function (r) { return r.data[2] === course && String(r.data[1]).toLowerCase() === aliasLc; })
    .map(function (r) {
      return { date: iso_(r.data[0]), activity: r.data[3], question: r.data[4], text: r.data[5], comment: r.data[6] };
    });

  const courseRow = courseInfo_(course);
  return {
    ok: true,
    alias: who.alias,
    course: course,
    welcome: courseRow.welcome,
    ranking: courseRow.ranking,
    notices: noticesFor_(course),
    activities: activitiesFor_(course),
    plays: plays,
    answers: answers
  };
}

// Ranking de la clase (si está activado para el curso)
function ranking_(p, who) {
  if (!courseInfo_(who.course).ranking) return { ok: false, error: "disabled" };
  const best = {}; // alias -> game -> stars
  table_("progress").rows.forEach(function (r) {
    if (r.data[2] !== who.course) return;
    const a = String(r.data[1]);
    best[a] = best[a] || {};
    best[a][r.data[3]] = Math.max(best[a][r.data[3]] || 0, Number(r.data[6]) || 0);
  });
  const list = Object.keys(best).map(function (a) {
    const g = best[a];
    return { alias: a, stars: Object.keys(g).reduce(function (s, k) { return s + g[k]; }, 0), games: Object.keys(g).length };
  }).sort(function (x, y) { return y.stars - x.stars || y.games - x.games; }).slice(0, 50);
  return { ok: true, list: list };
}

// ═════════════════ Apps de verbos irregulares ═════════════════
// Las apps (creaciones/verbos-irregulares-<curso>) usan la sesión de la web:
// el alumno no vuelve a entrar. Cada alumno tiene una fila por app en «Verbos».

function verbApp_(p) {
  const app = String(p.app || "");
  return /^verbos-irregulares-[a-z0-9]{2,8}$/.test(app) ? app : "";
}

function verbRow_(t, course, alias, app) {
  const lc = String(alias).toLowerCase();
  return t.rows.find(function (r) { return r.data[0] === course && String(r.data[1]).toLowerCase() === lc && r.data[2] === app; });
}

function verbEntry_(r) {
  const ultima = r.data[14] instanceof Date ? r.data[14].getTime() : 0;
  const mejor = r.data[11] === "" ? null : Number(r.data[11]);
  return {
    clave: String(r.data[1]), nombre: String(r.data[1]), grupo: COURSES[r.data[0]] || String(r.data[0]),
    version: Number(r.data[3]) || 0, puntos: Number(r.data[5]) || 0, dominio: Number(r.data[6]) || 0,
    ejercicios: Number(r.data[8]) || 0, progreso: Number(r.data[9]) || 0, mejorNota: mejor, ultima: ultima, bloqueado: false
  };
}

function verbRanking_(t, course, app, version, skipAlias) {
  const skip = String(skipAlias || "").toLowerCase();
  return t.rows.filter(function (r) {
    return r.data[0] === course && r.data[2] === app && Number(r.data[3]) === version &&
      String(r.data[1]).toLowerCase() !== skip && Number(r.data[8]) > 0;
  }).map(function (r) {
    const e = verbEntry_(r);
    return { n: e.nombre, g: e.grupo, pts: e.puntos, dom: e.dominio, ej: e.ejercicios, pro: e.progreso };
  });
}

function line_(v, max) { return cleanLong_(String(v == null ? "" : v).replace(/\s+/g, " "), max); }

function num_(v, max) {
  const n = Number(v);
  return isFinite(n) ? Math.max(-max, Math.min(n, max)) : 0;
}

function verbos_(p, who) {
  const app = verbApp_(p);
  if (!app) return { ok: false, error: "invalid" };
  const op = String(p.op || "");
  const ranking = courseInfo_(who.course).ranking;

  if (op === "config") return { ok: true, config: { ranking: ranking } };

  if (op === "cargar") {
    const r = verbRow_(table_("verbs"), who.course, who.alias, app);
    return { ok: true, encontrado: !!r, pinOk: true, nombre: who.alias, version: r ? Number(r.data[3]) : 0, progreso: r ? String(r.data[15] || "") : "", ranking: ranking };
  }

  if (op === "guardar") {
    let datos = "";
    try { datos = JSON.stringify(JSON.parse(String(p.progreso || ""))); } catch (e) { return { ok: false, error: "invalid" }; }
    if (datos.length > 49000) return { ok: false, error: "toolarge" };
    const res = p.resumen || {};
    const nota = function (v) { return v === null || v === undefined || v === "" ? "" : num_(v, 10); };
    const row = [who.course, who.alias, app, toInt_(p.version), line_(p.examen, 120),
      toInt_(res.puntos), num_(res.dominio, 100), toInt_(res.dominados), toInt_(res.ejercicios), num_(res.progreso, 100),
      toInt_(res.simulacros), nota(res.mejorNota), nota(res.ultimaNota), clean_(res.dificiles, 200), new Date(), datos];
    return withLock_(function () {
      const t = table_("verbs");
      const r = verbRow_(t, who.course, who.alias, app);
      if (r) t.sheet.getRange(r.index, 1, 1, row.length).setValues([row]);
      else t.sheet.appendRow(row);
      return { ok: true };
    });
  }

  if (op === "simulacro") {
    const fallos = clean_(p.fallos, 1500);
    return withLock_(function () {
      sheet_("verbSims").appendRow([new Date(), who.alias, who.course, app, toInt_(p.version), line_(p.examen, 120),
        num_(p.nota, 10), toInt_(p.aciertos), toInt_(p.total), fallos]);
      return { ok: true };
    });
  }

  if (op === "ranking") {
    if (!ranking) return { ok: false, error: "disabled" };
    return { ok: true, lista: verbRanking_(table_("verbs"), who.course, app, toInt_(p.version), who.alias) };
  }

  return { ok: false, error: "desconocida" };
}

// Profesor: lista y ranking de una app de verbos
function tVerbos_(p) {
  const app = verbApp_(p);
  if (!app) return { ok: false, error: "invalid" };
  const course = app.replace("verbos-irregulares-", "");
  const op = String(p.op || "");
  const t = table_("verbs");
  if (op === "lista") {
    const alumnos = t.rows.filter(function (r) { return r.data[0] === course && r.data[2] === app; }).map(verbEntry_);
    return { ok: true, alumnos: alumnos, config: { ranking: courseInfo_(course).ranking } };
  }
  if (op === "ranking") return { ok: true, lista: verbRanking_(t, course, app, toInt_(p.version), "") };
  if (op === "salir") return { ok: true };
  return { ok: false, error: "desconocida" };
}

// ═════════════════ Profesor ═════════════════

function tLogin_(p) {
  if (String(p.password || "") !== getConfig_("Contraseña del profesor")) {
    Utilities.sleep(1500);
    return { ok: false, error: "password" };
  }
  return { ok: true, token: makeToken_("t", "", "teacher", TEACHER_TOKEN_HOURS) };
}

function tReport_() {
  const progress = table_("progress").rows.map(function (r) {
    return {
      date: iso_(r.data[0]), alias: r.data[1], course: r.data[2], game: r.data[3],
      score: r.data[4], total: r.data[5], stars: r.data[6], seconds: r.data[7] || 0,
      fails: r.data[8] ? String(r.data[8]).split(" | ") : []
    };
  });
  const students = table_("students").rows.map(function (r) {
    return { course: r.data[0], alias: r.data[1], hasPin: !!r.data[2], active: isYes_(r.data[3]), created: iso_(r.data[4]), last: iso_(r.data[5]) };
  });
  const answers = table_("answers").rows.map(function (r) {
    return { date: iso_(r.data[0]), alias: r.data[1], course: r.data[2], activity: r.data[3], question: r.data[4], text: r.data[5], comment: r.data[6], id: r.data[7] };
  });
  const notices = table_("notices").rows.map(noticeObj_);
  const activities = table_("activities").rows.map(function (r) {
    return { game: r.data[0], course: r.data[1], visible: isYes_(r.data[2]), from: dateStr_(r.data[3]) };
  });
  const courses = Object.keys(COURSES).map(function (id) {
    const c = courseInfo_(id);
    return { id: id, name: c.name, code: c.code, welcome: c.welcome, ranking: c.ranking };
  });
  return { ok: true, rows: progress, students: students, answers: answers, notices: notices, activities: activities, courses: courses, version: VERSION };
}

function tSetCourse_(p) {
  const st = table_("courses");
  const row = st.rows.find(function (r) { return r.data[0] === p.id; });
  if (!row) return { ok: false, error: "course" };
  if (p.code !== undefined) {
    const code = clean_(p.code, 20).toUpperCase();
    if (code.length < 4) return { ok: false, error: "code" };
    st.sheet.getRange(row.index, 3).setValue(code);
  }
  if (p.welcome !== undefined) st.sheet.getRange(row.index, 4).setValue(cleanLong_(p.welcome, 500));
  if (p.ranking !== undefined) st.sheet.getRange(row.index, 5).setValue(p.ranking ? "SÍ" : "NO");
  CacheService.getScriptCache().remove("courses");
  return { ok: true };
}

function tAddStudents_(p) {
  const course = String(p.course || "");
  if (!COURSES[course]) return { ok: false, error: "course" };
  const list = (Array.isArray(p.aliases) ? p.aliases : []).map(function (a) { return clean_(a, 20); }).filter(String);
  return withLock_(function () {
    const st = table_("students");
    const existing = {};
    st.rows.forEach(function (r) { if (r.data[0] === course) existing[String(r.data[1]).toLowerCase()] = true; });
    const added = [], skipped = [];
    list.forEach(function (a) {
      if (existing[a.toLowerCase()]) { skipped.push(a); return; }
      existing[a.toLowerCase()] = true;
      st.sheet.appendRow([course, a, "", "SÍ", new Date(), ""]);
      added.push(a);
    });
    return { ok: true, added: added, skipped: skipped };
  });
}

function tResetPin_(p) {
  const row = findStudent_(p.course, p.alias);
  if (!row) return { ok: false, error: "alias" };
  row.sheet.getRange(row.index, 3).setValue("");
  CacheService.getScriptCache().remove("fail_" + p.course + "_" + String(p.alias).toLowerCase());
  return { ok: true };
}

function tSetStudent_(p) {
  const row = findStudent_(p.course, p.alias);
  if (!row) return { ok: false, error: "alias" };
  if (p.active !== undefined) row.sheet.getRange(row.index, 4).setValue(p.active ? "SÍ" : "NO");
  return { ok: true };
}

function tSaveNotice_(p) {
  const course = p.course === "todos" || COURSES[p.course] ? p.course : "";
  if (!course || !clean_(p.title, 120)) return { ok: false, error: "invalid" };
  const values = [
    p.id || Utilities.getUuid().slice(0, 8), course, p.type === "tarea" ? "tarea" : "aviso",
    clean_(p.title, 120), cleanLong_(p.text, 2000), clean_(p.activity, 60),
    p.due ? new Date(p.due) : "", p.from ? new Date(p.from) : "", p.active === false ? "NO" : "SÍ"
  ];
  return withLock_(function () {
    const nt = table_("notices");
    const row = p.id && nt.rows.find(function (r) { return String(r.data[0]) === String(p.id); });
    if (row) nt.sheet.getRange(row.index, 1, 1, values.length).setValues([values]);
    else nt.sheet.appendRow(values);
    return { ok: true, id: values[0] };
  });
}

function tDeleteNotice_(p) {
  const nt = table_("notices");
  const row = nt.rows.find(function (r) { return String(r.data[0]) === String(p.id); });
  if (row) nt.sheet.deleteRow(row.index);
  return { ok: true };
}

function tSetActivity_(p) {
  const game = clean_(p.game, 60);
  const course = p.course === "todos" || COURSES[p.course] ? p.course : "todos";
  if (!game) return { ok: false, error: "invalid" };
  return withLock_(function () {
    const at = table_("activities");
    const row = at.rows.find(function (r) { return r.data[0] === game && r.data[1] === course; });
    const values = [game, course, p.visible === false ? "NO" : "SÍ", p.from ? new Date(p.from) : ""];
    if (row) at.sheet.getRange(row.index, 1, 1, 4).setValues([values]);
    else at.sheet.appendRow(values);
    return { ok: true };
  });
}

function tComment_(p) {
  const at = table_("answers");
  const row = at.rows.find(function (r) { return String(r.data[7]) === String(p.id); });
  if (!row) return { ok: false, error: "notfound" };
  at.sheet.getRange(row.index, 7).setValue(cleanLong_(p.comment, 2000));
  return { ok: true };
}

function tSetPassword_(p) {
  const pw = String(p.password || "").trim();
  if (pw.length < 8) return { ok: false, error: "short" };
  const cf = table_("config");
  const row = cf.rows.find(function (r) { return r.data[0] === "Contraseña del profesor"; });
  cf.sheet.getRange(row.index, 2).setValue(pw);
  return { ok: true };
}

// Cierre de curso: copia Progreso y Respuestas a una hoja nueva en tu Drive y las vacía.
// Si p.resetStudents = true, también borra los alumnos (para empezar el curso siguiente).
function tArchive_(p) {
  return withLock_(function () {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const name = "Archivo Teacher Fran " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    const archive = SpreadsheetApp.create(name);
    ["progress", "answers", "students", "verbs", "verbSims"].forEach(function (k) {
      const src = sheet_(k);
      src.copyTo(archive).setName(SHEETS[k].name);
    });
    const first = archive.getSheets()[0];
    if (first.getName() === "Sheet1" || first.getName() === "Hoja 1") archive.deleteSheet(first);

    const clear = ["progress", "answers", "verbs", "verbSims"].concat(p.resetStudents ? ["students"] : []);
    clear.forEach(function (k) {
      const sh = sheet_(k);
      if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
    });
    return { ok: true, url: archive.getUrl(), name: name };
  });
}

// ═════════════════ Preparación automática ═════════════════

function setup_() {
  const cache = CacheService.getScriptCache();
  if (cache.get("setup_v" + VERSION)) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(SHEETS).forEach(function (k) {
    const def = SHEETS[k];
    let sh = ss.getSheetByName(def.name);
    if (!sh) sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight("bold").setBackground("#fff1d6");
    sh.setFrozenRows(1);
  });

  // Cursos
  const cs = ss.getSheetByName(SHEETS.courses.name);
  const have = cs.getLastRow() > 1 ? cs.getRange(2, 1, cs.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; }) : [];
  Object.keys(COURSES).forEach(function (id) {
    if (have.indexOf(id) < 0) cs.appendRow([id, COURSES[id], randomCode_(), "Welcome to " + COURSES[id] + "! 👋", "SÍ"]);
  });
  // Rellenar columnas nuevas en cursos de la v2
  if (cs.getLastRow() > 1) {
    const rng = cs.getRange(2, 4, cs.getLastRow() - 1, 2);
    const vals = rng.getValues().map(function (r, i) {
      return [r[0] || "Welcome! 👋", r[1] || "SÍ"];
    });
    rng.setValues(vals);
  }

  // Configuración
  const cf = ss.getSheetByName(SHEETS.config.name);
  const keys = cf.getLastRow() > 1 ? cf.getRange(2, 1, cf.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; }) : [];
  if (keys.indexOf("Contraseña del profesor") < 0) cf.appendRow(["Contraseña del profesor", randomCode_() + "-" + randomCode_()]);

  // Secreto para firmar sesiones (no se ve en la hoja)
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("SECRET")) props.setProperty("SECRET", Utilities.getUuid() + Utilities.getUuid());

  cache.put("setup_v" + VERSION, "1", 600);
}

// ═════════════════ Datos ═════════════════

function sheet_(k) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS[k].name); }

// Devuelve { sheet, rows: [{ index (fila real), data: [...] }] }
function table_(k) {
  const sh = sheet_(k);
  const n = SHEETS[k].headers.length;
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, n).getValues().map(function (d, i) { return { index: i + 2, data: d }; }) : [];
  return { sheet: sh, rows: rows.filter(function (r) { return String(r.data[0]) !== ""; }) };
}

function findStudent_(course, alias) {
  const st = table_("students");
  const row = st.rows.find(function (r) { return r.data[0] === course && String(r.data[1]).toLowerCase() === String(alias || "").toLowerCase(); });
  return row ? { sheet: st.sheet, index: row.index, data: row.data } : null;
}

function courseInfo_(id) {
  const cache = CacheService.getScriptCache();
  let all = cache.get("courses");
  if (all) all = JSON.parse(all);
  else {
    all = {};
    table_("courses").rows.forEach(function (r) {
      all[String(r.data[0]).trim()] = { name: String(r.data[1]), code: String(r.data[2]).trim(), welcome: String(r.data[3] || ""), ranking: isYes_(r.data[4]) };
    });
    cache.put("courses", JSON.stringify(all), 120);
  }
  return all[id] || { name: COURSES[id] || id, code: "", welcome: "", ranking: false };
}

function checkCode_(course, code) {
  const expected = courseInfo_(course).code;
  return !!expected && String(code || "").trim().toUpperCase() === expected.toUpperCase();
}

function noticeObj_(r) {
  return {
    id: String(r.data[0]), course: r.data[1], type: r.data[2], title: r.data[3], text: r.data[4],
    activity: r.data[5], due: dateStr_(r.data[6]), from: dateStr_(r.data[7]), active: isYes_(r.data[8])
  };
}

function noticesFor_(course) {
  const today = new Date();
  return table_("notices").rows.map(noticeObj_).filter(function (n) {
    return n.active && (n.course === course || n.course === "todos") && (!n.from || new Date(n.from) <= today);
  });
}

function activitiesFor_(course) {
  const map = {};
  const today = new Date();
  table_("activities").rows.forEach(function (r) {
    if (r.data[1] !== course && r.data[1] !== "todos") return;
    const from = r.data[3] ? new Date(r.data[3]) : null;
    const visible = isYes_(r.data[2]) && (!from || from <= today);
    // Lo específico del curso manda sobre "todos"
    if (r.data[1] === course || map[r.data[0]] === undefined) map[r.data[0]] = visible;
  });
  return map; // { gameId: true/false } ; si no aparece, es visible
}

function getConfig_(key) {
  const row = table_("config").rows.find(function (r) { return String(r.data[0]).trim() === key; });
  return row ? String(row.data[1]).trim() : "";
}

function existsId_(sh, col, id) {
  const last = sh.getLastRow();
  if (last < 2) return false;
  return !!sh.getRange(2, col, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// ═════════════════ Seguridad ═════════════════

function secret_() { return PropertiesService.getScriptProperties().getProperty("SECRET"); }

function hashPin_(course, alias, pin) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, secret_() + "|" + course + "|" + String(alias).toLowerCase() + "|" + pin);
  return bytes.map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, "0"); }).join("");
}

function makeToken_(role, course, alias, hours) {
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({ r: role, c: course, a: alias, e: Date.now() + hours * 3600000 }));
  return payload + "." + sign_(payload);
}

function verifyToken_(token, role) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2 || sign_(parts[0]) !== parts[1]) return null;
  let d;
  try { d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString()); } catch (e) { return null; }
  if (d.r !== role || d.e < Date.now()) return null;
  if (role === "s") {
    const st = findStudent_(d.c, d.a);
    if (!st || !isYes_(st.data[3]) || !st.data[2]) return null; // desactivado o PIN reseteado
  }
  return { course: d.c, alias: d.a };
}

function sign_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())).replace(/=+$/, "");
}

function fail_(cache, key, fails) { cache.put(key, String(fails + 1), LOCK_MINUTES * 60); }

// ═════════════════ Utilidades ═════════════════

function randomCode_() {
  const words = ["LION", "TIGER", "EAGLE", "SHARK", "PANDA", "ZEBRA", "KOALA", "OTTER", "WOLF", "HAWK", "BEAR", "FOX"];
  return words[Math.floor(Math.random() * words.length)] + (100 + Math.floor(Math.random() * 900));
}

function isYes_(v) { return /^(s[ií]|yes|true|1)$/i.test(String(v).trim()) || v === true; }

function iso_(v) { return v instanceof Date ? v.toISOString() : String(v || ""); }

function dateStr_(v) {
  if (!v) return "";
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d) ? "" : Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

// Texto corto: sin fórmulas ni caracteres raros
function clean_(value, maxLen) {
  let s = String(value == null ? "" : value).trim().slice(0, maxLen);
  s = s.replace(/[^\p{L}\p{N}_\-\s'’"?¿!¡.,:;()\/&+#%]/gu, "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// Texto largo (writings): conserva saltos de línea, evita fórmulas
function cleanLong_(value, maxLen) {
  let s = String(value == null ? "" : value).replace(/\r/g, "").slice(0, maxLen).trim();
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function toInt_(v) {
  const n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : Math.min(n, 100000);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
