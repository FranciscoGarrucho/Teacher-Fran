// ==============================================
//  JUGADOR Y PROGRESO
// ==============================================
// El progreso se guarda en dos sitios:
//  1) En el navegador (localStorage), para que el alumno
//     vea sus estrellas al volver.
//  2) En tu hoja de cálculo del Drive del cole, a través
//     de Apps Script (si CONFIG.APPS_SCRIPT_URL está puesta).

const Player = {
  KEY: "tf_player",

  get() {
    try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; }
  },

  set(alias, course) {
    const clean = String(alias).trim().replace(/[^\p{L}\p{N}_\- ]/gu, "").slice(0, 20);
    const player = { alias: clean, course };
    try { localStorage.setItem(this.KEY, JSON.stringify(player)); } catch (e) {}
    return player;
  },

  clear() {
    try { localStorage.removeItem(this.KEY); } catch (e) {}
  }
};

const Progress = {
  key(alias) { return "tf_progress_" + alias.toLowerCase(); },

  all(alias) {
    try { return JSON.parse(localStorage.getItem(this.key(alias))) || {}; } catch (e) { return {}; }
  },

  best(alias, gameId) {
    return this.all(alias)[gameId] || null;
  },

  totalStars(alias) {
    return Object.values(this.all(alias)).reduce((sum, r) => sum + (r.stars || 0), 0);
  },

  // Guarda el resultado de una partida. Responde AL INSTANTE:
  //   "saved"      → guardado y en cola para enviarse a la hoja del profe
  //   "local-only" → solo en el navegador (no hay URL de Apps Script)
  // El envío a la hoja se hace en segundo plano y se reintenta si falla.
  async save(player, gameId, score, total) {
    const stars = Progress.starsFor(score, total);

    // 1) Navegador: guardamos solo la mejor puntuación
    const data = this.all(player.alias);
    const prev = data[gameId];
    if (!prev || score > prev.score) {
      data[gameId] = { score, total, stars, date: new Date().toISOString() };
      try { localStorage.setItem(this.key(player.alias), JSON.stringify(data)); } catch (e) {}
    }

    // 2) Hoja de cálculo: a la cola de envíos, sin esperar
    if (!CONFIG.APPS_SCRIPT_URL) return "local-only";
    Outbox.add({ alias: player.alias, course: player.course, game: gameId, score, total, stars });
    Outbox.flush();
    return "saved";
  },

  // Atajo para tus creaciones HTML:  saveResult("mi-juego", 7, 10)
  // Devuelve un texto listo para mostrar al alumno.
  async quickSave(gameId, score, total) {
    const player = Player.get();
    if (!player) return "Entra con tu alias en la portada para guardar tu progreso.";
    const status = await this.save(player, gameId, score, total);
    return status === "saved" ? "✔ Progreso guardado" : "✔ Progreso guardado en este navegador";
  },

  starsFor(score, total) {
    const pct = total ? score / total : 0;
    if (pct >= 0.9) return 3;
    if (pct >= 0.6) return 2;
    if (pct > 0) return 1;
    return 0;
  }
};

// ==============================================
//  COLA DE ENVÍOS A LA HOJA (segundo plano + reintentos)
// ==============================================
// Cada resultado se apunta en la cola del navegador y se borra cuando
// llega a Apps Script. Si falla (sin internet, Google lento…), se
// reintenta solo la próxima vez que el alumno abra cualquier página.
const Outbox = {
  KEY: "tf_outbox",
  sending: false,

  list() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch (e) { return []; }
  },
  write(items) {
    try { localStorage.setItem(this.KEY, JSON.stringify(items.slice(-200))); } catch (e) {}
  },
  add(item) {
    item.uid = Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    this.write(this.list().concat(item));
  },

  async flush() {
    if (this.sending || !CONFIG.APPS_SCRIPT_URL) return;
    this.sending = true;
    try {
      for (const item of this.list()) {
        try {
          await fetch(CONFIG.APPS_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",      // Apps Script no devuelve cabeceras CORS; el envío funciona igual
            keepalive: true,      // sigue enviándose aunque el alumno cambie de página
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(item)
          });
          this.write(this.list().filter((x) => x.uid !== item.uid));
        } catch (e) {
          break; // sin conexión: se reintentará más tarde
        }
      }
    } finally {
      this.sending = false;
    }
  }
};

// Al abrir cualquier página, se envía lo que hubiera quedado pendiente
if (typeof window !== "undefined") {
  window.addEventListener("load", () => Outbox.flush());
}

// Función global sencilla para usar en cualquier creación HTML
function saveResult(gameId, score, total) {
  return Progress.quickSave(gameId, score, total);
}
