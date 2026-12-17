// Lógica de la portada
(function () {
  const $ = (id) => document.getElementById(id);

  // Rellenar el desplegable de cursos (sin "Para todos")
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
      const n = GAMES.filter((g) => g.course === id).length;
      const a = document.createElement("a");
      a.className = "course-card";
      a.href = `curso.html?c=${id}`;
      a.innerHTML = `<span class="emoji"></span><h3></h3><p></p><span class="count"></span>`;
      a.querySelector(".emoji").textContent = c.emoji;
      a.querySelector("h3").textContent = c.name;
      a.querySelector("p").textContent = c.desc;
      a.querySelector(".count").textContent = `${n} ${n === 1 ? "actividad" : "actividades"}`;
      box.appendChild(a);
    });
  }

  function renderLatest() {
    const box = $("latest");
    box.innerHTML = "";
    GAMES.slice()
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 4)
      .forEach((g) => box.appendChild(gameCard(g, "")));
  }

  function renderSearch() {
    const q = $("search").value.trim().toLowerCase();
    const box = $("search-results");
    box.innerHTML = "";
    if (q.length < 2) return;
    const hits = GAMES.filter((g) =>
      (g.title + " " + g.desc + " " + (COURSES[g.course]?.name || "")).toLowerCase().includes(q)
    );
    if (!hits.length) box.innerHTML = '<p class="hint">No hay resultados.</p>';
    hits.forEach((g) => box.appendChild(gameCard(g, "")));
  }

  $("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const alias = $("alias-input").value;
    const course = $("course-input").value;
    if (!alias.trim() || !course) return;
    Player.set(alias, course);
    renderPlayer();
  });

  $("logout-btn").addEventListener("click", () => { Player.clear(); renderPlayer(); });
  $("search").addEventListener("input", renderSearch);

  renderPlayer();
  renderIndex();
  renderLatest();
})();
