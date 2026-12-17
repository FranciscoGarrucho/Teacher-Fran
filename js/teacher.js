// ==============================================
//  ZONA DEL PROFESOR
// ==============================================
// Lee los datos de la hoja a través de Apps Script (acción "report"),
// protegida con la contraseña de la pestaña "Configuración".
(function () {
  const $ = (id) => document.getElementById(id);
  let DATA = null;      // { rows, courses }
  let tab = "students";
  const sortState = {}; // por tabla: { key, dir }

  // ---------- utilidades ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gameName = (id) => GAMES.find((g) => g.id === id)?.title || id;
  const courseName = (id) => COURSES[id]?.name || (DATA?.courses.find((c) => c.id === id)?.name) || id;
  const pct = (s, t) => (t ? Math.round((s / t) * 100) : 0);
  const pctBadge = (p) => `<span class="pct ${p >= 80 ? "hi" : p >= 50 ? "mid" : "lo"}">${p}%</span>`;
  const fmtDate = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }) + " " +
      d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  };
  const fmtTime = (sec) => {
    sec = Math.round(sec || 0);
    if (sec < 60) return `${sec} s`;
    const m = Math.floor(sec / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  };

  // ---------- acceso ----------
  async function load(password) {
    const res = await Api.call({ action: "report", password }, 30000);
    if (!res || !res.ok) throw new Error((res && res.error) || "server");
    return res;
  }

  async function tryLogin(password, silent) {
    const btn = $("login-btn"), msg = $("login-msg");
    btn.disabled = true;
    btn.textContent = "Cargando…";
    msg.textContent = silent ? "Cargando datos…" : "";
    msg.className = "form-msg";
    try {
      DATA = await load(password);
      Teacher.set(password);
      $("login-box").hidden = true;
      $("panel").hidden = false;
      fillCourseFilter();
      render();
      if (!silent) location.reload(); // para que el menú muestre todos los cursos
    } catch (e) {
      Teacher.clear();
      msg.textContent = e.message === "password" ? "❌ Contraseña incorrecta." : "⚠ No se pudo conectar con la hoja. Inténtalo de nuevo.";
      msg.className = "form-msg bad";
    } finally {
      btn.disabled = false;
      btn.textContent = "Entrar";
    }
  }

  $("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    tryLogin($("pw").value, false);
  });
  $("logout-btn").addEventListener("click", () => { Teacher.clear(); location.reload(); });
  $("refresh-btn").addEventListener("click", async () => {
    $("refresh-btn").textContent = "↻ Cargando…";
    try { DATA = await load(Teacher.get()); render(); } catch (e) { alertMsg("No se pudo actualizar."); }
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

  function alertMsg(t) {
    $("view").insertAdjacentHTML("afterbegin", `<p class="form-msg bad">${esc(t)}</p>`);
  }

  function fillCourseFilter() {
    const sel = $("f-course");
    sel.length = 1;
    DATA.courses.forEach((c) => {
      const o = document.createElement("option");
      o.value = c.id;
      o.textContent = c.name;
      sel.appendChild(o);
    });
  }

  // ---------- filtros ----------
  function filtered() {
    const course = $("f-course").value;
    const days = parseInt($("f-period").value, 10);
    const q = $("f-search").value.trim().toLowerCase();
    const since = days ? Date.now() - days * 86400000 : 0;
    return DATA.rows.filter((r) =>
      (!course || r.course === course) &&
      (!since || new Date(r.date).getTime() >= since) &&
      (!q || String(r.alias).toLowerCase().includes(q) || gameName(r.game).toLowerCase().includes(q))
    );
  }

  // ---------- tabla ordenable ----------
  function table(id, cols, rows) {
    const st = sortState[id] || { key: cols.find((c) => c.defaultSort)?.key || cols[0].key, dir: cols.find((c) => c.defaultSort)?.dir || 1 };
    sortState[id] = st;
    const col = cols.find((c) => c.key === st.key) || cols[0];
    const val = col.sort || ((r) => r[col.key]);
    rows = rows.slice().sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es")) * st.dir;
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
    if (g) showGame(g.dataset.game);
  });

  // ---------- agregados ----------
  function byStudent(rows) {
    const map = {};
    rows.forEach((r) => {
      const k = r.alias.toLowerCase() + "|" + r.course;
      const s = map[k] || (map[k] = { alias: r.alias, course: r.course, plays: 0, games: {}, sec: 0, sumPct: 0, last: "" });
      s.plays++;
      s.sec += Number(r.seconds) || 0;
      s.sumPct += pct(r.score, r.total);
      if (r.date > s.last) s.last = r.date;
      const best = s.games[r.game];
      if (!best || r.stars > best) s.games[r.game] = Number(r.stars) || 0;
    });
    return Object.values(map).map((s) => ({
      ...s,
      nGames: Object.keys(s.games).length,
      stars: Object.values(s.games).reduce((a, b) => a + b, 0),
      avg: Math.round(s.sumPct / s.plays)
    }));
  }

  function byGame(rows) {
    const map = {};
    rows.forEach((r) => {
      const g = map[r.game] || (map[r.game] = { game: r.game, plays: 0, students: new Set(), sumPct: 0, sec: 0, courses: new Set() });
      g.plays++;
      g.students.add(r.alias.toLowerCase() + "|" + r.course);
      g.courses.add(r.course);
      g.sumPct += pct(r.score, r.total);
      g.sec += Number(r.seconds) || 0;
    });
    return Object.values(map).map((g) => ({
      ...g,
      nStudents: g.students.size,
      avg: Math.round(g.sumPct / g.plays),
      avgSec: g.sec / g.plays,
      courseList: [...g.courses].map(courseName).join(", ")
    }));
  }

  function topFails(rows, limit = 10) {
    const count = {};
    rows.forEach((r) => (r.fails || []).forEach((f) => {
      const q = String(f).split(" → ")[0].trim();
      if (q) count[q] = (count[q] || 0) + 1;
    }));
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, limit);
  }

  // ---------- vistas ----------
  function render() {
    if (!DATA) return;
    const rows = filtered();
    const students = byStudent(rows);
    const totalSec = rows.reduce((a, r) => a + (Number(r.seconds) || 0), 0);
    const avg = rows.length ? Math.round(rows.reduce((a, r) => a + pct(r.score, r.total), 0) / rows.length) : 0;

    $("stats").innerHTML = [
      [students.length, "alumnos activos"],
      [rows.length, "partidas"],
      [avg + "%", "aciertos de media"],
      [fmtTime(totalSec), "tiempo jugado"]
    ].map(([n, l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("");

    const v = $("view");
    if (tab === "students") {
      v.innerHTML = `<h2>👥 Alumnos</h2><p class="hint">Pulsa un alias para ver su detalle. Pulsa una columna para ordenar.</p>` +
        table("students", [
          { key: "alias", label: "Alias", render: (s) => `<span class="clickable" data-student="${esc(s.alias)}" data-course="${esc(s.course)}">${esc(s.alias)}</span>` },
          { key: "course", label: "Curso", render: (s) => esc(courseName(s.course)) },
          { key: "plays", label: "Partidas", num: true },
          { key: "nGames", label: "Juegos", num: true },
          { key: "stars", label: "⭐", num: true },
          { key: "avg", label: "Media", num: true, render: (s) => pctBadge(s.avg) },
          { key: "sec", label: "Tiempo", num: true, render: (s) => fmtTime(s.sec) },
          { key: "last", label: "Última vez", render: (s) => fmtDate(s.last), defaultSort: true, dir: -1 }
        ], students);
    } else if (tab === "games") {
      v.innerHTML = `<h2>🎮 Juegos</h2><p class="hint">Pulsa un juego para ver las preguntas más falladas.</p>` +
        table("games", [
          { key: "game", label: "Juego", render: (g) => `<span class="clickable" data-game="${esc(g.game)}">${esc(gameName(g.game))}</span>`, sort: (g) => gameName(g.game) },
          { key: "courseList", label: "Cursos" },
          { key: "plays", label: "Partidas", num: true, defaultSort: true, dir: -1 },
          { key: "nStudents", label: "Alumnos", num: true },
          { key: "avg", label: "Media", num: true, render: (g) => pctBadge(g.avg) },
          { key: "avgSec", label: "Tiempo medio", num: true, render: (g) => fmtTime(g.avgSec) }
        ], byGame(rows));
    } else if (tab === "recent") {
      const recent = rows.slice().sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 200);
      v.innerHTML = `<h2>🕒 Actividad reciente</h2><p class="hint">Últimas 200 partidas.</p>` +
        table("recent", [
          { key: "date", label: "Fecha", render: (r) => fmtDate(r.date), defaultSort: true, dir: -1 },
          { key: "alias", label: "Alias", render: (r) => `<span class="clickable" data-student="${esc(r.alias)}" data-course="${esc(r.course)}">${esc(r.alias)}</span>` },
          { key: "course", label: "Curso", render: (r) => esc(courseName(r.course)) },
          { key: "game", label: "Juego", render: (r) => esc(gameName(r.game)) },
          { key: "score", label: "Nota", num: true, render: (r) => `${r.score}/${r.total} ${pctBadge(pct(r.score, r.total))}`, sort: (r) => pct(r.score, r.total) },
          { key: "seconds", label: "Tiempo", num: true, render: (r) => fmtTime(r.seconds) }
        ], recent);
    } else if (tab === "codes") {
      v.innerHTML = `<h2>🔑 Códigos de acceso</h2>
        <p class="hint">Dáselos a cada grupo. Para cambiarlos, edita la pestaña <strong>Cursos</strong> de tu hoja (el cambio se aplica en unos 2 minutos).</p>
        <div class="codes">${DATA.courses.map((c) => `<div class="code-card"><div class="cn">${esc(c.name)}</div><div class="cc">${esc(c.code)}</div></div>`).join("")}</div>`;
    }
  }

  function showStudent(alias, course) {
    const rows = DATA.rows.filter((r) => r.alias.toLowerCase() === alias.toLowerCase() && r.course === course);
    const games = {};
    rows.forEach((r) => {
      const g = games[r.game] || (games[r.game] = { game: r.game, tries: 0, best: 0, last: null, sec: 0 });
      g.tries++;
      g.sec += Number(r.seconds) || 0;
      g.best = Math.max(g.best, pct(r.score, r.total));
      if (!g.last || r.date > g.last.date) g.last = r;
    });
    const fails = topFails(rows, 15);
    const d = $("detail");
    d.hidden = false;
    d.innerHTML = `
      <div class="game-header"><h2>👤 ${esc(alias)} · ${esc(courseName(course))}</h2>
      <button class="btn btn-ghost no-print" onclick="this.closest('section').hidden=true">Cerrar</button></div>
      ${table("st-detail", [
        { key: "game", label: "Juego", render: (g) => esc(gameName(g.game)), sort: (g) => gameName(g.game) },
        { key: "tries", label: "Intentos", num: true, defaultSort: true, dir: -1 },
        { key: "best", label: "Mejor", num: true, render: (g) => pctBadge(g.best) },
        { key: "lastPct", label: "Último", num: true, render: (g) => pctBadge(pct(g.last.score, g.last.total)), sort: (g) => pct(g.last.score, g.last.total) },
        { key: "sec", label: "Tiempo", num: true, render: (g) => fmtTime(g.sec) },
        { key: "lastDate", label: "Última vez", render: (g) => fmtDate(g.last.date), sort: (g) => g.last.date }
      ], Object.values(games))}
      <h3>❌ Lo que más falla</h3>
      ${fails.length ? `<ul class="fails-list">${fails.map(([q, n]) => `<li>${esc(q)} <span class="muted">(${n}×)</span></li>`).join("")}</ul>` : '<p class="muted">Sin fallos registrados. 🎉</p>'}`;
    d.scrollIntoView({ behavior: "smooth" });
  }

  function showGame(gameId) {
    const rows = filtered().filter((r) => r.game === gameId);
    const fails = topFails(rows, 20);
    const d = $("detail");
    d.hidden = false;
    d.innerHTML = `
      <div class="game-header"><h2>🎮 ${esc(gameName(gameId))}</h2>
      <button class="btn btn-ghost no-print" onclick="this.closest('section').hidden=true">Cerrar</button></div>
      <h3>Preguntas más falladas</h3>
      ${fails.length ? `<ul class="fails-list">${fails.map(([q, n]) => `<li>${esc(q)} <span class="muted">(${n} ${n === 1 ? "fallo" : "fallos"})</span></li>`).join("")}</ul>` : '<p class="muted">Sin fallos registrados.</p>'}`;
    d.scrollIntoView({ behavior: "smooth" });
  }

  function exportCSV() {
    const rows = filtered();
    const head = ["Fecha", "Alias", "Curso", "Juego", "Aciertos", "Total", "Porcentaje", "Estrellas", "Segundos", "Fallos"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [head.map(q).join(";")].concat(rows.map((r) => [
      fmtDate(r.date), r.alias, courseName(r.course), gameName(r.game), r.score, r.total,
      pct(r.score, r.total), r.stars, Math.round(r.seconds || 0), (r.fails || []).join(" | ")
    ].map(q).join(";")));
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `progreso-teacher-fran-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Si ya entró en esta pestaña, cargar directamente
  const saved = Teacher.get();
  if (saved) tryLogin(saved, true);
})();
