// ==============================================
//  MOTOR DE QUIZ GENÉRICO
// ==============================================
// Lee data/quizzes/<id>.json. Formato de cada pregunta:
//   { "q": "Texto de la pregunta",
//     "options": ["correcta", "falsa 1", "falsa 2", ...],   ← la PRIMERA es la correcta
//     "clock": "3:15"   (opcional: dibuja un reloj analógico)
//     "image": "🍎"     (opcional: emoji grande) }
// Las opciones se barajan solas.

(function () {
  const params = new URLSearchParams(location.search);
  const gameId = params.get("id");
  const player = Player.get();

  if (!player) { location.href = "../index.html"; return; }

  const $ = (id) => document.getElementById(id);
  let quiz, questions, index, score, locked;

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function clockSVG(time) {
    const [h, m] = time.split(":").map(Number);
    const minAngle = m * 6;
    const hourAngle = ((h % 12) + m / 60) * 30;
    let ticks = "";
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 * Math.PI) / 180;
      const x = 100 + 72 * Math.sin(a), y = 100 - 72 * Math.cos(a);
      ticks += `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="18" font-weight="600" fill="#1d2433">${i === 0 ? 12 : i}</text>`;
    }
    return `
      <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="Clock">
        <circle cx="100" cy="100" r="92" fill="#fff" stroke="#2f6fed" stroke-width="6"/>
        ${ticks}
        <line x1="100" y1="100" x2="100" y2="52" stroke="#1d2433" stroke-width="7" stroke-linecap="round"
              transform="rotate(${hourAngle} 100 100)"/>
        <line x1="100" y1="100" x2="100" y2="30" stroke="#d64545" stroke-width="4" stroke-linecap="round"
              transform="rotate(${minAngle} 100 100)"/>
        <circle cx="100" cy="100" r="6" fill="#1d2433"/>
      </svg>`;
  }

  function start() {
    questions = shuffle(quiz.questions);
    index = 0;
    score = 0;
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
    if (q.clock) visual.innerHTML = clockSVG(q.clock);
    else if (q.image) visual.innerHTML = `<span style="font-size:4rem">${q.image}</span>`;
    else visual.innerHTML = "";

    const correct = q.options[0];
    const box = $("options");
    box.innerHTML = "";
    shuffle(q.options).forEach((opt) => {
      const b = document.createElement("button");
      b.className = "option";
      b.textContent = opt;
      b.addEventListener("click", () => answer(b, opt === correct, correct));
      box.appendChild(b);
    });
  }

  function answer(btn, ok, correct) {
    if (locked) return;
    locked = true;
    const buttons = [...document.querySelectorAll(".option")];
    buttons.forEach((b) => {
      b.disabled = true;
      if (b.textContent === correct) b.classList.add("correct");
    });
    if (ok) {
      score++;
      $("feedback").textContent = "✅ Correct!";
      $("feedback").className = "feedback ok";
    } else {
      btn.classList.add("wrong");
      $("feedback").textContent = `❌ The answer is: ${correct}`;
      $("feedback").className = "feedback bad";
    }
    setTimeout(next, ok ? 900 : 1800);
  }

  async function next() {
    index++;
    if (index < questions.length) return show();

    $("bar").style.width = "100%";
    $("quiz-box").hidden = true;
    $("result-box").hidden = false;
    const total = questions.length;
    const stars = Progress.starsFor(score, total);
    $("result-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    $("result-score").textContent = `${score} / ${total} correctas`;
    $("save-status").textContent = "Guardando…";

    const status = await Progress.save(player, gameId, score, total);
    $("save-status").textContent =
      status === "saved" ? "✔ Progreso enviado al profe" :
      status === "local-only" ? "✔ Progreso guardado en este navegador" :
      "⚠ No se pudo enviar el progreso. Avisa al profe.";
  }

  $("retry-btn").addEventListener("click", start);

  const meta = GAMES.find((g) => g.id === gameId);
  if (!meta) { $("quiz-title").textContent = "Juego no encontrado"; return; }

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
