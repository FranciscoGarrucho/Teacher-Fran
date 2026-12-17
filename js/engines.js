// ==============================================
//  MOTORES DE JUEGO REUTILIZABLES
// ==============================================
// games/play.html?id=<id>                     → data/games/<id>.json
// games/play.html?vocab=<curso>:<lista>&mode= → vocabulario de data/cursos/<curso>.json
//
// Formatos de data/games/<id>.json (campo "engine"):
//
//  match       { "pairs": [["dog","perro"], ...], "mode": "columns" | "memory" }
//  order       { "sentences": ["I like apples.", ...] }
//  cloze       { "text": "Yesterday I [went] to the [beach|seaside].", "bank": true }
//  dictation   { "items": [{ "say": "went", "answer": "went", "hint": "go" }, ...] }
//  wordsearch  { "words": ["happy", "sad", ...], "size": 10, "hints": {"happy": "feliz"} }
//  flashcards  { "cards": [{ "front": "red", "back": "rojo", "emoji": "🔴" }, ...] }
//  writing     { "intro": "...", "prompts": [{ "q": "...", "minWords": 40, "hint": "..." }] }
//
//  Opcional en todos: "instructions": "texto bajo el título"
(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const stage = $("g-stage");
  let spec = null, gameId = "", backHref = ROOT + "index.html", startedAt = 0;

  // ---------- utilidades ----------
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const norm = (s) => String(s).toLowerCase().trim().replace(/[’‘`´]/g, "'").replace(/[.!?¡¿,;:]+/g, "").replace(/\s+/g, " ");

  function speak(text) {
    if (!("speechSynthesis" in window)) return toast("Tu navegador no puede leer en voz alta.");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.85;
    const v = speechSynthesis.getVoices().find((v) => /^en(-|_)GB/i.test(v.lang)) || speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  function setProgress(i, n) {
    $("g-counter").textContent = n ? `${Math.min(i + 1, n)} / ${n}` : "";
    $("g-bar").style.width = n ? `${(i / n) * 100}%` : "0";
  }

  function confetti() {
    const colors = ["#ff6b4a", "#ffc23d", "#14b8a6", "#3b82f6", "#8b5cf6"];
    for (let i = 0; i < 80; i++) {
      const c = document.createElement("span");
      c.className = "confetti";
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = Math.random() * 0.6 + "s";
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3500);
    }
  }

  async function finish(score, total, review = [], fails = []) {
    $("g-bar").style.width = "100%";
    $("g-box").hidden = true;
    $("r-box").hidden = false;
    const stars = Progress.starsFor(score, total);
    const seconds = (Date.now() - startedAt) / 1000;
    $("r-title").textContent = stars === 3 ? "Amazing! · ¡Genial!" : stars === 2 ? "Well done! · ¡Bien hecho!" : "Keep practising! · ¡Sigue practicando!";
    $("r-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("r-score").textContent = `${score} / ${total} · ${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")} min`;
    if (stars === 3) confetti();
    const rv = $("r-review");
    rv.innerHTML = review.length ? `<h3>📝 Review</h3>` + review.map((r) => `
      <div class="review-item"><p class="rq">${esc(r.q)}</p><p><span class="rbad">${esc(r.given)}</span> → <span class="rgood">${esc(r.correct)}</span></p></div>`).join("") : "";
    if (!Player.get()) { $("r-save").textContent = Teacher.get() ? "Modo profesor: no se guarda progreso" : ""; return; }
    await Progress.save(gameId, score, total, { seconds, fails });
    $("r-save").textContent = "✔ Progreso guardado";
  }

  // ═════════════ MATCH ═════════════
  function engineMatch(d) {
    const pairs = shuffle(d.pairs);
    if (d.mode === "memory") return matchMemory(pairs);
    const ROUND = 6;
    let round = 0, misses = 0, missed = {};
    const rounds = [];
    for (let i = 0; i < pairs.length; i += ROUND) rounds.push(pairs.slice(i, i + ROUND));

    function showRound() {
      const set = rounds[round];
      setProgress(round, rounds.length);
      let selected = null, found = 0;
      stage.innerHTML = `<p class="hint center">Pulsa una palabra de la izquierda y su pareja de la derecha.</p>
        <div class="match-cols"><div class="match-col" id="mL"></div><div class="match-col" id="mR"></div></div>`;
      set.forEach((p, i) => {
        const b = document.createElement("button");
        b.className = "match-item"; b.textContent = p[0]; b.dataset.i = i;
        b.addEventListener("click", () => { if (b.disabled) return; document.querySelectorAll("#mL .match-item").forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); selected = b; if (/^[a-z ,.'!?-]+$/i.test(p[0])) speak(p[0]); });
        $("mL").appendChild(b);
      });
      shuffle(set.map((p, i) => [p[1], i])).forEach(([txt, i]) => {
        const b = document.createElement("button");
        b.className = "match-item"; b.textContent = txt; b.dataset.i = i;
        b.addEventListener("click", () => {
          if (!selected || b.disabled) return;
          if (selected.dataset.i === b.dataset.i) {
            [selected, b].forEach((x) => { x.classList.remove("sel"); x.classList.add("ok"); x.disabled = true; });
            selected = null;
            if (++found === set.length) setTimeout(() => { round++; round < rounds.length ? showRound() : end(); }, 500);
          } else {
            misses++; missed[set[selected.dataset.i][0]] = true;
            b.classList.add("bad"); selected.classList.add("bad");
            const s = selected;
            setTimeout(() => { b.classList.remove("bad"); s.classList.remove("bad"); }, 450);
          }
        });
        $("mR").appendChild(b);
      });
    }
    function end() {
      const total = pairs.length;
      const score = Math.max(0, total - misses);
      const failed = Object.keys(missed);
      finish(score, total, failed.map((w) => ({ q: w, given: "✗", correct: pairs.find((p) => p[0] === w)[1] })), failed);
    }
    showRound();
  }

  function matchMemory(allPairs) {
    const pairs = allPairs.slice(0, 8);
    let first = null, busy = false, moves = 0, found = 0;
    setProgress(0, 0);
    stage.innerHTML = `<p class="hint center">Encuentra las parejas. <span id="mm-moves">0</span> movimientos.</p><div class="memory-board" id="mb"></div>`;
    shuffle(pairs.flatMap((p, i) => [{ i, t: p[0] }, { i, t: p[1] }])).forEach((c) => {
      const b = document.createElement("button");
      b.className = "mem-card"; b.dataset.i = c.i;
      b.innerHTML = `<span class="mem-front">?</span><span class="mem-back"></span>`;
      b.querySelector(".mem-back").textContent = c.t;
      b.addEventListener("click", () => {
        if (busy || b === first || b.classList.contains("done")) return;
        b.classList.add("open");
        if (!first) { first = b; return; }
        $("mm-moves").textContent = ++moves;
        if (first.dataset.i === b.dataset.i) {
          first.classList.add("done"); b.classList.add("done");
          speak(pairs[b.dataset.i][0]);
          first = null;
          if (++found === pairs.length) setTimeout(() => finish(Math.max(1, pairs.length - Math.floor((moves - pairs.length) / 2)), pairs.length), 600);
        } else {
          busy = true; const a = first; first = null;
          setTimeout(() => { a.classList.remove("open"); b.classList.remove("open"); busy = false; }, 900);
        }
      });
      $("mb").appendChild(b);
    });
  }

  // ═════════════ ORDER ═════════════
  function engineOrder(d) {
    const items = d.limit ? shuffle(d.sentences).slice(0, d.limit) : shuffle(d.sentences);
    let i = 0, score = 0;
    const review = [], fails = [];
    function show() {
      setProgress(i, items.length);
      const target = items[i];
      const words = target.split(/\s+/);
      let chosen = [];
      stage.innerHTML = `<p class="hint center">Pulsa las palabras en el orden correcto.</p>
        <div class="order-answer" id="oa"></div><div class="order-bank" id="ob"></div>
        <p class="center"><button class="btn" id="o-check">Check ✔</button> <button class="btn btn-ghost" id="o-clear">Borrar</button></p>
        <p class="feedback" id="o-fb"></p>`;
      const bank = shuffle(words.map((w, k) => ({ w, k })));
      function draw() {
        $("oa").innerHTML = chosen.map((c) => `<button class="chip-word in" data-k="${c.k}">${esc(c.w)}</button>`).join("") || `<span class="muted">…</span>`;
        $("ob").innerHTML = bank.filter((c) => !chosen.includes(c)).map((c) => `<button class="chip-word" data-k="${c.k}">${esc(c.w)}</button>`).join("");
      }
      stage.onclick = (e) => {
        const b = e.target.closest(".chip-word");
        if (!b || $("o-check").disabled) return;
        const c = bank.find((x) => String(x.k) === b.dataset.k);
        chosen = b.classList.contains("in") ? chosen.filter((x) => x !== c) : chosen.concat(c);
        draw();
      };
      $("o-clear").onclick = () => { chosen = []; draw(); };
      $("o-check").onclick = () => {
        if (chosen.length !== words.length) return toast("Usa todas las palabras.");
        const given = chosen.map((c) => c.w).join(" ");
        const ok = norm(given) === norm(target);
        $("o-check").disabled = true; $("o-clear").disabled = true;
        if (ok) { score++; $("o-fb").textContent = "✅ Correct!"; $("o-fb").className = "feedback ok"; speak(target); }
        else { $("o-fb").textContent = `❌ ${target}`; $("o-fb").className = "feedback bad"; review.push({ q: target, given, correct: target }); fails.push(`${target} → ${given}`); }
        const next = document.createElement("button");
        next.className = "btn next-btn"; next.textContent = i + 1 < items.length ? "Next →" : "See results →";
        next.onclick = () => { i++; i < items.length ? show() : finish(score, items.length, review, fails); };
        $("o-fb").append(document.createElement("br"), next);
        next.focus();
      };
      draw();
    }
    show();
  }

  // ═════════════ CLOZE ═════════════
  function engineCloze(d) {
    setProgress(0, 0);
    const blanks = [];
    const html = esc(d.text).replace(/\[([^\]]+)\]/g, (m, ans) => {
      const k = blanks.length;
      blanks.push(ans.split("|").map((s) => s.trim()));
      return `<input class="cloze-in" data-k="${k}" autocomplete="off" autocapitalize="off" spellcheck="false" size="${Math.max(4, blanks[k][0].length + 1)}">`;
    }).replace(/\n/g, "<br>");
    stage.innerHTML = `
      ${d.bank ? `<div class="word-bank">${shuffle(blanks.map((b) => b[0])).map((w) => `<span class="chip-word static">${esc(w)}</span>`).join("")}</div>` : ""}
      <div class="cloze-text">${html}</div>
      <p class="center"><button class="btn" id="c-check">Check ✔</button></p>
      <p class="feedback" id="c-fb"></p>`;
    $("c-check").onclick = () => {
      let score = 0; const review = [], fails = [];
      stage.querySelectorAll(".cloze-in").forEach((inp) => {
        const ans = blanks[inp.dataset.k];
        const ok = ans.some((a) => norm(a) === norm(inp.value));
        inp.disabled = true;
        inp.classList.add(ok ? "correct" : "wrong");
        if (ok) score++;
        else { inp.title = ans[0]; review.push({ q: `Hueco ${Number(inp.dataset.k) + 1}`, given: inp.value || "(vacío)", correct: ans[0] }); fails.push(`hueco ${Number(inp.dataset.k) + 1}: ${ans[0]} → ${inp.value || "-"}`); }
      });
      $("c-check").disabled = true;
      setTimeout(() => finish(score, blanks.length, review, fails), 1400);
    };
  }

  // ═════════════ DICTATION ═════════════
  function engineDictation(d) {
    const items = d.limit ? shuffle(d.items).slice(0, d.limit) : shuffle(d.items);
    let i = 0, score = 0;
    const review = [], fails = [];
    function show() {
      setProgress(i, items.length);
      const it = items[i];
      stage.innerHTML = `
        <div class="center"><button class="big-speak" id="d-play" title="Escuchar">🔊</button>
        <p class="hint">${it.hint ? `Pista: ${esc(it.hint)}` : "Escucha y escribe lo que oyes."}</p>
        <button class="btn btn-ghost btn-small" id="d-slow">🐢 Más despacio</button></div>
        <form class="type-form" id="d-form"><input autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type what you hear…"><button class="btn" type="submit">Check ✔</button></form>
        <p class="feedback" id="d-fb"></p>`;
      const play = (rate) => { if (!("speechSynthesis" in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(it.say); u.lang = "en-GB"; u.rate = rate; speechSynthesis.speak(u); };
      $("d-play").onclick = () => play(0.85);
      $("d-slow").onclick = () => play(0.55);
      setTimeout(() => play(0.85), 300);
      const inp = stage.querySelector("input");
      inp.focus();
      $("d-form").onsubmit = (e) => {
        e.preventDefault();
        if (inp.disabled || !inp.value.trim()) return;
        const answers = [].concat(it.answer || it.say);
        const ok = answers.some((a) => norm(a) === norm(inp.value));
        inp.disabled = true;
        inp.classList.add(ok ? "correct" : "wrong");
        if (ok) { score++; $("d-fb").textContent = "✅ Correct!"; $("d-fb").className = "feedback ok"; }
        else { $("d-fb").textContent = `❌ ${answers[0]}`; $("d-fb").className = "feedback bad"; review.push({ q: "🔊", given: inp.value, correct: answers[0] }); fails.push(`${answers[0]} → ${inp.value}`); }
        const next = document.createElement("button");
        next.className = "btn next-btn"; next.textContent = i + 1 < items.length ? "Next →" : "See results →";
        next.onclick = () => { i++; i < items.length ? show() : finish(score, items.length, review, fails); };
        $("d-fb").append(document.createElement("br"), next);
        next.focus();
      };
    }
    show();
  }

  // ═════════════ WORD SEARCH ═════════════
  function engineWordsearch(d) {
    const words = d.words.map((w) => w.toUpperCase().replace(/[^A-Z]/g, "")).filter((w) => w.length >= 2);
    const size = Math.max(d.size || 10, ...words.map((w) => w.length));
    const dirs = [[0, 1], [1, 0], [1, 1]];
    let grid, placed;
    for (let attempt = 0; attempt < 50; attempt++) {
      grid = Array.from({ length: size }, () => Array(size).fill(""));
      placed = [];
      let okAll = true;
      for (const w of shuffle(words).sort((a, b) => b.length - a.length)) {
        let ok = false;
        for (let t = 0; t < 200 && !ok; t++) {
          const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
          const r = Math.floor(Math.random() * (size - dr * (w.length - 1)));
          const c = Math.floor(Math.random() * (size - dc * (w.length - 1)));
          if ([...w].every((ch, k) => !grid[r + dr * k][c + dc * k] || grid[r + dr * k][c + dc * k] === ch)) {
            [...w].forEach((ch, k) => (grid[r + dr * k][c + dc * k] = ch));
            placed.push({ w, cells: [...w].map((_, k) => `${r + dr * k},${c + dc * k}`) });
            ok = true;
          }
        }
        if (!ok) { okAll = false; break; }
      }
      if (okAll) break;
    }
    const A = "ABCDEFGHIJKLMNOPRSTUVWY";
    grid.forEach((row) => row.forEach((v, c) => { if (!v) row[c] = A[Math.floor(Math.random() * A.length)]; }));

    const found = new Set();
    let start = null;
    setProgress(0, 0);
    const hints = d.hints || {};
    stage.innerHTML = `<p class="hint center">Pulsa la primera letra y luego la última de cada palabra.</p>
      <div class="ws-wrap"><div class="ws-grid" id="wsg" style="grid-template-columns:repeat(${size},1fr)"></div>
      <ul class="ws-list" id="wsl">${placed.map((p) => `<li data-w="${p.w}">${p.w.toLowerCase()}${hints[p.w.toLowerCase()] ? ` <small class="muted">(${esc(hints[p.w.toLowerCase()])})</small>` : ""}</li>`).join("")}</ul></div>
      <p class="center"><button class="btn btn-ghost" id="ws-end">Terminar</button></p>`;
    grid.forEach((row, r) => row.forEach((ch, c) => {
      const b = document.createElement("button");
      b.className = "ws-cell"; b.textContent = ch; b.dataset.rc = `${r},${c}`;
      b.onclick = () => pick(r, c, b);
      $("wsg").appendChild(b);
    }));
    function pick(r, c, b) {
      if (!start) { start = { r, c, b }; b.classList.add("sel"); return; }
      start.b.classList.remove("sel");
      const dr = Math.sign(r - start.r), dc = Math.sign(c - start.c);
      const len = Math.max(Math.abs(r - start.r), Math.abs(c - start.c)) + 1;
      const straight = start.r === r || start.c === c || Math.abs(r - start.r) === Math.abs(c - start.c);
      const cells = straight ? Array.from({ length: len }, (_, k) => `${start.r + dr * k},${start.c + dc * k}`) : [];
      const key = cells.join("|"), rev = cells.slice().reverse().join("|");
      const hit = placed.find((p) => !found.has(p.w) && (p.cells.join("|") === key || p.cells.join("|") === rev));
      start = null;
      if (hit) {
        found.add(hit.w);
        hit.cells.forEach((rc) => $("wsg").querySelector(`[data-rc="${rc}"]`).classList.add("found"));
        $("wsl").querySelector(`[data-w="${hit.w}"]`).classList.add("found");
        speak(hit.w.toLowerCase());
        if (found.size === placed.length) setTimeout(end, 700);
      } else if (cells.length > 1) { b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 400); }
    }
    function end() {
      const missing = placed.filter((p) => !found.has(p.w)).map((p) => p.w.toLowerCase());
      finish(found.size, placed.length, missing.map((w) => ({ q: "Sin encontrar", given: "—", correct: w })), missing);
    }
    $("ws-end").onclick = end;
  }

  // ═════════════ FLASHCARDS ═════════════
  function engineFlashcards(d) {
    const cards = shuffle(d.cards);
    let i = 0, knew = 0;
    const notYet = [];
    function show() {
      setProgress(i, cards.length);
      const c = cards[i];
      stage.innerHTML = `
        <div class="flashcard" id="fc"><div class="fc-inner">
          <div class="fc-face fc-front">${c.emoji ? `<span class="fc-emoji">${esc(c.emoji)}</span>` : ""}<span>${esc(c.front)}</span></div>
          <div class="fc-face fc-back"><span>${esc(c.back)}</span></div>
        </div></div>
        <p class="hint center">Pulsa la tarjeta para darle la vuelta.</p>
        <p class="center"><button class="btn btn-ghost btn-small" id="fc-say">🔊 Listen</button></p>
        <div class="fc-actions" id="fc-actions" hidden>
          <button class="btn btn-bad" id="fc-no">❌ Not yet</button>
          <button class="btn btn-ok" id="fc-yes">✅ I knew it!</button>
        </div>`;
      $("fc").onclick = () => { $("fc").classList.toggle("flip"); $("fc-actions").hidden = false; };
      $("fc-say").onclick = (e) => { e.stopPropagation(); speak(c.front); };
      $("fc-yes").onclick = () => { knew++; next(); };
      $("fc-no").onclick = () => { notYet.push(c); next(); };
      speak(c.front);
    }
    function next() { i++; i < cards.length ? show() : finish(knew, cards.length, notYet.map((c) => ({ q: c.front, given: "?", correct: c.back })), notYet.map((c) => c.front)); }
    show();
  }

  // ═════════════ WRITING ═════════════
  function engineWriting(d) {
    setProgress(0, 0);
    const p = Player.get();
    const prev = Answers.list().filter((a) => a.activity === gameId);
    stage.innerHTML = `
      ${d.intro ? `<p class="writing-intro">${esc(d.intro)}</p>` : ""}
      ${prev.length ? `<div class="notice small">Ya has enviado este writing ${prev.length === 1 ? "una vez" : prev.length + " veces"}. Puedes enviar otra versión.</div>` : ""}
      <form id="w-form">${d.prompts.map((q, k) => `
        <div class="writing-q">
          <label for="w${k}"><strong>${k + 1}. ${esc(q.q)}</strong></label>
          ${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ""}
          <textarea id="w${k}" rows="6" data-min="${q.minWords || 0}" placeholder="Write in English…"></textarea>
          <p class="wc muted small" id="wc${k}">0 palabras${q.minWords ? ` · mínimo ${q.minWords}` : ""}</p>
        </div>`).join("")}
        <p class="center"><button class="btn" type="submit" id="w-send">Enviar al profe 📨</button></p>
      </form>
      <p class="form-msg" id="w-msg"></p>`;
    const draftKey = `tf_draft_${gameId}`;
    const draft = store.get(draftKey, {});
    d.prompts.forEach((q, k) => {
      const ta = $("w" + k);
      ta.value = draft[k] || "";
      const upd = () => {
        const n = (ta.value.trim().match(/\S+/g) || []).length;
        $("wc" + k).textContent = `${n} palabras${q.minWords ? ` · mínimo ${q.minWords}` : ""}`;
        $("wc" + k).classList.toggle("ok-text", !q.minWords || n >= q.minWords);
        draft[k] = ta.value; store.set(draftKey, draft);
      };
      ta.addEventListener("input", upd); upd();
    });
    $("w-form").onsubmit = async (e) => {
      e.preventDefault();
      if (!p) return ($("w-msg").textContent = Teacher.get() ? "Modo profesor: no se envía." : "Entra en tu aula para enviar.");
      for (let k = 0; k < d.prompts.length; k++) {
        const n = ($("w" + k).value.trim().match(/\S+/g) || []).length;
        if (n < (d.prompts[k].minWords || 1)) { $("w-msg").textContent = `❌ La respuesta ${k + 1} necesita al menos ${d.prompts[k].minWords || 1} palabras.`; $("w-msg").className = "form-msg bad"; $("w" + k).focus(); return; }
      }
      d.prompts.forEach((q, k) => Answers.send(gameId, q.q, $("w" + k).value.trim()));
      store.del(draftKey);
      await Progress.save(gameId, 1, 1, { seconds: (Date.now() - startedAt) / 1000 });
      $("g-box").hidden = true;
      $("r-box").hidden = false;
      $("r-title").textContent = "📨 ¡Enviado!";
      $("r-stars").textContent = "✍️";
      $("r-score").textContent = "El profe leerá tu writing. Verás su comentario en «Mi progreso».";
      $("r-save").textContent = "✔ Guardado";
      $("r-retry").textContent = "Escribir otra versión";
    };
  }

  // ═════════════ Arranque ═════════════
  const ENGINES = { match: engineMatch, order: engineOrder, cloze: engineCloze, dictation: engineDictation, wordsearch: engineWordsearch, flashcards: engineFlashcards, writing: engineWriting };
  const DEFAULT_INSTR = {
    match: "Match the pairs.", order: "Put the words in order.", cloze: "Complete the text.", dictation: "Listen and write.",
    wordsearch: "Find the words.", flashcards: "Learn the words.", writing: "Write your answers in English."
  };

  async function load() {
    const vocab = params.get("vocab");
    if (vocab) {
      const [course, listId] = vocab.split(":");
      const mode = params.get("mode") || "flashcards";
      backHref = `${ROOT}${course}/#vocabulario`;
      if (!guardPage(canSee(course), course)) return null;
      const data = await fetch(`${ROOT}data/cursos/${course}.json`).then((r) => r.json());
      const list = (data.vocab || []).find((l) => l.id === listId);
      if (!list) return null;
      gameId = `vocab-${course}-${listId}-${mode}`;
      const w = list.words;
      const specs = {
        flashcards: { engine: "flashcards", cards: w.map((x) => ({ front: x.en, back: x.es, emoji: x.emoji })) },
        match: { engine: "match", pairs: w.map((x) => [x.en, x.es]) },
        dictation: { engine: "dictation", items: w.map((x) => ({ say: x.en, answer: x.en, hint: x.es })) },
        wordsearch: { engine: "wordsearch", words: w.filter((x) => /^[a-z]+$/i.test(x.en)).map((x) => x.en), hints: Object.fromEntries(w.map((x) => [x.en.toLowerCase(), x.es])) }
      };
      const titles = { flashcards: "🃏 Tarjetas", match: "🧩 Emparejar", dictation: "🎧 Escribir", wordsearch: "🔍 Sopa de letras" };
      return { ...specs[mode], title: `${titles[mode]} · ${list.title}` };
    }

    gameId = params.get("id");
    const meta = GAMES.find((g) => g.id === gameId);
    if (!meta) return null;
    const p = Player.get();
    const course = p && inCourse(meta, p.course) ? p.course : [].concat(meta.course)[0];
    backHref = `${ROOT}${course}/`;
    if (!guardPage(canPlay(meta))) return null;
    const data = await fetch(`${ROOT}data/games/${gameId}.json`).then((r) => r.json());
    return { ...data, engine: data.engine || meta.engine, title: `${meta.emoji} ${meta.title}`, instructions: data.instructions || meta.desc };
  }

  $("back-btn").onclick = $("r-back").onclick = (e) => { e.preventDefault(); location.href = backHref; };
  $("r-retry").onclick = () => { $("r-box").hidden = true; $("g-box").hidden = false; run(); };

  function run() {
    startedAt = Date.now();
    stage.onclick = null;
    ENGINES[spec.engine](spec);
  }

  load().then((s) => {
    if (!s) { if (!document.querySelector(".locked-card")) $("g-title").textContent = "Juego no encontrado"; return; }
    spec = s;
    document.title = `${s.title.replace(/^\S+\s/, "")} · Teacher Fran`;
    $("g-title").textContent = s.title;
    $("g-instructions").textContent = s.instructions || DEFAULT_INSTR[s.engine] || "";
    if (!ENGINES[s.engine]) { stage.innerHTML = `<p class="hint">Tipo de juego desconocido: ${esc(s.engine)}</p>`; return; }
    run();
  }).catch(() => { $("g-title").textContent = "No se pudo cargar el juego"; });
})();
