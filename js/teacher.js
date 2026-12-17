// ==============================================
//  ZONA DEL PROFESOR
// ==============================================
// Lee y gestiona la hoja a través de Apps Script con un "pase" de profesor
// (12 horas) que se obtiene con la contraseña de la pestaña Configuración.
(function () {
  const $ = (id) => document.getElementById(id);
  let DATA = null;
  let tab = "students";
  let manageCourse = "1eso";
  const sortState = {};
  const COURSE_IDS = Object.keys(COURSES).filter((c) => c !== "todos");

  // ---------- utilidades ----------
  const gameName = (id) => {
    const g = GAMES.find((x) => x.id === id);
    if (g) return g.title;
    const m = String(id).match(/^vocab-([^-]+)-(.+)-(\w+)$/);
    return m ? `Vocabulario: ${m[2]} (${m[3]})` : id;
  };
  const courseName = (id) => COURSES[id]?.name || id;
  const pct = (s, t) => (t ? Math.round((s / t) * 100) : 0);
  const pctBadge = (p) => `<span class="pct ${p >= 80 ? "hi" : p >= 50 ? "mid" : "lo"}">${p}%</span>`;
  const fmtDate = (iso) => {
    const d = new Date(iso);
    return !iso || isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  };
  const fmtTime = (sec) => {
    sec = Math.round(sec || 0);
    if (sec < 60) return `${sec} s`;
    const m = Math.floor(sec / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  };
  const courseOptions = (sel, withTodos) =>
    (withTodos ? [["todos", "Todos los cursos"]] : []).concat(COURSE_IDS.map((c) => [c, COURSES[c].name]))
      .map(([v, l]) => `<option value="${v}"${v === sel ? " selected" : ""}>${esc(l)}</option>`).join("");

  async function call(action, payload = {}) {
    const res = await Api.call({ action, token: Teacher.get(), ...payload }, 40000);
    if (res && res.error === "session") { Teacher.clear(); location.reload(); throw new Error("session"); }
    if (!res || !res.ok) throw new Error((res && res.error) || "server");
    return res;
  }

  async function reload() {
    DATA = await call("report");
    render();
  }

  // ---------- acceso ----------
  async function enter(password) {
    const btn = $("login-btn"), msg = $("login-msg");
    btn.disabled = true; btn.textContent = "Entrando…"; msg.textContent = "";
    try {
      const res = await Api.call({ action: "tlogin", password }, 30000);
      if (!res || !res.ok) throw new Error((res && res.error) || "server");
      Teacher.set(res.token);
      location.reload();
    } catch (e) {
      msg.textContent = e.message === "password" ? "❌ Contraseña incorrecta." : "⚠ No se pudo conectar con la hoja. ¿Has actualizado el Apps Script a la versión 3?";
      msg.className = "form-msg bad";
      btn.disabled = false; btn.textContent = "Entrar";
    }
  }

  $("login-form").addEventListener("submit", (e) => { e.preventDefault(); enter($("pw").value); });
  $("logout-btn").addEventListener("click", () => { Teacher.clear(); location.reload(); });
  $("refresh-btn").addEventListener("click", async () => {
    $("refresh-btn").textContent = "↻ Cargando…";
    try { await reload(); toast("Datos actualizados", "ok"); } catch (e) { toast("No se pudo actualizar", "bad"); }
    $("refresh-btn").textContent = "↻ Actualizar";
  });
  $("print-btn").addEventListener("click", () => window.print());
  $("csv-btn").addEventListener("click", exportCSV);
  ["f-course", "f-period", "f-search"].forEach((id) => $(id).addEventListener("input", render));
  $("tabs").addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (!b) return;
    tab = b.dataset.tab;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === b));
    $("detail").hidden = true;
    render();
  });

  // ---------- filtros ----------
  function inFilter(r) {
    const course = $("f-course").value;
    const days = parseInt($("f-period").value, 10);
    const q = $("f-search").value.trim().toLowerCase();
    const since = days ? Date.now() - days * 86400000 : 0;
    return (!course || r.course === course) &&
      (!since || new Date(r.date).getTime() >= since) &&
      (!q || String(r.alias).toLowerCase().includes(q) || gameName(r.game || r.activity).toLowerCase().includes(q));
  }
  const filtered = () => DATA.rows.filter(inFilter);

  // ---------- tabla ordenable ----------
  function table(id, cols, rows) {
    const def = cols.find((c) => c.defaultSort);
    const st = sortState[id] || (sortState[id] = { key: def ? def.key : cols[0].key, dir: def && def.dir ? def.dir : 1 });
    const col = cols.find((c) => c.key === st.key) || cols[0];
    const val = col.sort || ((r) => r[col.key]);
    rows = rows.slice().sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), "es")) * st.dir;
    });
    const head = cols.map((c) => `<th class="${c.num ? "num" : ""}" data-t="${id}" data-k="${c.key}">${c.label}${c.key === st.key ? (st.dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("");
    const body = rows.map((r) => `<tr>${cols.map((c) => `<td class="${c.num ? "num" : ""}">${c.render ? c.render(r) : esc(r[c.key])}</td>`).join("")}</tr>`).join("");
    return `<div class="table-wrap"><table class="data"><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${cols.length}" class="muted">Sin datos todavía.</td></tr>`}</tbody></table></div>`;
  }

  document.addEventListener("click", (e) => {
    const th = e.target.closest("th[data-t]");
    if (th) {
      const st = sortState[th.dataset.t];
      if (st.key === th.dataset.k) st.dir *= -1; else { st.key = th.dataset.k; st.dir = 1; }
      render();
      return;
    }
    const a = e.target.closest("[data-student]");
    if (a) showStudent(a.dataset.student, a.dataset.course);
    const g = e.target.closest("[data-game]");
    if (g && !g.matches("script")) showGame(g.dataset.game);
  });

  // ---------- agregados ----------
  function byStudent(rows) {
    const map = {};
    rows.forEach((r) => {
      const k = String(r.alias).toLowerCase() + "|" + r.course;
      const s = map[k] || (map[k] = { alias: r.alias, course: r.course, plays: 0, games: {}, sec: 0, sumPct: 0, last: "" });
      s.plays++;
      s.sec += Number(r.seconds) || 0;
      s.sumPct += pct(r.score, r.total);
      if (r.date > s.last) s.last = r.date;
      s.games[r.game] = Math.max(s.games[r.game] || 0, Number(r.stars) || 0);
    });
    return Object.values(map).map((s) => ({ ...s, nGames: Object.keys(s.games).length, stars: Object.values(s.games).reduce((a, b) => a + b, 0), avg: Math.round(s.sumPct / s.plays) }));
  }

  function byGame(rows) {
    const map = {};
    rows.forEach((r) => {
      const g = map[r.game] || (map[r.game] = { game: r.game, plays: 0, students: new Set(), sumPct: 0, sec: 0, courses: new Set() });
      g.plays++; g.students.add(String(r.alias).toLowerCase() + "|" + r.course); g.courses.add(r.course);
      g.sumPct += pct(r.score, r.total); g.sec += Number(r.seconds) || 0;
    });
    return Object.values(map).map((g) => ({ ...g, nStudents: g.students.size, avg: Math.round(g.sumPct / g.plays), avgSec: g.sec / g.plays, courseList: [...g.courses].map(courseName).join(", ") }));
  }

  function topFails(rows, limit = 10) {
    const count = {};
    rows.forEach((r) => (r.fails || []).forEach((f) => {
      const q = String(f).split(" → ")[0].trim();
      if (q) count[q] = (count[q] || 0) + 1;
    }));
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, limit);
  }

  // ═════════════ VISTAS ═════════════
  function render() {
    if (!DATA) return;
    const rows = filtered();
    const students = byStudent(rows);
    const totalSec = rows.reduce((a, r) => a + (Number(r.seconds) || 0), 0);
    const avg = rows.length ? Math.round(rows.reduce((a, r) => a + pct(r.score, r.total), 0) / rows.length) : 0;
    const pendingAns = DATA.answers.filter((a) => !a.comment).length;
    $("ans-badge").textContent = pendingAns || "";

    $("stats").innerHTML = [
      [students.length, "alumnos activos"], [rows.length, "partidas"],
      [avg + "%", "aciertos de media"], [fmtTime(totalSec), "tiempo jugado"],
      [pendingAns, "writings sin comentar"]
    ].map(([n, l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("");

    const v = $("view");
    const views = { students: vStudents, games: vGames, recent: vRecent, answers: vAnswers, manage: vManage, notices: vNotices, activities: vActivities, courses: vCourses, tools: vTools };
    (views[tab] || vStudents)(v, rows, students);
  }

  function vStudents(v, rows, students) {
    v.innerHTML = `<h2>📊 Resumen por alumno</h2><p class="hint">Pulsa un alias para ver su detalle. Pulsa una columna para ordenar.</p>` +
      table("students", [
        { key: "alias", label: "Alias", render: (s) => `<span class="clickable" data-student="${esc(s.alias)}" data-course="${esc(s.course)}">${esc(s.alias)}</span>` },
        { key: "course", label: "Curso", render: (s) => esc(courseName(s.course)) },
        { key: "plays", label: "Partidas", num: true },
        { key: "nGames", label: "Actividades", num: true },
        { key: "stars", label: "⭐", num: true },
        { key: "avg", label: "Media", num: true, render: (s) => pctBadge(s.avg) },
        { key: "sec", label: "Tiempo", num: true, render: (s) => fmtTime(s.sec) },
        { key: "last", label: "Última vez", render: (s) => fmtDate(s.last), defaultSort: true, dir: -1 }
      ], students);
    const course = $("f-course").value;
    const active = new Set(students.map((s) => String(s.alias).toLowerCase() + "|" + s.course));
    const idle = DATA.students.filter((s) => s.active && (!course || s.course === course) && !active.has(s.alias.toLowerCase() + "|" + s.course));
    if (idle.length) v.innerHTML += `<h3>😴 Sin actividad en este periodo (${idle.length})</h3><p class="idle-list">${idle.map((s) => `<span class="chip-word static">${esc(s.alias)} <small>${esc(COURSES[s.course]?.short || "")}</small></span>`).join("")}</p>`;
  }

  function vGames(v, rows) {
    v.innerHTML = `<h2>🎮 Juegos</h2><p class="hint">Pulsa un juego para ver las preguntas más falladas.</p>` +
      table("games", [
        { key: "game", label: "Juego", render: (g) => `<span class="clickable" data-game="${esc(g.game)}">${esc(gameName(g.game))}</span>`, sort: (g) => gameName(g.game) },
        { key: "courseList", label: "Cursos" },
        { key: "plays", label: "Partidas", num: true, defaultSort: true, dir: -1 },
        { key: "nStudents", label: "Alumnos", num: true },
        { key: "avg", label: "Media", num: true, render: (g) => pctBadge(g.avg) },
        { key: "avgSec", label: "Tiempo medio", num: true, render: (g) => fmtTime(g.avgSec) }
      ], byGame(rows));
  }

  function vRecent(v, rows) {
    const recent = rows.slice().sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 200);
    v.innerHTML = `<h2>🕒 Actividad reciente</h2><p class="hint">Últimas 200 partidas.</p>` +
      table("recent", [
        { key: "date", label: "Fecha", render: (r) => fmtDate(r.date), defaultSort: true, dir: -1 },
        { key: "alias", label: "Alias", render: (r) => `<span class="clickable" data-student="${esc(r.alias)}" data-course="${esc(r.course)}">${esc(r.alias)}</span>` },
        { key: "course", label: "Curso", render: (r) => esc(courseName(r.course)) },
        { key: "game", label: "Actividad", render: (r) => esc(gameName(r.game)) },
        { key: "score", label: "Nota", num: true, render: (r) => `${r.score}/${r.total} ${pctBadge(pct(r.score, r.total))}`, sort: (r) => pct(r.score, r.total) },
        { key: "seconds", label: "Tiempo", num: true, render: (r) => fmtTime(r.seconds) }
      ], recent);
  }

  // ---------- ✍️ Respuestas ----------
  let ansFilter = "pending";
  function vAnswers(v) {
    const list = DATA.answers.filter(inFilter).filter((a) => ansFilter === "all" || (ansFilter === "pending" ? !a.comment : !!a.comment))
      .sort((a, b) => (b.date > a.date ? 1 : -1));
    v.innerHTML = `<h2>✍️ Respuestas abiertas (writings)</h2>
      <div class="seg">${[["pending", "Sin comentar"], ["done", "Comentadas"], ["all", "Todas"]].map(([k, l]) => `<button class="seg-btn${ansFilter === k ? " active" : ""}" data-af="${k}">${l}</button>`).join("")}</div>
      ${list.map((a) => `
        <div class="answer-admin">
          <p class="muted small">${fmtDate(a.date)} · <strong>${esc(a.alias)}</strong> · ${esc(courseName(a.course))} · ${esc(gameName(a.activity))}</p>
          ${a.question ? `<p><strong>${esc(a.question)}</strong></p>` : ""}
          <p class="answer-text">${esc(a.text).replace(/\n/g, "<br>")}</p>
          <p class="muted small">${(String(a.text).match(/\S+/g) || []).length} palabras</p>
          <div class="comment-row no-print">
            <textarea rows="2" data-cid="${esc(a.id)}" placeholder="Tu comentario para el alumno (lo verá en «Mi progreso»)…">${esc(a.comment || "")}</textarea>
            <button class="btn btn-small" data-save-comment="${esc(a.id)}">Guardar</button>
          </div>
        </div>`).join("") || `<p class="muted">No hay respuestas en esta vista.</p>`}`;
    v.querySelectorAll("[data-af]").forEach((b) => (b.onclick = () => { ansFilter = b.dataset.af; render(); }));
    v.querySelectorAll("[data-save-comment]").forEach((b) => (b.onclick = async () => {
      const id = b.dataset.saveComment;
      const text = v.querySelector(`textarea[data-cid="${CSS.escape(id)}"]`).value;
      b.disabled = true; b.textContent = "…";
      try {
        await call("comment", { id, comment: text });
        DATA.answers.find((a) => String(a.id) === id).comment = text;
        toast("Comentario guardado ✔", "ok");
        render();
      } catch (e) { toast("No se pudo guardar", "bad"); b.disabled = false; b.textContent = "Guardar"; }
    }));
  }

  // ---------- 👥 Alumnos ----------
  function vManage(v) {
    const list = DATA.students.filter((s) => s.course === manageCourse);
    const plays = byStudent(DATA.rows.filter((r) => r.course === manageCourse));
    const pmap = Object.fromEntries(plays.map((p) => [String(p.alias).toLowerCase(), p]));
    const code = DATA.courses.find((c) => c.id === manageCourse)?.code || "";
    v.innerHTML = `
      <h2>👥 Alumnos de <select id="m-course" class="inline-select">${courseOptions(manageCourse)}</select></h2>
      <p class="hint">Cada alumno entra con su alias + su PIN. La primera vez crea el PIN con el código del curso
        (<strong>${esc(code)}</strong>). Si lo olvida, pulsa «Resetear PIN».</p>
      ${table("manage", [
        { key: "alias", label: "Alias", render: (s) => `<span class="clickable" data-student="${esc(s.alias)}" data-course="${esc(s.course)}">${esc(s.alias)}</span>` },
        { key: "hasPin", label: "PIN", render: (s) => (s.hasPin ? "✅ creado" : "⏳ sin crear"), sort: (s) => (s.hasPin ? 1 : 0) },
        { key: "active", label: "Estado", render: (s) => (s.active ? "Activo" : "<span class='muted'>Desactivado</span>"), sort: (s) => (s.active ? 1 : 0) },
        { key: "stars", label: "⭐", num: true, render: (s) => pmap[s.alias.toLowerCase()]?.stars || 0, sort: (s) => pmap[s.alias.toLowerCase()]?.stars || 0 },
        { key: "last", label: "Último acceso", render: (s) => fmtDate(s.last) },
        { key: "act", label: "", render: (s) => `<span class="no-print nowrap">
            <button class="btn btn-ghost btn-small" data-reset="${esc(s.alias)}" ${s.hasPin ? "" : "disabled"}>Resetear PIN</button>
            <button class="btn btn-ghost btn-small" data-toggle="${esc(s.alias)}" data-to="${s.active ? 0 : 1}">${s.active ? "Desactivar" : "Activar"}</button></span>` }
      ], list)}
      <div class="grid-2 no-print">
        <section class="subcard">
          <h3>➕ Añadir alumnos</h3>
          <p class="hint">Un alias por línea. Usa apodos, nunca nombres reales.</p>
          <textarea id="m-add" rows="6" placeholder="Tiger23&#10;BlueFox&#10;Rocket7"></textarea>
          <p><button class="btn btn-small" id="m-add-btn">Añadir</button></p>
        </section>
        <section class="subcard">
          <h3>🎲 Generar alias automáticamente</h3>
          <p class="hint">Crea alias tipo <em>Lion42</em> sin repetir.</p>
          <p><input id="m-n" type="number" min="1" max="40" value="25" class="inline-input"> alias
            <button class="btn btn-small" id="m-gen">Generar</button></p>
          <p class="hint">Después imprime las tarjetas para repartirlas.</p>
          <p><button class="btn btn-ghost btn-small" id="m-print">🖨 Imprimir tarjetas de alias</button></p>
        </section>
      </div>`;
    $("m-course").onchange = (e) => { manageCourse = e.target.value; render(); };
    v.querySelectorAll("[data-reset]").forEach((b) => (b.onclick = async () => {
      if (!confirm(`¿Resetear el PIN de ${b.dataset.reset}? Tendrá que crear uno nuevo con el código del curso.`)) return;
      try { await call("resetPin", { course: manageCourse, alias: b.dataset.reset }); toast("PIN reseteado ✔", "ok"); await reload(); } catch (e) { toast("No se pudo resetear", "bad"); }
    }));
    v.querySelectorAll("[data-toggle]").forEach((b) => (b.onclick = async () => {
      try { await call("setStudent", { course: manageCourse, alias: b.dataset.toggle, active: b.dataset.to === "1" }); await reload(); } catch (e) { toast("No se pudo cambiar", "bad"); }
    }));
    const add = async (aliases) => {
      if (!aliases.length) return;
      try {
        const res = await call("addStudents", { course: manageCourse, aliases });
        toast(`Añadidos: ${res.added.length}${res.skipped.length ? ` · ya existían: ${res.skipped.length}` : ""}`, "ok");
        await reload();
      } catch (e) { toast("No se pudieron añadir", "bad"); }
    };
    $("m-add-btn").onclick = () => add($("m-add").value.split(/\n|,/).map((s) => s.trim()).filter(Boolean));
    $("m-gen").onclick = () => {
      const n = Math.min(40, Math.max(1, parseInt($("m-n").value, 10) || 0));
      const animals = ["Lion", "Tiger", "Eagle", "Shark", "Panda", "Zebra", "Koala", "Otter", "Wolf", "Hawk", "Bear", "Fox", "Owl", "Lynx", "Puma", "Seal", "Falcon", "Dolphin", "Rhino", "Gecko"];
      const taken = new Set(DATA.students.filter((s) => s.course === manageCourse).map((s) => s.alias.toLowerCase()));
      const out = [];
      while (out.length < n) {
        const a = animals[Math.floor(Math.random() * animals.length)] + (10 + Math.floor(Math.random() * 90));
        if (!taken.has(a.toLowerCase())) { taken.add(a.toLowerCase()); out.push(a); }
      }
      if (confirm(`Se añadirán ${n} alias a ${courseName(manageCourse)}:\n\n${out.join(", ")}`)) add(out);
    };
    $("m-print").onclick = () => printAliasCards(list, code);
  }

  function printAliasCards(list, code) {
    const url = new URL(`${manageCourse}/`, location.href).href;
    const w = window.open("", "_blank");
    if (!w) return toast("Permite las ventanas emergentes para imprimir", "bad");
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Alias ${esc(courseName(manageCourse))}</title>
      <style>body{font-family:system-ui,sans-serif;margin:1cm}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .c{border:2px dashed #999;border-radius:10px;padding:10px;page-break-inside:avoid}.a{font-size:22px;font-weight:800}
      .s{font-size:12px;color:#444;margin-top:4px}</style></head><body>
      <h2>${esc(courseName(manageCourse))} · Teacher Fran</h2>
      <div class="g">${list.filter((s) => s.active).map((s) => `<div class="c"><div class="s">Tu alias:</div><div class="a">${esc(s.alias)}</div>
      <div class="s">Web: ${esc(url)}<br>Código del curso (solo 1ª vez): <b>${esc(code)}</b><br>Tu PIN: ______ (¡no lo compartas!)</div></div>`).join("")}</div>
      <script>print()<\/script></body></html>`);
    w.document.close();
  }

  // ---------- 📣 Avisos y tareas ----------
  let editing = null;
  function vNotices(v) {
    const list = DATA.notices.slice();
    const n = editing || { course: "todos", type: "aviso", title: "", text: "", activity: "", due: "", from: "", active: true };
    const acts = GAMES.filter((g) => n.course === "todos" || inCourse(g, n.course) || inCourse(g, "todos"));
    v.innerHTML = `
      <h2>📣 Avisos y tareas</h2>
      <p class="hint">Aparecen en el Inicio del aula. Las <strong>tareas</strong> con actividad vinculada se marcan solas como hechas cuando el alumno la completa.</p>
      <section class="subcard no-print">
        <h3>${editing ? "✏️ Editar" : "➕ Nuevo"}</h3>
        <div class="form-grid">
          <label>Curso<select id="n-course">${courseOptions(n.course, true)}</select></label>
          <label>Tipo<select id="n-type"><option value="aviso"${n.type !== "tarea" ? " selected" : ""}>📣 Aviso</option><option value="tarea"${n.type === "tarea" ? " selected" : ""}>📌 Tarea</option></select></label>
          <label class="span-2">Título<input id="n-title" maxlength="120" value="${esc(n.title)}" placeholder="Ej. Examen unidad 3 el viernes"></label>
          <label class="span-2">Texto<textarea id="n-text" rows="3">${esc(n.text)}</textarea></label>
          <label>Actividad vinculada<select id="n-activity"><option value="">— ninguna —</option>${acts.map((g) => `<option value="${esc(g.id)}"${g.id === n.activity ? " selected" : ""}>${esc(g.title)}</option>`).join("")}</select></label>
          <label>Fecha límite<input id="n-due" type="date" value="${esc(n.due)}"></label>
          <label>Visible desde<input id="n-from" type="date" value="${esc(n.from)}"></label>
          <label class="check"><input id="n-active" type="checkbox" ${n.active ? "checked" : ""}> Activo</label>
        </div>
        <p><button class="btn btn-small" id="n-save">${editing ? "Guardar cambios" : "Publicar"}</button>
           ${editing ? `<button class="btn btn-ghost btn-small" id="n-cancel">Cancelar</button>` : ""}</p>
      </section>
      ${table("notices", [
        { key: "type", label: "Tipo", render: (x) => (x.type === "tarea" ? "📌 Tarea" : "📣 Aviso") },
        { key: "course", label: "Curso", render: (x) => esc(x.course === "todos" ? "Todos" : courseName(x.course)) },
        { key: "title", label: "Título" },
        { key: "activity", label: "Actividad", render: (x) => esc(x.activity ? gameName(x.activity) : "") },
        { key: "due", label: "Límite", render: (x) => esc(x.due), defaultSort: true, dir: -1 },
        { key: "doneN", label: "Hecha por", num: true, render: (x) => taskDone(x), sort: () => 0 },
        { key: "active", label: "Estado", render: (x) => (x.active ? "Activo" : "<span class='muted'>Oculto</span>") },
        { key: "act", label: "", render: (x) => `<span class="no-print nowrap"><button class="btn btn-ghost btn-small" data-edit="${esc(x.id)}">Editar</button> <button class="btn btn-ghost btn-small" data-del="${esc(x.id)}">Borrar</button></span>` }
      ], list)}`;
    $("n-course").onchange = () => { editing = { ...n, ...readNotice(), id: n.id }; render(); };
    $("n-save").onclick = async () => {
      const data = readNotice();
      if (!data.title) return toast("Pon un título", "bad");
      try { await call("saveNotice", { ...data, id: editing?.id }); editing = null; toast("Publicado ✔", "ok"); await reload(); } catch (e) { toast("No se pudo guardar", "bad"); }
    };
    if ($("n-cancel")) $("n-cancel").onclick = () => { editing = null; render(); };
    v.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { editing = DATA.notices.find((x) => x.id === b.dataset.edit); render(); }));
    v.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("¿Borrar este aviso/tarea?")) return;
      try { await call("deleteNotice", { id: b.dataset.del }); await reload(); } catch (e) { toast("No se pudo borrar", "bad"); }
    }));
  }

  function readNotice() {
    return { course: $("n-course").value, type: $("n-type").value, title: $("n-title").value.trim(), text: $("n-text").value.trim(),
      activity: $("n-activity").value, due: $("n-due").value, from: $("n-from").value, active: $("n-active").checked };
  }

  function taskDone(n) {
    if (n.type !== "tarea" || !n.activity) return "";
    const courses = n.course === "todos" ? COURSE_IDS : [n.course];
    const enrolled = DATA.students.filter((s) => s.active && courses.includes(s.course));
    const did = new Set(DATA.rows.filter((r) => r.game === n.activity).map((r) => String(r.alias).toLowerCase() + "|" + r.course)
      .concat(DATA.answers.filter((a) => a.activity === n.activity).map((a) => String(a.alias).toLowerCase() + "|" + a.course)));
    const done = enrolled.filter((s) => did.has(s.alias.toLowerCase() + "|" + s.course)).length;
    return enrolled.length ? `${done}/${enrolled.length}` : "";
  }

  // ---------- 👁️ Actividades ----------
  let actCourse = "1eso";
  function vActivities(v) {
    const list = GAMES.filter((g) => inCourse(g, actCourse) || inCourse(g, "todos"));
    const rule = (g) => DATA.activities.find((a) => a.game === g.id && a.course === actCourse) || DATA.activities.find((a) => a.game === g.id && a.course === "todos");
    const today = new Date().toISOString().slice(0, 10);
    v.innerHTML = `
      <h2>👁️ Actividades de <select id="a-course" class="inline-select">${courseOptions(actCourse)}</select></h2>
      <p class="hint">Oculta actividades o prográmalas para que aparezcan a partir de una fecha. El alumnado lo ve al momento.</p>
      ${table("acts", [
        { key: "title", label: "Actividad", render: (g) => `${esc(g.emoji)} ${esc(g.title)}` },
        { key: "unit", label: "Unidad", render: (g) => esc(g.unit || "") },
        { key: "engine", label: "Tipo", render: (g) => esc(TYPES[gameEngine(g)] || ""), sort: (g) => gameEngine(g) },
        { key: "state", label: "Estado", render: (g) => {
          const r = rule(g);
          if (!r) return "✅ Visible";
          if (!r.visible) return "🙈 Oculta";
          return r.from && r.from > today ? `🗓️ Desde ${esc(r.from)}` : "✅ Visible";
        }, sort: () => 0 },
        { key: "act", label: "", render: (g) => {
          const r = rule(g);
          const hidden = r && !r.visible;
          return `<span class="no-print nowrap"><button class="btn btn-ghost btn-small" data-vis="${esc(g.id)}" data-to="${hidden ? 1 : 0}">${hidden ? "Mostrar" : "Ocultar"}</button>
            <input type="date" class="inline-input" data-from="${esc(g.id)}" value="${esc(r?.from || "")}" title="Visible desde"></span>`;
        }, sort: () => 0 },
        { key: "open", label: "", render: (g) => `<a href="${esc(gameHref(g))}" target="_blank" class="small">Probar ↗</a>`, sort: () => 0 }
      ], list)}`;
    $("a-course").onchange = (e) => { actCourse = e.target.value; render(); };
    v.querySelectorAll("[data-vis]").forEach((b) => (b.onclick = async () => {
      const r = rule({ id: b.dataset.vis });
      try { await call("setActivity", { game: b.dataset.vis, course: actCourse, visible: b.dataset.to === "1", from: r?.from || "" }); await reload(); } catch (e) { toast("No se pudo cambiar", "bad"); }
    }));
    v.querySelectorAll("[data-from]").forEach((inp) => (inp.onchange = async () => {
      const r = rule({ id: inp.dataset.from });
      try { await call("setActivity", { game: inp.dataset.from, course: actCourse, visible: r ? r.visible : true, from: inp.value }); toast("Fecha guardada ✔", "ok"); await reload(); } catch (e) { toast("No se pudo cambiar", "bad"); }
    }));
  }

  // ---------- 🏫 Cursos ----------
  function vCourses(v) {
    v.innerHTML = `<h2>🏫 Cursos, códigos y aulas</h2>
      <p class="hint">El código solo se usa la primera vez (para crear el PIN). La bienvenida aparece en el Inicio del aula.</p>
      <div class="course-admin">${DATA.courses.map((c) => {
        const url = new URL(`${c.id}/`, location.href).href;
        const n = DATA.students.filter((s) => s.course === c.id).length;
        return `<section class="subcard" style="--c:${COURSES[c.id]?.color || "#23286b"}">
          <h3>${esc(COURSES[c.id]?.emoji || "")} ${esc(c.name)} <small class="muted">· ${n} alumnos</small></h3>
          <p class="small"><a href="${esc(url)}" target="_blank">${esc(url)}</a> <button class="btn btn-ghost btn-small" data-copy="${esc(url)}">Copiar enlace</button></p>
          <div class="form-grid">
            <label>Código de acceso<input data-code="${c.id}" value="${esc(c.code)}" maxlength="20"></label>
            <label class="check"><input type="checkbox" data-rank="${c.id}" ${c.ranking ? "checked" : ""}> Ranking visible</label>
            <label class="span-2">Bienvenida<textarea data-welcome="${c.id}" rows="2" maxlength="500">${esc(c.welcome)}</textarea></label>
          </div>
          <p><button class="btn btn-small" data-save-course="${c.id}">Guardar</button></p>
        </section>`;
      }).join("")}</div>`;
    v.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Enlace copiado ✔", "ok"))));
    v.querySelectorAll("[data-save-course]").forEach((b) => (b.onclick = async () => {
      const id = b.dataset.saveCourse;
      const code = v.querySelector(`[data-code="${id}"]`).value.trim();
      if (code.length < 4) return toast("El código debe tener al menos 4 caracteres", "bad");
      try {
        await call("setCourse", { id, code, welcome: v.querySelector(`[data-welcome="${id}"]`).value, ranking: v.querySelector(`[data-rank="${id}"]`).checked });
        toast("Guardado ✔ (se aplica en 1-2 minutos)", "ok");
        await reload();
      } catch (e) { toast("No se pudo guardar", "bad"); }
    }));
  }

  // ---------- 🛠️ Herramientas ----------
  function vTools(v) {
    v.innerHTML = `
      <h2>🛠️ Herramientas</h2>
      <section class="subcard">
        <h3>🧪 Creador de actividades</h3>
        <p class="hint">Rellena y pulsa «Generar». Obtendrás el archivo y la línea del catálogo para subirlos a GitHub (o pásaselos a Claude).</p>
        <div class="form-grid">
          <label>Tipo<select id="c-engine">${Object.entries(CREATOR).map(([k, x]) => `<option value="${k}">${x.label}</option>`).join("")}</select></label>
          <label>Curso<select id="c-course">${courseOptions("1eso", true)}</select></label>
          <label>Id (sin espacios)<input id="c-id" placeholder="1eso-colours-quiz"></label>
          <label>Emoji<input id="c-emoji" value="🎯" maxlength="4"></label>
          <label class="span-2">Título<input id="c-title" placeholder="Colours Quiz"></label>
          <label class="span-2">Descripción<input id="c-desc" placeholder="Elige el color correcto."></label>
          <label class="span-2">Unidad (t1, t2, t3, lector…)<input id="c-unit" value="t1"></label>
          <label class="span-2"><span id="c-help"></span><textarea id="c-body" rows="10"></textarea></label>
        </div>
        <p><button class="btn btn-small" id="c-gen">Generar</button></p>
        <div id="c-out"></div>
      </section>
      <section class="subcard">
        <h3>🔑 Cambiar contraseña del profesor</h3>
        <p><input id="t-pw" type="password" minlength="8" placeholder="Nueva contraseña (mín. 8)" class="inline-input wide"> <button class="btn btn-small" id="t-pw-btn">Cambiar</button></p>
      </section>
      <section class="subcard danger">
        <h3>📦 Cierre de curso</h3>
        <p class="hint">Copia Progreso, Respuestas y Alumnos a una hoja nueva en tu Drive («Archivo Teacher Fran …») y deja la hoja limpia para el curso siguiente.</p>
        <label class="check"><input type="checkbox" id="t-reset-st"> Borrar también la lista de alumnos</label>
        <p><button class="btn btn-small btn-bad" id="t-archive">Archivar y empezar de cero</button></p>
      </section>`;
    const upd = () => { const x = CREATOR[$("c-engine").value]; $("c-help").innerHTML = x.help; $("c-body").placeholder = x.example; };
    $("c-engine").onchange = upd; upd();
    $("c-gen").onclick = generate;
    $("t-pw-btn").onclick = async () => {
      const pw = $("t-pw").value;
      if (pw.length < 8) return toast("Mínimo 8 caracteres", "bad");
      try { await call("setPassword", { password: pw }); toast("Contraseña cambiada ✔", "ok"); $("t-pw").value = ""; } catch (e) { toast("No se pudo cambiar", "bad"); }
    };
    $("t-archive").onclick = async () => {
      if (prompt("Esto vacía la hoja de progreso. Escribe ARCHIVAR para confirmar:") !== "ARCHIVAR") return;
      $("t-archive").disabled = true; $("t-archive").textContent = "Archivando…";
      try {
        const res = await call("archive", { resetStudents: $("t-reset-st").checked });
        alert(`Hecho ✔\nSe ha creado «${res.name}» en tu Drive.`);
        await reload();
      } catch (e) { toast("No se pudo archivar", "bad"); }
      $("t-archive").disabled = false; $("t-archive").textContent = "Archivar y empezar de cero";
    };
  }

  const lines = (t) => t.split("\n").map((s) => s.trim()).filter(Boolean);
  const pairsOf = (t) => lines(t).map((l) => l.split(/\s*=\s*/)).filter((p) => p.length >= 2).map((p) => [p[0], p.slice(1).join("=")]);
  const CREATOR = {
    quiz: { label: "Quiz (test / escribir)", help: "Una pregunta por línea: <code>Pregunta | CORRECTA | falsa | falsa</code>. Para escribir: <code>Pregunta | = respuesta</code>",
      example: "Yesterday I ___ to school. | went | go | goed\nPast of 'eat': | = ate",
      build: (t) => ({ instructions: "", questions: lines(t).map((l) => {
        const [q, ...rest] = l.split("|").map((s) => s.trim());
        return rest.length === 1 && rest[0].startsWith("=") ? { q, answer: rest[0].slice(1).trim() } : { q, options: rest };
      }) }) },
    match: { label: "Emparejar", help: "Una pareja por línea: <code>inglés = español</code>", example: "dog = perro\ncat = gato", build: (t) => ({ engine: "match", pairs: pairsOf(t) }) },
    flashcards: { label: "Tarjetas", help: "Una por línea: <code>inglés = español</code>", example: "red = rojo\nblue = azul", build: (t) => ({ engine: "flashcards", cards: pairsOf(t).map(([f, b]) => ({ front: f, back: b })) }) },
    order: { label: "Ordenar frases", help: "Una frase por línea (bien escrita).", example: "I like apples.\nShe is my sister.", build: (t) => ({ engine: "order", sentences: lines(t) }) },
    cloze: { label: "Completar huecos", help: "Escribe el texto y pon las respuestas entre [corchetes]. Varias válidas: [don't|do not]", example: "Yesterday I [went] to the beach.", build: (t) => ({ engine: "cloze", bank: true, text: t.trim() }) },
    dictation: { label: "Dictado", help: "Una por línea: <code>palabra o frase = pista</code> (la pista es opcional)", example: "went = go\nbought = buy", build: (t) => ({ engine: "dictation", items: lines(t).map((l) => { const [say, hint] = l.split(/\s*=\s*/); return hint ? { say, hint } : { say }; }) }) },
    wordsearch: { label: "Sopa de letras", help: "Una palabra por línea (sin espacios). Opcional: <code>palabra = pista</code>", example: "happy = feliz\nsad = triste", build: (t) => { const p = lines(t).map((l) => l.split(/\s*=\s*/)); return { engine: "wordsearch", size: 10, words: p.map((x) => x[0]), hints: Object.fromEntries(p.filter((x) => x[1]).map((x) => [x[0].toLowerCase(), x[1]])) }; } },
    writing: { label: "Writing (respuesta abierta)", help: "Una pregunta por línea. Opcional: <code>Pregunta | mínimo de palabras</code>", example: "Describe your best friend. | 40", build: (t) => ({ engine: "writing", prompts: lines(t).map((l) => { const [q, n] = l.split("|").map((s) => s.trim()); return { q, minWords: parseInt(n, 10) || 20 }; }) }) }
  };

  function generate() {
    const engine = $("c-engine").value;
    const id = $("c-id").value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    if (!id) return toast("Pon un id", "bad");
    if (!$("c-body").value.trim()) return toast("Escribe el contenido", "bad");
    const data = CREATOR[engine].build($("c-body").value);
    const folder = engine === "quiz" ? "data/quizzes" : "data/games";
    const entry = { id, course: $("c-course").value, unit: $("c-unit").value.trim() || undefined, ...(engine === "quiz" ? {} : { engine }), emoji: $("c-emoji").value || "🎯", title: $("c-title").value || id, desc: $("c-desc").value || "", date: new Date().toISOString().slice(0, 10) };
    const json = JSON.stringify(data, null, 2);
    const line = "  " + JSON.stringify(entry).replace(/,"/g, ', "').replace(/":/g, '": ') + ",";
    $("c-out").innerHTML = `
      <p><strong>1. Archivo</strong> <code>${folder}/${id}.json</code> <button class="btn btn-ghost btn-small" id="c-dl">⬇ Descargar</button> <button class="btn btn-ghost btn-small" id="c-cp1">Copiar</button></p>
      <pre class="code">${esc(json)}</pre>
      <p><strong>2. Línea para</strong> <code>js/catalog.js</code> <button class="btn btn-ghost btn-small" id="c-cp2">Copiar</button></p>
      <pre class="code">${esc(line)}</pre>`;
    $("c-dl").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([json], { type: "application/json" })); a.download = `${id}.json`; a.click(); };
    $("c-cp1").onclick = () => navigator.clipboard?.writeText(json).then(() => toast("Copiado ✔", "ok"));
    $("c-cp2").onclick = () => navigator.clipboard?.writeText(line).then(() => toast("Copiado ✔", "ok"));
  }

  // ---------- detalle ----------
  function showStudent(alias, course) {
    const rows = DATA.rows.filter((r) => String(r.alias).toLowerCase() === alias.toLowerCase() && r.course === course);
    const answers = DATA.answers.filter((a) => String(a.alias).toLowerCase() === alias.toLowerCase() && a.course === course);
    const games = {};
    rows.forEach((r) => {
      const g = games[r.game] || (games[r.game] = { game: r.game, tries: 0, best: 0, last: null, sec: 0 });
      g.tries++; g.sec += Number(r.seconds) || 0; g.best = Math.max(g.best, pct(r.score, r.total));
      if (!g.last || r.date > g.last.date) g.last = r;
    });
    const fails = topFails(rows, 15);
    const d = $("detail");
    d.hidden = false;
    d.innerHTML = `
      <div class="game-header"><h2>👤 ${esc(alias)} · ${esc(courseName(course))}</h2>
      <button class="btn btn-ghost no-print" id="close-detail">Cerrar</button></div>
      ${table("st-detail", [
        { key: "game", label: "Actividad", render: (g) => esc(gameName(g.game)), sort: (g) => gameName(g.game) },
        { key: "tries", label: "Intentos", num: true, defaultSort: true, dir: -1 },
        { key: "best", label: "Mejor", num: true, render: (g) => pctBadge(g.best) },
        { key: "lastPct", label: "Último", num: true, render: (g) => pctBadge(pct(g.last.score, g.last.total)), sort: (g) => pct(g.last.score, g.last.total) },
        { key: "sec", label: "Tiempo", num: true, render: (g) => fmtTime(g.sec) },
        { key: "lastDate", label: "Última vez", render: (g) => fmtDate(g.last.date), sort: (g) => g.last.date }
      ], Object.values(games))}
      <h3>❌ Lo que más falla</h3>
      ${fails.length ? `<ul class="fails-list">${fails.map(([q, n]) => `<li>${esc(q)} <span class="muted">(${n}×)</span></li>`).join("")}</ul>` : '<p class="muted">Sin fallos registrados. 🎉</p>'}
      ${answers.length ? `<h3>✍️ Writings (${answers.length})</h3>` + answers.map((a) => `<div class="answer-admin"><p class="muted small">${fmtDate(a.date)} · ${esc(gameName(a.activity))}</p>${a.question ? `<p><strong>${esc(a.question)}</strong></p>` : ""}<p class="answer-text">${esc(a.text).replace(/\n/g, "<br>")}</p>${a.comment ? `<div class="teacher-comment">👩‍🏫 ${esc(a.comment)}</div>` : ""}</div>`).join("") : ""}`;
    $("close-detail").onclick = () => (d.hidden = true);
    d.scrollIntoView({ behavior: "smooth" });
  }

  function showGame(gameId) {
    const rows = filtered().filter((r) => r.game === gameId);
    const fails = topFails(rows, 20);
    const d = $("detail");
    d.hidden = false;
    d.innerHTML = `
      <div class="game-header"><h2>🎮 ${esc(gameName(gameId))}</h2>
      <button class="btn btn-ghost no-print" id="close-detail">Cerrar</button></div>
      <h3>Preguntas más falladas</h3>
      ${fails.length ? `<ul class="fails-list">${fails.map(([q, n]) => `<li>${esc(q)} <span class="muted">(${n} ${n === 1 ? "fallo" : "fallos"})</span></li>`).join("")}</ul>` : '<p class="muted">Sin fallos registrados.</p>'}`;
    $("close-detail").onclick = () => (d.hidden = true);
    d.scrollIntoView({ behavior: "smooth" });
  }

  function exportCSV() {
    if (!DATA) return;
    const rows = filtered();
    const head = ["Fecha", "Alias", "Curso", "Actividad", "Aciertos", "Total", "Porcentaje", "Estrellas", "Segundos", "Fallos"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const out = [head.map(q).join(";")].concat(rows.map((r) => [fmtDate(r.date), r.alias, courseName(r.course), gameName(r.game), r.score, r.total, pct(r.score, r.total), r.stars, Math.round(r.seconds || 0), (r.fails || []).join(" | ")].map(q).join(";")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + out.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `progreso-teacher-fran-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  // ---------- arranque ----------
  if (Teacher.get()) {
    $("login-box").hidden = true;
    $("panel").hidden = false;
    $("stats").innerHTML = `<p class="hint">Cargando datos de la hoja…</p>`;
    const sel = $("f-course");
    COURSE_IDS.forEach((c) => { const o = document.createElement("option"); o.value = c; o.textContent = COURSES[c].name; sel.appendChild(o); });
    reload().catch((e) => {
      if (e.message !== "session") $("stats").innerHTML = `<p class="form-msg bad">⚠ No se pudieron cargar los datos. Pulsa «Actualizar».</p>`;
    });
  }
})();
