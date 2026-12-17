// Lógica de la portada
(function () {
  const loginBox = document.getElementById("player-login");
  const infoBox = document.getElementById("player-info");
  const coursesBox = document.getElementById("courses");

  function render() {
    const player = Player.get();
    loginBox.hidden = !!player;
    infoBox.hidden = !player;

    if (player) {
      document.getElementById("player-alias").textContent = player.alias;
      document.getElementById("player-course").textContent = COURSES[player.course]?.name || "";
      document.getElementById("player-stars").textContent = Progress.totalStars(player.alias);
    }

    coursesBox.innerHTML = "";
    // Si hay jugador, su curso aparece primero
    const order = Object.keys(COURSES).sort((a, b) =>
      (player && a === player.course ? -1 : 0) - (player && b === player.course ? -1 : 0)
    );

    order.forEach((courseId) => {
      const course = COURSES[courseId];
      const games = GAMES.filter((g) => g.course === courseId);
      if (!games.length) return;

      const title = document.createElement("h2");
      title.className = "course-title";
      title.textContent = `${course.emoji} ${course.name}`;
      coursesBox.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "games";

      games.forEach((g) => {
        const a = document.createElement("a");
        a.className = "game-card" + (player ? "" : " locked");
        a.href = g.url ? g.url : `games/quiz.html?id=${encodeURIComponent(g.id)}`;

        const best = player ? Progress.best(player.alias, g.id) : null;
        const starsTxt = best ? "⭐".repeat(best.stars) + ` ${best.score}/${best.total}` : "";

        a.innerHTML = `
          <span class="emoji">${g.emoji}</span>
          <h3></h3>
          <p></p>
          <span class="best">${starsTxt}</span>`;
        a.querySelector("h3").textContent = g.title;
        a.querySelector("p").textContent = g.desc;
        grid.appendChild(a);
      });

      coursesBox.appendChild(grid);
    });
  }

  document.getElementById("login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const alias = document.getElementById("alias-input").value;
    const course = document.getElementById("course-input").value;
    if (!alias.trim() || !course) return;
    Player.set(alias, course);
    render();
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    Player.clear();
    render();
  });

  render();
})();
