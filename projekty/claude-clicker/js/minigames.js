/* Claude Clicker — the Arcade.
   Each game gets an `api` from the game shell:
     api.root            element to draw into
     api.setScore(n)     update the score readout
     api.setTime(ms)     update the timer readout (null = no timer)
     api.setStatus(txt)  short message under the game
     api.end(score, summary)
     api.timeout / api.interval / api.raf / api.on  — auto-cleaned helpers
     api.sound(freq, dur, type, vol)
*/
(() => {
  'use strict';

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = (tag, cls, html) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  };

  /* ---------- 1. Bug Squash ---------- */
  function runBugs(api) {
    const LINES = [
      'const answer = 42;', 'if (user.isHappy) ship();', 'return tokens.map(think);',
      'await claude.help(you);', 'for (;;) { refactor(); }', 'let vibes = "immaculate";',
      '// TODO: fix later', 'throw new Error("lol");', 'import { duck } from "pond";',
    ];
    const grid = h('div', 'mg-bug-grid');
    api.root.append(grid, h('p', 'mg-hint', 'Click the 🐛 bugs. Leave the ✨ features alone, they’re load-bearing.'));
    const cells = LINES.map((line, i) => {
      const el = h('button', 'mg-bug-cell', `<span class="mg-ln">${i + 1}</span><code>${esc(line)}</code><span class="mg-critter" aria-hidden="true"></span>`);
      el.type = 'button';
      grid.append(el);
      return { el, critter: el.querySelector('.mg-critter'), state: null, hideAt: 0 };
    });
    let score = 0;
    const DURATION = 20000;
    const start = performance.now();
    let nextSpawn = start + 400;
    api.setScore(0);

    const hide = (cell) => { cell.state = null; cell.el.dataset.state = ''; };
    cells.forEach((cell) => api.on(cell.el, 'click', () => {
      if (!cell.state) return;
      if (cell.state === 'bug') {
        score++;
        api.sound(880 + score * 6, 0.05, 'triangle');
        cell.el.classList.add('is-hit');
      } else {
        score = Math.max(0, score - 2);
        api.sound(150, 0.18, 'sawtooth');
        cell.el.classList.add('is-oops');
        api.setStatus('That was a feature! −2');
      }
      api.timeout(() => cell.el.classList.remove('is-hit', 'is-oops'), 260);
      hide(cell);
      api.setScore(score);
    }));

    function spawn(elapsed) {
      const free = cells.filter((c) => !c.state);
      if (!free.length) return;
      const c = pick(free);
      c.state = Math.random() < 0.8 ? 'bug' : 'feature';
      c.el.dataset.state = c.state;
      c.critter.textContent = c.state === 'bug' ? '🐛' : '✨';
      c.hideAt = performance.now() + Math.max(650, 1250 - elapsed * 0.03);
    }

    api.interval(() => {
      const t = performance.now();
      const elapsed = t - start;
      const left = DURATION - elapsed;
      api.setTime(left);
      if (left <= 0) {
        api.end(score, score >= 20 ? `${score} bugs squashed. Zero regressions. Probably.` : `${score} bugs squashed. The rest shipped to production.`);
        return;
      }
      cells.forEach((c) => { if (c.state && t > c.hideAt) hide(c); });
      if (t >= nextSpawn) {
        spawn(elapsed);
        if (elapsed > 9000 && Math.random() < 0.35) spawn(elapsed);
        nextSpawn = t + Math.max(330, 720 - elapsed * 0.02);
      }
    }, 50);
  }

  /* ---------- Shared quiz runner (Next Token, Fact or Hallucination) ---------- */
  function runQuiz(api, opts) {
    const qs = shuffle(opts.pool.slice()).slice(0, opts.rounds);
    let i = 0;
    let score = 0;
    let locked = true;
    let deadline = 0;
    const wrap = h('div', 'mg-quiz');
    const progress = h('div', 'mg-quiz-progress');
    const prompt = h('div', 'mg-quiz-prompt');
    const choices = h('div', `mg-quiz-options ${opts.layout || ''}`);
    const note = h('p', 'mg-quiz-note');
    wrap.append(progress, prompt, choices, note);
    api.root.append(wrap);
    api.setScore(0);

    function show() {
      if (i >= qs.length) {
        api.end(score, opts.summary(score, qs.length));
        return;
      }
      const q = qs[i];
      progress.textContent = `Question ${i + 1} of ${qs.length}`;
      prompt.innerHTML = opts.prompt(q);
      note.textContent = '';
      choices.innerHTML = '';
      opts.choices(q).forEach((c, idx) => {
        const b = h('button', 'mg-choice', `<kbd>${idx + 1}</kbd><span>${esc(c.label)}</span>`);
        b.type = 'button';
        b.dataset.correct = c.correct ? '1' : '';
        b.addEventListener('click', () => answer(c, b));
        choices.append(b);
      });
      deadline = performance.now() + opts.time;
      locked = false;
    }

    function answer(choice, btn) {
      if (locked) return;
      locked = true;
      [...choices.children].forEach((b) => {
        b.disabled = true;
        if (b.dataset.correct) b.classList.add('is-correct');
      });
      if (choice && choice.correct) {
        score++;
        api.sound(660, 0.08, 'sine');
        api.timeout(() => api.sound(990, 0.1, 'sine'), 80);
      } else {
        if (btn) btn.classList.add('is-wrong');
        api.sound(180, 0.2, 'triangle');
        if (!choice) api.setStatus('Too slow! The token was sampled without you.');
      }
      api.setScore(score);
      const explain = opts.explain ? opts.explain(qs[i]) : '';
      note.textContent = explain;
      api.timeout(() => { i++; api.setStatus(''); show(); }, explain ? 1900 : 850);
    }

    api.on(document, 'keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= choices.children.length) choices.children[n - 1].click();
    });
    api.interval(() => {
      if (locked) return;
      const left = deadline - performance.now();
      api.setTime(left);
      if (left <= 0) answer(null, null);
    }, 100);
    show();
  }

  function runNextToken(api) {
    runQuiz(api, {
      pool: NEXT_TOKEN_QS,
      rounds: 8,
      time: 7000,
      prompt: (q) => `<span class="mg-label">Predict the next token</span><p>${esc(q.p).replace('___', '<span class="mg-blank">▁▁▁</span>')}</p>`,
      choices: (q) => shuffle([{ label: q.a, correct: true }, ...q.w.map((w) => ({ label: w, correct: false }))]),
      summary: (s, n) => s === n ? `${s}/${n}. Perplexity: zero. You are the model now.` : `${s}/${n} tokens predicted. Temperature a little high today.`,
    });
  }

  function runFacts(api) {
    runQuiz(api, {
      pool: FACTS,
      rounds: 8,
      time: 9000,
      layout: 'is-pair',
      prompt: (q) => `<span class="mg-label">Fact or hallucination?</span><p>${esc(q.s)}</p>`,
      choices: (q) => [{ label: 'Fact', correct: q.fact }, { label: 'Hallucination', correct: !q.fact }],
      explain: (q) => q.n,
      summary: (s, n) => s === n ? `${s}/${n}. Flawless fact-checking. Grounded as a potato.` : `${s}/${n} correct. Please cite your sources next time.`,
    });
  }

  /* ---------- 4. Token Catcher (canvas) ---------- */
  function runCatcher(api) {
    const W = 520;
    const H = 340;
    const canvas = h('canvas', 'mg-canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.setAttribute('aria-label', 'Token Catcher playfield. Move with mouse, touch or arrow keys.');
    api.root.append(canvas, h('p', 'mg-hint', 'Move the context window to catch tokens. Golden sparks are worth 5. Bugs cost 3.'));
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const css = getComputedStyle(document.documentElement);
    const col = (name) => css.getPropertyValue(name).trim();
    const C = { bg: col('--sunken'), ink: col('--ink'), muted: col('--muted'), accent: col('--accent'), gold: col('--gold'), bad: col('--bad'), line: col('--line') };

    const tray = { x: W / 2, w: 96, h: 14, y: H - 30, vx: 0 };
    let items = [];
    let pops = [];
    let score = 0;
    let keys = { left: false, right: false };
    const DURATION = 30000;
    const start = performance.now();
    let lastT = start;
    let spawnAcc = 0;
    api.setScore(0);

    const moveTo = (clientX) => {
      const r = canvas.getBoundingClientRect();
      tray.x = Math.max(tray.w / 2, Math.min(W - tray.w / 2, ((clientX - r.left) / r.width) * W));
    };
    api.on(canvas, 'pointermove', (e) => moveTo(e.clientX));
    api.on(canvas, 'pointerdown', (e) => moveTo(e.clientX));
    api.on(document, 'keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') { keys.left = true; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd') { keys.right = true; e.preventDefault(); }
    });
    api.on(document, 'keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    });

    function drawSpark(x, y, r, color, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, r * 0.32);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const len = k % 2 ? r * 0.75 : r;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    function spawn(elapsed) {
      const r = Math.random();
      const type = r < 0.1 ? 'gold' : r < 0.32 + elapsed / 120000 ? 'bug' : 'token';
      items.push({ type, x: 20 + Math.random() * (W - 40), y: -16, vy: 110 + Math.random() * 60 + elapsed / 160, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4 });
    }

    function frame(t) {
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      const elapsed = t - start;
      const left = DURATION - elapsed;
      api.setTime(left);
      if (left <= 0) {
        api.end(score, score >= 60 ? `${score} tokens caught. Your context window is immaculate.` : `${score} tokens caught. The rest fell out of context.`);
        return;
      }
      if (keys.left) tray.x -= 420 * dt;
      if (keys.right) tray.x += 420 * dt;
      tray.x = Math.max(tray.w / 2, Math.min(W - tray.w / 2, tray.x));

      spawnAcc += dt;
      const every = Math.max(0.22, 0.6 - elapsed / 60000);
      while (spawnAcc > every) { spawnAcc -= every; spawn(elapsed); }

      items.forEach((it) => { it.y += it.vy * dt; it.rot += it.vr * dt; });
      items = items.filter((it) => {
        const caught = it.y > tray.y - 10 && it.y < tray.y + tray.h + 6 && Math.abs(it.x - tray.x) < tray.w / 2 + 8;
        if (caught) {
          const d = it.type === 'gold' ? 5 : it.type === 'bug' ? -3 : 1;
          score = Math.max(0, score + d);
          api.setScore(score);
          pops.push({ x: it.x, y: tray.y - 12, txt: d > 0 ? `+${d}` : `${d}`, good: d > 0, life: 0.7 });
          if (d > 0) api.sound(it.type === 'gold' ? 1175 : 740 + Math.random() * 120, 0.05, 'triangle', 0.03);
          else api.sound(140, 0.15, 'sawtooth', 0.03);
          return false;
        }
        return it.y < H + 20;
      });

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      for (let gx = 40; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }

      items.forEach((it) => {
        if (it.type === 'bug') {
          ctx.font = '22px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🐛', it.x, it.y);
        } else {
          drawSpark(it.x, it.y, it.type === 'gold' ? 13 : 9, it.type === 'gold' ? C.gold : C.accent, it.rot);
        }
      });

      ctx.fillStyle = C.ink;
      const tx = tray.x - tray.w / 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(tx, tray.y, tray.w, tray.h, 7);
      else ctx.rect(tx, tray.y, tray.w, tray.h);
      ctx.fill();
      ctx.fillStyle = C.bg;
      ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CONTEXT', tray.x, tray.y + tray.h / 2 + 0.5);

      pops = pops.filter((p) => (p.life -= dt) > 0);
      pops.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.fillStyle = p.good ? C.accent : C.bad;
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(p.txt, p.x, p.y - (0.7 - p.life) * 40);
        ctx.globalAlpha = 1;
      });
      api.raf(frame);
    }
    api.raf(frame);
  }

  /* ---------- 5. Attention Heads (memory sequence) ---------- */
  function runAttention(api) {
    const PADS = [
      { k: 'Q', name: 'Query', freq: 330 },
      { k: 'K', name: 'Key', freq: 392 },
      { k: 'V', name: 'Value', freq: 494 },
      { k: 'O', name: 'Output', freq: 587 },
    ];
    const board = h('div', 'mg-heads');
    const status = h('p', 'mg-heads-status', 'Watch the attention pattern…');
    const pads = PADS.map((p, i) => {
      const b = h('button', `mg-head mg-head-${i}`, `<strong>${p.k}</strong><span>${p.name}</span>`);
      b.type = 'button';
      b.disabled = true;
      board.append(b);
      return b;
    });
    api.root.append(status, board, h('p', 'mg-hint', 'Repeat the sequence. Keys Q, K, V and O work too.'));
    api.setTime(null);
    api.setScore(0);

    const seq = [];
    let pos = 0;
    let accepting = false;

    const flash = (i, ms) => {
      pads[i].classList.add('is-lit');
      api.sound(PADS[i].freq, ms / 1000, 'sine', 0.05);
      api.timeout(() => pads[i].classList.remove('is-lit'), ms);
    };

    function nextRound() {
      seq.push(Math.floor(Math.random() * 4));
      pos = 0;
      accepting = false;
      pads.forEach((p) => { p.disabled = true; });
      status.textContent = `Layer ${seq.length}: watch the attention pattern…`;
      const step = Math.max(260, 560 - seq.length * 25);
      seq.forEach((v, idx) => api.timeout(() => flash(v, step * 0.7), 500 + idx * step));
      api.timeout(() => {
        accepting = true;
        pads.forEach((p) => { p.disabled = false; });
        status.textContent = 'Your turn. Attend!';
      }, 500 + seq.length * step);
    }

    function press(i) {
      if (!accepting) return;
      flash(i, 180);
      if (i !== seq[pos]) {
        accepting = false;
        api.sound(110, 0.4, 'sawtooth', 0.04);
        const s = seq.length - 1;
        api.end(s, s >= 10 ? `${s} layers deep. Your attention span is transformer-grade.` : `${s} layers deep before the gradient vanished.`);
        return;
      }
      pos++;
      if (pos === seq.length) {
        accepting = false;
        api.setScore(seq.length);
        status.textContent = 'Correct! Adding a layer…';
        api.timeout(nextRound, 700);
      }
    }

    pads.forEach((b, i) => api.on(b, 'click', () => press(i)));
    api.on(document, 'keydown', (e) => {
      const i = PADS.findIndex((p) => p.k.toLowerCase() === e.key.toLowerCase());
      if (i >= 0) press(i);
    });
    nextRound();
  }

  /* ---------- 6. Speed Prompt (typing) ---------- */
  function runTyping(api) {
    const pool = shuffle(TYPING_PROMPTS.slice());
    let idx = 0;
    let score = 0;
    const DURATION = 30000;
    const start = performance.now();
    const target = h('div', 'mg-type-target');
    const input = h('input', 'mg-type-input');
    input.id = 'mg-type-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', 'Type the prompt');
    input.placeholder = 'Type the prompt above…';
    api.root.append(h('span', 'mg-label', 'Type this prompt'), target, input, h('p', 'mg-hint', 'Score = words typed. Capital letters don’t matter.'));
    api.setScore(0);

    const current = () => pool[idx % pool.length];
    function paint() {
      const t = current();
      const v = input.value.toLowerCase();
      target.innerHTML = [...t].map((ch, i) => {
        let cls = '';
        if (i < v.length) cls = v[i] === ch ? 'ok' : 'bad';
        else if (i === v.length) cls = 'cur';
        return `<span class="${cls}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`;
      }).join('');
    }
    api.on(input, 'input', () => {
      const t = current();
      if (input.value.trim().toLowerCase() === t) {
        score += t.split(' ').length;
        api.setScore(score);
        api.sound(880, 0.06, 'triangle');
        api.timeout(() => api.sound(1320, 0.08, 'triangle'), 70);
        idx++;
        input.value = '';
      } else {
        api.sound(520 + Math.random() * 80, 0.02, 'square', 0.012);
      }
      paint();
    });
    paint();
    input.focus();
    api.interval(() => {
      const left = DURATION - (performance.now() - start);
      api.setTime(left);
      if (left <= 0) {
        input.disabled = true;
        api.end(score, `${score} words in 30 seconds, about ${score * 2} WPM of pure prompt engineering.`);
      }
    }, 100);
  }

  /* ---------- 7. Vibe Code ---------- */
  function runVibe(api) {
    let level = 0;
    let deadline = 0;
    let roundTime = 0;
    const app = h('div', 'mg-vibe-app', `
      <div class="mg-vibe-bar"><span></span><span></span><span></span><em>vibe-app.exe</em></div>
      <div class="mg-vibe-body">
        <span class="mg-label">Currently building</span>
        <p class="mg-vibe-stage"></p>
        <span class="mg-vibe-quality"></span>
      </div>`);
    const stageEl = app.querySelector('.mg-vibe-stage');
    const qualityEl = app.querySelector('.mg-vibe-quality');
    const target = h('div', 'mg-type-target');
    const input = h('input', 'mg-type-input');
    input.id = 'mg-vibe-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', 'Type the vibe prompt');
    input.placeholder = 'Type the prompt above…';
    const meter = h('div', 'mg-vibe-meter', '<div></div>');
    const meterFill = meter.firstChild;
    api.root.append(app, h('span', 'mg-label', 'Prompt the AI'), target, meter, input,
      h('p', 'mg-hint', 'Each prompt adds a zero. The timer gets shorter. Commas are optional.'));
    api.setScore(0);

    const prompt = () => `make it ${String(10 ** (level + 1))} times better`;
    const norm = (s) => s.toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim();

    function paintApp() {
      stageEl.textContent = VIBE_STAGES[Math.min(level, VIBE_STAGES.length - 1)];
      qualityEl.textContent = level ? `Quality: ${String(10 ** level)}× better` : 'Quality: it compiles';
      app.classList.remove('is-pop');
      void app.offsetWidth;
      app.classList.add('is-pop');
    }
    function paintPrompt() {
      const t = prompt();
      const v = input.value.toLowerCase();
      target.innerHTML = [...t].map((ch, i) => {
        let cls = '';
        if (i < v.length) cls = v[i] === ch ? 'ok' : 'bad';
        else if (i === v.length) cls = 'cur';
        return `<span class="${cls}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`;
      }).join('');
    }
    function startRound() {
      roundTime = Math.max(3500, 9000 - level * 550) + prompt().length * 110;
      deadline = performance.now() + roundTime;
      input.value = '';
      paintPrompt();
    }

    api.on(input, 'input', () => {
      if (norm(input.value) === prompt()) {
        level++;
        api.setScore(level);
        api.sound(440 * Math.pow(1.12, level), 0.09, 'triangle');
        api.timeout(() => api.sound(660 * Math.pow(1.12, level), 0.1, 'triangle'), 80);
        api.setStatus(pick(['✻ Vibing…', 'Shipped to prod!', 'No tests, all vibes.', 'It works! Don’t touch it.', 'Refactored everything. Again.']));
        if (level >= 4) api.flag('vibe10x');
        paintApp();
        startRound();
      } else {
        api.sound(520 + Math.random() * 80, 0.02, 'square', 0.012);
        paintPrompt();
      }
    });
    api.interval(() => {
      const left = deadline - performance.now();
      api.setTime(left);
      meterFill.style.width = `${Math.max(0, (left / roundTime) * 100)}%`;
      if (left <= 0) {
        input.disabled = true;
        const what = VIBE_STAGES[Math.min(level, VIBE_STAGES.length - 1)];
        api.end(level, level
          ? `You made it ${String(10 ** level)}× better and built ${what}. Then the AI asked “what do you mean by better?”`
          : 'The AI is still waiting for your first prompt. It’s very patient.');
      }
    }, 50);
    paintApp();
    startRound();
    input.focus();
  }

  /* ---------- 8. Gone Fishing ---------- */
  function runFishing(api) {
    const DURATION = 60000;
    const start = performance.now();
    let phase = 'cast';
    let power = 0;
    let chargeStart = 0;
    let fish = null;
    let points = 0;
    let caught = 0;
    let holding = false;
    let shakesLeft = 0;
    let phaseDeadline = 0;
    const reel = { x: 0.35, v: 0, w: 0.3, f: 0.5, target: 0.5, retarget: 0, progress: 0.25 };

    const wrap = h('div', 'mg-fish');
    wrap.innerHTML = `
      <div class="mg-pond">
        <div class="mg-pond-water"></div>
        <div class="mg-bobber" hidden></div>
        <p class="mg-pond-msg">Hold the button (or Space) to charge your cast.</p>
        <button type="button" class="mg-shake" hidden>Shake!</button>
      </div>
      <div class="mg-reel" hidden>
        <div class="mg-reel-track"><div class="mg-reel-zone"></div><div class="mg-reel-fish">🐟</div></div>
        <div class="mg-reel-progress"><div></div></div>
      </div>
      <div class="mg-fish-controls">
        <button type="button" class="btn btn-primary mg-cast">Hold to cast</button>
        <div class="mg-power"><div></div></div>
      </div>
      <ul class="mg-fish-log" aria-live="polite"></ul>`;
    api.root.append(wrap, h('p', 'mg-hint', 'Cast, shake when it bites, then hold to move the bar right and let go to drift left. Keep the fish inside the bar.'));
    const q = (s) => wrap.querySelector(s);
    const pond = q('.mg-pond');
    const bobber = q('.mg-bobber');
    const msg = q('.mg-pond-msg');
    const shakeBtn = q('.mg-shake');
    const reelEl = q('.mg-reel');
    const zone = q('.mg-reel-zone');
    const fishEl = q('.mg-reel-fish');
    const progEl = q('.mg-reel-progress div');
    const castBtn = q('.mg-cast');
    const powerEl = q('.mg-power');
    const powerFill = q('.mg-power div');
    const log = q('.mg-fish-log');
    api.setScore(0);

    function pickFish() {
      const luck = 1 + power * 1.5;
      const weights = FISH.map((f) => f.w * (f.pts >= 4 ? luck : 1));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < FISH.length; i++) { r -= weights[i]; if (r <= 0) return FISH[i]; }
      return FISH[0];
    }
    function setPhase(p) {
      phase = p;
      castBtn.hidden = p !== 'cast' && p !== 'charging';
      powerEl.hidden = castBtn.hidden;
      shakeBtn.hidden = p !== 'shake';
      reelEl.hidden = p !== 'reel';
    }
    function toCast(text) {
      setPhase('cast');
      bobber.hidden = true;
      power = 0;
      powerFill.style.width = '0%';
      msg.textContent = text || 'Hold the button (or Space) to charge your cast.';
    }
    function beginCharge() {
      if (phase !== 'cast') return;
      setPhase('charging');
      chargeStart = performance.now();
      msg.textContent = 'Charging… let go to cast.';
    }
    function releaseCast() {
      if (phase !== 'charging') return;
      setPhase('wait');
      bobber.hidden = false;
      bobber.style.left = `${12 + power * 74}%`;
      bobber.classList.remove('is-bite');
      msg.textContent = power > 0.85 ? 'Perfect cast! Waiting for a bite…' : 'Waiting for a bite…';
      api.sound(300 + power * 300, 0.12, 'sine');
      api.timeout(bite, 900 + Math.random() * 2000);
    }
    function bite() {
      if (phase !== 'wait') return;
      fish = pickFish();
      shakesLeft = 3 + (fish.pts >= 4 ? 2 : fish.pts >= 2 ? 1 : 0);
      bobber.classList.add('is-bite');
      msg.textContent = `Something bit! Shake ${shakesLeft} times!`;
      api.sound(880, 0.08, 'square', 0.03);
      setPhase('shake');
      moveShake();
      phaseDeadline = performance.now() + 2500 + shakesLeft * 600;
    }
    function moveShake() {
      shakeBtn.style.left = `${8 + Math.random() * 70}%`;
      shakeBtn.style.top = `${12 + Math.random() * 55}%`;
    }
    function startReel() {
      setPhase('reel');
      msg.textContent = 'Reel it in! Hold to push right.';
      Object.assign(reel, { x: 0.35, v: 0, w: Math.max(0.17, 0.34 - fish.diff * 0.08), f: 0.5, target: 0.5, retarget: 0, progress: 0.25 });
      zone.style.width = `${reel.w * 100}%`;
    }
    function land() {
      points += fish.pts;
      caught++;
      api.setScore(points);
      if (fish.pts >= 8) api.flag('bigcatch');
      const li = document.createElement('li');
      li.className = `rarity-${fish.rarity.toLowerCase()}`;
      li.innerHTML = `<strong>${esc(fish.name)}</strong><span>${fish.rarity} · ${fish.pts} pt${fish.pts === 1 ? '' : 's'}</span>`;
      log.prepend(li);
      while (log.children.length > 4) log.lastChild.remove();
      api.sound(fish.pts >= 8 ? 1320 : 990, 0.15, 'triangle');
      toCast(`Caught a ${fish.rarity.toLowerCase()} ${fish.name}! Cast again.`);
    }
    function lose(text) {
      api.sound(160, 0.25, 'sawtooth', 0.03);
      toCast(text);
    }

    api.on(castBtn, 'pointerdown', (e) => { e.preventDefault(); beginCharge(); });
    api.on(document, 'pointerup', () => { holding = false; releaseCast(); });
    api.on(shakeBtn, 'click', () => {
      if (phase !== 'shake') return;
      shakesLeft--;
      api.sound(600 + (5 - shakesLeft) * 90, 0.05, 'triangle');
      if (shakesLeft <= 0) startReel();
      else { msg.textContent = `Shake ${shakesLeft} more!`; moveShake(); }
    });
    api.on(reelEl, 'pointerdown', (e) => { e.preventDefault(); holding = true; });
    api.on(pond, 'pointerdown', () => { if (phase === 'reel') holding = true; });
    api.on(document, 'keydown', (e) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'cast') beginCharge();
      else if (phase === 'reel') holding = true;
      else if (phase === 'shake') shakeBtn.click();
    });
    api.on(document, 'keyup', (e) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      holding = false;
      releaseCast();
    });

    let lastT = performance.now();
    function frame(t) {
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      const left = DURATION - (t - start);
      api.setTime(left);
      if (left <= 0) {
        api.end(points, caught
          ? `${caught} fish caught for ${points} points. The pond has been fully indexed.`
          : 'No fish today. They were all in a meeting.');
        return;
      }
      if (phase === 'charging') {
        const x = ((t - chargeStart) / 1000) * 1.1;
        power = 1 - Math.abs((x % 2) - 1);
        powerFill.style.width = `${power * 100}%`;
      } else if (phase === 'shake' && t > phaseDeadline) {
        lose('Too slow. It swam off to a better prompt.');
      } else if (phase === 'reel') {
        const acc = 2.6;
        reel.v += (holding ? acc : -acc) * dt;
        reel.v = Math.max(-1.1, Math.min(1.1, reel.v));
        reel.x += reel.v * dt;
        if (reel.x < 0) { reel.x = 0; reel.v *= -0.25; }
        if (reel.x > 1 - reel.w) { reel.x = 1 - reel.w; reel.v *= -0.25; }
        reel.retarget -= dt;
        if (reel.retarget <= 0) {
          reel.target = 0.05 + Math.random() * 0.9;
          reel.retarget = (0.5 + Math.random() * 1.2) / fish.diff;
        }
        const speed = 0.28 * fish.diff;
        const d = reel.target - reel.f;
        reel.f += Math.sign(d) * Math.min(Math.abs(d), speed * dt) + (Math.random() - 0.5) * 0.01 * fish.diff;
        reel.f = Math.max(0.02, Math.min(0.98, reel.f));
        const inside = reel.f >= reel.x && reel.f <= reel.x + reel.w;
        reel.progress += (inside ? 0.3 : -0.16 * fish.diff) * dt;
        zone.style.left = `${reel.x * 100}%`;
        zone.classList.toggle('is-on', inside);
        fishEl.style.left = `${reel.f * 100}%`;
        progEl.style.width = `${Math.max(0, Math.min(1, reel.progress)) * 100}%`;
        if (reel.progress >= 1) land();
        else if (reel.progress <= 0) lose(`The ${fish.name} got away!`);
      }
      api.raf(frame);
    }
    toCast();
    api.raf(frame);
  }

  /* ---------- 9. Fix the Bug ---------- */
  function runFixBug(api) {
    const ROUNDS = 6;
    const TIME = 25000;
    const puzzles = shuffle(FIX_PUZZLES.slice()).slice(0, ROUNDS);
    let i = 0;
    let score = 0;
    let stage = 'find';
    let deadline = 0;
    const wrap = h('div', 'mg-fix');
    const head = h('div', 'mg-fix-head');
    const code = h('div', 'mg-code');
    const ask = h('p', 'mg-fix-ask');
    const opts = h('div', 'mg-fix-options');
    const note = h('p', 'mg-quiz-note');
    wrap.append(head, code, ask, opts, note);
    api.root.append(wrap);
    api.setScore(0);

    function show() {
      if (i >= puzzles.length) {
        api.end(score, score === ROUNDS
          ? `${score}/${ROUNDS}. Compiles on the first try. Suspicious, but impressive.`
          : `${score}/${ROUNDS} bugs fixed. The rest are now “known issues.”`);
        return;
      }
      const p = puzzles[i];
      stage = 'find';
      head.innerHTML = `<span class="mg-lang mg-lang-${({ 'JavaScript': 'js', 'C++': 'cpp', 'C#': 'cs' })[p.lang] || 'js'}">${esc(p.lang)}</span><strong>${esc(p.title)}</strong><span class="mg-quiz-progress">Bug ${i + 1} of ${ROUNDS}</span>`;
      code.innerHTML = p.lines.map((l, n) => `<button type="button" class="mg-code-line" data-n="${n}"><span class="mg-code-ln">${n + 1}</span><code>${esc(l) || ' '}</code></button>`).join('');
      ask.textContent = 'Step 1: click the line with the bug.';
      opts.innerHTML = '';
      note.textContent = '';
      deadline = performance.now() + TIME;
    }
    function chooseLine(n, btn) {
      if (stage !== 'find') return;
      const p = puzzles[i];
      if (n !== p.bug) {
        btn.classList.add('is-wrong');
        api.sound(180, 0.15, 'triangle');
        api.setStatus('That line is fine. Look again.');
        api.timeout(() => btn.classList.remove('is-wrong'), 500);
        return;
      }
      stage = 'fix';
      btn.classList.add('is-found');
      api.sound(660, 0.06, 'sine');
      api.setStatus('');
      ask.textContent = 'Step 2: pick the fix for that line.';
      const choices = shuffle(p.fixes.map((f, k) => ({ f, ok: k === 0 })));
      opts.innerHTML = '';
      choices.forEach((c, k) => {
        const b = h('button', 'mg-choice mg-fix-choice', `<kbd>${k + 1}</kbd><code>${esc(c.f.trim())}</code>`);
        b.type = 'button';
        b.dataset.correct = c.ok ? '1' : '';
        b.addEventListener('click', () => chooseFix(c.ok, b));
        opts.append(b);
      });
    }
    function chooseFix(ok, btn) {
      if (stage !== 'fix') return;
      stage = 'done';
      const p = puzzles[i];
      [...opts.children].forEach((b) => { b.disabled = true; if (b.dataset.correct) b.classList.add('is-correct'); });
      const line = code.querySelector(`[data-n="${p.bug}"]`);
      if (ok) {
        score++;
        api.setScore(score);
        line.querySelector('code').textContent = p.fixes[0];
        line.classList.add('is-fixed');
        api.sound(660, 0.08, 'sine');
        api.timeout(() => api.sound(990, 0.1, 'sine'), 80);
      } else {
        if (btn) btn.classList.add('is-wrong');
        line.classList.add('is-found');
        api.sound(180, 0.2, 'triangle');
      }
      note.textContent = ok ? p.why : `Line ${p.bug + 1} should be: ${p.fixes[0].trim()}  ${p.why}`;
      api.timeout(() => { i++; show(); }, 2100);
    }
    api.on(code, 'click', (e) => {
      const b = e.target.closest('.mg-code-line');
      if (b) chooseLine(Number(b.dataset.n), b);
    });
    api.on(document, 'keydown', (e) => {
      const n = Number(e.key);
      if (stage === 'fix' && n >= 1 && n <= opts.children.length) opts.children[n - 1].click();
    });
    api.interval(() => {
      if (stage === 'done') return;
      const left = deadline - performance.now();
      api.setTime(left);
      if (left <= 0) {
        stage = 'fix';
        api.setStatus('Out of time. It shipped with the bug.');
        chooseFix(false, null);
      }
    }, 100);
    show();
  }

  /* ---------- Shared canvas helpers ---------- */
  function makeCanvas(W, H, cls = '') {
    const canvas = h('canvas', `mg-canvas ${cls}`);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.aspectRatio = `${W} / ${H}`;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement);
    const v = (n) => css.getPropertyValue(n).trim();
    const C = {
      bg: v('--sunken'), surface: v('--surface'), ink: v('--ink'), muted: v('--muted'), accent: v('--accent'),
      gold: v('--gold'), bad: v('--bad'), good: v('--good'), line: v('--line'), page: v('--bg'),
      tileL: v('--tile-l'), tileInkL: v('--tile-ink-l'),
    };
    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    return { canvas, ctx, C, toLocal };
  }
  function drawSpark(ctx, x, y, r, color, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, r * 0.32);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const len = k % 2 ? r * 0.75 : r;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, hgt, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, hgt, r);
    else ctx.rect(x, y, w, hgt);
  }
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  /* ---------- 10. Flappy Spark ---------- */
  function runFlappy(api) {
    const W = 480;
    const H = 340;
    const { canvas, ctx, C } = makeCanvas(W, H);
    canvas.style.cursor = 'pointer';
    api.root.append(canvas, h('p', 'mg-hint', 'Tap, click or press Space to flap. Fly through the gaps in the 429 walls.'));
    api.setTime(null);
    api.setScore(0);
    const bird = { x: 110, y: H / 2, vy: 0, r: 12 };
    let pipes = [];
    let score = 0;
    let started = false;
    let dead = false;
    let spawnIn = 0;
    let dist = 0;
    let last = performance.now();

    function flap() {
      if (dead) return;
      started = true;
      bird.vy = -290;
      api.sound(600 + Math.random() * 60, 0.05, 'triangle', 0.025);
    }
    function die() {
      if (dead) return;
      dead = true;
      api.sound(140, 0.3, 'sawtooth', 0.035);
      api.timeout(() => api.end(score, score >= 20
        ? `${score} rate limits dodged. You fly like a well-tuned retry loop.`
        : `${score} rate limits dodged before you got a 429.`), 800);
    }
    api.on(canvas, 'pointerdown', (e) => { e.preventDefault(); flap(); });
    api.on(document, 'keydown', (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); if (!e.repeat) flap(); }
    });

    function frame(t) {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const speed = 150 + Math.min(score, 30) * 4;
      if (!started) {
        bird.y = H / 2 + Math.sin(t / 300) * 6;
      } else if (!dead) {
        bird.vy += 900 * dt;
        bird.y += bird.vy * dt;
        dist += speed * dt;
        spawnIn -= dt;
        if (spawnIn <= 0) {
          const gap = Math.max(96, 132 - score * 1.5);
          const cy = 40 + gap / 2 + Math.random() * (H - 80 - gap);
          pipes.push({ x: W + 20, w: 54, top: cy - gap / 2, bot: cy + gap / 2, passed: false });
          spawnIn = 1.55;
        }
        pipes.forEach((p) => { p.x -= speed * dt; });
        pipes = pipes.filter((p) => p.x + p.w > -10);
        for (const p of pipes) {
          if (!p.passed && p.x + p.w < bird.x - bird.r) {
            p.passed = true;
            score++;
            api.setScore(score);
            api.sound(880, 0.05, 'sine', 0.025);
          }
          const hitX = bird.x + bird.r - 3 > p.x && bird.x - bird.r + 3 < p.x + p.w;
          if (hitX && (bird.y - bird.r + 3 < p.top || bird.y + bird.r - 3 > p.bot)) die();
        }
        if (bird.y + bird.r > H || bird.y - bird.r < 0) die();
      } else {
        bird.vy += 900 * dt;
        bird.y = Math.min(H - bird.r, bird.y + bird.vy * dt);
      }

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      for (let gx = 40 - (dist % 40); gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      pipes.forEach((p) => {
        ctx.fillStyle = C.ink;
        roundRect(ctx, p.x, -10, p.w, p.top + 10, 8); ctx.fill();
        roundRect(ctx, p.x, p.bot, p.w, H - p.bot + 10, 8); ctx.fill();
        ctx.fillStyle = C.page;
        ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('429', p.x + p.w / 2, p.top - 16);
        ctx.fillText('429', p.x + p.w / 2, p.bot + 18);
      });
      drawSpark(ctx, bird.x, bird.y, bird.r + 4, dead ? C.muted : C.accent, Math.max(-0.6, Math.min(1.2, bird.vy / 500)) + t / 900);
      if (!started) {
        ctx.fillStyle = C.ink;
        ctx.font = '500 20px "Newsreader", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Tap or press Space to start', W / 2, H / 2 + 60);
      }
      api.raf(frame);
    }
    api.raf(frame);
  }

  /* ---------- 11. Context Stack ---------- */
  function runStack(api) {
    const W = 360;
    const H = 440;
    const BH = 26;
    const START_W = 210;
    const { canvas, ctx, C } = makeCanvas(W, H, 'is-tall');
    canvas.style.cursor = 'pointer';
    api.root.append(canvas, h('p', 'mg-hint', 'Tap, click or press Space to drop the block. Only the overlap stays. Line it up perfectly to grow it back.'));
    api.setTime(null);
    api.setScore(0);
    const blocks = [{ x: (W - START_W) / 2, w: START_W, label: 'system prompt' }];
    let cur = { x: 0, w: START_W, dir: 1 };
    let falling = [];
    let floats = [];
    let score = 0;
    let dead = false;
    let cam = 0;
    let streak = 0;
    let last = performance.now();
    const speed = () => Math.min(430, 150 + score * 10);
    const levelY = (lvl) => H - 24 - (lvl + 1) * BH + cam;
    const color = (lvl, ink) => `hsl(${(18 + lvl * 31) % 360} ${ink ? 50 : 55}% ${ink ? C.tileInkL : C.tileL})`;

    function drop() {
      if (dead) return;
      const top = blocks[blocks.length - 1];
      const left = Math.max(cur.x, top.x);
      const right = Math.min(cur.x + cur.w, top.x + top.w);
      const overlap = right - left;
      const lvl = blocks.length;
      if (overlap <= 0) {
        dead = true;
        falling.push({ x: cur.x, w: cur.w, lvl, dy: 0, vy: 0 });
        api.sound(130, 0.35, 'sawtooth', 0.035);
        api.timeout(() => api.end(score, score >= 20
          ? `${score} messages stacked. That’s a long conversation. Time to compact.`
          : `${score} messages stacked before the context window toppled over.`), 900);
        return;
      }
      let nx = left;
      let nw = overlap;
      if (Math.abs(cur.x - top.x) < 5) {
        streak++;
        nx = top.x;
        nw = Math.min(START_W, top.w + (streak >= 3 ? 10 : 0));
        if (nw > top.w) nx = Math.max(0, top.x - (nw - top.w) / 2);
        floats.push({ text: streak >= 3 ? 'Perfect! Block grows' : 'Perfect!', y: levelY(lvl), life: 1 });
        api.sound(660 + streak * 80, 0.08, 'triangle');
      } else {
        streak = 0;
        if (cur.x < top.x) falling.push({ x: cur.x, w: top.x - cur.x, lvl, dy: 0, vy: 0 });
        else falling.push({ x: right, w: cur.x + cur.w - right, lvl, dy: 0, vy: 0 });
        api.sound(440, 0.05, 'triangle', 0.03);
      }
      blocks.push({ x: nx, w: nw, label: STACK_LABELS[(lvl - 1) % STACK_LABELS.length] });
      score++;
      api.setScore(score);
      cur = { x: score % 2 ? W - nw : 0, w: nw, dir: score % 2 ? -1 : 1 };
    }
    api.on(canvas, 'pointerdown', (e) => { e.preventDefault(); drop(); });
    api.on(document, 'keydown', (e) => { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) drop(); } });

    function drawBlock(x, y, w, lvl, label, alpha = 1) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color(lvl, false);
      roundRect(ctx, x, y, w, BH - 2, 5);
      ctx.fill();
      if (label && w > 56) {
        ctx.fillStyle = color(lvl, true);
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label.length * 6.2 > w - 10 ? `${label.slice(0, Math.floor((w - 16) / 6.2))}…` : label, x + w / 2, y + BH / 2 - 1);
      }
      ctx.globalAlpha = 1;
    }

    function frame(t) {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      if (!dead) {
        cur.x += cur.dir * speed() * dt;
        if (cur.x <= 0) { cur.x = 0; cur.dir = 1; }
        if (cur.x + cur.w >= W) { cur.x = W - cur.w; cur.dir = -1; }
      }
      const target = Math.max(0, (blocks.length + 1) * BH - (H - 150));
      cam += (target - cam) * Math.min(1, dt * 6);
      falling.forEach((f) => { f.vy += 900 * dt; f.dy += f.vy * dt; });
      falling = falling.filter((f) => levelY(f.lvl) + f.dy < H + 40);
      floats = floats.filter((f) => (f.life -= dt) > 0);

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.line;
      ctx.fillRect(0, levelY(-1) + BH - 2, W, 40);
      blocks.forEach((b, i) => {
        const y = levelY(i);
        if (y > -BH && y < H) drawBlock(b.x, y, b.w, i, b.label);
      });
      if (!dead) drawBlock(cur.x, levelY(blocks.length), cur.w, blocks.length, STACK_LABELS[(blocks.length - 1) % STACK_LABELS.length]);
      falling.forEach((f) => drawBlock(f.x, levelY(f.lvl) + f.dy, f.w, f.lvl, '', 0.7));
      floats.forEach((f) => {
        ctx.globalAlpha = Math.min(1, f.life * 2);
        ctx.fillStyle = C.ink;
        ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, W / 2, f.y - 16 - (1 - f.life) * 30);
        ctx.globalAlpha = 1;
      });
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`context: ${score * 8}K tokens`, 10, 18);
      api.raf(frame);
    }
    api.raf(frame);
  }

  /* ---------- 12. Token Slicer ---------- */
  function runSlicer(api) {
    const W = 480;
    const H = 340;
    const DURATION = 45000;
    const { canvas, ctx, C, toLocal } = makeCanvas(W, H);
    canvas.style.cursor = 'crosshair';
    api.root.append(canvas, h('p', 'mg-hint', 'Drag across the screen to slice tokens. Golden ones are worth 3. Slicing a bug costs a life, and you have 3.'));
    api.setScore(0);
    let items = [];
    let halves = [];
    let pops = [];
    let trail = [];
    let slicing = false;
    let swipeHits = 0;
    let score = 0;
    let lives = 3;
    let over = false;
    const start = performance.now();
    let last = start;
    let spawnIn = 0.4;

    function spawnOne(elapsed) {
      const r = Math.random();
      const type = r < 0.14 + elapsed / 300000 ? 'bug' : r < 0.26 ? 'gold' : 'token';
      const x = 60 + Math.random() * (W - 120);
      items.push({ type, x, y: H + 20, vx: (W / 2 - x) * 0.45 + (Math.random() - 0.5) * 60, vy: -(400 + Math.random() * 110), r: type === 'gold' ? 18 : 16, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6 });
    }
    function finish(text) {
      if (over) return;
      over = true;
      api.timeout(() => api.end(score, text), 600);
    }
    function hit(it) {
      it.dead = true;
      if (it.type === 'bug') {
        lives--;
        api.sound(130, 0.3, 'sawtooth', 0.04);
        pops.push({ x: it.x, y: it.y, text: 'Bug in prod!', bad: true, life: 0.9 });
        if (lives <= 0) finish(`Out of lives. You sliced ${score} points of tokens before the bugs got you.`);
        return;
      }
      const pts = it.type === 'gold' ? 3 : 1;
      score += pts;
      swipeHits++;
      pops.push({ x: it.x, y: it.y, text: `+${pts}`, life: 0.7 });
      if (swipeHits === 3) {
        score += 2;
        pops.push({ x: it.x, y: it.y - 24, text: 'Combo +2', life: 0.9 });
        api.sound(1320, 0.1, 'triangle');
      }
      api.setScore(score);
      api.sound(700 + Math.random() * 200, 0.05, 'triangle', 0.03);
      halves.push({ x: it.x, y: it.y, vx: -80, vy: it.vy * 0.4 - 60, r: it.r, rot: it.rot, side: -1, gold: it.type === 'gold' });
      halves.push({ x: it.x, y: it.y, vx: 80, vy: it.vy * 0.4 - 60, r: it.r, rot: it.rot, side: 1, gold: it.type === 'gold' });
    }
    function segHit(a, b, it) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const tt = Math.max(0, Math.min(1, ((it.x - a.x) * dx + (it.y - a.y) * dy) / len2));
      const px = a.x + tt * dx - it.x;
      const py = a.y + tt * dy - it.y;
      return px * px + py * py < (it.r + 4) * (it.r + 4);
    }
    api.on(canvas, 'pointerdown', (e) => {
      e.preventDefault();
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      slicing = true;
      swipeHits = 0;
      trail = [{ ...toLocal(e), t: performance.now() }];
    });
    api.on(canvas, 'pointermove', (e) => {
      if (!slicing || over) return;
      const p = { ...toLocal(e), t: performance.now() };
      const prev = trail[trail.length - 1];
      trail.push(p);
      if (prev) items.forEach((it) => { if (!it.dead && segHit(prev, p, it)) hit(it); });
    });
    const stop = () => { slicing = false; };
    api.on(canvas, 'pointerup', stop);
    api.on(canvas, 'pointercancel', stop);

    function frame(t) {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const elapsed = t - start;
      const left = DURATION - elapsed;
      api.setTime(Math.max(0, left));
      if (left <= 0) finish(`${score} points of tokens sliced. Very clean cuts.`);
      if (!over) {
        spawnIn -= dt;
        if (spawnIn <= 0) {
          const n = 1 + Math.floor(Math.random() * (elapsed > 15000 ? 3 : 2));
          for (let k = 0; k < n; k++) spawnOne(elapsed);
          spawnIn = Math.max(0.5, 1.1 - elapsed / 60000);
        }
      }
      const g = 520;
      items.forEach((it) => { it.vy += g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt; });
      items = items.filter((it) => !it.dead && !(it.vy > 0 && it.y > H + 40));
      halves.forEach((hv) => { hv.vy += g * dt; hv.x += hv.vx * dt; hv.y += hv.vy * dt; hv.rot += hv.side * 3 * dt; });
      halves = halves.filter((hv) => hv.y < H + 40);
      pops = pops.filter((p) => (p.life -= dt) > 0);
      const now = performance.now();
      trail = trail.filter((p) => now - p.t < 160);

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);
      items.forEach((it) => {
        if (it.type === 'bug') {
          ctx.font = `28px ${EMOJI_FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🐛', it.x, it.y);
        } else {
          drawSpark(ctx, it.x, it.y, it.r, it.type === 'gold' ? C.gold : C.accent, it.rot);
        }
      });
      halves.forEach((hv) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(hv.side < 0 ? hv.x - hv.r - 2 : hv.x, hv.y - hv.r - 2, hv.r + 2, hv.r * 2 + 4);
        ctx.clip();
        drawSpark(ctx, hv.x, hv.y, hv.r, hv.gold ? C.gold : C.accent, hv.rot);
        ctx.restore();
      });
      if (trail.length > 1) {
        ctx.strokeStyle = C.ink;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          ctx.globalAlpha = i / trail.length;
          ctx.lineWidth = 1 + (i / trail.length) * 4;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      pops.forEach((p) => {
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.fillStyle = p.bad ? C.bad : C.ink;
        ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y - (1 - p.life) * 30);
        ctx.globalAlpha = 1;
      });
      for (let k = 0; k < 3; k++) drawSpark(ctx, 20 + k * 26, 20, 9, k < lives ? C.accent : C.line, 0);
      api.raf(frame);
    }
    api.raf(frame);
  }

  /* ---------- 13. Parameter Merge ---------- */
  function runMerge(api) {
    const DURATION = 120000;
    const start = performance.now();
    let grid = new Array(16).fill(0);
    let fresh = new Set();
    let merged = new Set();
    let over = false;
    const board = h('div', 'mg-merge');
    api.root.append(board, h('p', 'mg-hint', 'Swipe or use the arrow keys. Two matching models merge into one twice as big. Score = how big your biggest model gets.'));

    const maxTile = () => Math.max(...grid);
    const score = () => Math.log2(maxTile() || 1);
    function addRandom() {
      const empty = grid.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (!empty.length) return;
      const i = pick(empty);
      grid[i] = Math.random() < 0.9 ? 2 : 4;
      fresh.add(i);
    }
    function render() {
      board.innerHTML = grid.map((v, i) => {
        if (!v) return '<div class="mg-merge-cell"></div>';
        const e = Math.log2(v);
        const cls = fresh.has(i) ? 'is-new' : merged.has(i) ? 'is-merged' : '';
        return `<div class="mg-merge-cell"><div class="mg-merge-tile ${cls}" style="--h:${(12 + e * 29) % 360}"><strong>${v}B</strong><span>params</span></div></div>`;
      }).join('');
      fresh = new Set();
      merged = new Set();
    }
    const lines = (dir) => {
      const out = [];
      for (let k = 0; k < 4; k++) {
        const idx = [0, 1, 2, 3].map((j) => (dir === 'left' || dir === 'right' ? k * 4 + j : j * 4 + k));
        if (dir === 'right' || dir === 'down') idx.reverse();
        out.push(idx);
      }
      return out;
    };
    function slide(g, dir, mark) {
      let changed = false;
      lines(dir).forEach((idx) => {
        const vals = idx.map((i) => g[i]).filter((v) => v);
        const res = [];
        for (let i = 0; i < vals.length; i++) {
          if (vals[i] === vals[i + 1]) {
            res.push(vals[i] * 2);
            if (mark) merged.add(idx[res.length - 1]);
            i++;
          } else res.push(vals[i]);
        }
        while (res.length < 4) res.push(0);
        idx.forEach((gi, j) => { if (g[gi] !== res[j]) changed = true; g[gi] = res[j]; });
      });
      return changed;
    }
    const canMove = () => ['left', 'right', 'up', 'down'].some((d) => slide(grid.slice(), d, false));
    function finish(reason) {
      if (over) return;
      over = true;
      api.end(score(), `${reason} Biggest model: ${maxTile()}B parameters.`);
    }
    function move(dir) {
      if (over) return;
      const before = maxTile();
      if (!slide(grid, dir, true)) { api.sound(160, 0.05, 'triangle', 0.02); return; }
      addRandom();
      render();
      api.setScore(score());
      if (maxTile() > before) { api.sound(440 * Math.pow(1.12, score()), 0.12, 'triangle'); api.setStatus(`New biggest model: ${maxTile()}B!`); }
      else api.sound(520, 0.03, 'sine', 0.02);
      if (!canMove()) finish('No moves left. The GPUs are full.');
    }
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    api.on(document, 'keydown', (e) => { if (KEYS[e.key]) { e.preventDefault(); move(KEYS[e.key]); } });
    let sx = 0;
    let sy = 0;
    api.on(board, 'pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    api.on(board, 'pointerup', (e) => {
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    api.interval(() => {
      const left = DURATION - (performance.now() - start);
      api.setTime(left);
      if (left <= 0) finish('Time’s up.');
    }, 100);
    addRandom();
    addRandom();
    render();
    api.setScore(score());
  }

  /* ---------- 14. Tokle ---------- */
  function runTokle(api) {
    const DURATION = 180000;
    const start = performance.now();
    const answer = pick(TOKLE_WORDS);
    const rows = [];
    let row = 0;
    let cur = '';
    let over = false;
    const keyState = {};
    const board = h('div', 'mg-tokle');
    for (let r = 0; r < 6; r++) {
      const rowEl = h('div', 'mg-tokle-row');
      for (let c = 0; c < 5; c++) rowEl.append(h('span', 'mg-tokle-cell'));
      board.append(rowEl);
      rows.push(rowEl);
    }
    const kbd = h('div', 'mg-kbd');
    ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'].forEach((line) => {
      const r = h('div', 'mg-kbd-row');
      [...line].forEach((k) => {
        const b = h('button', `mg-key ${k === '⏎' || k === '⌫' ? 'is-wide' : ''}`, k === '⏎' ? 'Enter' : k);
        b.type = 'button';
        b.dataset.k = k;
        b.addEventListener('mousedown', (e) => e.preventDefault());
        r.append(b);
      });
      kbd.append(r);
    });
    api.root.append(h('p', 'mg-hint', 'Guess the five-letter AI or code word in six tries. Green = right spot, gold = in the word, grey = not in it.'), board, kbd);
    api.setScore(0);

    function paintCurrent() {
      [...rows[row].children].forEach((cell, i) => {
        cell.textContent = cur[i] || '';
        cell.classList.toggle('is-filled', !!cur[i]);
      });
    }
    function type(ch) {
      if (over || cur.length >= 5) return;
      cur += ch;
      paintCurrent();
      api.sound(560, 0.02, 'square', 0.012);
    }
    function back() {
      if (over) return;
      cur = cur.slice(0, -1);
      paintCurrent();
    }
    function judge(guess) {
      const res = Array(5).fill('absent');
      const counts = {};
      [...answer].forEach((ch, i) => { if (guess[i] === ch) res[i] = 'correct'; else counts[ch] = (counts[ch] || 0) + 1; });
      [...guess].forEach((ch, i) => { if (res[i] !== 'correct' && counts[ch]) { res[i] = 'present'; counts[ch]--; } });
      return res;
    }
    const RANK = { absent: 0, present: 1, correct: 2 };
    function submit() {
      if (over) return;
      if (cur.length < 5) {
        api.setStatus('Needs five letters.');
        rows[row].classList.remove('is-shake');
        void rows[row].offsetWidth;
        rows[row].classList.add('is-shake');
        return;
      }
      api.setStatus('');
      const res = judge(cur);
      [...rows[row].children].forEach((cell, i) => {
        api.timeout(() => { cell.classList.add(`is-${res[i]}`); api.sound(400 + RANK[res[i]] * 200, 0.05, 'triangle', 0.025); }, i * 120);
        const ch = cur[i];
        if ((keyState[ch] ?? -1) < RANK[res[i]]) keyState[ch] = RANK[res[i]];
      });
      api.timeout(() => {
        kbd.querySelectorAll('.mg-key').forEach((b) => {
          const s = keyState[b.dataset.k];
          b.classList.toggle('is-correct', s === 2);
          b.classList.toggle('is-present', s === 1);
          b.classList.toggle('is-absent', s === 0);
        });
      }, 620);
      const won = cur === answer;
      const tries = row + 1;
      if (won) {
        over = true;
        const s = 7 - tries;
        api.setScore(s);
        api.timeout(() => api.end(s, tries === 1
          ? `${answer} on the first try. Did you read the weights?`
          : `Got ${answer} in ${tries} tries.`), 1100);
      } else if (row === 5) {
        over = true;
        api.timeout(() => api.end(0, `The word was ${answer}. Your guesses were confidently wrong, like a true language model.`), 1100);
      } else {
        row++;
        cur = '';
      }
    }
    api.on(kbd, 'click', (e) => {
      const b = e.target.closest('.mg-key');
      if (!b) return;
      const k = b.dataset.k;
      if (k === '⏎') submit();
      else if (k === '⌫') back();
      else type(k);
    });
    api.on(document, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Backspace') { e.preventDefault(); back(); }
      else if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); }
    });
    api.interval(() => {
      const left = DURATION - (performance.now() - start);
      api.setTime(left);
      if (left <= 0 && !over) { over = true; api.end(0, `Time’s up. The word was ${answer}.`); }
    }, 200);
  }

  /* bonus = extra production per point of your best score (0.01 = +1% per point). */
  window.MINIGAMES = [
    { id: 'bugs', name: 'Bug Squash', tag: 'Reflexes', unlock: 50, unitSec: 4, unit: 'bugs', bonus: 0.02,
      blurb: 'Bugs pop up in the code. Squash them before they ship. Don’t touch the features.', run: runBugs },
    { id: 'nexttoken', name: 'Next Token', tag: 'Prediction', unlock: 500, unitSec: 14, unit: 'correct', bonus: 0.05,
      blurb: 'You are the language model now. Pick the most likely next token.', run: runNextToken },
    { id: 'flappy', name: 'Flappy Spark', tag: 'Tap to fly', unlock: 2000, unitSec: 6, unit: 'walls', bonus: 0.02,
      blurb: 'Tap to keep the spark in the air and fly through the gaps in the 429 rate-limit walls.', run: runFlappy },
    { id: 'fixbug', name: 'Fix the Bug', tag: 'Debugging', unlock: 4000, unitSec: 18, unit: 'fixes', bonus: 0.06,
      blurb: 'A tiny function in JavaScript, C++ or C# has one broken line. Find it, then pick the fix.', run: runFixBug },
    { id: 'tokle', name: 'Tokle', tag: 'Word puzzle', unlock: 8000, unitSec: 25, unit: 'points', bonus: 0.06,
      blurb: 'Guess the five-letter AI word in six tries. Fewer tries, more points.', run: runTokle },
    { id: 'facts', name: 'Fact or Hallucination', tag: 'Grounding', unlock: 15000, unitSec: 14, unit: 'correct', bonus: 0.05,
      blurb: 'Some of these are real. Some are confidently made up. Sort them.', run: runFacts },
    { id: 'stack', name: 'Context Stack', tag: 'Stacking', unlock: 30000, unitSec: 6, unit: 'messages', bonus: 0.02,
      blurb: 'Drop sliding messages onto the conversation. Only the overlap stays. How tall can your context get?', run: runStack },
    { id: 'vibe', name: 'Vibe Code', tag: 'Prompting', unlock: 60000, unitSec: 12, unit: 'levels', bonus: 0.04,
      blurb: 'Type “make it 10 times better”, then 100, then 1000… before the timer runs out. Watch your app evolve.', run: runVibe },
    { id: 'slicer', name: 'Token Slicer', tag: 'Swipe', unlock: 120000, unitSec: 2, unit: 'points', bonus: 0.008,
      blurb: 'Tokens fly up. Swipe to slice them. Golden tokens are worth more. Don’t slice the bugs.', run: runSlicer },
    { id: 'catcher', name: 'Token Catcher', tag: 'Arcade', unlock: 200000, unitSec: 2.5, unit: 'tokens', bonus: 0.01,
      blurb: 'Catch falling tokens in your context window. Avoid the bugs.', run: runCatcher },
    { id: 'merge', name: 'Parameter Merge', tag: 'Merge puzzle', unlock: 400000, unitSec: 25, unit: 'tiers', bonus: 0.06,
      blurb: 'Slide the grid to merge matching models: 2B + 2B = 4B, all the way up. Each doubling is a tier.', run: runMerge },
    { id: 'fishing', name: 'Gone Fishing', tag: 'Fishing', unlock: 800000, unitSec: 4, unit: 'points', bonus: 0.02,
      blurb: 'Cast your line, shake when it bites, and reel in fish from the data lake. Rare fish fight harder.', run: runFishing },
    { id: 'attention', name: 'Attention Heads', tag: 'Memory', unlock: 3e6, unitSec: 12, unit: 'layers', bonus: 0.04,
      blurb: 'Watch the Query, Key, Value, Output pattern, then repeat it. It gets longer.', run: runAttention },
    { id: 'typing', name: 'Speed Prompt', tag: 'Typing', unlock: 2e7, unitSec: 4, unit: 'words', bonus: 0.02,
      blurb: 'Type classic prompts as fast as you can. “please make no mistakes” counts for 4.', run: runTyping },
  ];

})();
