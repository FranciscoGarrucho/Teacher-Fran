// ==============================================
//  MOTOR DE QUIZ GENÉRICO
// ==============================================
// Lee data/quizzes/<id>.json. Tipos de pregunta:
//
//  ▸ Elegir opción:
//    { "q": "Texto", "options": ["CORRECTA", "falsa 1", "falsa 2"] }   ← la PRIMERA es la correcta
//
//  ▸ Escribir la respuesta:
//    { "q": "Yesterday I ___ (go) to school.", "answer": "went" }
//    { "q": "...", "answer": ["don't", "do not"] }   ← varias respuestas válidas
//
//  Extras opcionales en cualquier pregunta:
//    "clock": "3:15"        dibuja un reloj analógico
//    "image": "🍎"          emoji grande
//    "img": "foto.png"      imagen (ruta dentro de data/img/)
//    "say": "apple"         botón 🔊 que lo pronuncia en inglés
//    "tip": "Recuerda..."   pista que sale al fallar
//
//  Opciones del quiz (al principio del JSON):
//    "instructions": "...", "shuffle": false (no barajar preguntas), "limit": 10 (preguntas por partida)

(function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const gameId = params.get("id");
  const meta = GAMES.find((g) => g.id === gameId);

  if (!meta) { $("quiz-title").textContent = "Juego no encontrado"; guardPage(false); return; }
  if (!guardPage(canPlay(meta))) { $("quiz-title").textContent = `${meta.emoji} ${meta.title}`; return; }

  const player = Player.get();
  const backCourse = player && inCourse(meta, player.course) ? player.course : [].concat(meta.course)[0];
  document.querySelectorAll('a[href="../index.html"]').forEach((a) => (a.href = `../${backCourse}/`));
  let quiz, questions, index, score, locked, startedAt, fails, review;

  // ---------- utilidades ----------
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const normalize = (s) => String(s).toLowerCase().trim()
    .replace(/[’‘`´]/g, "'").replace(/[.!?¡¿,]+$/g, "").replace(/\s+/g, " ");

  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    const v = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith("en"));
    if (v) u.voice = v;
    u.rate = 0.9;
    speechSynthesis.speak(u);
  }

  function clockSVG(time) {
    const [h, m] = time.split(":").map(Number);
    const minAngle = m * 6;
    const hourAngle = ((h % 12) + m / 60) * 30;
    let marks = "";
    for (let i = 0; i < 60; i++) {
      const a = (i * 6 * Math.PI) / 180, big = i % 5 === 0;
      const r1 = big ? 80 : 84, r2 = 88;
      marks += `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}" stroke="#23286b" stroke-width="${big ? 3 : 1}" opacity="${big ? 0.9 : 0.35}"/>`;
    }
    let nums = "";
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 * Math.PI) / 180;
      nums += `<text x="${100 + 66 * Math.sin(a)}" y="${100 - 66 * Math.cos(a) + 6}" text-anchor="middle" font-size="17" font-weight="700" font-family="Fredoka, sans-serif" fill="#1e2346">${i === 0 ? 12 : i}</text>`;
    }
    return `
      <svg viewBox="0 0 200 200" width="210" height="210" role="img" aria-label="Clock">
        <circle cx="100" cy="100" r="95" fill="#fff" stroke="#23286b" stroke-width="6"/>
        ${marks}${nums}
        <line x1="100" y1="100" x2="100" y2="55" stroke="#1e2346" stroke-width="7" stroke-linecap="round" transform="rotate(${hourAngle} 100 100)"/>
        <line x1="100" y1="100" x2="100" y2="34" stroke="#ff6b4a" stroke-width="4" stroke-linecap="round" transform="rotate(${minAngle} 100 100)"/>
        <circle cx="100" cy="100" r="6" fill="#1e2346"/>
      </svg>`;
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

  // ---------- partida ----------
  function start() {
    questions = quiz.shuffle === false ? quiz.questions.slice() : shuffle(quiz.questions);
    if (quiz.limit) questions = questions.slice(0, quiz.limit);
    index = 0;
    score = 0;
    fails = [];
    review = [];
    startedAt = Date.now();
    $("quiz-box").hidden = false;
    $("result-box").hidden = true;
    show();
  }

  function show() {
    locked = false;
    const q = questions[index];
    $("counter").textContent = `${index + 1} / ${questions.length}`;
    $("bar").style.width = `${(index / questions.length) * 100}%`;
    $("question").textContent = q.q;
    $("feedback").textContent = "";
    $("feedback").className = "feedback";

    const visual = $("visual");
    visual.innerHTML = "";
    if (q.clock) visual.innerHTML = clockSVG(q.clock);
    else if (q.img) {
      const im = document.createElement("img");
      im.src = `../data/img/${q.img}`;
      im.alt = "";
      im.className = "q-img";
      visual.appendChild(im);
    } else if (q.image) visual.innerHTML = `<span class="q-emoji">${q.image}</span>`;

    if (q.say) {
      const b = document.createElement("button");
      b.className = "btn btn-ghost speak-btn";
      b.type = "button";
      b.textContent = "🔊 Listen";
      b.addEventListener("click", () => speak(q.say));
      visual.appendChild(b);
    }

    const box = $("options");
    box.innerHTML = "";

    if (q.answer !== undefined) {
      const answers = Array.isArray(q.answer) ? q.answer : [q.answer];
      const form = document.createElement("form");
      form.className = "type-form";
      form.innerHTML = `<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer…"><button class="btn" type="submit">Check ✔</button>`;
      const input = form.querySelector("input");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (locked || !input.value.trim()) return;
        const ok = answers.some((a) => normalize(a) === normalize(input.value));
        input.disabled = true;
        form.querySelector("button").disabled = true;
        input.classList.add(ok ? "correct" : "wrong");
        answer(ok, answers[0], input.value.trim());
      });
      box.appendChild(form);
      setTimeout(() => input.focus(), 50);
    } else {
      const correct = q.options[0];
      shuffle(q.options).forEach((opt, i) => {
        const b = document.createElement("button");
        b.className = "option";
        b.innerHTML = `<span class="key">${i + 1}</span><span></span>`;
        b.lastChild.textContent = opt;
        b.dataset.value = opt;
        b.addEventListener("click", () => {
          if (locked) return;
          document.querySelectorAll(".option").forEach((x) => {
            x.disabled = true;
            if (x.dataset.value === correct) x.classList.add("correct");
          });
          if (opt !== correct) b.classList.add("wrong");
          answer(opt === correct, correct, opt);
        });
        box.appendChild(b);
      });
    }
  }

  function answer(ok, correct, given) {
    locked = true;
    const q = questions[index];
    if (ok) {
      score++;
      $("feedback").textContent = ["✅ Correct!", "✅ Great!", "✅ Well done!", "✅ Perfect!"][Math.floor(Math.random() * 4)];
      $("feedback").className = "feedback ok";
    } else {
      $("feedback").textContent = `❌ The answer is: ${correct}` + (q.tip ? ` — ${q.tip}` : "");
      $("feedback").className = "feedback bad";
      fails.push(`${q.q}${q.clock ? " (" + q.clock + ")" : ""} → ${given}`);
      review.push({ q: q.q, given, correct, clock: q.clock });
    }
    const next = document.createElement("button");
    next.className = "btn next-btn";
    next.textContent = index + 1 < questions.length ? "Next →" : "See results →";
    next.addEventListener("click", goNext);
    $("feedback").appendChild(document.createElement("br"));
    $("feedback").appendChild(next);
    next.focus();
    const myIndex = index;
    if (ok) setTimeout(() => { if (locked && index === myIndex) goNext(); }, 1100);
  }

  function goNext() {
    if (!locked) return;
    locked = false;
    index++;
    if (index < questions.length) show();
    else finish();
  }

  async function finish() {
    $("bar").style.width = "100%";
    $("quiz-box").hidden = true;
    $("result-box").hidden = false;
    const total = questions.length;
    const stars = Progress.starsFor(score, total);
    const seconds = (Date.now() - startedAt) / 1000;

    $("result-title").textContent = stars === 3 ? "Amazing! · ¡Genial!" : stars === 2 ? "Well done! · ¡Bien hecho!" : "Keep practising! · ¡Sigue practicando!";
    $("result-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("result-score").textContent = `${score} / ${total} correctas · ${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")} min`;
    if (stars === 3) confetti();

    const rv = $("review");
    rv.innerHTML = "";
    if (review.length) {
      const h = document.createElement("h3");
      h.textContent = "📝 Review your mistakes";
      rv.appendChild(h);
      review.forEach((r) => {
        const d = document.createElement("div");
        d.className = "review-item";
        d.innerHTML = `<p class="rq"></p><p><span class="rbad"></span> → <span class="rgood"></span></p>`;
        d.querySelector(".rq").textContent = r.q + (r.clock ? ` (${r.clock})` : "");
        d.querySelector(".rbad").textContent = r.given;
        d.querySelector(".rgood").textContent = r.correct;
        rv.appendChild(d);
      });
    }

    if (!player) { $("save-status").textContent = Teacher.get() ? "Modo profesor: no se guarda progreso" : ""; return; }
    await Progress.save(gameId, score, total, { seconds, fails });
    $("save-status").textContent = "✔ Progreso guardado";
  }

  // Atajos de teclado: 1-4 para elegir, Enter para seguir
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    const opts = [...document.querySelectorAll(".option:not(:disabled)")];
    const n = parseInt(e.key, 10);
    if (!locked && n >= 1 && n <= opts.length) opts[n - 1].click();
    else if (locked && e.key === "Enter" && document.activeElement?.classList.contains("next-btn") === false) { e.preventDefault(); goNext(); }
  });

  $("retry-btn").addEventListener("click", start);

  fetch(`../data/quizzes/${gameId}.json`)
    .then((r) => r.json())
    .then((data) => {
      quiz = data;
      document.title = `${meta.title} · Teacher Fran`;
      $("quiz-title").textContent = `${meta.emoji} ${meta.title}`;
      $("quiz-instructions").textContent = data.instructions || meta.desc;
      start();
    })
    .catch(() => { $("quiz-title").textContent = "No se pudo cargar el juego"; });
})();
