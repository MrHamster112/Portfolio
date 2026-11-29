/* =========================================================================
   multiblock.js – menu multibloków z Hell Mode w 3D
   Jak podgląd multibloków w NEI: lista maszyn, model składany blok po
   bloku z tekstur GregTecha, przekrój warstw i nazwa bloku pod kursorem.
   Kształty są odtworzone z wymiarów i opisów maszyn.
   Udostępnia window.Multiblock = { mount(root) }.
   ========================================================================= */
(function () {
  "use strict";

  // ---------- katalog maszyn ----------
  // p: x, y, z (z = D-1 to przód), W, H, D, inside, edge, wall, ring
  var MACHINES = [
    {
      id: 21900, name: "Clerk's Office", size: [5, 4, 5], main: "solid",
      inp: "Paper + Ink Sac", out: "2× Application Form", note: "Rejected Application → Paper",
      shape: function (p) { if (p.inside) return " "; if (p.wall && (p.y === 1 || p.y === 2)) return "g"; return "c"; },
      parts: { I: [0, 0, 2], O: [4, 0, 2], E: [2, 0, 0], M: [0, 0, 0] }
    },
    {
      id: 21901, name: "Stamping Bureau", size: [3, 3, 3], main: "solid",
      inp: "Application Form + Rose Red", out: "Stamped Application",
      shape: function (p) { if (p.inside) return " "; return p.y === 1 ? "t" : "c"; },
      ctrl: [1, 1, 2], parts: { I: [0, 0, 1], O: [2, 0, 1], E: [1, 0, 0], M: [0, 2, 0] }
    },
    {
      id: 21902, name: "Approval Desk", size: [5, 3, 3], main: "clean",
      inp: "Stamped Application + Circuit 1–4", out: "Approved Application (Steam / LV / MV / HV)",
      note: "Odrzuca 25 / 50 / 75 / 90% wniosków",
      shape: function (p) { if (p.inside) return " "; if (p.z === p.D - 1 && p.y === 1 && p.x > 0 && p.x < p.W - 1) return "g"; return "c"; },
      parts: { I: [0, 1, 1], O: [4, 1, 1], E: [2, 0, 0], M: [1, 0, 0] }
    },
    {
      id: 21903, name: "The Committee", size: [7, 7, 7], main: "clean",
      inp: "Approved Application + Quality Certificate + 4 washed plates + 8 paper", out: "Permit",
      note: "10 minut na każde Pozwolenie",
      shape: function (p) {
        if (p.inside) return " ";
        if (p.edge) return "s";
        if (p.wall && p.y >= 2 && p.y <= 4) return "g";
        if (p.y === p.H - 1 && Math.abs(p.x - 3) <= 1 && Math.abs(p.z - 3) <= 1) return "g";
        return "c";
      },
      parts: { I: [0, 0, 3], O: [6, 0, 3], E: [3, 0, 0], M: [1, 0, 6] }
    },
    {
      id: 21904, name: "Quality Control Station", size: [5, 3, 3], main: "clean",
      inp: "Unchecked part", out: "Real part + Quality Certificate",
      note: "Odrzut 10 / 15 / 20 / 25% zależnie od napięcia",
      shape: function (p) {
        if (p.inside) return " ";
        if (p.z === p.D - 1 && p.y === 1 && p.x > 0 && p.x < p.W - 1) return "g";
        if (p.y === p.H - 1 && p.z === 1 && p.x > 0 && p.x < p.W - 1) return "v";
        return "c";
      },
      parts: { I: [0, 1, 1], O: [4, 1, 1], E: [2, 0, 0], M: [0, 0, 0] }
    },
    {
      id: 21905, name: "Washing Basin", size: [5, 2, 5], main: "solid",
      inp: "Plate", out: "Washed Plate", note: "Potrzebuje 9 źródeł wody w basenie",
      shape: function (p) { if (p.y === 1 && !p.ring) return "w"; return "c"; },
      ctrl: [2, 1, 4], parts: { I: [0, 0, 2], O: [4, 0, 2], E: [2, 0, 0], M: [4, 1, 0] }
    },
    {
      id: 21906, name: "Annealing Furnace", size: [3, 4, 3], main: "heatproof",
      inp: "Washed Plate", out: "Annealed Plate",
      shape: function (p) {
        if (p.inside) return " ";
        if (p.y === 1 || p.y === 2) return "o";
        if (p.y === 3 && p.x === 1 && p.z === 1) return "m";
        return "c";
      },
      parts: { I: [0, 0, 1], O: [2, 0, 1], E: [1, 0, 0], M: [0, 0, 0] }
    },
    {
      id: 21907, name: "Deburring Bench", size: [3, 2, 3], main: "solid",
      inp: "Annealed Plate", out: "Deburred Plate + 50% Tiny Dust", note: "Odrzut 15%",
      shape: function (p) { return p.y === 1 ? "r" : "c"; },
      parts: { I: [0, 0, 1], O: [2, 0, 1], E: [1, 0, 0], M: [0, 0, 0] }
    },
    {
      id: 21908, name: "Tempering Forge", size: [3, 3, 3], main: "heatproof",
      inp: "Deburred Plate + 500 L Hot Water", out: "Tempered Plate",
      shape: function (p) {
        if (p.y === 0) return "b";
        if (p.inside) return " ";
        if (p.y === 1) return "k";
        if (p.x === 1 && p.z === 1) return "m";
        return "c";
      },
      ctrl: [1, 1, 2], parts: { f: [0, 1, 1], I: [0, 0, 1], O: [2, 0, 1], E: [1, 0, 0], M: [2, 1, 0] }
    },
    {
      id: 21909, name: "Clean Presser", size: [3, 4, 3], main: "clean",
      inp: "2 / 3 / 5 Washed Plates (circuit 2 / 3 / 5) + water", out: "Washed Double / Triple / Quintuple Plate",
      shape: function (p) {
        if (p.inside) return " ";
        if (p.y === 1 || p.y === 2) return "p";
        if (p.y === 3 && p.x === 1 && p.z === 1) return "v";
        return "c";
      },
      parts: { f: [0, 1, 1], I: [0, 0, 1], O: [2, 0, 1], E: [1, 0, 0], M: [0, 0, 0] }
    },
    {
      id: 21910, name: "Water Heater", size: [3, 3, 3], main: "solid",
      inp: "1000 L Water", out: "1000 L Hot Water", note: "Input Hatch + Output Hatch",
      shape: function (p) {
        if (p.y === 0) return "b";
        if (p.inside) return " ";
        return p.y === 1 ? "k" : "c";
      },
      ctrl: [1, 1, 2], parts: { f: [0, 1, 1], F: [2, 1, 1], E: [1, 0, 0], M: [0, 2, 0] }
    }
  ];

  var BLOCK_TEX = { s: "solid", g: "glass", t: "stripes", v: "vent", o: "coil", r: "grate", b: "firebox", k: "bricks", h: "heatproof", p: "pipe", w: "water" };
  var CASING_NAMES = {
    solid: "Solid Steel Machine Casing", clean: "Clean Stainless Steel Machine Casing", heatproof: "Heat Proof Machine Casing",
    glass: "Tinted Industrial Glass", stripes: "Warning Stripes Casing", vent: "Vent Casing", coil: "Cupronickel Coil Block",
    grate: "Grate Machine Casing", firebox: "Steel Firebox Casing", bricks: "Bronze Plated Bricks", pipe: "Steel Pipe Casing",
    water: "Water"
  };
  var PART_INFO = {
    I: ["Input Bus", "wejście przedmiotów"], O: ["Output Bus", "wyjście przedmiotów"],
    E: ["Energy Hatch (MV)", "MV: do 128 EU/t"], M: ["Maintenance Hatch", "tu naprawiasz maszynę"],
    f: ["Input Hatch", "wejście płynów"], F: ["Output Hatch", "wyjście płynów"], m: ["Muffler Hatch", "wypuszcza dym, zawsze na górze"]
  };
  var PART_OVERLAY = { I: "busIn", O: "busOut", E: "energy", M: "maintenance", f: "fluidIn", F: "busOut", m: "muffler" };
  var FACES = ["px", "nx", "py", "ny", "pz", "nz"]; // kolejność ścian w BoxGeometry

  function loadImages(map) {
    var keys = Object.keys(map);
    return Promise.all(keys.map(function (k) {
      return new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () { res([k, im]); };
        im.onerror = rej;
        im.src = map[k];
      });
    })).then(function (pairs) {
      var o = {};
      pairs.forEach(function (p) { o[p[0]] = p[1]; });
      return o;
    });
  }

  // wszystkie bloki maszyny: [x, y, z, znak]
  function cells(m) {
    var W = m.size[0], H = m.size[1], D = m.size[2];
    var ctrl = m.ctrl || [Math.floor(W / 2), 0, D - 1];
    var special = {};
    special[ctrl.join(",")] = "~";
    Object.keys(m.parts).forEach(function (k) { special[m.parts[k].join(",")] = k; });
    var out = [];
    for (var y = 0; y < H; y++) for (var z = 0; z < D; z++) for (var x = 0; x < W; x++) {
      var bx = x === 0 || x === W - 1, by = y === 0 || y === H - 1, bz = z === 0 || z === D - 1;
      var p = {
        x: x, y: y, z: z, W: W, H: H, D: D,
        inside: !bx && !by && !bz,
        ring: bx || bz,
        edge: bx && bz,
        wall: (bx !== bz) && !by
      };
      var ch = special[x + "," + y + "," + z] || m.shape(p);
      if (ch === " ") continue;
      out.push({ x: x, y: y, z: z, ch: ch, W: W, H: H, D: D });
    }
    return out;
  }

  // na którą stronę patrzy nakładka włazu
  function outward(c) {
    if (c.ch === "~") return "pz";
    if (c.ch === "m") return "py";
    if (c.z === c.D - 1) return "pz";
    if (c.x === 0) return "nx";
    if (c.x === c.W - 1) return "px";
    if (c.z === 0) return "nz";
    if (c.y === c.H - 1) return "py";
    return "ny";
  }

  function mount(root) {
    var THREE = window.THREE;
    var gsap = window.gsap;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var screen = root.querySelector(".gt-gui__screen");
    var canvas = screen.querySelector("canvas");
    var tip = screen.querySelector(".mc-tooltip");
    var list = root.querySelector(".gt-list");
    var titleEl = root.querySelector("[data-mb-title]");
    var sizeEl = root.querySelector("[data-mb-size]");
    var inEl = root.querySelector("[data-mb-in]");
    var outEl = root.querySelector("[data-mb-out]");
    var noteEl = root.querySelector("[data-mb-note]");
    var arrow = root.querySelector(".gt-arrow i");
    var statusEl = root.querySelector("[data-status]");
    var layersEl = root.querySelector(".gt-layers");
    var rebuildBtn = root.querySelector("[data-rebuild]");
    var noop = { start: function () {}, stop: function () {} };
    var current = 0;
    var onSelect = function () {};

    function describe(m) {
      titleEl.textContent = m.name;
      sizeEl.textContent = m.size.join(" × ");
      inEl.textContent = m.inp;
      outEl.textContent = m.out;
      noteEl.textContent = m.note || "";
      noteEl.hidden = !m.note;
    }

    // lista maszyn działa nawet bez WebGL
    MACHINES.forEach(function (m, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "gt-list__item";
      b.setAttribute("aria-pressed", String(i === 0));
      var id = document.createElement("span");
      id.className = "gt-list__id";
      id.textContent = "#" + m.id;
      var nm = document.createElement("span");
      nm.className = "gt-list__name";
      nm.textContent = m.name;
      var sz = document.createElement("span");
      sz.className = "gt-list__size";
      sz.textContent = m.size.join("×");
      b.appendChild(id);
      b.appendChild(nm);
      b.appendChild(sz);
      b.addEventListener("click", function () {
        if (i === current) return;
        current = i;
        items.forEach(function (it, k) { it.setAttribute("aria-pressed", String(k === i)); });
        describe(MACHINES[i]);
        onSelect(i);
      });
      list.appendChild(b);
    });
    var items = Array.prototype.slice.call(list.children);
    describe(MACHINES[0]);

    if (!THREE || !window.GT_TEX) return noop;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) {
      screen.classList.add("gt-gui__screen--nogl");
      return noop;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    scene.add(new THREE.AmbientLight(0xffffff, 0.56));
    var sun = new THREE.DirectionalLight(0xffffff, 0.56);
    sun.position.set(3, 8, 5);
    scene.add(sun);
    var glow = new THREE.PointLight(0xff7a1a, 0, 7);
    scene.add(glow);

    var pivot = new THREE.Group();
    pivot.rotation.y = -0.65;
    scene.add(pivot);

    var images = null;
    var texCache = {};
    var matCache = {};
    var geo = new THREE.BoxGeometry(1, 1, 1);
    var waterGeo = new THREE.BoxGeometry(1, 0.86, 1);
    waterGeo.translate(0, -0.07, 0);
    var meshes = [];
    var state = { active: false };
    var machine = MACHINES[0];
    var built = false;
    var running = false;
    var raf = 0;
    var last = 0;
    var spinSpeed = reduced ? 0 : 0.28;
    var layer = 99;
    var smoke = [];
    var smokeOrigin = null;
    var progressTween = null;
    var waterTex = null;
    var hasCoils = false;

    function canvasTex(draw, black) {
      var c = document.createElement("canvas");
      c.width = c.height = 16;
      var g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      if (black) { g.fillStyle = "#000"; g.fillRect(0, 0, 16, 16); }
      draw(g);
      var t = new THREE.CanvasTexture(c);
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      return t;
    }

    // tekstura z warstw (podstawa + nakładka); z animowanych pasków bierze pierwszą klatkę
    function tex(layers, black) {
      var key = layers.join("+") + (black ? "#b" : "");
      if (!texCache[key]) {
        texCache[key] = canvasTex(function (g) {
          layers.forEach(function (k) { g.drawImage(images[k], 0, 0, 16, 16, 0, 0, 16, 16); });
        }, black);
      }
      return texCache[key];
    }

    // własna tekstura wody: niebieskie fale w pikselach
    function waterTexture() {
      var t = canvasTex(function (g) {
        for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
          var v = Math.sin((x + y * 0.6) * 0.9) + Math.sin((x * 0.4 - y) * 1.3);
          g.fillStyle = "hsl(212, 70%, " + (38 + Math.round(v * 6)) + "%)";
          g.fillRect(x, y, 1, 1);
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }

    function mat(key, opts) {
      if (!matCache[key]) matCache[key] = new THREE.MeshLambertMaterial(opts);
      return matCache[key];
    }

    function blockMats(c, main) {
      var ch = c.ch;
      var key = BLOCK_TEX[ch] || main;
      var base;
      if (ch === "o") base = mat("coil", { map: tex(["coil"]), emissive: 0xffffff, emissiveMap: tex(["coilFg"], true), emissiveIntensity: 0 });
      else if (ch === "g") base = mat("glass", { map: tex(["glass"]), transparent: true, opacity: 0.42, depthWrite: false, color: 0xcfe3ef });
      else if (ch === "w") base = mat("water", { map: waterTex, transparent: true, opacity: 0.82 });
      else base = mat(key, { map: tex([key]) });
      var faces = FACES.map(function () { return base; });
      if (ch === "b") faces[2] = mat("fireboxTop", { map: tex(["fireboxTop"]) });
      if (ch === "~" || PART_OVERLAY[ch]) {
        // włazy i kontroler stoją na obudowie maszyny, nakładka tylko z jednej strony
        var casing = mat(main, { map: tex([main]) });
        faces = FACES.map(function () { return casing; });
        var over;
        if (ch === "~") {
          over = mat("ctrl:" + main, { map: tex([main, "ctrl"]), emissive: 0xffffff, emissiveMap: tex(["ctrlGlow"], true), emissiveIntensity: 0 });
          over.userData = { off: tex([main, "ctrl"]), on: tex([main, "ctrlActive"]) };
        } else {
          over = mat(ch + ":" + main, { map: tex([main, PART_OVERLAY[ch]]) });
        }
        faces[FACES.indexOf(outward(c))] = over;
      }
      return faces;
    }

    function blockName(c, main) {
      if (c.ch === "~") return [machine.name, "kontroler multibloku", "#aaaaaa"];
      if (PART_INFO[c.ch]) return [PART_INFO[c.ch][0], PART_INFO[c.ch][1], c.ch === "E" ? "#55ffff" : "#aaaaaa"];
      var k = BLOCK_TEX[c.ch] || main;
      if (k === "coil") return [CASING_NAMES.coil, "temperatura cewek: 1801 K", "#ffaa00"];
      return [CASING_NAMES[k], "część: " + machine.name, "#aaaaaa"];
    }

    function frameCamera() {
      var w = screen.clientWidth || 1;
      var h = screen.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var s = Math.max(machine.size[0], machine.size[1] * 0.9, machine.size[2]);
      var dist = 4.2 + s * 2.1;
      if (w / h < 1) dist *= 1.35;
      camera.position.set(0, dist * 0.46, dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    }

    function clear() {
      if (gsap) {
        meshes.forEach(function (m) { gsap.killTweensOf([m.position, m.scale]); });
      }
      if (buildTl) { buildTl.kill(); buildTl = null; }
      meshes.forEach(function (m) { pivot.remove(m); });
      meshes = [];
    }

    function setLayer(n) {
      layer = n;
      meshes.forEach(function (m) { m.visible = m.userData.y < n; });
      Array.prototype.forEach.call(layersEl.children, function (b) {
        b.setAttribute("aria-pressed", String(+b.getAttribute("data-layer") === n));
      });
    }

    function makeLayerButtons(H) {
      layersEl.textContent = "";
      for (var i = 1; i <= H; i++) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "mc-btn";
        b.setAttribute("data-layer", String(i === H ? 99 : i));
        b.textContent = i === H ? "Całość" : String(i);
        b.setAttribute("aria-pressed", String(i === H));
        b.addEventListener("click", function () { setLayer(+this.getAttribute("data-layer")); });
        layersEl.appendChild(b);
      }
    }

    function paintStatus() {
      statusEl.textContent = state.active ? "Pracuje" : built ? "Gotowa" : "Budowanie…";
      statusEl.classList.toggle("is-on", state.active);
    }

    function setActive(on) {
      state.active = on;
      var ctrlMat = matCache["ctrl:" + machine.main];
      if (ctrlMat) {
        ctrlMat.map = on ? ctrlMat.userData.on : ctrlMat.userData.off;
        ctrlMat.emissiveIntensity = on ? 1 : 0;
        ctrlMat.needsUpdate = true;
      }
      var coil = matCache.coil;
      if (coil) {
        coil.map = on ? tex(["coilBg", "coilFg"]) : tex(["coil"]);
        coil.needsUpdate = true;
        coil.emissiveIntensity = on ? 0.62 : 0;
      }
      glow.intensity = on && hasCoils ? 1.3 : 0;
      if (progressTween) { progressTween.kill(); progressTween = null; }
      arrow.style.transform = "scaleX(" + (on && (reduced || !gsap) ? 1 : 0) + ")";
      if (on && gsap && !reduced) {
        progressTween = gsap.fromTo(arrow, { scaleX: 0 }, { scaleX: 1, duration: 2.4, ease: "none", repeat: -1, repeatDelay: 0.4 });
      }
      paintStatus();
    }

    var buildTl = null;
    function build(animate) {
      clear();
      built = false;
      setActive(false);
      var W = machine.size[0], H = machine.size[1], D = machine.size[2];
      smokeOrigin = null;
      hasCoils = false;
      cells(machine).forEach(function (c) {
        var m = new THREE.Mesh(c.ch === "w" ? waterGeo : geo, blockMats(c, machine.main));
        var home = c.y - (H - 1) / 2;
        m.position.set(c.x - (W - 1) / 2, home, c.z - (D - 1) / 2);
        m.userData = { y: c.y, home: home, ch: c.ch, name: blockName(c, machine.main) };
        if (c.ch === "g" || c.ch === "w") m.renderOrder = 1;
        if (c.ch === "m") smokeOrigin = new THREE.Vector3(m.position.x, home + 0.55, m.position.z);
        if (c.ch === "o") hasCoils = true;
        pivot.add(m);
        meshes.push(m);
      });
      glow.position.set(0, -(H - 1) / 2 + 1.5, 0);
      makeLayerButtons(H);
      setLayer(99);
      frameCamera();
      paintStatus();
      if (!animate || !gsap || reduced) {
        built = true;
        setActive(true);
        return;
      }
      var order = meshes.slice().sort(function (a, b) {
        return a.userData.y - b.userData.y || (a.position.z - b.position.z) || (a.position.x - b.position.x);
      });
      var step = Math.min(0.045, 2.4 / order.length);
      buildTl = gsap.timeline({ onComplete: function () { built = true; setActive(true); } });
      order.forEach(function (m, i) {
        m.position.y = m.userData.home + 2.2;
        m.scale.set(0.001, 0.001, 0.001);
        buildTl.to(m.position, { y: m.userData.home, duration: 0.42, ease: "power3.out" }, i * step)
          .to(m.scale, { x: 1, y: 1, z: 1, duration: 0.3, ease: "back.out(2)" }, i * step);
      });
    }

    function frame(t) {
      if (!running) return;
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      if (!dragging) pivot.rotation.y += dt * spinSpeed;
      if (state.active && hasCoils && matCache.coil) {
        matCache.coil.emissiveIntensity = 0.6 + Math.sin(t / 90) * 0.05 + Math.sin(t / 37) * 0.03;
      }
      if (waterTex && state.active) waterTex.offset.x = (t / 6000) % 1;
      smoke.forEach(function (sp) {
        var on = state.active && smokeOrigin && layer >= machine.size[1];
        sp.userData.t = (sp.userData.t + dt * 0.45) % 1;
        var k = sp.userData.t;
        var seed = sp.id * 1.7;
        if (smokeOrigin) sp.position.set(smokeOrigin.x + Math.sin(seed + k * 3) * 0.18 * k, smokeOrigin.y + k * 2.1, smokeOrigin.z + Math.cos(seed + k * 2) * 0.18 * k);
        var s = 0.14 + k * 0.22;
        sp.scale.set(s, s, s);
        sp.material.opacity = on ? Math.sin(k * Math.PI) * 0.75 : 0;
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    // obracanie myszką / palcem
    var dragging = false;
    var lastX = 0;
    canvas.addEventListener("pointerdown", function (e) {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
      tip.hidden = true;
    });
    canvas.addEventListener("pointerup", function () { dragging = false; });
    canvas.addEventListener("pointercancel", function () { dragging = false; });

    // nazwa bloku pod kursorem, jak tooltip w grze
    var ray = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    canvas.addEventListener("pointermove", function (e) {
      if (dragging) {
        pivot.rotation.y += (e.clientX - lastX) * 0.012;
        lastX = e.clientX;
        return;
      }
      if (e.pointerType === "touch") return;
      var r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(meshes.filter(function (m) { return m.visible; }), false)[0];
      if (!hit) { tip.hidden = true; return; }
      var info = hit.object.userData.name;
      tip.textContent = "";
      var a = document.createElement("span");
      a.textContent = info[0];
      var b2 = document.createElement("span");
      b2.textContent = info[1];
      b2.style.color = info[2];
      tip.appendChild(a);
      tip.appendChild(b2);
      tip.hidden = false;
      var x = e.clientX - r.left + 14;
      var y = e.clientY - r.top - 10;
      tip.style.transform = "translate(" + Math.max(6, Math.min(x, r.width - tip.offsetWidth - 6)) + "px," + Math.max(6, y - tip.offsetHeight) + "px)";
    });
    canvas.addEventListener("pointerleave", function () { tip.hidden = true; });
    rebuildBtn.addEventListener("click", function () { if (images) build(true); });
    window.addEventListener("resize", function () { if (images) frameCamera(); });

    var ready = loadImages(window.GT_TEX).then(function (imgs) {
      images = imgs;
      waterTex = waterTexture();
      var sc = document.createElement("canvas");
      sc.width = sc.height = 4;
      var sg = sc.getContext("2d");
      sg.fillStyle = "#cfcfcf";
      sg.fillRect(0, 0, 4, 4);
      sg.fillStyle = "#9a9a9a";
      sg.fillRect(2, 2, 2, 2);
      var st = new THREE.CanvasTexture(sc);
      st.magFilter = THREE.NearestFilter;
      for (var i = 0; i < 14; i++) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, opacity: 0, depthWrite: false }));
        sp.userData.t = i / 14;
        pivot.add(sp);
        smoke.push(sp);
      }
    });

    onSelect = function (i) {
      machine = MACHINES[i];
      ready.then(function () { build(true); });
    };

    return {
      start: function () {
        ready.then(function () {
          if (!meshes.length) build(true);
          else frameCamera();
          if (running) return;
          running = true;
          last = 0;
          raf = requestAnimationFrame(frame);
        });
      },
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
      }
    };
  }

  window.Multiblock = { mount: mount };
})();
