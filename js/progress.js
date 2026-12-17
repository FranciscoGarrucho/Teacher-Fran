// ==============================================
//  SESIÓN, SERVIDOR Y PROGRESO
// ==============================================
// · El alumno entra en SU aula con alias (de la lista del profe) + PIN personal.
//   La primera vez crea el PIN, y para eso necesita el código del curso.
// · El servidor (Apps Script) devuelve un "pase" (token) que se guarda en el navegador.
// · Las partidas se guardan al instante en el navegador y se envían a la hoja
//   en segundo plano (con reintentos). El aula se sincroniza con el servidor,
//   así el alumno ve su progreso en cualquier dispositivo.

// ---------- Llamadas al servidor ----------
const Api = {
  async call(payload, timeoutMs = 25000) {
    if (!CONFIG.APPS_SCRIPT_URL) throw new Error("no-url");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // sin comprobación CORS previa
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
};

const store = {
  get(k, def = null) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

// ---------- Alumno ----------
const Player = {
  KEY: "tf_session",

  get() { return store.get(this.KEY); },

  // Devuelve { ok, error, left, created }
  async login({ course, alias, pin, code }) {
    alias = String(alias || "").trim();
    let res;
    try {
      res = await Api.call({ action: "login", course, alias, pin: String(pin || "").trim(), code: code ? String(code).trim().toUpperCase() : undefined });
    } catch (e) {
      return { ok: false, error: "network" };
    }
    if (!res || !res.ok) return res || { ok: false, error: "server" };
    store.set(this.KEY, { alias: res.alias, course: res.course, token: res.token });
    return res;
  },

  logout() {
    store.del(this.KEY);
  },

  // Si el servidor dice que la sesión ya no vale (PIN reseteado, alumno desactivado…)
  expire() {
    store.del(this.KEY);
  }
};

// ---------- Profesor ----------
// El pase de profesor dura 12 horas y solo en esta pestaña.
const Teacher = {
  KEY: "tf_teacher",
  get() { try { return sessionStorage.getItem(this.KEY); } catch (e) { return null; } },
  set(t) { try { sessionStorage.setItem(this.KEY, t); } catch (e) {} },
  clear() { try { sessionStorage.removeItem(this.KEY); } catch (e) {} }
};

// ---------- Acceso ----------
function canSee(courseId) {
  if (Teacher.get()) return true;
  const p = Player.get();
  if (!p) return false;
  return courseId === "todos" || p.course === courseId;
}

function canPlay(game) {
  const c = Array.isArray(game.course) ? game.course : [game.course];
  if (!c.some(canSee)) return false;
  return isVisible(game);
}

// El profe puede ocultar o programar actividades desde su zona
function isVisible(game) {
  if (Teacher.get()) return true;
  const p = Player.get();
  const me = p ? Sync.cached() : null;
  if (!me || !me.activities) return true;
  return me.activities[game.id] !== false;
}

// ---------- Datos del aula (sincronizados con el servidor) ----------
const Sync = {
  key() { const p = Player.get(); return p ? `tf_me_${p.course}_${p.alias.toLowerCase()}` : null; },
  cached() { const k = this.key(); return k ? store.get(k) : null; },

  // Pide al servidor progreso, avisos, tareas, respuestas… y lo guarda
  async refresh() {
    const p = Player.get();
    if (!p || !CONFIG.APPS_SCRIPT_URL) return null;
    let res;
    try { res = await Api.call({ action: "me", token: p.token }); } catch (e) { return null; }
    if (res && res.error === "session") { Player.expire(); return { expired: true }; }
    if (!res || !res.ok) return null;
    res.syncedAt = new Date().toISOString();
    store.set(this.key(), res);
    return res;
  }
};

// ---------- Progreso ----------
const Progress = {
  localKey(alias, course) { return `tf_local_${course}_${alias.toLowerCase()}`; },

  // Partidas: las del servidor + las locales que aún no han llegado
  plays() {
    const p = Player.get();
    if (!p) return [];
    const server = (Sync.cached()?.plays) || [];
    const syncedAt = Sync.cached()?.syncedAt || "";
    const pending = new Set(Outbox.list().map((o) => o.uid));
    const local = store.get(this.localKey(p.alias, p.course), []).filter((x) => x.date > syncedAt || pending.has(x.uid));
    return server.concat(local);
  },

  // Mejor resultado por juego: { gameId: { score, total, stars, pct, tries, last } }
  bests() {
    const out = {};
    this.plays().forEach((r) => {
      const pct = r.total ? Math.round((r.score / r.total) * 100) : 0;
      const b = out[r.game] || (out[r.game] = { score: 0, total: r.total, stars: 0, pct: -1, tries: 0, last: "" });
      b.tries++;
      if (pct > b.pct) Object.assign(b, { score: r.score, total: r.total, stars: Number(r.stars) || 0, pct });
      if (r.date > b.last) b.last = r.date;
    });
    return out;
  },

  best(gameId) { return this.bests()[gameId] || null; },

  totalStars() { return Object.values(this.bests()).reduce((s, b) => s + b.stars, 0); },

  // Guarda una partida. Responde al instante.
  async save(gameId, score, total, extra = {}) {
    const p = Player.get();
    if (!p) return "no-player";
    const stars = Progress.starsFor(score, total);
    const play = { date: new Date().toISOString(), game: gameId, score, total, stars, seconds: Math.round(extra.seconds || 0) };
    if (CONFIG.APPS_SCRIPT_URL) {
      play.uid = Outbox.add({ action: "save", token: p.token, game: gameId, score, total, stars,
        seconds: play.seconds, fails: (extra.fails || []).slice(0, 50) });
    }
    const k = this.localKey(p.alias, p.course);
    store.set(k, store.get(k, []).concat(play).slice(-500));
    if (!CONFIG.APPS_SCRIPT_URL) return "local-only";
    Outbox.flush();
    return "saved";
  },

  // Atajo para creaciones HTML
  async quickSave(gameId, score, total, extra) {
    if (Teacher.get() && !Player.get()) return "Modo profesor: no se guarda progreso";
    const status = await this.save(gameId, score, total, extra);
    return status === "no-player" ? "Entra en tu aula para guardar tu progreso." : "✔ Progreso guardado";
  },

  starsFor(score, total) {
    const pct = total ? score / total : 0;
    if (pct >= 0.9) return 3;
    if (pct >= 0.6) return 2;
    if (pct > 0) return 1;
    return 0;
  }
};

// ---------- Respuestas abiertas ----------
const Answers = {
  send(activity, question, text) {
    const p = Player.get();
    if (!p) return false;
    // Copia local para que el alumno la vea al momento
    const k = `tf_answers_${p.course}_${p.alias.toLowerCase()}`;
    const uid = Outbox.add({ action: "answer", token: p.token, activity, question, text });
    store.set(k, store.get(k, []).concat({ date: new Date().toISOString(), activity, question, text, uid }).slice(-200));
    Outbox.flush();
    return true;
  },
  list() {
    const p = Player.get();
    if (!p) return [];
    const server = Sync.cached()?.answers || [];
    const syncedAt = Sync.cached()?.syncedAt || "";
    const pending = new Set(Outbox.list().map((o) => o.uid));
    const local = store.get(`tf_answers_${p.course}_${p.alias.toLowerCase()}`, []).filter((a) => a.date > syncedAt || pending.has(a.uid));
    return server.concat(local);
  }
};

// ==============================================
//  COLA DE ENVÍOS (segundo plano + reintentos)
// ==============================================
const Outbox = {
  KEY: "tf_outbox",
  sending: false,

  list() { return store.get(this.KEY, []); },
  write(items) { store.set(this.KEY, items.slice(-300)); },
  add(item) {
    item.uid = Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    this.write(this.list().concat(item));
    return item.uid;
  },
  pending() { return this.list().length; },

  async flush() {
    if (this.sending || !CONFIG.APPS_SCRIPT_URL || !navigator.onLine) return;
    this.sending = true;
    try {
      const done = new Set();
      let item;
      // Sigue enviando mientras haya algo pendiente (aunque se añada durante el envío)
      while ((item = this.list().find((x) => !done.has(x.uid)))) {
        done.add(item.uid);
        try {
          await fetch(CONFIG.APPS_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",
            keepalive: true,
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(item)
          });
          this.write(this.list().filter((x) => x.uid !== item.uid));
        } catch (e) {
          break; // sin conexión: se reintentará
        }
      }
    } finally {
      this.sending = false;
    }
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("load", () => Outbox.flush());
  window.addEventListener("online", () => Outbox.flush());
}

// Función global para creaciones HTML:
//   saveResult("id", aciertos, total)
//   saveResult("id", aciertos, total, { seconds: 80, fails: ["dog → cat"] })
function saveResult(gameId, score, total, extra) {
  return Progress.quickSave(gameId, score, total, extra);
}
