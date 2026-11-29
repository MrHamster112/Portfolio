/* =========================================================================
   mirko.js – Mirko chodzi po pasku zadań, jak w Mirko Helper
   Klatki animacji to oryginalne sprite'y z projektu (assets/img/mirko).
   Udostępnia window.MirkoScene = { mount(root) }.
   ========================================================================= */
(function () {
  "use strict";

  var ANIMS = { walk: 8, wave: 13, idle: 16, talk: 16 };
  var FPS = 8;
  var LINES = {
    hello: "Hi! Click me if you need anything.",
    ask: "Can I do this?\nClose notepad.exe (1 process)",
    steam: "I see Steam is open but nobody is logged in. Please log in in the Steam window, then ask me again!"
  };

  function mount(root) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var sprite = root.querySelector(".mirko");
    var bubble = root.querySelector(".mirko-bubble");
    var bubbleText = bubble.querySelector("p");
    var bubbleBtns = bubble.querySelector(".mirko-bubble__btns");
    var anim = "idle";
    var frame = 0;
    var acc = 0;
    var x = 0.18;        // pozycja 0..1 na szerokości paska
    var dir = 1;
    var plan = [];
    var running = false;
    var raf = 0;
    var last = 0;

    function show(name) {
      if (anim !== name) { anim = name; frame = 0; acc = 0; }
      sprite.style.backgroundImage = "url(assets/img/mirko/" + name + ".png)";
      sprite.style.backgroundSize = (ANIMS[name] * 100) + "% 100%";
    }

    function say(text, ask) {
      bubbleText.textContent = text;
      bubbleBtns.hidden = !ask;
      bubble.hidden = false;
    }

    function place() {
      var w = root.clientWidth;
      var sw = sprite.offsetWidth;
      var px = x * (w - sw);
      sprite.style.transform = "translateX(" + px + "px) scaleX(" + dir + ")";
      var bw = bubble.offsetWidth;
      bubble.style.transform = "translateX(" + Math.max(8, Math.min(w - bw - 8, px + sw / 2 - bw / 2)) + "px)";
    }

    // scenariusz: idzie, macha, mówi, odpoczywa, wraca
    function loop() {
      plan = [
        { a: "walk", to: 0.62, say: null },
        { a: "wave", t: 13 / FPS, say: LINES.hello },
        { a: "idle", t: 2.6, say: LINES.hello },
        { a: "talk", t: 3.2, say: LINES.steam },
        { a: "walk", to: 0.12, say: null },
        { a: "idle", t: 1.6, say: null }
      ];
    }

    function step(dt) {
      if (!plan.length) loop();
      var p = plan[0];
      show(p.a);
      if (p.say) { if (bubble.hidden || bubbleText.textContent !== p.say) say(p.say, false); }
      else bubble.hidden = true;
      if (p.to !== undefined) {
        dir = p.to > x ? 1 : -1;
        x += dir * dt * 0.085;
        if ((dir > 0 && x >= p.to) || (dir < 0 && x <= p.to)) { x = p.to; plan.shift(); }
      } else {
        p.t -= dt;
        if (p.t <= 0) plan.shift();
      }
    }

    function tick(t) {
      if (!running) return;
      var dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
      last = t;
      step(dt);
      acc += dt;
      if (acc >= 1 / FPS) {
        acc = 0;
        frame = (frame + 1) % ANIMS[anim];
      }
      sprite.style.backgroundPosition = (frame / (ANIMS[anim] - 1)) * 100 + "% 0";
      place();
      raf = requestAnimationFrame(tick);
    }

    // kliknięcie: pyta o zgodę, jak prawdziwa Mirko
    sprite.addEventListener("click", function () {
      plan = [{ a: "talk", t: 6, say: LINES.ask }];
      say(LINES.ask, true);
    });
    bubbleBtns.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      var yes = b.getAttribute("data-answer") === "y";
      plan = [
        { a: yes ? "wave" : "idle", t: 13 / FPS, say: yes ? "Done! notepad.exe is closed." : "Okay, I won't touch it." },
        { a: "idle", t: 2, say: yes ? "Done! notepad.exe is closed." : "Okay, I won't touch it." }
      ];
    });

    show("idle");
    place();
    if (reduced) say(LINES.hello, false);

    return {
      start: function () {
        if (running || reduced) return;
        running = true;
        last = 0;
        raf = requestAnimationFrame(tick);
      },
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
      }
    };
  }

  window.MirkoScene = { mount: mount };
})();
