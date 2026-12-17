// ==============================================
//  JUGADOR, ACCESO Y PROGRESO
// ==============================================
// · El alumno entra con alias + curso + código de su curso.
//   El código lo comprueba tu Apps Script (no está escrito en la web).
// · Cada partida se guarda al instante en el navegador y se envía
//   en segundo plano a tu hoja (con reintentos si falla).

// ---------- Llamadas a Apps Script que necesitan respuesta ----------
const Api = {
  async call(payload, timeoutMs = 20000) {
    if (!CONFIG.APPS_SCRIPT_URL) throw new Error("no-url");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // evita la comprobación CORS previa
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
};

// ---------- Alumno ----------
const Player = {
  KEY: "tf_player",

  get() {
    try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; }
  },

  cleanAlias(alias) {
    return String(alias).trim().replace(/[^\p{L}\p{N}_\- ]/gu, "").slice(0, 20);
  },

  // Comprueba el código con el servidor. Devuelve { ok, error }
  async login(alias, course, code) {
    const clean = this.cleanAlias(alias);
    if (!clean) return { ok: false, error: "alias" };
    code = String(code || "").trim().toUpperCase();
    let res;
    try {
      res = await Api.call({ action: "login", alias: clean, course, code });
    } catch (e) {
      return { ok: false, error: "network" };
    }
    if (!res || !res.ok) return { ok: false, error: (res && res.error) || "server" };
    const player = { alias: clean, course, code };
    try { localStorage.setItem(this.KEY, JSON.stringify(player)); } catch (e) {}
    return { ok: true, player };
  },

  clear() {
    try { localStorage.removeItem(this.KEY); } catch (e) {}
  }
};

// ---------- Profesor ----------
// La contraseña se guarda solo mientras la pestaña está abierta.
const Teacher = {
  KEY: "tf_teacher",
  get() { try { return sessionStorage.getItem(this.KEY); } catch (e) { return null; } },
  set(pw) { try { sessionStorage.setItem(this.KEY, pw); } catch (e) {} },
  clear() { try { sessionStorage.removeItem(this.KEY); } catch (e) {} }
};

// ¿Puede el visitante ver este curso?
function canSee(courseId) {
  if (courseId === "todos" || Teacher.get()) return true;
  const p = Player.get();
  return !!p && p.course === courseId;
}

// ¿Puede el visitante jugar este juego?
function canPlay(game) {
  const c = Array.isArray(game.course) ? game.course : [game.course];
  return c.some(canSee);
}

// ---------- Progreso ----------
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

  // Guarda el resultado de una partida. Responde AL INSTANTE.
  //   extra (opcional): { seconds: 95, fails: ["pregunta → respuesta dada", ...] }
  //   Devuelve "saved" (irá a la hoja del profe) o "local-only".
  async save(player, gameId, score, total, extra = {}) {
    const stars = Progress.starsFor(score, total);

    // 1) Navegador: guardamos solo la mejor puntuación
    const data = this.all(player.alias);
    const prev = data[gameId];
    if (!prev || score > prev.score) {
      data[gameId] = { score, total, stars, date: new Date().toISOString() };
      try { localStorage.setItem(this.key(player.alias), JSON.stringify(data)); } catch (e) {}
    }

    // 2) Hoja de cálculo: a la cola de envíos, sin esperar
    if (!CONFIG.APPS_SCRIPT_URL || !player.code) return "local-only";
    Outbox.add({
      action: "save",
      alias: player.alias,
      course: player.course,
      code: player.code,
      game: gameId,
      score,
      total,
      stars,
      seconds: Math.round(extra.seconds || 0),
      fails: (extra.fails || []).slice(0, 50)
    });
    Outbox.flush();
    return "saved";
  },

  // Atajo para tus creaciones HTML:  saveResult("mi-juego", 7, 10)
  async quickSave(gameId, score, total, extra) {
    const player = Player.get();
    if (!player) return "Entra con tu alias en la portada para guardar tu progreso.";
    const status = await this.save(player, gameId, score, total, extra);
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
            mode: "no-cors",      // no necesitamos leer la respuesta: más rápido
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

if (typeof window !== "undefined") {
  window.addEventListener("load", () => Outbox.flush());
}

// Función global sencilla para usar en cualquier creación HTML
//   saveResult("id", aciertos, total)
//   saveResult("id", aciertos, total, { seconds: 80, fails: ["dog → cat"] })
function saveResult(gameId, score, total, extra) {
  return Progress.quickSave(gameId, score, total, extra);
}
