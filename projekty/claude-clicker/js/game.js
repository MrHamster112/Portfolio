/* Claude Clicker — core game: state, economy, events, UI. */
(() => {
  'use strict';

  const SAVE_KEY = 'claude-clicker-save-v1';
  const CONTEXT_MAX = 100;           // clicks per compaction (shown as 200K tokens)
  const RATE_LIMIT_CPS = 18;         // clicks in one second that trigger a 429
  const GAME_COOLDOWN = 30000;
  const OFFLINE_CAP = 8 * 3600;      // seconds
  const OFFLINE_RATE = 0.5;

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td'];
  function fmt(n, small = false) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '−' + fmt(-n, small);
    if (n < 1000) {
      if (small && n < 100 && n % 1 > 0.05) return n.toFixed(1);
      return Math.floor(n).toLocaleString('en-US');
    }
    let i = 0;
    while (n >= 1000 && i < SUFFIX.length - 1) { n /= 1000; i++; }
    return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n).toString()) + SUFFIX[i];
  }
  function fmtTime(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s % 60}s`;
    return `${s}s`;
  }

  function sparkSVG(cls = '') {
    const lens = [46, 39, 47, 37, 45, 41, 47, 36, 44, 42, 46];
    const n = lens.length;
    let rays = '';
    for (let i = 0; i < n; i++) {
      const L = lens[i];
      const a = (i * 360) / n + (i % 2 ? 4 : -3);
      rays += `<path d="M -5.6 -5 L -3.1 ${-L + 3} A 3.1 3.1 0 0 1 3.1 ${-L + 3} L 5.6 -5 Z" transform="rotate(${a.toFixed(1)})"/>`;
    }
    return `<svg class="${cls}" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><g fill="currentColor">${rays}<circle r="8.5"/></g></svg>`;
  }

  /* ---------- sound ---------- */
  const Sound = {
    ctx: null,
    play(freq = 440, dur = 0.06, type = 'sine', vol = 0.035) {
      if (!S.settings.sound) return;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const c = this.ctx;
        const t = c.currentTime;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
      } catch (e) { /* audio unavailable */ }
    },
    chord(freqs, gap = 70, dur = 0.12) { freqs.forEach((f, i) => setTimeout(() => this.play(f, dur, 'triangle', 0.04), i * gap)); },
  };

  /* ---------- upgrades ---------- */
  const UPGRADES = [];
  BUILDINGS.forEach((b) => TIERS.forEach((t, ti) => UPGRADES.push({
    id: `${b.id}-${ti}`, name: `${t.prefix} ${b.plural}`, desc: `${b.plural} are twice as productive.`,
    cost: b.base * t.mult, kind: 'building', sym: b.sym, hue: b.hue,
    unlocked: (s) => s.buildings[b.id] >= t.need,
  })));
  UPGRADES.push(
    { id: 'click-1', name: 'Extended Thinking', desc: 'Clicks are twice as strong. Thinks before it clicks.', cost: 100, kind: 'clickMult', value: 2, sym: '✦', hue: 18, unlocked: (s) => s.clicks >= 10 },
    { id: 'click-2', name: 'Think Harder', desc: 'Clicks are twice as strong again.', cost: 600, kind: 'clickMult', value: 2, sym: '✦', hue: 18, unlocked: (s) => s.clicks >= 60 },
    { id: 'click-3', name: 'Ultrathink', desc: 'Clicks are twice as strong. Yes, it’s a real word now.', cost: 12000, kind: 'clickMult', value: 2, sym: '✦', hue: 18, unlocked: (s) => s.clicks >= 250 },
    { id: 'click-4', name: 'Keyboard Shortcuts', desc: 'Clicks also earn 1% of your tokens per second.', cost: 50000, kind: 'clickTps', value: 0.01, sym: '⌘', hue: 18, unlocked: (s) => s.runTokens >= 15000 },
    { id: 'click-5', name: 'Vim Mode', desc: 'Clicks earn another 1% of tokens/sec. Nobody knows how to exit.', cost: 5e6, kind: 'clickTps', value: 0.01, sym: ':q', hue: 18, unlocked: (s) => s.runTokens >= 1e6 },
    { id: 'click-6', name: 'Mechanical Keyboard', desc: 'Clicks earn another 1% of tokens/sec. Your coworkers hate it.', cost: 5e8, kind: 'clickTps', value: 0.01, sym: '⌨', hue: 18, unlocked: (s) => s.runTokens >= 1e8 },
    { id: 'click-7', name: 'Opus Fingers', desc: 'Clicks earn another 2% of tokens/sec.', cost: 5e10, kind: 'clickTps', value: 0.02, sym: '✋', hue: 18, unlocked: (s) => s.runTokens >= 1e10 },
    { id: 'g-cache', name: 'Prompt Caching', desc: 'Buildings cost 10% less. Same prompt, cheaper the second time.', cost: 20000, kind: 'costMult', value: 0.9, sym: 'Pc', hue: 190, unlocked: (s) => s.runTokens >= 5000 },
    { id: 'g-batch', name: 'Batch API', desc: 'All production +15%. Slower, but bulk-discounted.', cost: 2e5, kind: 'prodMult', value: 1.15, sym: 'Ba', hue: 190, unlocked: (s) => s.runTokens >= 60000 },
    { id: 'g-coffee', name: 'Coffee for the Interns', desc: 'All production +10%. Mostly decaf. Don’t tell them.', cost: 2e6, kind: 'prodMult', value: 1.1, sym: 'Co', hue: 190, unlocked: (s) => s.buildings.intern >= 30 },
    { id: 'g-sysprompt', name: 'A Really Good System Prompt', desc: 'All production +25%. 40 pages, zero typos.', cost: 5e7, kind: 'prodMult', value: 1.25, sym: 'Sp', hue: 190, unlocked: (s) => s.runTokens >= 1e7 },
    { id: 'g-claudemd', name: 'CLAUDE.md', desc: 'All production +25%. Someone finally wrote it down.', cost: 1e9, kind: 'prodMult', value: 1.25, sym: 'Md', hue: 190, unlocked: (s) => s.runTokens >= 2e8 },
    { id: 'g-cache2', name: '1-Hour Cache TTL', desc: 'Buildings cost another 10% less.', cost: 5e9, kind: 'costMult', value: 0.9, sym: 'Pc', hue: 190, unlocked: (s) => s.runTokens >= 1e9 },
    { id: 'g-memory', name: 'Persistent Memory', desc: 'All production +30%. Remembers your coffee order.', cost: 2e11, kind: 'prodMult', value: 1.3, sym: 'Pm', hue: 190, unlocked: (s) => s.runTokens >= 5e10 },
    { id: 'g-alignment', name: 'Perfect Alignment', desc: 'All production +50%. Everyone finally agrees on tabs vs spaces.', cost: 5e13, kind: 'prodMult', value: 1.5, sym: 'Pa', hue: 190, unlocked: (s) => s.runTokens >= 1e13 },
    { id: 'e-serendipity', name: 'Serendipity', desc: 'Eureka sparks show up twice as often.', cost: 77777, kind: 'eurekaFreq', value: 2, sym: '✺', hue: 44, unlocked: (s) => s.eurekas >= 1 },
    { id: 'e-attention', name: 'Long Attention Span', desc: 'Eureka effects last twice as long.', cost: 7.7e6, kind: 'eurekaDur', value: 2, sym: '✺', hue: 44, unlocked: (s) => s.eurekas >= 5 },
    { id: 'ctx-1', name: '200K Context', desc: 'Compaction bonuses ×2.', cost: 3000, kind: 'ctxMult', value: 2, sym: 'Cx', hue: 250, unlocked: (s) => s.compactions >= 1 },
    { id: 'ctx-2', name: '1M Context', desc: 'Compaction bonuses ×3. Fits the whole codebase. And your diary.', cost: 3e6, kind: 'ctxMult', value: 3, sym: 'Cx', hue: 250, unlocked: (s) => s.compactions >= 8 },
    { id: 'game-1', name: 'Gamer Mode', desc: 'Arcade rewards ×2.', cost: 25000, kind: 'gameMult', value: 2, sym: 'Gm', hue: 300, unlocked: (s) => totalPlays(s) >= 2 },
    { id: 'game-2', name: 'Speedrunner', desc: 'Arcade cooldowns are cut in half.', cost: 2.5e6, kind: 'gameCd', value: 0.5, sym: 'Gm', hue: 300, unlocked: (s) => totalPlays(s) >= 8 },
    { id: 'combo-1', name: 'Hyperactive Button', desc: 'A button that jumps around the screen. Each click stacks +10% to all production. Miss its timer and the stack resets.', cost: 4000, kind: 'combo', value: 1, sym: 'Hb', hue: 350, unlocked: (s) => s.runTokens >= 1200 },
    { id: 'combo-2', name: 'Patient Button', desc: 'The Hyperactive Button waits 50% longer before your combo runs out.', cost: 4e5, kind: 'comboTime', value: 1.5, sym: 'Hb', hue: 350, unlocked: (s) => owned.has('combo-1') && (s.bestCombo || 0) >= 15 },
    { id: 'combo-3', name: 'Overclocked Button', desc: 'Each combo stack is worth +15% instead of +10%.', cost: 4e7, kind: 'comboPower', value: 1.5, sym: 'Hb', hue: 350, unlocked: (s) => owned.has('combo-1') && (s.bestCombo || 0) >= 30 },
    { id: 'auto-1', name: 'Button Intern', desc: 'An auto-clicker sits on the Hyperactive Button. It clicks every 1.5s and builds your combo up to 10 on its own.', cost: 25000, kind: 'comboAuto', value: 1, cap: 10, every: 1500, sym: 'Ac', hue: 350, unlocked: (s) => owned.has('combo-1') && (s.bestCombo || 0) >= 5 },
    { id: 'auto-2', name: 'Button Subagent', desc: 'Auto-clicks the Hyperactive Button every second and builds the combo up to 25.', cost: 2.5e6, kind: 'comboAuto', value: 1, cap: 25, every: 1000, sym: 'Ac', hue: 350, unlocked: () => owned.has('auto-1') },
    { id: 'auto-3', name: 'Button Swarm', desc: 'A swarm of auto-clickers. Every 0.6s, builds the combo up to 50.', cost: 2.5e8, kind: 'comboAuto', value: 1, cap: 50, every: 600, sym: 'Ac', hue: 350, unlocked: (s) => owned.has('auto-2') && (s.bestCombo || 0) >= 25 },
    { id: 'game-3', name: 'Esports Contract', desc: 'Arcade rewards ×3.', cost: 2.5e9, kind: 'gameMult', value: 3, sym: 'Gm', hue: 300, unlocked: (s) => totalPlays(s) >= 20 },
  );
  const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
  const totalPlays = (s) => Object.values(s.games).reduce((a, g) => a + (g.plays || 0), 0);

  /* ---------- state ---------- */
  function freshState(keep = {}) {
    return {
      v: 1,
      tokens: 0, runTokens: 0, allTimeTokens: keep.allTimeTokens || 0,
      clicks: 0, allTimeClicks: keep.allTimeClicks || 0, clickTokens: 0,
      buildings: Object.fromEntries(BUILDINGS.map((b) => [b.id, 0])),
      upgrades: [],
      achievements: keep.achievements || [],
      params: keep.params || 0, retrains: keep.retrains || 0,
      context: 0, compactions: keep.compactions || 0,
      eurekas: keep.eurekas || 0, hallucinations: keep.hallucinations || 0, rateLimits: keep.rateLimits || 0, bestCombo: keep.bestCombo || 0,
      games: keep.games || {},
      secrets: keep.secrets || {},
      settings: keep.settings || { sound: true, particles: true, quips: true },
      buffs: [],
      buyAmount: keep.buyAmount || 1,
      runStart: now(), firstStart: keep.firstStart || now(), lastSave: now(), lastClickAt: now(),
    };
  }
  function migrate(d) {
    const base = freshState();
    const s = Object.assign(base, d);
    s.buildings = Object.assign(freshState().buildings, d.buildings || {});
    s.settings = Object.assign({ sound: true, particles: true, quips: true }, d.settings || {});
    s.games = d.games || {};
    s.secrets = d.secrets || {};
    s.upgrades = (d.upgrades || []).filter((id) => UPGRADE_BY_ID[id]);
    s.achievements = d.achievements || [];
    s.buffs = (d.buffs || []).filter((b) => b.until > now());
    return s;
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? migrate(JSON.parse(raw)) : null;
    } catch (e) { return null; }
  }
  function save() {
    S.lastSave = now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ }
  }

  let S = load() || freshState();
  let owned = new Set(S.upgrades);
  let achieved = new Set(S.achievements);

  /* ---------- economy ---------- */
  const upProduct = (kind) => UPGRADES.reduce((m, u) => (u.kind === kind && owned.has(u.id) ? m * u.value : m), 1);
  const upSum = (kind) => UPGRADES.reduce((m, u) => (u.kind === kind && owned.has(u.id) ? m + u.value : m), 0);
  const buffMult = (kind) => S.buffs.reduce((m, b) => (b.kind === kind && b.until > now() ? m * b.mult : m), 1);
  function buildingMult(b) {
    let m = 1;
    TIERS.forEach((t, i) => { if (owned.has(`${b.id}-${i}`)) m *= 2; });
    return m;
  }
  const paramMult = () => 1 + S.params * 0.02;
  const vibeMult = () => 1 + achieved.size * 0.01;
  const highScoreBonus = () => window.MINIGAMES.reduce((a, g) => a + (S.games[g.id]?.best || 0) * g.bonus, 0);
  const playBonus = () => Math.min(0.5, totalPlays(S) * 0.0025);
  const arcadeMult = () => 1 + highScoreBonus() + playBonus();
  const comboMult = () => 1 + combo.n * 0.1 * upProduct('comboPower');
  const permanentMult = () => paramMult() * vibeMult() * arcadeMult() * upProduct('prodMult');
  const unitTps = (b) => b.tps * buildingMult(b) * permanentMult() * buffMult('prod') * comboMult();
  const costMult = () => upProduct('costMult');
  function buildingCost(b, n = 1) {
    const k = 1.15;
    return Math.ceil(b.base * costMult() * Math.pow(k, S.buildings[b.id]) * (Math.pow(k, n) - 1) / (k - 1));
  }
  function computeTps() {
    return BUILDINGS.reduce((a, b) => a + S.buildings[b.id] * b.tps * buildingMult(b), 0) * permanentMult() * buffMult('prod') * comboMult();
  }
  function computeClick() {
    return (upProduct('clickMult') * paramMult() * arcadeMult() * comboMult() + TPS * upSum('clickTps')) * buffMult('click');
  }
  let TPS = 0;
  let CLICK = 1;
  const combo = { n: 0, deadline: 0, window: 1, el: null };
  function recalc() { TPS = computeTps(); CLICK = computeClick(); }

  function earn(n) {
    if (!(n > 0)) return;
    S.tokens += n;
    S.runTokens += n;
    S.allTimeTokens += n;
    sessionTokensFromStart += n;
  }
  const paramsAvailable = () => Math.max(0, Math.floor(Math.cbrt(S.allTimeTokens / 1e9)) - S.params);
  const modelName = (i = S.retrains) => (i < MODEL_NAMES.length ? MODEL_NAMES[i] : `${MODEL_NAMES[MODEL_NAMES.length - 1]} ${i - MODEL_NAMES.length + 2}`);

  function addBuff(id, name, kind, mult, ms) {
    S.buffs = S.buffs.filter((b) => b.id !== id);
    S.buffs.push({ id, name, kind, mult, until: now() + ms, total: ms });
    recalc();
    renderBuffs();
  }

  /* ---------- achievements ---------- */
  const ACH = [];
  const ach = (id, name, desc, check, secret = false) => ACH.push({ id, name, desc, check, secret });
  [[1, 'Hello, World', 'Generate your first token.'], [1e3, 'First Thousand', 'Generate 1,000 tokens in one run.'],
    [1e5, 'Six Figures of Thought', 'Generate 100K tokens in one run.'], [1e6, 'Millionaire Model', 'Generate 1M tokens in one run.'],
    [1e9, 'Billion-Token Brain', 'Generate 1B tokens in one run.'], [1e12, 'Trillion-Token Tome', 'Generate 1T tokens in one run.'],
    [1e15, 'Quadrillion Quill', 'Generate 1Qa tokens in one run.'], [1e18, 'Heat Death Draft', 'Generate 1Qi tokens in one run.'],
  ].forEach(([n, name, desc], i) => ach(`tok-${i}`, name, desc, (s) => s.runTokens >= n));
  [[1, 'Self-Sustaining', 'Reach 1 token per second.'], [100, 'Steady Stream', 'Reach 100 tokens per second.'],
    [1e4, 'Firehose', 'Reach 10K tokens per second.'], [1e6, 'Token Tsunami', 'Reach 1M tokens per second.'],
    [1e9, 'Singularity-Adjacent', 'Reach 1B tokens per second.'],
  ].forEach(([n, name, desc], i) => ach(`tps-${i}`, name, desc, () => TPS >= n));
  [[1, 'First Prompt', 'Click the spark once.'], [100, 'Clicky', 'Click 100 times.'],
    [1000, 'Carpal Tunnel Speedrun', 'Click 1,000 times.'], [10000, 'Human Autoclicker', 'Click 10,000 times.'],
  ].forEach(([n, name, desc], i) => ach(`clk-${i}`, name, desc, (s) => s.allTimeClicks >= n));
  BUILDINGS.forEach((b) => ach(`own-${b.id}`, b.ach, `Own one ${b.name}.`, (s) => s.buildings[b.id] >= 1));
  const totalBuildings = (s) => Object.values(s.buildings).reduce((a, n) => a + n, 0);
  ach('own-50-intern', 'Intern Army', 'Own 50 Autocomplete Interns.', (s) => s.buildings.intern >= 50);
  ach('own-100', 'Org Chart', 'Own 100 buildings.', (s) => totalBuildings(s) >= 100);
  ach('own-500', 'Conglomerate', 'Own 500 buildings.', (s) => totalBuildings(s) >= 500);
  ach('up-10', 'Patch Notes', 'Buy 10 upgrades.', () => owned.size >= 10);
  ach('up-40', 'Upgrade Addict', 'Buy 40 upgrades.', () => owned.size >= 40);
  ach('ctx-1', 'Compacting Conversation…', 'Fill the context window.', (s) => s.compactions >= 1);
  ach('ctx-25', 'Lossy Memories', 'Compact 25 times.', (s) => s.compactions >= 25);
  ach('eu-1', 'Eureka!', 'Click a Eureka spark.', (s) => s.eurekas >= 1);
  ach('eu-10', 'Lightbulb Collector', 'Click 10 Eureka sparks.', (s) => s.eurekas >= 10);
  ach('eu-50', 'Galaxy Brain', 'Click 50 Eureka sparks.', (s) => s.eurekas >= 50);
  ach('hal-1', 'Seeing Things', 'Pop a hallucination.', (s) => s.hallucinations >= 1);
  ach('hal-10', 'Professional Fact-Checker', 'Pop 10 hallucinations.', (s) => s.hallucinations >= 10);
  ach('rl-1', '429', 'Get rate limited for clicking too fast.', (s) => s.rateLimits >= 1);
  window.MINIGAMES.forEach((g) => ach(`mg-${g.id}`, `Arcade: ${g.name}`, `Play ${g.name}.`, (s) => (s.games[g.id]?.plays || 0) >= 1));
  ach('mg-25', 'Arcade Regular', 'Play 25 arcade games.', (s) => totalPlays(s) >= 25);
  ach('mg-perfect-token', 'Zero Perplexity', 'Get 8/8 in Next Token.', (s) => (s.games.nexttoken?.best || 0) >= 8);
  ach('mg-perfect-facts', 'Grounded', 'Get 8/8 in Fact or Hallucination.', (s) => (s.games.facts?.best || 0) >= 8);
  ach('mg-heads-10', 'Multi-Head Attention', 'Reach 10 layers in Attention Heads.', (s) => (s.games.attention?.best || 0) >= 10);
  ach('mg-bugs-25', 'Exterminator', 'Squash 25 bugs in one round.', (s) => (s.games.bugs?.best || 0) >= 25);
  ach('mg-fix-perfect', 'Compiles First Try', 'Fix all 6 bugs in Fix the Bug.', (s) => (s.games.fixbug?.best || 0) >= 6);
  ach('mg-vibe-4', '10,000× Engineer', 'Make it 10,000 times better in Vibe Code.', (s) => (s.games.vibe?.best || 0) >= 4);
  ach('mg-vibe-8', 'Vibe Lord', 'Make it 100,000,000 times better in Vibe Code.', (s) => (s.games.vibe?.best || 0) >= 8);
  ach('mg-fish-big', 'Big Catch', 'Land a Legendary or Mythical fish.', (s) => s.secrets.bigcatch);
  ach('mg-fish-30', 'Data Lake Angler', 'Score 30 points in one fishing trip.', (s) => (s.games.fishing?.best || 0) >= 30);
  ach('arcade-50', 'High Score Hoarder', 'Reach +50% production from arcade high scores.', () => arcadeMult() >= 1.5);
  ach('mg-flappy-20', 'Retry Loop', 'Fly through 20 walls in Flappy Spark.', (s) => (s.games.flappy?.best || 0) >= 20);
  ach('mg-stack-25', 'Long Context', 'Stack 25 messages in Context Stack.', (s) => (s.games.stack?.best || 0) >= 25);
  ach('mg-slicer-60', 'Token Samurai', 'Score 60 in Token Slicer.', (s) => (s.games.slicer?.best || 0) >= 60);
  ach('mg-merge-10', 'Trillion-Parameter Model', 'Merge a 1024B model in Parameter Merge.', (s) => (s.games.merge?.best || 0) >= 10);
  ach('mg-tokle-6', 'Read the Weights', 'Solve Tokle on the first guess.', (s) => (s.games.tokle?.best || 0) >= 6);
  ach('mg-all', 'Arcade Completionist', 'Play every arcade game at least once.', (s) => window.MINIGAMES.every((g) => (s.games[g.id]?.plays || 0) > 0));
  ach('auto-1', 'Hands Free', 'Hire an auto-clicker for the Hyperactive Button.', () => owned.has('auto-1'));
  ach('combo-10', 'Combo Starter', 'Reach a ×10 Hyperactive Button combo.', (s) => s.bestCombo >= 10);
  ach('combo-25', 'C-C-C-Combo', 'Reach a ×25 Hyperactive Button combo.', (s) => s.bestCombo >= 25);
  ach('combo-50', 'Button Whisperer', 'Reach a ×50 Hyperactive Button combo.', (s) => s.bestCombo >= 50);
  ach('re-1', 'Fresh Weights', 'Retrain once.', (s) => s.retrains >= 1);
  ach('re-3', 'Version Bump', 'Retrain 3 times.', (s) => s.retrains >= 3);
  ach('re-10', 'Long Lineage', 'Retrain 10 times.', (s) => s.retrains >= 10);
  ach('sec-please', 'Magic Word', 'Type “please” on your keyboard.', (s) => s.secrets.please, true);
  ach('sec-thanks', 'Gratitude', 'Say thank you. Type it.', (s) => s.secrets.thanks, true);
  ach('sec-konami', 'Jailbreak Attempt', 'Enter a very old cheat code.', (s) => s.secrets.konami, true);
  ach('sec-ultra', 'Ultrathink', 'Type the magic thinking word.', (s) => s.secrets.ultrathink, true);
  ach('sec-title', 'You’re Absolutely Right', 'Click the title 7 times.', (s) => s.secrets.title, true);
  ach('sec-esc', 'Esc Artist', 'Interrupt Claude mid-thought.', (s) => s.secrets.esc, true);
  ach('sec-grass', 'Touch Grass', 'Don’t click for 5 minutes while your buildings work.', (s) => s.secrets.grass, true);
  ach('sec-night', 'Night Owl', 'Play between midnight and 4 a.m.', (s) => s.secrets.night, true);
  ach('sec-claude', 'Self-Aware', 'Type the name of the model.', (s) => s.secrets.claude, true);

  function checkAchievements() {
    let gained = false;
    for (const a of ACH) {
      if (achieved.has(a.id)) continue;
      let ok = false;
      try { ok = !!a.check(S); } catch (e) { ok = false; }
      if (ok) {
        achieved.add(a.id);
        S.achievements.push(a.id);
        gained = true;
        toast(a.name, a.desc, 'ach');
        Sound.chord([660, 880, 1320]);
      }
    }
    if (gained) { recalc(); if (activeTab === 'achievements') renderAchievements(); }
  }

  /* ---------- toasts & modal ---------- */
  function toast(title, body, kind = 'info') {
    const wrap = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.setAttribute('role', 'status');
    const eyebrow = kind === 'ach' ? '<span class="toast-eyebrow">Achievement unlocked · +1% vibes</span>' : '';
    el.innerHTML = `${eyebrow}<strong>${esc(title)}</strong>${body ? `<span>${esc(body)}</span>` : ''}`;
    wrap.prepend(el);
    while (wrap.children.length > 4) wrap.lastChild.remove();
    setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 300); }, kind === 'ach' ? 4800 : 3600);
  }

  let modalClose = null;
  function openModal({ title, eyebrow = '', body, actions = [], onClose, wide = false }) {
    closeModal();
    const m = $('#modal');
    m.querySelector('.modal-card').classList.toggle('is-wide', wide);
    m.querySelector('.modal-eyebrow').textContent = eyebrow;
    m.querySelector('.modal-title').textContent = title;
    const b = m.querySelector('.modal-body');
    b.innerHTML = '';
    if (typeof body === 'string') b.innerHTML = body; else if (body) b.append(body);
    const a = m.querySelector('.modal-actions');
    a.innerHTML = '';
    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${act.primary ? 'btn-primary' : ''}`;
      btn.textContent = act.label;
      btn.addEventListener('click', () => act.onClick ? act.onClick() : closeModal());
      a.append(btn);
    });
    a.hidden = !actions.length;
    m.hidden = false;
    modalClose = onClose || null;
    requestAnimationFrame(() => {
      if (m.contains(document.activeElement)) return;
      (m.querySelector('.modal-actions .btn-primary') || m.querySelector('.modal-x')).focus();
    });
  }
  function closeModal() {
    const m = $('#modal');
    if (m.hidden) return;
    m.hidden = true;
    const fn = modalClose;
    modalClose = null;
    if (fn) fn();
  }

  /* ---------- the spark (main clicker) ---------- */
  const clickTimes = [];
  let rateLimitedUntil = 0;
  let compactingUntil = 0;
  let sessionTokensFromStart = 0;
  let lastQuipAt = 0;

  function stageXY(ev) {
    const stage = $('#spark-stage').getBoundingClientRect();
    if (ev && ev.clientX) return { x: ev.clientX - stage.left, y: ev.clientY - stage.top };
    return { x: stage.width / 2 + rand(-30, 30), y: stage.height / 2 + rand(-40, -10) };
  }

  function floatText(pos, text, cls = '') {
    const el = document.createElement('span');
    el.className = `float-text ${cls}`;
    el.textContent = text;
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
    el.addEventListener('animationend', () => el.remove());
    $('#spark-stage').append(el);
    const all = document.querySelectorAll('.float-text');
    if (all.length > 40) all[0].remove();
  }

  function burst(pos, n = 6, gold = false) {
    if (!S.settings.particles || reduceMotion) return;
    const stage = $('#spark-stage');
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = `particle ${gold ? 'is-gold' : ''}`;
      const a = rand(0, Math.PI * 2);
      const d = rand(40, 110);
      p.style.left = `${pos.x}px`;
      p.style.top = `${pos.y}px`;
      p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      p.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      p.style.setProperty('--rot', `${rand(-180, 180)}deg`);
      p.textContent = '✻';
      p.addEventListener('animationend', () => p.remove());
      stage.append(p);
    }
  }

  function quip(text) {
    const b = $('#quip');
    b.textContent = text;
    b.classList.remove('is-on');
    void b.offsetWidth;
    b.classList.add('is-on');
  }

  function doClick(ev) {
    const t = now();
    const pos = stageXY(ev);
    if (t < rateLimitedUntil) {
      floatText(pos, '429', 'is-error');
      Sound.play(130, 0.06, 'square', 0.02);
      return;
    }
    clickTimes.push(t);
    while (clickTimes.length && clickTimes[0] < t - 1000) clickTimes.shift();
    if (clickTimes.length >= RATE_LIMIT_CPS) { rateLimit(); return; }

    const v = CLICK;
    earn(v);
    S.clickTokens += v;
    S.clicks++;
    S.allTimeClicks++;
    S.lastClickAt = t;
    floatText(pos, `+${fmt(v, true)}`);
    burst(pos, 4);
    Sound.play(rand(520, 680), 0.05, 'sine', 0.03);
    const spark = $('#spark');
    spark.classList.remove('is-pressed');
    void spark.offsetWidth;
    spark.classList.add('is-pressed');

    if (S.settings.quips && t - lastQuipAt > 2500 && Math.random() < 0.14) { lastQuipAt = t; quip(pick(CLAUDE_QUIPS)); }

    S.context++;
    if (S.context >= CONTEXT_MAX) compact();
    renderContext();
  }

  function rateLimit() {
    rateLimitedUntil = now() + 2500;
    clickTimes.length = 0;
    S.rateLimits++;
    $('#spark').classList.add('is-limited');
    setTimeout(() => $('#spark').classList.remove('is-limited'), 2500);
    quip('429 Too Many Requests. Please slow down.');
    toast('Rate limited', 'Easy there. Clicking resumes in 2.5 seconds.', 'warn');
    Sound.play(110, 0.3, 'sawtooth', 0.03);
  }

  function compact() {
    const bonus = (CLICK * 25 + TPS * 20) * upProduct('ctxMult');
    earn(bonus);
    S.context = 0;
    S.compactions++;
    compactingUntil = now() + 2200;
    $('#context').classList.add('is-compacting');
    setTimeout(() => $('#context').classList.remove('is-compacting'), 2200);
    toast('Conversation compacted', `Summarized everything into “stuff happened.” +${fmt(bonus)} tokens.`);
    Sound.chord([440, 554, 659, 880], 60);
    burst({ x: $('#spark-stage').clientWidth / 2, y: $('#spark-stage').clientHeight / 2 }, 14, true);
  }

  /* ---------- random events ---------- */
  let nextEureka = now() + rand(40e3, 90e3);
  let nextHalluc = now() + rand(70e3, 140e3);

  function spawnEureka() {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'eureka';
    el.setAttribute('aria-label', 'Eureka spark! Click it for a bonus');
    el.innerHTML = sparkSVG();
    const pad = 70;
    el.style.left = `${rand(pad, window.innerWidth - pad - 60)}px`;
    el.style.top = `${rand(pad + 40, window.innerHeight - pad - 60)}px`;
    let done = false;
    el.addEventListener('click', () => {
      if (done) return;
      done = true;
      eurekaEffect();
      el.classList.add('is-collected');
      setTimeout(() => el.remove(), 400);
    });
    $('#events').append(el);
    Sound.chord([1046, 1318], 90, 0.15);
    setTimeout(() => { if (!done) { done = true; el.classList.add('is-gone'); setTimeout(() => el.remove(), 600); } }, 13000);
  }

  function eurekaEffect() {
    S.eurekas++;
    const dur = upProduct('eurekaDur');
    const r = Math.random();
    if (r < 0.45) {
      const gain = Math.min(S.tokens * 0.15, TPS * 900) + 13 + CLICK * 13;
      earn(gain);
      toast('Lucky guess', `+${fmt(gain)} tokens. Pure intuition, no reasoning required.`, 'gold');
    } else if (r < 0.85) {
      addBuff('flow', 'Flow State', 'prod', 7, 77e3 * dur);
      toast('Flow State', 'Production ×7 for 77 seconds. Do not disturb.', 'gold');
    } else {
      addBuff('ultra', 'Ultrathink', 'click', 777, 13e3 * dur);
      toast('Ultrathink', 'Clicks ×777 for 13 seconds. Click like you mean it!', 'gold');
    }
    Sound.chord([784, 988, 1175, 1568], 60);
  }

  function spawnHallucination() {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'halluc';
    el.textContent = pick(HALLUCINATIONS);
    el.style.top = `${rand(18, 70)}vh`;
    el.style.animationDuration = `${rand(14, 20)}s`;
    el.addEventListener('animationend', () => el.remove());
    el.addEventListener('click', () => {
      S.hallucinations++;
      el.classList.add('is-popped');
      setTimeout(() => el.remove(), 350);
      if (Math.random() < 0.5) {
        const gain = TPS * 60 + CLICK * 30 + 50;
        earn(gain);
        toast('Turns out it was true?!', `+${fmt(gain)} tokens. Even a hallucination is right sometimes.`, 'violet');
      } else {
        addBuff('grounded', 'Grounded', 'click', 3, 30e3);
        toast('Hallucination debunked', 'You gained zero tokens and a lot of wisdom. Clicks ×3 for 30s.', 'violet');
      }
      Sound.play(300, 0.25, 'triangle', 0.04);
    });
    $('#events').append(el);
  }

  /* ---------- Hyperactive Button (combo) ---------- */
  const comboWindowMs = () => Math.max(900, 3200 - combo.n * 45) * upProduct('comboTime');
  function placeCombo() {
    const el = combo.el;
    const size = 76;
    const topMin = 70;
    el.style.left = `${rand(16, Math.max(17, window.innerWidth - size - 16))}px`;
    el.style.top = `${rand(topMin, Math.max(topMin + 1, window.innerHeight - size - 16))}px`;
  }
  function ensureComboButton() {
    const on = owned.has('combo-1');
    if (!on) {
      if (combo.el) { combo.el.remove(); combo.el = null; }
      combo.n = 0;
      return;
    }
    if (combo.el) return;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'combo-btn';
    el.setAttribute('aria-label', 'Hyperactive Button: click to stack a production multiplier');
    el.innerHTML = '<span class="combo-ring"></span><span class="combo-mult">×1.0</span><span class="combo-label">click me</span><span class="combo-cursor" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="currentColor" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/></svg></span>';
    el.tabIndex = -1;
    el.addEventListener('mousedown', (e) => e.preventDefault()); // never take focus, so Enter can't press it
    el.addEventListener('keydown', (e) => e.preventDefault());
    el.addEventListener('click', clickCombo);
    $('#events').append(el);
    combo.el = el;
    placeCombo();
    paintCombo();
  }
  let lastComboClick = 0;
  function clickCombo(e) {
    // Only real pointer clicks count: keyboard activation and scripted clicks have detail 0.
    if (!e || !e.isTrusted || e.detail === 0) return;
    const t = now();
    if (t - lastComboClick < 120) return;
    lastComboClick = t;
    combo.n++;
    combo.window = comboWindowMs();
    combo.deadline = now() + combo.window;
    if (combo.n > (S.bestCombo || 0)) S.bestCombo = combo.n;
    recalc();
    Sound.play(440 * Math.pow(1.04, Math.min(combo.n, 60)), 0.06, 'triangle', 0.035);
    const el = combo.el;
    el.classList.remove('is-hit');
    void el.offsetWidth;
    el.classList.add('is-hit');
    placeCombo();
    paintCombo();
    if (combo.n === 10 || combo.n === 25 || combo.n === 50 || combo.n === 100) quip(`Combo ×${combo.n}! Production ×${comboMult().toFixed(1)}!`);
  }
  function breakCombo() {
    const lost = combo.n;
    combo.n = 0;
    recalc();
    paintCombo();
    if (lost >= 5) toast('Combo dropped', `Your ×${lost} streak ran out. The button is waiting for you to start again.`, 'warn');
    Sound.play(200, 0.2, 'sawtooth', 0.025);
  }
  function paintCombo() {
    const el = combo.el;
    if (!el) return;
    const left = combo.n ? Math.max(0, (combo.deadline - now()) / combo.window) : 1;
    el.style.setProperty('--p', left.toFixed(3));
    el.classList.toggle('is-active', combo.n > 0);
    el.classList.toggle('is-urgent', combo.n > 0 && left < 0.3);
    const mult = el.querySelector('.combo-mult');
    const txt = `×${comboMult().toFixed(1)}`;
    if (mult.textContent !== txt) mult.textContent = txt;
    const lbl = el.querySelector('.combo-label');
    const ltxt = combo.n ? `combo ${combo.n}` : 'click me';
    if (lbl.textContent !== ltxt) lbl.textContent = ltxt;
  }
  function comboTick(dtMs) {
    if (!combo.el) return;
    const modalOpen = !$('#modal').hidden;
    combo.el.hidden = modalOpen;
    if (combo.n > 0 && modalOpen) combo.deadline += dtMs;
    else if (combo.n > 0 && now() > combo.deadline) breakCombo();
    autoClickCombo(modalOpen);
  }
  /* Auto-clicker: keeps the combo alive and builds it up to the tier's cap.
     Above the cap it does nothing, so a big manual streak still needs you. */
  const autoTier = () => [...UPGRADES].reverse().find((u) => u.kind === 'comboAuto' && owned.has(u.id));
  function autoClickCombo(paused) {
    const tier = autoTier();
    combo.el.classList.toggle('is-auto', !!tier);
    if (!tier || paused) return;
    const t = now();
    if (t < (combo.nextAuto || 0)) return;
    combo.nextAuto = t + tier.every;
    if (combo.n > tier.cap) return;
    if (combo.n < tier.cap) combo.n++;
    combo.window = comboWindowMs();
    combo.deadline = t + combo.window;
    if (combo.n > (S.bestCombo || 0)) S.bestCombo = combo.n;
    recalc();
    const el = combo.el;
    el.classList.remove('auto-tap');
    void el.offsetWidth;
    el.classList.add('auto-tap');
    if (combo.n < tier.cap) Sound.play(380 * Math.pow(1.04, Math.min(combo.n, 60)), 0.04, 'sine', 0.015);
  }

  /* ---------- UI: store ---------- */
  let shownUpgradeKey = '';
  function visibleUpgrades() {
    return UPGRADES.filter((u) => !owned.has(u.id) && u.unlocked(S)).sort((a, b) => a.cost - b.cost);
  }
  function tileHTML(sym, hue) {
    return `<span class="tile" style="--h:${hue}">${esc(sym)}</span>`;
  }

  function renderUpgrades() {
    const list = visibleUpgrades();
    shownUpgradeKey = list.map((u) => u.id).join();
    const el = $('#upgrades');
    $('#upgrade-count').textContent = list.length ? `${list.length} available` : '';
    if (!list.length) {
      el.innerHTML = '<p class="empty">Nothing to upgrade yet. Keep clicking and buying, new ideas will show up here.</p>';
      return;
    }
    el.innerHTML = list.map((u) => `
      <button type="button" class="upgrade" data-id="${u.id}">
        ${tileHTML(u.sym, u.hue)}
        <span class="upgrade-text"><strong>${esc(u.name)}</strong><span>${esc(u.desc)}</span></span>
        <span class="cost" data-cost>${fmt(u.cost)}</span>
      </button>`).join('');
  }

  function buyUpgrade(id) {
    const u = UPGRADE_BY_ID[id];
    if (!u || owned.has(id) || S.tokens < u.cost) return;
    S.tokens -= u.cost;
    owned.add(id);
    S.upgrades.push(id);
    recalc();
    renderUpgrades();
    renderBuildings();
    ensureComboButton();
    toast(`Upgraded: ${u.name}`, u.desc);
    Sound.chord([523, 784], 60);
  }

  function renderBuildings() {
    const el = $('#buildings');
    let html = '';
    let teased = false;
    BUILDINGS.forEach((b, i) => {
      const prev = BUILDINGS[i - 1];
      const visible = i === 0 || S.buildings[b.id] > 0 || (prev && S.buildings[prev.id] > 0) || S.runTokens >= b.base * 0.5;
      if (!visible) {
        if (!teased) {
          teased = true;
          html += `<div class="building is-mystery" aria-hidden="true"><span class="tile">??</span><span class="building-text"><strong>???</strong><span>Classified research project. Keep generating.</span></span><span class="building-meta"><span class="cost">${fmt(b.base)}</span></span></div>`;
        }
        return;
      }
      html += `
        <button type="button" class="building" data-id="${b.id}">
          ${tileHTML(b.sym, b.hue)}
          <span class="building-text">
            <strong>${esc(b.name)}</strong>
            <span>${esc(b.desc)}</span>
            <span class="rate" data-rate></span>
          </span>
          <span class="building-meta">
            <span class="owned" data-owned>${S.buildings[b.id]}</span>
            <span class="cost" data-cost></span>
          </span>
        </button>`;
    });
    el.innerHTML = html;
    updateStore(true);
  }

  function buyBuilding(id) {
    const b = BUILDINGS.find((x) => x.id === id);
    const n = S.buyAmount;
    const cost = buildingCost(b, n);
    if (S.tokens < cost) { Sound.play(160, 0.08, 'triangle', 0.02); return; }
    S.tokens -= cost;
    const first = S.buildings[b.id] === 0;
    S.buildings[b.id] += n;
    recalc();
    Sound.play(rand(700, 820), 0.07, 'triangle', 0.035);
    if (first) { renderBuildings(); pushHeadline(); }
    updateStore(true);
  }

  function updateStore(force = false) {
    const key = visibleUpgrades().map((u) => u.id).join();
    if (key !== shownUpgradeKey) renderUpgrades();
    document.querySelectorAll('#upgrades .upgrade').forEach((el) => {
      const u = UPGRADE_BY_ID[el.dataset.id];
      el.classList.toggle('is-affordable', S.tokens >= u.cost);
    });
    document.querySelectorAll('#buildings .building[data-id]').forEach((el) => {
      const b = BUILDINGS.find((x) => x.id === el.dataset.id);
      const cost = buildingCost(b, S.buyAmount);
      el.classList.toggle('is-affordable', S.tokens >= cost);
      const c = el.querySelector('[data-cost]');
      const txt = fmt(cost);
      if (force || c.textContent !== txt) c.textContent = txt;
      const o = el.querySelector('[data-owned]');
      if (o.textContent !== String(S.buildings[b.id])) o.textContent = S.buildings[b.id];
      const r = el.querySelector('[data-rate]');
      const each = unitTps(b);
      const rateTxt = S.buildings[b.id] ? `${fmt(each, true)}/s each · ${fmt(each * S.buildings[b.id], true)}/s total` : `${fmt(each, true)}/s each`;
      if (r.textContent !== rateTxt) r.textContent = rateTxt;
    });
  }

  /* ---------- UI: header readouts ---------- */
  let shownTokens = S.tokens;
  function renderCounter() {
    shownTokens += (S.tokens - shownTokens) * 0.35;
    if (Math.abs(S.tokens - shownTokens) < 0.5) shownTokens = S.tokens;
    $('#token-count').textContent = fmt(shownTokens);
    $('#tps').textContent = fmt(TPS, true);
    $('#per-click').textContent = fmt(CLICK, true);
    document.title = `${fmt(S.tokens)} tokens · Claude Clicker`;
  }

  function renderContext() {
    const pct = Math.min(100, (S.context / CONTEXT_MAX) * 100);
    $('#context-fill').style.width = `${pct}%`;
    $('#context-label').textContent = now() < compactingUntil ? 'Compacting conversation…' : `${Math.round(pct * 2)}K / 200K`;
    $('#context').setAttribute('aria-valuenow', Math.round(pct));
  }

  function renderBuffs() {
    const el = $('#buffs');
    const t = now();
    const live = S.buffs.filter((b) => b.until > t);
    const comboChip = combo.n > 0
      ? `<span class="buff buff-combo"><strong>Button combo ${combo.n}</strong> all production ×${comboMult().toFixed(1)}<span class="buff-bar" style="width:${Math.max(0, ((combo.deadline - t) / combo.window) * 100)}%"></span></span>`
      : '';
    el.innerHTML = comboChip + live.map((b) => {
      const pct = Math.max(0, ((b.until - t) / b.total) * 100);
      return `<span class="buff buff-${b.id}"><strong>${esc(b.name)}</strong> ${b.kind === 'prod' ? 'production' : 'clicks'} ×${b.mult} · ${Math.ceil((b.until - t) / 1000)}s<span class="buff-bar" style="width:${pct}%"></span></span>`;
    }).join('');
  }

  /* Claude Code style spinner */
  const SPIN = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'];
  let verb = pick(SPINNER_VERBS);
  let verbChangedAt = now();
  const sessionStart = now();
  function renderSpinner(t) {
    if (now() - verbChangedAt > 4500) { verb = pick(SPINNER_VERBS); verbChangedAt = now(); }
    const glyph = SPIN[Math.floor(t / 110) % SPIN.length];
    const label = now() < rateLimitedUntil ? 'Rate limited' : now() < compactingUntil ? 'Compacting' : verb;
    $('#spinner-glyph').textContent = reduceMotion ? '✻' : glyph;
    $('#spinner-verb').textContent = `${label}…`;
    $('#spinner-meta').textContent = `(${fmtTime(now() - sessionStart)} · ↑ ${fmt(sessionTokensFromStart)} tokens · esc to interrupt)`;
  }

  /* ---------- news ticker ---------- */
  function pushHeadline() {
    const pool = HEADLINES.filter((h) => !h.req || S.buildings[h.req] > 0);
    const weighted = pool.filter((h) => h.req && S.buildings[h.req] > 0);
    const h = weighted.length && Math.random() < 0.55 ? pick(weighted) : pick(pool);
    const el = $('#ticker-text');
    el.classList.remove('is-in');
    void el.offsetWidth;
    el.textContent = h.t;
    el.classList.add('is-in');
  }

  /* ---------- tabs ---------- */
  let activeTab = 'arcade';
  function setTab(id) {
    activeTab = id;
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.tab === id;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = p.id !== `panel-${id}`; });
    renderActiveTab();
  }
  function renderActiveTab() {
    if (activeTab === 'arcade') renderArcade();
    else if (activeTab === 'achievements') renderAchievements();
    else if (activeTab === 'stats') renderStats();
    else if (activeTab === 'retrain') renderRetrain();
    else if (activeTab === 'settings') renderSettings();
  }

  /* ---------- Arcade ---------- */
  const gameCooldown = () => GAME_COOLDOWN * upProduct('gameCd');
  function renderArcade() {
    const sum = $('#arcade-summary');
    if (sum) {
      sum.innerHTML = `Arcade bonus <strong>+${fmtPct(arcadeMult() - 1)}</strong> to all production · high scores +${fmtPct(highScoreBonus())} · games played +${fmtPct(playBonus())}${playBonus() >= 0.5 ? ' (max)' : ''}`;
    }
    const el = $('#arcade-grid');
    const t = now();
    el.innerHTML = window.MINIGAMES.map((g) => {
      const st = S.games[g.id] || {};
      const locked = S.allTimeTokens < g.unlock;
      const cd = Math.max(0, (st.cooldownUntil || 0) - t);
      let action;
      if (locked) action = `<span class="game-lock">Unlocks at ${fmt(g.unlock)} all-time tokens</span>`;
      else if (cd > 0) action = `<button type="button" class="btn" disabled>Cooling down · ${Math.ceil(cd / 1000)}s</button>`;
      else action = `<button type="button" class="btn btn-primary" data-play="${g.id}">Play</button>`;
      return `
        <article class="game-card ${locked ? 'is-locked' : ''}">
          <header><span class="game-tag">${esc(g.tag)}</span><span class="game-best">${st.best != null ? `Best ${st.best} ${g.unit}` : 'Not played yet'}</span></header>
          ${!locked ? `<span class="game-bonus" title="Your best score boosts all production by ${fmtPct(g.bonus)} per point."><strong>+${fmtPct((st.best || 0) * g.bonus)}</strong> production from high score · ${fmtPct(g.bonus)} per point</span>` : ''}
          <h3>${locked ? '???' : esc(g.name)}</h3>
          <p>${locked ? 'A mysterious mini-game. Generate more tokens to find out.' : esc(g.blurb)}</p>
          <footer>${action}${!locked ? `<span class="game-reward">~${fmt(gameRewardPerPoint(g))} per ${({ fixes: 'fix', correct: 'correct answer', tiers: 'tier' })[g.unit] || g.unit.replace(/s$/, '')}</span>` : ''}</footer>
        </article>`;
    }).join('');
  }
  const fmtPct = (x) => {
    const pct = x * 100;
    const v = pct !== 0 && Math.abs(pct) < 10 ? Math.round(pct * 100) / 100 : Math.round(pct * 10) / 10;
    return `${v.toLocaleString('en-US')}%`;
  };
  const gameRewardPerPoint = (g) => Math.round((100 + CLICK * 8 + TPS * g.unitSec * 2.5) * upProduct('gameMult'));

  function playGame(id) {
    const g = window.MINIGAMES.find((x) => x.id === id);
    if (!g) return;
    const body = document.createElement('div');
    body.className = 'mg';
    body.innerHTML = `
      <div class="mg-hud">
        <span class="mg-hud-item"><span>Score</span><strong data-score>0</strong></span>
        <span class="mg-hud-item"><span>Time</span><strong data-time>—</strong></span>
      </div>
      <div class="mg-stage"></div>
      <p class="mg-status" aria-live="polite"></p>`;
    const stage = body.querySelector('.mg-stage');
    const timers = [];
    const listeners = [];
    let rafId = 0;
    let ended = false;
    const cleanup = () => {
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      listeners.forEach(([t, e, f, o]) => t.removeEventListener(e, f, o));
      cancelAnimationFrame(rafId);
    };
    const api = {
      root: stage,
      setScore: (n) => { body.querySelector('[data-score]').textContent = n; },
      setTime: (ms) => { body.querySelector('[data-time]').textContent = ms == null ? '∞' : `${Math.max(0, ms / 1000).toFixed(1)}s`; },
      setStatus: (s) => { body.querySelector('.mg-status').textContent = s; },
      timeout: (fn, ms) => { timers.push(setTimeout(() => { if (!ended) fn(); }, ms)); },
      interval: (fn, ms) => { timers.push(setInterval(() => { if (!ended) fn(); }, ms)); },
      raf: (fn) => { rafId = requestAnimationFrame((t) => { if (!ended) fn(t); }); },
      on: (t, e, f, o) => { t.addEventListener(e, f, o); listeners.push([t, e, f, o]); },
      sound: (f, d, ty, v) => Sound.play(f, d, ty, v),
      flag: (name) => { S.secrets[name] = true; },
      end: (score, summary) => {
        if (ended) return;
        ended = true;
        cleanup();
        finishGame(g, score, summary);
      },
    };
    openModal({
      title: g.name, eyebrow: `Arcade · ${g.tag}`, body, wide: true,
      onClose: () => { if (!ended) { ended = true; cleanup(); } },
    });
    stage.tabIndex = -1;
    try { g.run(api); } catch (e) { console.error(e); api.end(0, 'The game crashed. Classic off-by-one.'); }
    if (!ended && !body.contains(document.activeElement)) stage.focus({ preventScroll: true });
  }

  function finishGame(g, score, summary) {
    const st = S.games[g.id] || (S.games[g.id] = { plays: 0, best: 0 });
    st.plays++;
    const isBest = score > (st.best || 0);
    const bonusBefore = arcadeMult();
    st.best = Math.max(st.best || 0, score);
    recalc();
    const bonusLine = isBest
      ? `<p class="result-bonus">New high score! Arcade bonus: +${fmtPct(bonusBefore - 1)} → <strong>+${fmtPct(arcadeMult() - 1)}</strong> production</p>`
      : `<p class="result-bonus muted">+0.25% production for playing. Beat ${st.best} to raise your high-score bonus. Arcade bonus now +${fmtPct(arcadeMult() - 1)}.</p>`;
    st.cooldownUntil = now() + gameCooldown();
    const reward = gameRewardPerPoint(g) * score;
    earn(reward);
    if (score > 0) Sound.chord([523, 659, 784, 1046], 80);
    openModal({
      title: `${score} ${g.unit}`,
      eyebrow: `${g.name} · ${isBest ? 'New personal best' : `Best ${st.best}`}`,
      body: `<p class="result-line">${esc(summary)}</p><p class="result-reward">+${fmt(reward)} tokens</p>${bonusLine}`,
      actions: [{ label: 'Collect tokens', primary: true }],
    });
    renderArcade();
    checkAchievements();
    save();
  }

  /* ---------- Achievements tab ---------- */
  function renderAchievements() {
    $('#ach-summary').textContent = `${achieved.size} of ${ACH.length} unlocked · +${achieved.size}% production from vibes`;
    $('#ach-grid').innerHTML = ACH.map((a) => {
      const got = achieved.has(a.id);
      const hide = a.secret && !got;
      return `<li class="ach ${got ? 'is-got' : ''}" title="${esc(hide ? 'Secret achievement' : a.desc)}">
        <span class="ach-mark" aria-hidden="true">${got ? sparkSVG() : '?'}</span>
        <span class="ach-text"><strong>${esc(hide ? 'Secret' : a.name)}</strong><span>${esc(hide ? 'Keep exploring. Try your keyboard.' : a.desc)}</span></span>
      </li>`;
    }).join('');
  }

  /* ---------- Stats tab ---------- */
  function renderStats() {
    const rows = [
      ['Tokens in bank', fmt(S.tokens)],
      ['Tokens this run', fmt(S.runTokens)],
      ['Tokens all time', fmt(S.allTimeTokens)],
      ['Tokens per second', fmt(TPS, true)],
      ['Tokens per click', fmt(CLICK, true)],
      ['Tokens from clicking', fmt(S.clickTokens)],
      ['Clicks this run', fmt(S.clicks)],
      ['Clicks all time', fmt(S.allTimeClicks)],
      ['Buildings owned', fmt(totalBuildings(S))],
      ['Upgrades bought', `${owned.size} of ${UPGRADES.length}`],
      ['Achievements', `${achieved.size} of ${ACH.length}`],
      ['Parameters', `${fmt(S.params)}B (+${fmt(S.params * 2)}%)`],
      ['Context compactions', fmt(S.compactions)],
      ['Eureka sparks caught', fmt(S.eurekas)],
      ['Hallucinations popped', fmt(S.hallucinations)],
      ['Times rate limited', fmt(S.rateLimits)],
      ['Arcade games played', fmt(totalPlays(S))],
      ['Arcade high-score bonus', `+${fmtPct(arcadeMult() - 1)}`],
      ['Best button combo', fmt(S.bestCombo || 0)],
      ['This run', fmtTime(now() - S.runStart)],
      ['Since first boot', fmtTime(now() - S.firstStart)],
    ];
    $('#stats-list').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  }

  /* ---------- Retrain (prestige) ---------- */
  let retrainArmed = false;
  function updateRetrainBadge() {
    const tab = $('#tab-retrain');
    const ready = paramsAvailable() > 0;
    if (tab.classList.contains('has-badge') !== ready) {
      tab.classList.toggle('has-badge', ready);
      tab.setAttribute('aria-label', ready ? 'Retrain (rebirth available)' : 'Retrain');
    }
  }
  function renderRetrain() {
    const gain = paramsAvailable();
    $('#retrain-current').textContent = `Claude ${modelName()}`;
    $('#retrain-next').textContent = `Claude ${modelName(S.retrains + 1)}`;
    $('#retrain-params').textContent = `${fmt(S.params)}B`;
    $('#retrain-bonus').textContent = `+${fmt(S.params * 2)}%`;
    $('#retrain-gain').textContent = gain > 0 ? `+${fmt(gain)}B parameters` : 'Not enough data yet';
    const next = Math.pow(Math.floor(Math.cbrt(S.allTimeTokens / 1e9)) + 1, 3) * 1e9;
    $('#retrain-hint').textContent = gain > 0
      ? `Retraining is this game’s rebirth. It resets tokens, buildings and upgrades. You keep achievements, arcade records and all parameters. Each billion parameters adds 2% to all production.`
      : S.params === 0
        ? `Retraining is this game’s rebirth. It unlocks at 1B all-time tokens. You have ${fmt(S.allTimeTokens)} so far.`
        : `Retraining is this game’s rebirth. Your next billion parameters arrive at ${fmt(next)} all-time tokens. You have ${fmt(S.allTimeTokens)} so far.`;
    const btn = $('#retrain-btn');
    btn.disabled = gain <= 0;
    btn.textContent = retrainArmed ? `Yes, retrain into Claude ${modelName(S.retrains + 1)}` : 'Retrain the model';
    btn.classList.toggle('is-armed', retrainArmed);
    $('#retrain-cancel').hidden = !retrainArmed;
  }
  function retrain() {
    const gain = paramsAvailable();
    if (gain <= 0) return;
    if (!retrainArmed) { retrainArmed = true; renderRetrain(); return; }
    retrainArmed = false;
    const keep = { ...S, params: S.params + gain, retrains: S.retrains + 1 };
    S = freshState(keep);
    owned = new Set();
    achieved = new Set(S.achievements);
    shownTokens = 0;
    recalc();
    renderAll();
    save();
    openModal({
      eyebrow: 'Training complete',
      title: `Say hello to Claude ${modelName()}`,
      body: `<p class="result-line">Your new model has ${fmt(S.params)}B parameters and produces ${fmt(S.params * 2)}% more of everything. It also has no memory of you. It’s fine. It’s great, actually.</p>`,
      actions: [{ label: 'Start generating', primary: true }],
    });
    Sound.chord([392, 523, 659, 784, 1046], 90, 0.2);
  }

  /* ---------- Settings ---------- */
  let resetArmed = false;
  function renderSettings() {
    $('#set-sound').checked = S.settings.sound;
    $('#set-particles').checked = S.settings.particles;
    $('#set-quips').checked = S.settings.quips;
    $('#reset-btn').textContent = resetArmed ? 'Really delete everything? Click again' : 'Reset all progress';
    $('#reset-btn').classList.toggle('is-armed', resetArmed);
  }
  function exportSave() {
    save();
    const str = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    const ta = $('#save-text');
    ta.value = str;
    ta.select();
    const done = () => toast('Save copied', 'Paste it somewhere safe. Or a sticky note. We won’t judge.');
    try {
      navigator.clipboard.writeText(str).then(done, () => toast('Save ready', 'Select the text in the box and copy it.'));
    } catch (e) { toast('Save ready', 'Select the text in the box and copy it.'); }
  }
  function importSave() {
    const str = $('#save-text').value.trim();
    if (!str) { toast('Nothing to import', 'Paste a save code into the box first.', 'warn'); return; }
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(str))));
      if (!data || typeof data !== 'object' || !data.buildings) throw new Error('bad');
      S = migrate(data);
      owned = new Set(S.upgrades);
      achieved = new Set(S.achievements);
      shownTokens = S.tokens;
      recalc();
      renderAll();
      save();
      toast('Save imported', 'Welcome back. Your interns missed you.');
    } catch (e) {
      toast('That save didn’t load', 'The code looks damaged. Copy the whole thing and try again.', 'warn');
    }
  }
  function hardReset() {
    if (!resetArmed) { resetArmed = true; renderSettings(); setTimeout(() => { resetArmed = false; if (activeTab === 'settings') renderSettings(); }, 5000); return; }
    resetArmed = false;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    S = freshState();
    owned = new Set();
    achieved = new Set();
    shownTokens = 0;
    recalc();
    renderAll();
    save();
    toast('Fresh start', 'Everything is gone. The spark remains.');
  }

  /* ---------- keyboard secrets ---------- */
  let keyBuf = '';
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let konamiPos = 0;
  function onKey(e) {
    if (e.key === 'Escape') {
      if (!$('#modal').hidden) { closeModal(); return; }
      if (!S.secrets.esc) S.secrets.esc = true;
      quip('Interrupted by user. What should I do instead?');
      verb = 'Waiting';
      verbChangedAt = now();
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!$('#modal').hidden) return;

    konamiPos = e.key === KONAMI[konamiPos] ? konamiPos + 1 : (e.key === KONAMI[0] ? 1 : 0);
    if (konamiPos === KONAMI.length) {
      konamiPos = 0;
      S.secrets.konami = true;
      quip('Nice try. That’s not how any of this works.');
      toast('Jailbreak attempt detected', 'Up, up, down, down… Claude remains unjailbroken. Have 30 seconds of ×2 production for effort.', 'violet');
      addBuff('konami', 'Cheat Code', 'prod', 2, 30e3);
    }
    if (e.key.length !== 1) return;
    keyBuf = (keyBuf + e.key.toLowerCase()).slice(-12);
    if (keyBuf.endsWith('please') && !S.secrets.please) { S.secrets.please = true; quip('Since you asked so nicely.'); }
    if ((keyBuf.endsWith('thank you') || keyBuf.endsWith('thanks')) && !S.secrets.thanks) { S.secrets.thanks = true; quip('You’re very welcome!'); }
    if (keyBuf.endsWith('claude') && !S.secrets.claude) {
      S.secrets.claude = true;
      quip('That’s me! Hi!');
      $('#spark').classList.add('is-spin');
      setTimeout(() => $('#spark').classList.remove('is-spin'), 1200);
    }
    if (keyBuf.endsWith('ultrathink')) {
      if (!S.secrets.ultrathink) {
        S.secrets.ultrathink = true;
        addBuff('ultra-key', 'Ultrathink (typed)', 'click', 10, 15e3);
        quip('Thinking… really… hard…');
      }
    }
    if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === document.body) { e.preventDefault(); if (!e.repeat) doClick(null); }
  }

  /* ---------- offline progress ---------- */
  function offlineProgress() {
    const away = (now() - S.lastSave) / 1000;
    recalc();
    if (away < 60 || TPS <= 0) return;
    const secs = Math.min(away, OFFLINE_CAP);
    const gain = TPS * secs * OFFLINE_RATE;
    earn(gain);
    openModal({
      eyebrow: 'While you were away',
      title: `+${fmt(gain)} tokens`,
      body: `<p class="result-line">You were gone for ${fmtTime(away * 1000)}. Your ${fmt(totalBuildings(S))} buildings kept working at half speed, mostly writing notes about you.</p>`,
      actions: [{ label: 'Nice', primary: true }],
    });
  }

  /* ---------- main loop ---------- */
  let lastTick = now();
  let titleClicks = 0;
  function tick() {
    const t = now();
    const dt = Math.max(0, (t - lastTick) / 1000);
    lastTick = t;
    comboTick(dt * 1000);
    const before = S.buffs.length;
    S.buffs = S.buffs.filter((b) => b.until > t);
    if (S.buffs.length !== before) renderBuffs();
    recalc();
    const gain = TPS * dt;
    earn(gain);

    if (t > nextEureka) {
      spawnEureka();
      nextEureka = t + rand(70e3, 170e3) / upProduct('eurekaFreq');
    }
    if (t > nextHalluc) {
      if (S.runTokens > 500) spawnHallucination();
      nextHalluc = t + rand(90e3, 220e3);
    }
    if (!S.secrets.grass && TPS > 0 && t - S.lastClickAt > 300e3) S.secrets.grass = true;
  }

  let lastStoreUpdate = 0;
  let lastSlow = 0;
  function frame(t) {
    renderCounter();
    paintCombo();
    renderSpinner(t);
    if (t - lastStoreUpdate > 200) {
      lastStoreUpdate = t;
      updateStore();
      renderContext();
      renderBuffs();
    }
    if (t - lastSlow > 1000) {
      lastSlow = t;
      updateRetrainBadge();
      if (activeTab === 'arcade' || activeTab === 'stats' || activeTab === 'retrain') renderActiveTab();
    }
    requestAnimationFrame(frame);
  }

  function renderAll() {
    $('#model-name').textContent = modelName();
    ensureComboButton();
    renderUpgrades();
    renderBuildings();
    renderContext();
    renderBuffs();
    renderActiveTab();
    document.querySelectorAll('.buy-amount button').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.n) === S.buyAmount));
  }

  /* ---------- wiring ---------- */
  function init() {
    $('#spark').innerHTML = sparkSVG('spark-svg');
    document.querySelectorAll('[data-spark]').forEach((el) => { el.innerHTML = sparkSVG(); });

    $('#spark').addEventListener('click', doClick);
    $('#spark').addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    });
    $('#upgrades').addEventListener('click', (e) => { const b = e.target.closest('.upgrade'); if (b) buyUpgrade(b.dataset.id); });
    $('#buildings').addEventListener('click', (e) => { const b = e.target.closest('.building[data-id]'); if (b) buyBuilding(b.dataset.id); });
    document.querySelectorAll('.buy-amount button').forEach((b) => b.addEventListener('click', () => {
      S.buyAmount = Number(b.dataset.n);
      document.querySelectorAll('.buy-amount button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      updateStore(true);
    }));
    const tabs = [...document.querySelectorAll('.tab')];
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => setTab(t.dataset.tab));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        n.focus();
        setTab(n.dataset.tab);
      });
    });
    document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.jump);
      if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }));
    $('#arcade-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-play]'); if (b) playGame(b.dataset.play); });
    $('#retrain-btn').addEventListener('click', retrain);
    $('#retrain-cancel').addEventListener('click', () => { retrainArmed = false; renderRetrain(); });
    $('#set-sound').addEventListener('change', (e) => { S.settings.sound = e.target.checked; $('#sound-toggle').setAttribute('aria-pressed', S.settings.sound); });
    $('#set-particles').addEventListener('change', (e) => { S.settings.particles = e.target.checked; });
    $('#set-quips').addEventListener('change', (e) => { S.settings.quips = e.target.checked; });
    $('#export-btn').addEventListener('click', exportSave);
    $('#import-btn').addEventListener('click', importSave);
    $('#reset-btn').addEventListener('click', hardReset);
    $('#sound-toggle').setAttribute('aria-pressed', S.settings.sound);
    $('#sound-toggle').addEventListener('click', () => {
      S.settings.sound = !S.settings.sound;
      $('#sound-toggle').setAttribute('aria-pressed', S.settings.sound);
      if (activeTab === 'settings') renderSettings();
      if (S.settings.sound) Sound.play(880, 0.08, 'triangle');
    });
    $('#brand').addEventListener('click', () => {
      titleClicks++;
      if (titleClicks >= 7 && !S.secrets.title) { S.secrets.title = true; quip('You’re absolutely right!'); }
    });
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('.modal-x')) closeModal(); });
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);
    window.addEventListener('resize', () => { if (combo.el) placeCombo(); });

    const hr = new Date().getHours();
    if (hr >= 0 && hr < 4) S.secrets.night = true;

    recalc();
    renderAll();
    setTab('arcade');
    pushHeadline();
    offlineProgress();
    setInterval(tick, 100);
    setInterval(pushHeadline, 9000);
    setInterval(checkAchievements, 1000);
    setInterval(save, 10000);
    requestAnimationFrame(frame);
  }

  init();
})();
