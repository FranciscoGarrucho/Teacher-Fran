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

  // Guarda el resultado de una partida. Devuelve una promesa con
  // "saved" | "local-only" | "error".
  async save(player, gameId, score, total) {
    const stars = Progress.starsFor(score, total);

    // 1) Navegador: guardamos solo la mejor puntuación
    const data = this.all(player.alias);
    const prev = data[gameId];
    if (!prev || score > prev.score) {
      data[gameId] = { score, total, stars, date: new Date().toISOString() };
      try { localStorage.setItem(this.key(player.alias), JSON.stringify(data)); } catch (e) {}
    }

    // 2) Hoja de cálculo vía Apps Script
    if (!CONFIG.APPS_SCRIPT_URL) return "local-only";
    try {
      await fetch(CONFIG.APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors", // Apps Script no devuelve cabeceras CORS; así el envío funciona igual
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          alias: player.alias,
          course: player.course,
          game: gameId,
          score,
          total,
          stars
        })
      });
      return "saved";
    } catch (e) {
      return "error";
    }
  },

  // Atajo para tus creaciones HTML:  saveResult("mi-juego", 7, 10)
  // Devuelve un texto listo para mostrar al alumno.
  async quickSave(gameId, score, total) {
    const player = Player.get();
    if (!player) return "Entra con tu alias en la portada para guardar tu progreso.";
    const status = await this.save(player, gameId, score, total);
    return status === "saved" ? "✔ Progreso enviado al profe" :
           status === "local-only" ? "✔ Progreso guardado en este navegador" :
           "⚠ No se pudo enviar el progreso. Avisa al profe.";
  },

  starsFor(score, total) {
    const pct = total ? score / total : 0;
    if (pct >= 0.9) return 3;
    if (pct >= 0.6) return 2;
    if (pct > 0) return 1;
    return 0;
  }
};

// Función global sencilla para usar en cualquier creación HTML
function saveResult(gameId, score, total) {
  return Progress.quickSave(gameId, score, total);
}
