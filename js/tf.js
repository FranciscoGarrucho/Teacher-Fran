// ==============================================
//  tf.js — UNA SOLA LÍNEA PARA TUS CREACIONES HTML
// ==============================================
// Pega esto justo antes de </body> en cualquier HTML tuyo dentro de creaciones/<carpeta>/:
//
//   <script src="../../js/tf.js" data-game="id-del-juego"></script>
//
// y tu página tendrá automáticamente:
//   · el menú de la web y el enlace de volver
//   · el control de acceso por curso (usa el id del catálogo)
//   · la función saveResult("id-del-juego", aciertos, total) para guardar el progreso
//
// Opcional: data-estilo="si" carga también el diseño completo de la web
// (botones, tarjetas, colores…) para que tu página tenga el mismo aspecto.
(function () {
  const me = document.currentScript;
  const src = me.getAttribute("src");
  const root = src.replace(/js\/tf\.js.*$/, "");
  const version = (src.match(/[?&]v=([^&]+)/) || [])[1] || "";
  const q = version ? "?v=" + version : "";
  const gameId = me.dataset.game || "";

  document.body.dataset.root = root;

  // Estilos
  const css = (file) => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = root + "css/" + file + q;
    document.head.appendChild(l);
  };
  const hasSiteCss = [...document.styleSheets].some((s) => (s.href || "").includes("/css/style.css"));
  if (me.dataset.estilo === "si" && !hasSiteCss) css("style.css");
  else if (!hasSiteCss) css("nav.css");

  // Icono de la pestaña
  if (!document.querySelector('link[rel="icon"]')) {
    const ic = document.createElement("link");
    ic.rel = "icon";
    ic.type = "image/svg+xml";
    ic.href = root + "favicon.svg";
    document.head.appendChild(ic);
  }

  // Pie de página (si la creación no tiene)
  if (!document.querySelector(".footer")) {
    const f = document.createElement("footer");
    f.className = "footer";
    f.innerHTML = "<p>Teacher Fran · Web de inglés</p>";
    document.body.appendChild(f);
  }

  // Carga en orden los scripts de la web
  const load = (file) => new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = root + "js/" + file + q;
    s.onload = resolve;
    s.onerror = reject;
    document.body.appendChild(s);
  });

  let ready;
  window.TF = { ready: new Promise((r) => (ready = r)) };
  // Por si la creación llama a saveResult antes de que todo cargue
  window.saveResult = async (...args) => { await window.TF.ready; return Progress.quickSave(...args); };

  ["config.js", "catalog.js", "progress.js", "layout.js"]
    .reduce((p, f) => p.then(() => load(f)), Promise.resolve())
    .then(() => {
      if (gameId) {
        const meta = GAMES.find((g) => g.id === gameId);
        if (meta && !canPlay(meta)) guardPage(false, null, true);
        if (meta && !document.title) document.title = meta.title + " · Teacher Fran";
      }
      ready();
      document.dispatchEvent(new Event("tf-ready"));
    })
    .catch(() => console.warn("tf.js: no se pudieron cargar los scripts de la web"));
})();
