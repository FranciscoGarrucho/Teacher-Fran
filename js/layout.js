// ==============================================
//  MENÚ DE NAVEGACIÓN COMÚN (se pinta en todas las páginas)
// ==============================================
// Cada página indica en <body data-root="..."> cómo llegar a la raíz:
//   portada → data-root=""     · games/ → "../"     · creaciones/x/ → "../../"
(function () {
  const root = document.body.dataset.root || "";
  const nav = document.createElement("nav");
  nav.className = "site-nav";

  const current = new URLSearchParams(location.search).get("c");
  const isHome = /(^|\/)(index\.html)?$/.test(location.pathname) && root === "";

  let links = `<a href="${root}index.html" class="brand">🍎 Teacher Fran</a><div class="nav-links">`;
  links += `<a href="${root}index.html"${isHome ? ' class="active"' : ""}>Inicio</a>`;
  Object.entries(COURSES).forEach(([id, c]) => {
    links += `<a href="${root}curso.html?c=${id}"${current === id ? ' class="active"' : ""}>${c.name}</a>`;
  });
  links += `</div><button class="nav-toggle" aria-label="Menú">☰</button>`;
  nav.innerHTML = links;

  nav.querySelector(".nav-toggle").addEventListener("click", () => nav.classList.toggle("open"));
  document.body.prepend(nav);
})();

// Crea la tarjeta de un juego/creación (la usan portada y páginas de curso)
function gameCard(g, root) {
  const player = Player.get();
  const a = document.createElement("a");
  a.className = "game-card";
  a.href = root + (g.url ? g.url : `games/quiz.html?id=${encodeURIComponent(g.id)}`);

  const best = player ? Progress.best(player.alias, g.id) : null;
  const starsTxt = best ? "⭐".repeat(best.stars) + ` ${best.score}/${best.total}` : "";
  const typeTxt = TYPES[g.type || (g.url ? "actividad" : "quiz")] || "";

  a.innerHTML = `
    <span class="emoji">${g.emoji}</span>
    <span class="type-tag"></span>
    <h3></h3>
    <p></p>
    <span class="best">${starsTxt}</span>`;
  a.querySelector(".type-tag").textContent = typeTxt;
  a.querySelector("h3").textContent = g.title;
  a.querySelector("p").textContent = g.desc;
  return a;
}
