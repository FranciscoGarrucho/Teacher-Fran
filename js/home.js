// Lógica de la portada
(function () {
  const $ = (id) => document.getElementById(id);

  // Desplegable de cursos (sin "Para todos")
  Object.entries(COURSES).forEach(([id, c]) => {
    if (id === "todos") return;
    const o = document.createElement("option");
    o.value = id;
    o.textContent = c.name;
    $("course-input").appendChild(o);
  });

  function renderPlayer() {
    const player = Player.get();
    $("player-login").hidden = !!player;
    $("player-info").hidden = !player;
    if (player) {
      $("player-alias").textContent = player.alias;
      $("player-course").textContent = COURSES[player.course]?.name || "";
      $("player-stars").textContent = Progress.totalStars(player.alias);
      $("my-course-btn").href = `curso.html?c=${player.course}`;
    }
  }

  function renderIndex() {
    const box = $("course-index");
    box.innerHTML = "";
    Object.entries(COURSES).forEach(([id, c]) => {
      const n = GAMES.filter((g) => inCourse(g, id)).length;
      const open = canSee(id);
      const a = document.createElement("a");
      a.className = "course-card" + (open ? "" : " locked");
      a.href = open ? `curso.html?c=${id}` : "#";
      a.innerHTML = `<span class="emoji"></span><h3></h3><p></p><span class="count"></span>`;
      a.querySelector(".emoji").textContent = open ? c.emoji : "🔒";
      a.querySelector("h3").textContent = c.name;
      a.querySelector("p").textContent = c.desc;
      a.querySelector(".count").textContent = open
        ? `${n} ${n === 1 ? "actividad" : "actividades"}`
        : "Necesitas el código de este curso";
      box.appendChild(a);
    });
  }

  // Novedades y buscador: solo lo que el visitante puede abrir
  const visibleGames = () => GAMES.filter(canPlay);

  function renderLatest() {
    const box = $("latest");
    box.innerHTML = "";
    const list = visibleGames()
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 4);
    if (!list.length) box.innerHTML = '<p class="hint">Entra con tu alias y el código de tu curso para ver tus actividades.</p>';
    list.forEach((g) => box.appendChild(gameCard(g, "")));
  }

  function renderSearch() {
    const q = $("search").value.trim().toLowerCase();
    const box = $("search-results");
    box.innerHTML = "";
    if (q.length < 2) return;
    const hits = visibleGames().filter((g) => (g.title + " " + g.desc).toLowerCase().includes(q));
    if (!hits.length) box.innerHTML = '<p class="hint">No hay resultados.</p>';
    hits.forEach((g) => box.appendChild(gameCard(g, "")));
  }

  function renderAll() {
    renderPlayer();
    renderIndex();
    renderLatest();
    renderSearch();
  }

  const MESSAGES = {
    code: "❌ Ese código no es el de ese curso. Pídeselo al profe.",
    alias: "❌ Escribe un alias válido (letras y números).",
    course: "❌ Elige tu curso.",
    network: "⚠ No hay conexión con el servidor. Inténtalo en un momento.",
    server: "⚠ Algo ha fallado. Inténtalo otra vez."
  };

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("login-btn");
    const msg = $("login-msg");
    btn.disabled = true;
    btn.textContent = "Comprobando…";
    msg.textContent = "";
    msg.className = "form-msg";

    const res = await Player.login($("alias-input").value, $("course-input").value, $("code-input").value);

    btn.disabled = false;
    btn.textContent = "Entrar · Let's go!";
    if (!res.ok) {
      msg.textContent = MESSAGES[res.error] || MESSAGES.server;
      msg.className = "form-msg bad";
      return;
    }
    location.reload(); // recarga para actualizar menú y accesos
  });

  $("logout-btn").addEventListener("click", () => { Player.clear(); location.reload(); });
  $("search").addEventListener("input", renderSearch);

  renderAll();
})();
