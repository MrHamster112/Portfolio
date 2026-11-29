/* =========================================================================
   spark.js – obracająca się gwiazdka 3D (Three.js)
   Kształt jest rysowany w kodzie: 12 promieni o różnej długości
   z zaokrąglonymi końcami, potem wyciągnięty w 3D (ExtrudeGeometry).
   Udostępnia window.Spark = { create(container) }.
   ========================================================================= */
(function () {
  "use strict";

  function hasWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) {
      return false;
    }
  }

  // Zarys gwiazdki: promienie od środka, każdy z okrągłą „główką” na końcu.
  function sparkShape(THREE) {
    var lengths = [1.0, 0.84, 0.96, 0.8, 0.94, 0.86, 1.0, 0.82, 0.95, 0.88, 0.92, 0.78];
    var jitter = [0, 3, -2, 4, -3, 2, -1, 3, -4, 2, -2, 3]; // stopnie
    var n = lengths.length;
    var r0 = 0.17;   // promień środka
    var wb = 0.052;  // połowa szerokości przy środku
    var wt = 0.074;  // promień zaokrąglenia końca
    var shape = new THREE.Shape();

    function polar(r, a) { return [Math.cos(a) * r, Math.sin(a) * r]; }

    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + (jitter[i] * Math.PI) / 180 + Math.PI / 2;
      var L = lengths[i] - wt;
      var db = wb / r0;
      var baseA = polar(r0, a - db);
      var baseB = polar(r0, a + db);
      var tip = polar(L, a);
      var px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2);

      if (i === 0) shape.moveTo(baseA[0], baseA[1]);
      else {
        // dolinka między promieniami: łagodny łuk blisko środka
        var mid = polar(r0 * 0.92, a - Math.PI / n);
        shape.quadraticCurveTo(mid[0], mid[1], baseA[0], baseA[1]);
      }
      // bok promienia aż do końca
      shape.lineTo(tip[0] - px * wt * 0.82, tip[1] - py * wt * 0.82);
      // okrągły koniec
      shape.absarc(tip[0], tip[1], wt, a - Math.PI / 2 + 0.25, a + Math.PI / 2 - 0.25, false);
      shape.lineTo(baseB[0], baseB[1]);
    }
    var first = (0 / n) * Math.PI * 2 + (jitter[0] * Math.PI) / 180 + Math.PI / 2;
    var midLast = polar(r0 * 0.92, first - Math.PI / n);
    var start = polar(r0, first - wb / r0);
    shape.quadraticCurveTo(midLast[0], midLast[1], start[0], start[1]);
    return shape;
  }

  function create(container, opts) {
    opts = opts || {};
    var THREE = window.THREE;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!THREE || !hasWebGL()) {
      document.documentElement.classList.add("no-webgl");
      return { state: { scale: 1 }, start: function () {}, stop: function () {}, pulse: function () {}, spin: function () {} };
    }

    var canvas = container.querySelector("canvas");
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 4.4);

    var geo = new THREE.ExtrudeGeometry(sparkShape(THREE), {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.03,
      bevelSegments: 5,
      curveSegments: 14
    });
    geo.center();

    var mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#d97757"),
      roughness: 0.42,
      metalness: 0.12,
      emissive: new THREE.Color("#d97757"),
      emissiveIntensity: 0.08
    });

    var mesh = new THREE.Mesh(geo, mat);
    var pivot = new THREE.Group();
    pivot.add(mesh);
    scene.add(pivot);

    scene.add(new THREE.AmbientLight(0xffffff, 0.32));
    var key = new THREE.DirectionalLight(0xffffff, 0.85);
    key.position.set(1.5, 2, 3);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xffb08a, 0.7);
    rim.position.set(-3, -1, -2);
    scene.add(rim);
    var fill = new THREE.PointLight(0xffd2b8, 0.35, 10);
    fill.position.set(0, 0, 2.5);
    scene.add(fill);

    // stan sterowany z zewnątrz (GSAP animuje te liczby)
    var state = { scale: 1, speed: 1, glow: 0.08, tiltX: 0, tiltY: 0 };
    var baseSpin = (Math.PI * 2) / 7; // jeden obrót na ~3,4 s, jak na filmiku
    var angle = 0;
    var running = false;
    var last = 0;
    var raf = 0;

    function resize() {
      var w = container.clientWidth || 1;
      var h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function frame(t) {
      if (!running) return;
      var dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;
      angle += dt * baseSpin * (reduced ? 0.25 : state.speed);
      pivot.rotation.y = angle;
      pivot.rotation.x = state.tiltX + Math.sin(t / 1900) * 0.06;
      pivot.rotation.z = state.tiltY * 0.4;
      var s = Math.max(state.scale, 0.0001);
      pivot.scale.set(s, s, s);
      mat.emissiveIntensity = state.glow;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    // krótki „błysk stworzenia”, gdy palce się zbliżą
    function pulse() {
      if (!window.gsap) return;
      gsap.timeline()
        .to(state, { glow: 0.45, scale: 1.12, duration: 0.18, ease: "power2.out" })
        .to(state, { glow: 0.08, scale: 1, duration: 1.1, ease: "power3.out" });
    }

    // szybszy obrót po kliknięciu
    function spin() {
      if (!window.gsap) return;
      gsap.killTweensOf(state, "speed");
      gsap.fromTo(state, { speed: 9 }, { speed: 1, duration: 2.2, ease: "power3.out" });
      pulse();
    }

    resize();
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(container);
    renderer.render(scene, camera);

    return { state: state, start: start, stop: stop, pulse: pulse, spin: spin };
  }

  window.Spark = { create: create };
})();
