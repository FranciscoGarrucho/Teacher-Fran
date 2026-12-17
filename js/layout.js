// ==============================================
//  MENÚ, PIE Y CONTROL DE ACCESO (comunes a todas las páginas)
// ==============================================
// Cada página indica en <body data-root="..."> cómo llegar a la raíz:
//   portada → ""     · games/ → "../"     · creaciones/x/ → "../../"
const ROOT = document.body.dataset.root || "";

(function () {
  const nav = document.createElement("nav");
  nav.className = "site-nav";

  const current = new URLSearchParams(location.search).get("c");
  const page = location.pathname.split("/").pop();
  const isHome = ROOT === "" && (page === "" || page === "index.html");
  const isTeacherPage = page === "profesor.html";
  const teacher = Teacher.get();

  let html = `<a href="${ROOT}index.html" class="brand">🍎 Teacher Fran</a><div class="nav-links">`;
  html += `<a href="${ROOT}index.html"${isHome ? ' class="active"' : ""}>Inicio</a>`;
  Object.entries(COURSES).forEach(([id, c]) => {
    if (!canSee(id)) return; // solo los cursos a los que tiene acceso
    html += `<a href="${ROOT}curso.html?c=${id}"${current === id ? ' class="active"' : ""}>${c.name}</a>`;
  });
  if (teacher) html += `<a href="${ROOT}profesor.html"${isTeacherPage ? ' class="active"' : ""}>👩‍🏫 Profesor</a>`;
  html += `</div><button class="nav-toggle" aria-label="Menú">☰</button>`;
  nav.innerHTML = html;
  nav.querySelector(".nav-toggle").addEventListener("click", () => nav.classList.toggle("open"));
  document.body.prepend(nav);

  // Enlace discreto a la zona del profesor en el pie
  const addFooterLinks = () => {
    const footer = document.querySelector(".footer");
    if (footer && !footer.querySelector(".footer-links")) {
      const p = document.createElement("p");
      p.className = "footer-links";
      p.innerHTML = `<a class="footer-link" href="${ROOT}privacidad.html">Privacidad</a>` +
        (isTeacherPage ? "" : ` · <a class="footer-link" href="${ROOT}profesor.html">Zona del profesor</a>`);
      footer.appendChild(p);
    }
  };
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", addFooterLinks);
  else addFooterLinks();
})();

// Muestra un aviso de "sin acceso" y oculta el contenido de la página.
// Devuelve true si el visitante puede seguir.
function guardPage(allowed) {
  if (allowed) return true;
  let main = document.querySelector("main");
  if (!main) {
    // Creaciones sin <main>: se oculta todo menos el menú y el pie
    [...document.body.children].forEach((el) => {
      if (!el.matches("nav.site-nav, .footer, script")) el.style.display = "none";
    });
    main = document.createElement("main");
    main.className = "container";
    document.body.insertBefore(main, document.querySelector(".footer"));
  }
  {
    main.innerHTML = `
      <section class="card locked-card">
        <div class="lock-emoji">🔒</div>
        <h2>Esta zona es de otro curso</h2>
        <p class="hint">Entra en la portada con el alias y el código de tu curso.</p>
        <a class="btn" href="${ROOT}index.html">Ir a la portada</a>
      </section>`;
  }
  return false;
}

// Crea la tarjeta de un juego/creación
function gameCard(g, root) {
  const player = Player.get();
  const playable = canPlay(g);
  const a = document.createElement("a");
  a.className = "game-card" + (playable ? "" : " locked");
  a.href = playable ? root + (g.url ? g.url : `games/quiz.html?id=${encodeURIComponent(g.id)}`) : "#";

  const best = player ? Progress.best(player.alias, g.id) : null;
  const starsTxt = best ? "⭐".repeat(best.stars) + ` ${best.score}/${best.total}` : "";
  const typeTxt = TYPES[g.type || (g.url ? "actividad" : "quiz")] || "";

  a.innerHTML = `
    <span class="emoji">${playable ? g.emoji : "🔒"}</span>
    <span class="type-tag"></span>
    <h3></h3>
    <p></p>
    <span class="best">${starsTxt}</span>`;
  a.querySelector(".type-tag").textContent = typeTxt;
  a.querySelector("h3").textContent = g.title;
  a.querySelector("p").textContent = g.desc;
  return a;
}
