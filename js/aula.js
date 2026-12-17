// ==============================================
//  AULA DE CADA CURSO
// ==============================================
// Cada curso tiene su carpeta (/1eso/, /4eso/…) con un index.html mínimo
// que carga este archivo. El contenido propio del curso (unidades, libro,
// vocabulario) está en data/cursos/<curso>.json.
(function () {
  const COURSE = document.body.dataset.course;
  const C = COURSES[COURSE];
  const $ = (id) => document.getElementById(id);
  const main = document.querySelector("main");
  let content = { units: [], reading: null, vocab: [] };
  let tab = (location.hash || "#inicio").slice(1);

  document.documentElement.style.setProperty("--course", C.color);
  document.title = `${C.name} · Teacher Fran`;
  $("aula-title").textContent = `${C.emoji} ${C.name}`;
  $("aula-sub").textContent = C.desc;

  const player = Player.get();
  const teacher = !!Teacher.get();
  const isMine = player && player.course === COURSE;

  // ---------- Arranque ----------
  fetch(`${ROOT}data/cursos/${COURSE}.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((data) => {
      content = Object.assign(content, data || {});
      if (COURSE === "todos") return renderTodos();
      if (isMine) return startAula();
      if (teacher) return startAula(true);
      if (player) return renderOtherCourse();
      renderLogin();
    });

  // ═════════════ ENTRAR ═════════════
  function renderLogin(firstTime = false, msg = "") {
    $("aula-user").innerHTML = "";
    main.innerHTML = `
      <section class="card login-card">
        <h2>${firstTime ? "👋 Primera vez: crea tu PIN" : "🔑 Entra en tu aula"}</h2>
        <p class="hint">${firstTime
          ? "Escribe tu alias, el <strong>código del curso</strong> que te da el profe y elige un PIN de 4 a 6 números. ¡No lo olvides!"
          : "Escribe tu <strong>alias</strong> (el que te dio el profe) y tu <strong>PIN</strong>."}</p>
        <form id="login-form" class="stack-form" autocomplete="off">
          <label>Alias<input id="l-alias" maxlength="20" required placeholder="Ej. Tiger23" autocapitalize="off"></label>
          ${firstTime ? `<label>Código del curso<input id="l-code" maxlength="20" required placeholder="Ej. LION123" autocapitalize="characters"></label>` : ""}
          <label>${firstTime ? "Nuevo PIN (4-6 números)" : "PIN"}<input id="l-pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required placeholder="••••"></label>
          ${firstTime ? `<label>Repite el PIN<input id="l-pin2" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required placeholder="••••"></label>` : ""}
          <button class="btn" id="l-btn" type="submit">${firstTime ? "Crear PIN y entrar" : "Entrar · Let's go!"}</button>
        </form>
        <p class="form-msg ${msg ? "bad" : ""}" id="l-msg">${esc(msg)}</p>
        <p class="switch">${firstTime
          ? `¿Ya tienes PIN? <a href="#" id="l-switch">Entrar normal</a>`
          : `¿Es tu primera vez? <a href="#" id="l-switch">Crea tu PIN</a>`}</p>
      </section>`;

    $("l-switch").addEventListener("click", (e) => { e.preventDefault(); renderLogin(!firstTime); });
    $("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pin = $("l-pin").value.trim();
      if (firstTime && pin !== $("l-pin2").value.trim()) return showMsg("❌ Los dos PIN no coinciden.");
      if (!/^\d{4,6}$/.test(pin)) return showMsg("❌ El PIN tiene que tener de 4 a 6 números.");
      const btn = $("l-btn");
      btn.disabled = true;
      btn.textContent = "Comprobando…";
      const res = await Player.login({ course: COURSE, alias: $("l-alias").value, pin, code: firstTime ? $("l-code").value : undefined });
      btn.disabled = false;
      btn.textContent = firstTime ? "Crear PIN y entrar" : "Entrar · Let's go!";
      if (res.ok) {
        if (res.created) sessionStorage.setItem("tf_welcome", "1");
        location.reload();
        return;
      }
      if (res.error === "needcode") return renderLogin(true, "Aún no tienes PIN: créalo ahora con el código del curso.");
      const M = {
        alias: "❌ Ese alias no está en la lista de este curso. Revisa cómo se escribe o pregunta al profe.",
        pin: `❌ PIN incorrecto.${res.left !== undefined ? ` Te quedan ${res.left} intentos.` : ""}`,
        locked: "⛔ Demasiados intentos. Espera 10 minutos o pide al profe que resetee tu PIN.",
        code: "❌ El código del curso no es correcto.",
        pinformat: "❌ El PIN tiene que tener de 4 a 6 números.",
        inactive: "⛔ Tu alias está desactivado. Habla con el profe.",
        network: "⚠ No hay conexión. Inténtalo en un momento.",
        course: "⚠ Curso no válido."
      };
      showMsg(M[res.error] || "⚠ Algo ha fallado. Inténtalo otra vez.");
    });
    setTimeout(() => $("l-alias")?.focus(), 50);

    function showMsg(t) { $("l-msg").textContent = t; $("l-msg").className = "form-msg bad"; }
  }

  function renderOtherCourse() {
    main.innerHTML = `
      <section class="card locked-card">
        <div class="lock-emoji">🚪</div>
        <h2>Esta no es tu aula</h2>
        <p class="hint">Has entrado como <strong>${esc(player.alias)}</strong> en ${esc(COURSES[player.course]?.name || "")}.</p>
        <p><a class="btn" href="${ROOT}${player.course}/">Ir a mi aula</a>
           <button class="btn btn-ghost" id="switch-user">Entrar con otro alias</button></p>
      </section>`;
    $("switch-user").addEventListener("click", () => { Player.logout(); location.reload(); });
  }

  // ═════════════ AULA ═════════════
  async function startAula(preview = false) {
    renderUserChip(preview);
    if (preview) {
      main.insertAdjacentHTML("beforebegin", `<div class="preview-banner">👩‍🏫 Vista del profesor: ves todas las actividades, sin progreso de alumno.</div>`);
    }
    renderTabs(preview);
    render(preview);

    if (!preview) {
      if (sessionStorage.getItem("tf_welcome")) {
        sessionStorage.removeItem("tf_welcome");
        toast("🎉 ¡PIN creado! Recuérdalo para la próxima vez.", "ok");
      }
      const fresh = await Sync.refresh();
      if (fresh && fresh.expired) return renderLogin(false, "Tu sesión ha caducado. Vuelve a entrar.");
      if (fresh) { renderUserChip(); renderTabs(); render(); }
    }
  }

  function me() { return Sync.cached() || {}; }

  function renderUserChip(preview) {
    if (preview) { $("aula-user").innerHTML = `<span class="chip">👩‍🏫 Vista del profesor</span>`; return; }
    const pend = Outbox.pending();
    $("aula-user").innerHTML = `
      <span class="chip">👤 ${esc(player.alias)}</span>
      <span class="chip">⭐ ${Progress.totalStars()}</span>
      ${pend ? `<span class="chip warn" title="Se enviarán al volver la conexión">⏳ ${pend} por enviar</span>` : ""}
      <button class="chip chip-btn" id="logout">Salir</button>`;
    $("logout").addEventListener("click", () => { Player.logout(); location.reload(); });
  }

  function tabsList(preview) {
    const t = [["inicio", "🏠 Inicio"], ["unidades", "📚 Unidades"]];
    if (content.reading) t.push(["lector", "📖 Proyecto lector"]);
    if (content.vocab && content.vocab.length) t.push(["vocabulario", "🔤 Vocabulario"]);
    if (!preview) t.push(["progreso", "⭐ Mi progreso"]);
    if (!preview && me().ranking) t.push(["ranking", "🏆 Ranking"]);
    return t;
  }

  function renderTabs(preview) {
    const list = tabsList(preview);
    if (!list.some(([id]) => id === tab)) tab = "inicio";
    let bar = $("aula-tabs");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "aula-tabs";
      bar.className = "aula-tabs";
      main.parentNode.insertBefore(bar, main);
    }
    bar.innerHTML = list.map(([id, label]) => `<a href="#${id}" class="aula-tab${id === tab ? " active" : ""}" data-tab="${id}">${label}</a>`).join("");
    bar.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "center" });
    bar.onclick = (e) => {
      const a = e.target.closest(".aula-tab");
      if (!a) return;
      e.preventDefault();
      tab = a.dataset.tab;
      history.replaceState(null, "", "#" + tab);
      renderTabs(preview);
      render(preview);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  }

  function courseGames() { return GAMES.filter((g) => inCourse(g, COURSE) && canPlay(g)); }

  function render(preview) {
    const views = { inicio: viewInicio, unidades: viewUnidades, lector: viewLector, vocabulario: viewVocab, progreso: viewProgreso, ranking: viewRanking };
    main.innerHTML = "";
    (views[tab] || viewInicio)(preview);
  }

  // ---------- 🏠 Inicio ----------
  function viewInicio(preview) {
    const m = me();
    const welcome = m.welcome || content.welcome || "";
    const notices = (m.notices || []).filter((n) => n.type !== "tarea");
    const tasks = (m.notices || []).filter((n) => n.type === "tarea");
    const bests = preview ? {} : Progress.bests();
    const answered = new Set(Answers.list().map((a) => a.activity));
    const games = courseGames();

    let html = "";
    if (welcome) html += `<section class="card welcome-card"><p>${esc(welcome)}</p></section>`;

    // Avisos
    if (notices.length) {
      html += `<h2 class="section-title">📣 Avisos</h2><div class="notice-list">` +
        notices.map((n) => `<div class="notice"><h3>${esc(n.title)}</h3>${n.text ? `<p>${esc(n.text).replace(/\n/g, "<br>")}</p>` : ""}</div>`).join("") + `</div>`;
    }

    // Tareas
    if (tasks.length) {
      html += `<h2 class="section-title">📌 Tareas</h2><div class="task-list">` + tasks.map((t) => {
        const g = GAMES.find((x) => x.id === t.activity);
        const done = !preview && t.activity && (bests[t.activity] || answered.has(t.activity));
        const late = t.due && !done && new Date(t.due + "T23:59:59") < new Date();
        return `<div class="task ${done ? "done" : late ? "late" : ""}">
          <span class="task-check">${done ? "✅" : late ? "⏰" : "⬜"}</span>
          <div class="task-body"><strong>${esc(t.title)}</strong>
            ${t.text ? `<p>${esc(t.text)}</p>` : ""}
            <p class="task-meta">${t.due ? `Entrega: ${fmtDay(t.due)}` : ""}${done ? " · ¡Hecha!" : late ? " · Fuera de plazo" : ""}</p>
          </div>
          ${g && canPlay(g) ? `<a class="btn btn-small" href="${ROOT}${gameHref(g)}">${done ? "Repetir" : "Hacer"}</a>` : ""}
        </div>`;
      }).join("") + `</div>`;
    }

    // Continúa
    if (!preview) {
      const next = games.find((g) => !bests[g.id] && !answered.has(g.id));
      if (next) {
        html += `<h2 class="section-title">▶️ Continúa</h2><div class="games" id="next-box"></div>`;
      }
    }

    html += `<h2 class="section-title">🆕 Novedades</h2><div class="games" id="latest-box"></div>`;
    main.innerHTML = html || `<p class="hint">Todavía no hay nada por aquí.</p>`;

    if (!preview) {
      const next = games.find((g) => !bests[g.id] && !answered.has(g.id));
      if (next) $("next-box").appendChild(gameCard(next));
    }
    const latest = games.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 4);
    latest.forEach((g) => $("latest-box").appendChild(gameCard(g)));
    if (!latest.length) $("latest-box").innerHTML = `<p class="hint">Pronto habrá actividades.</p>`;
  }

  // ---------- 📚 Unidades ----------
  function viewUnidades(preview) {
    const games = courseGames().filter((g) => g.unit !== "lector" || !content.reading);
    const bests = preview ? {} : Progress.bests();
    const units = (content.units || []).slice();
    const known = new Set(units.map((u) => u.id));
    if (games.some((g) => !g.unit || !known.has(g.unit))) units.push({ id: "__otros", title: "Otras actividades" });

    main.innerHTML = units.map((u, i) => {
      const list = games.filter((g) => (u.id === "__otros" ? !g.unit || !known.has(g.unit) : g.unit === u.id));
      if (!list.length && u.id === "__otros") return "";
      const done = list.filter((g) => bests[g.id]).length;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      return `<section class="unit card">
        <div class="unit-head">
          <div><h2>${esc(u.title)}</h2>${u.desc ? `<p class="hint">${esc(u.desc)}</p>` : ""}</div>
          ${!preview && list.length ? `<div class="unit-progress"><div class="bar"><div style="width:${pct}%"></div></div><span>${done}/${list.length}</span></div>` : ""}
        </div>
        <div class="games" data-unit="${i}"></div>
        ${list.length ? "" : `<p class="hint">Todavía no hay actividades en esta unidad.</p>`}
      </section>`;
    }).join("") || `<p class="hint">Todavía no hay actividades.</p>`;

    units.forEach((u, i) => {
      const box = main.querySelector(`[data-unit="${i}"]`);
      if (!box) return;
      games.filter((g) => (u.id === "__otros" ? !g.unit || !known.has(g.unit) : g.unit === u.id)).forEach((g) => box.appendChild(gameCard(g)));
    });
  }

  // ---------- 📖 Proyecto lector ----------
  function viewLector(preview) {
    const r = content.reading;
    const games = courseGames();
    const byId = Object.fromEntries(games.map((g) => [g.id, g]));
    const lectorGames = games.filter((g) => g.unit === "lector");
    const used = new Set();

    main.innerHTML = `
      <section class="card book-card">
        <div class="book-cover" style="--c:${esc(r.color || C.color)}"><span>${esc(r.emoji || "📖")}</span></div>
        <div>
          <h2>${esc(r.title)}</h2>
          <p class="book-author">${esc(r.author || "")}</p>
          ${r.desc ? `<p>${esc(r.desc)}</p>` : ""}
          ${r.how ? `<p class="hint">${esc(r.how)}</p>` : ""}
        </div>
      </section>
      ${(r.chapters || []).map((ch, i) => `
        <section class="card chapter">
          <h3><span class="ch-num">${i + 1}</span> ${esc(ch.title)}</h3>
          ${ch.summary ? `<p>${esc(ch.summary)}</p>` : ""}
          ${ch.words ? `<p class="ch-words">🔤 ${ch.words.map(esc).join(" · ")}</p>` : ""}
          <div class="games" data-ch="${i}"></div>
        </section>`).join("")}
      ${r.film ? `<section class="card film-card"><h3>🎬 ${esc(r.film.title)}</h3>${r.film.note ? `<p>${esc(r.film.note)}</p>` : ""}</section>` : ""}
      <h2 class="section-title">🎮 Actividades del libro</h2>
      <div class="games" id="lector-games"></div>`;

    (r.chapters || []).forEach((ch, i) => {
      const box = main.querySelector(`[data-ch="${i}"]`);
      (ch.activities || []).forEach((id) => { if (byId[id]) { box.appendChild(gameCard(byId[id])); used.add(id); } });
    });
    const rest = lectorGames.filter((g) => !used.has(g.id));
    rest.forEach((g) => $("lector-games").appendChild(gameCard(g)));
    if (!rest.length) $("lector-games").previousElementSibling.remove();
  }

  // ---------- 🔤 Vocabulario ----------
  function viewVocab(preview) {
    const bests = preview ? {} : Progress.bests();
    main.innerHTML = `<p class="hint center">Pulsa 🔊 para escuchar cada palabra. Practica con los juegos de cada lista.</p>` +
      content.vocab.map((list) => {
        const modes = [["flashcards", "🃏 Tarjetas"], ["match", "🧩 Emparejar"], ["dictation", "🎧 Escribir"], ["wordsearch", "🔍 Sopa"]];
        return `<section class="card vocab-list">
          <div class="unit-head"><h2>${esc(list.emoji || "🔤")} ${esc(list.title)}</h2><span class="muted">${list.words.length} palabras</span></div>
          <div class="word-grid">${list.words.map((w) => `
            <button class="word" data-say="${esc(w.en)}" title="Escuchar">
              <span class="w-emoji">${esc(w.emoji || "")}</span>
              <span class="w-en">${esc(w.en)}</span>
              <span class="w-es">${esc(w.es)}</span>
            </button>`).join("")}</div>
          <div class="practice">${modes.map(([mode, label]) => {
            const b = bests[`vocab-${COURSE}-${list.id}-${mode}`];
            return `<a class="btn btn-ghost btn-small" href="${ROOT}games/play.html?vocab=${COURSE}:${encodeURIComponent(list.id)}&mode=${mode}">${label}${b ? ` <small>${"⭐".repeat(b.stars)}</small>` : ""}</a>`;
          }).join("")}</div>
        </section>`;
      }).join("");
    main.querySelectorAll(".word").forEach((b) => b.addEventListener("click", () => speak(b.dataset.say)));
  }

  // ---------- ⭐ Mi progreso ----------
  function viewProgreso() {
    const bests = Progress.bests();
    const plays = Progress.plays();
    const answers = Answers.list();
    const games = courseGames();
    const doneGames = games.filter((g) => bests[g.id]).length;
    const seconds = plays.reduce((s, p) => s + (Number(p.seconds) || 0), 0);
    const badges = computeBadges(plays, bests, answers, games);

    main.innerHTML = `
      <div class="stats">
        <div class="stat"><div class="n">⭐ ${Progress.totalStars()}</div><div class="l">estrellas</div></div>
        <div class="stat"><div class="n">${doneGames}/${games.length}</div><div class="l">actividades hechas</div></div>
        <div class="stat"><div class="n">${plays.length}</div><div class="l">partidas</div></div>
        <div class="stat"><div class="n">${seconds < 60 ? Math.round(seconds) + " s" : Math.round(seconds / 60) + " min"}</div><div class="l">practicando</div></div>
      </div>
      <h2 class="section-title">🏅 Insignias</h2>
      <div class="badges">${badges.map((b) => `
        <div class="badge-card ${b.got ? "got" : ""}" title="${esc(b.how)}">
          <span class="b-emoji">${b.emoji}</span><strong>${esc(b.name)}</strong><small>${esc(b.how)}</small>
        </div>`).join("")}</div>
      <h2 class="section-title">📊 Por actividad</h2>
      <section class="card"><div class="table-wrap"><table class="data">
        <thead><tr><th>Actividad</th><th class="num">Intentos</th><th class="num">Mejor</th><th>Estrellas</th><th>Última vez</th></tr></thead>
        <tbody>${games.filter((g) => bests[g.id]).map((g) => {
          const b = bests[g.id];
          return `<tr><td>${esc(g.emoji)} ${esc(g.title)}</td><td class="num">${b.tries}</td><td class="num">${b.pct}%</td><td>${"⭐".repeat(b.stars)}${"☆".repeat(3 - b.stars)}</td><td>${fmtDay(b.last)}</td></tr>`;
        }).join("") || `<tr><td colspan="5" class="muted">Aún no has jugado. ¡Empieza por la pestaña Inicio!</td></tr>`}</tbody>
      </table></div></section>
      ${answers.length ? `<h2 class="section-title">✍️ Mis writings</h2>` + answers.slice().reverse().map((a) => {
        const g = GAMES.find((x) => x.id === a.activity);
        return `<section class="card answer-card">
          <p class="muted">${esc(g ? g.title : a.activity)} · ${fmtDay(a.date)}</p>
          ${a.question ? `<p><strong>${esc(a.question)}</strong></p>` : ""}
          <p class="answer-text">${esc(a.text).replace(/\n/g, "<br>")}</p>
          ${a.comment ? `<div class="teacher-comment">👩‍🏫 ${esc(a.comment).replace(/\n/g, "<br>")}</div>` : `<p class="muted small">Pendiente de comentario del profe.</p>`}
        </section>`;
      }).join("") : ""}
      <p class="muted small center">${me().syncedAt ? `Sincronizado: ${new Date(me().syncedAt).toLocaleString("es-ES")}` : "Sin sincronizar todavía."}</p>`;
  }

  function computeBadges(plays, bests, answers, games) {
    const days = new Set(plays.map((p) => String(p.date).slice(0, 10)));
    const stars = Object.values(bests).reduce((s, b) => s + b.stars, 0);
    const perfect = plays.some((p) => p.total && Number(p.score) === Number(p.total));
    const threeStars = Object.values(bests).filter((b) => b.stars === 3).length;
    const vocabModes = new Set(Object.keys(bests).filter((k) => k.startsWith("vocab-")).map((k) => k.split("-").pop()));
    const unitDone = (content.units || []).some((u) => {
      const l = games.filter((g) => g.unit === u.id);
      return l.length && l.every((g) => bests[g.id]);
    });
    const lector = games.filter((g) => g.unit === "lector");
    return [
      { emoji: "🎯", name: "Primer paso",  how: "Juega tu primera partida",        got: plays.length >= 1 },
      { emoji: "💯", name: "Perfecto",     how: "Saca un 100% en una actividad",    got: perfect },
      { emoji: "⭐", name: "Coleccionista", how: "Consigue 10 estrellas",           got: stars >= 10 },
      { emoji: "🌟", name: "Superestrella", how: "Consigue 30 estrellas",           got: stars >= 30 },
      { emoji: "🏆", name: "Triple",       how: "3 estrellas en 5 actividades",     got: threeStars >= 5 },
      { emoji: "🎮", name: "Jugón",        how: "Juega 20 partidas",                got: plays.length >= 20 },
      { emoji: "📅", name: "Constante",    how: "Practica 5 días distintos",        got: days.size >= 5 },
      { emoji: "🔤", name: "Palabrero",    how: "Practica vocabulario de 3 formas", got: vocabModes.size >= 3 },
      { emoji: "✍️", name: "Escritor",     how: "Envía un writing",                 got: answers.length >= 1 },
      { emoji: "📚", name: "Unidad completa", how: "Haz todas las actividades de una unidad", got: unitDone },
      ...(lector.length ? [{ emoji: "📖", name: "Lector", how: "Haz todas las actividades del libro", got: lector.every((g) => bests[g.id] || answers.some((a) => a.activity === g.id)) }] : [])
    ];
  }

  // ---------- 🏆 Ranking ----------
  async function viewRanking() {
    main.innerHTML = `<section class="card"><p class="hint">Cargando ranking…</p></section>`;
    let res;
    try { res = await Api.call({ action: "ranking", token: player.token }); } catch (e) { res = null; }
    if (tab !== "ranking") return;
    if (!res || !res.ok) { main.innerHTML = `<section class="card"><p class="hint">No se pudo cargar el ranking ahora mismo.</p></section>`; return; }
    const medals = ["🥇", "🥈", "🥉"];
    main.innerHTML = `<section class="card ranking">
      <h2>🏆 Ranking de ${esc(C.name)}</h2>
      <p class="hint">Estrellas = suma de tu mejor resultado en cada actividad.</p>
      <ol class="rank-list">${res.list.map((r, i) => `
        <li class="${r.alias.toLowerCase() === player.alias.toLowerCase() ? "me" : ""}">
          <span class="pos">${medals[i] || i + 1}</span>
          <span class="who">${esc(r.alias)}</span>
          <span class="score">⭐ ${r.stars}</span>
          <span class="muted small">${r.games} act.</span>
        </li>`).join("") || `<li class="muted">Todavía no hay partidas.</li>`}</ol>
    </section>`;
  }

  // ---------- Para todos ----------
  function renderTodos() {
    if (!player && !teacher) {
      main.innerHTML = `<section class="card locked-card"><div class="lock-emoji">🔒</div>
        <h2>Entra primero en tu aula</h2><p class="hint">Estas actividades son para alumnos de cualquier curso.</p>
        <a class="btn" href="${ROOT}index.html">Elegir mi curso</a></section>`;
      return;
    }
    if (player) renderUserChip(); else renderUserChip(true);
    main.innerHTML = `<div class="games" id="todos-games"></div>`;
    const list = GAMES.filter((g) => inCourse(g, "todos") && canPlay(g));
    list.forEach((g) => $("todos-games").appendChild(gameCard(g)));
    if (!list.length) main.innerHTML = `<p class="hint">Pronto habrá actividades.</p>`;
  }

  // ---------- utilidades ----------
  function speak(text) {
    if (!("speechSynthesis" in window)) return toast("Tu navegador no puede leer en voz alta.");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.9;
    const v = speechSynthesis.getVoices().find((v) => /^en(-|_)GB/i.test(v.lang)) || speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  window.addEventListener("hashchange", () => {
    const t = location.hash.slice(1);
    if (t && t !== tab && $("aula-tabs")) { tab = t; renderTabs(!isMine); render(!isMine); }
  });
})();
