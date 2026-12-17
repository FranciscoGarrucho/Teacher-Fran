// Portada: elegir aula
(function () {
  const $ = (id) => document.getElementById(id);
  const player = Player.get();
  const teacher = !!Teacher.get();

  if (player) {
    const c = COURSES[player.course];
    $("portal-me").hidden = false;
    $("portal-me").innerHTML = `
      <div class="portal-me-row">
        <div><h2>👋 Hi, ${esc(player.alias)}!</h2><p class="hint">Tu aula: ${esc(c ? c.name : "")} · ⭐ ${Progress.totalStars()} estrellas</p></div>
        <div><a class="btn" href="${player.course}/">Entrar en mi aula →</a>
        <button class="btn btn-ghost" id="logout-btn">Salir</button></div>
      </div>`;
    $("logout-btn").addEventListener("click", () => { Player.logout(); location.reload(); });
  }

  const box = $("course-index");
  Object.entries(COURSES).forEach(([id, c]) => {
    if (id === "todos" && !player && !teacher) return;
    const n = GAMES.filter((g) => inCourse(g, id)).length;
    const mine = player && player.course === id;
    const a = document.createElement("a");
    a.className = "course-card" + (mine ? " mine" : "");
    a.style.setProperty("--c", c.color);
    a.href = `${id}/`;
    a.innerHTML = `<span class="emoji"></span><h3></h3><p></p><span class="count"></span>`;
    a.querySelector(".emoji").textContent = c.emoji;
    a.querySelector("h3").textContent = c.name;
    a.querySelector("p").textContent = c.desc;
    a.querySelector(".count").textContent = mine ? "🏠 Tu aula" : `${n} ${n === 1 ? "actividad" : "actividades"}`;
    box.appendChild(a);
  });
})();
