// ==============================================
//  MENÚ, PIE, ACCESO Y PIEZAS COMUNES
// ==============================================
// Cada página indica en <body data-root="..."> cómo llegar a la raíz.
const ROOT = document.body.dataset.root || "";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

(function () {
  const nav = document.createElement("nav");
  nav.className = "site-nav";
  const here = location.pathname;
  const pageCourse = document.body.dataset.course || "";
  const isHome = ROOT === "" && /(\/|index\.html)$/.test(here) && !pageCourse;
  const isTeacherPage = /profesor\.html$/.test(here);
  const teacher = Teacher.get();
  const player = Player.get();

  let html = `<a href="${ROOT}index.html" class="brand"><img src="${ROOT}favicon.svg" alt="" width="30" height="30">Teacher Fran</a><div class="nav-links">`;
  html += `<a href="${ROOT}index.html"${isHome ? ' class="active"' : ""}>Inicio</a>`;
  Object.entries(COURSES).forEach(([id, c]) => {
    const mine = player && player.course === id;
    if (!(teacher || mine || (id === "todos" && player))) return;
    html += `<a href="${ROOT}${id}/"${pageCourse === id ? ' class="active"' : ""}>${mine && !teacher ? "🏠 Mi aula · " : ""}${c.short}</a>`;
  });
  if (teacher) html += `<a href="${ROOT}profesor.html"${isTeacherPage ? ' class="active"' : ""}>👩‍🏫 Profesor</a>`;
  html += `</div><button class="nav-toggle" aria-label="Menú">☰</button>`;
  nav.innerHTML = html;
  nav.querySelector(".nav-toggle").addEventListener("click", () => nav.classList.toggle("open"));
  document.body.prepend(nav);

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

  // Funcionar sin conexión (service worker)
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register(ROOT + "sw.js").catch(() => {});
  }
})();

// Aviso de "sin acceso". Devuelve true si se puede seguir.
// own = true en las creaciones HTML (tf.js): se oculta toda la página, aunque tenga su propio <main>.
function guardPage(allowed, courseId, own = false) {
  if (allowed) return true;
  let main = own ? null : document.querySelector("main");
  if (!main) {
    [...document.body.children].forEach((el) => {
      if (!el.matches("nav.site-nav, .footer, script")) el.style.display = "none";
    });
    main = document.createElement("main");
    main.className = "container";
    document.body.insertBefore(main, document.querySelector(".footer"));
  }
  const p = Player.get();
  const target = courseId && COURSES[courseId] ? `${ROOT}${courseId}/` : p ? `${ROOT}${p.course}/` : `${ROOT}index.html`;
  main.innerHTML = `
    <section class="card locked-card">
      <div class="lock-emoji">🔒</div>
      <h2>${p ? "Esta actividad no está en tu aula" : "Entra en tu aula primero"}</h2>
      <p class="hint">${p ? "Vuelve a tu aula para ver tus actividades." : "Necesitas tu alias y tu PIN para jugar."}</p>
      <a class="btn" href="${target}">${p ? "Ir a mi aula" : "Entrar"}</a>
    </section>`;
  return false;
}

// Tarjeta de actividad
function gameCard(g, opts = {}) {
  const playable = canPlay(g);
  const a = document.createElement("a");
  a.className = "game-card" + (playable ? "" : " locked") + (opts.compact ? " compact" : "");
  a.href = playable ? ROOT + gameHref(g) : "#";
  const best = Player.get() ? Progress.best(g.id) : null;
  const done = best && best.tries > 0;
  a.innerHTML = `
    ${done ? '<span class="done-tick" title="Hecho">✔</span>' : ""}
    <span class="emoji">${playable ? g.emoji : "🔒"}</span>
    <span class="type-tag">${esc(TYPES[gameEngine(g)] || "")}</span>
    <h3>${esc(g.title)}</h3>
    <p>${esc(g.desc)}</p>
    <span class="best">${best ? "⭐".repeat(best.stars) + "☆".repeat(3 - best.stars) + ` <small>${best.pct}%</small>` : ""}</span>`;
  return a;
}

// Mensajito flotante
function toast(text, type = "") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = text;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 2800);
}

// Fecha corta en español
function fmtDay(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
