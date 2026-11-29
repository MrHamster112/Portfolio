/* =========================================================================
   main.js – zakładki, intro z rękami i okno z grami
   Bez JavaScriptu strona i tak pokazuje wszystko: animacje tylko
   przesuwają elementy z ich końcowego miejsca (gsap.from).
   ========================================================================= */
(function () {
  "use strict";

  var gsap = window.gsap;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var VIEWS = ["o-mnie", "prompt-engineering", "programowanie", "minecraft"];
  var body = document.body;
  var current = null;
  var introPlayed = false;
  var NAME = document.querySelector(".bar__name").textContent.trim();

  // ---------- tytuły cięte na litery ----------
  function splitTitle(el) {
    if (el.dataset.split) return;
    el.dataset.split = "1";
    var text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.textContent = "";
    text.split(" ").forEach(function (word, wi) {
      if (wi > 0) el.appendChild(document.createTextNode(" "));
      var w = document.createElement("span");
      w.className = "word";
      w.setAttribute("aria-hidden", "true");
      Array.from(word).forEach(function (ch) {
        var c = document.createElement("span");
        c.className = "ch";
        c.textContent = ch;
        w.appendChild(c);
      });
      el.appendChild(w);
    });
  }

  function revealTitle(view, delay) {
    var title = view.querySelector(".view__title");
    if (!title || !gsap || reduced) return null;
    splitTitle(title);
    return gsap.from(title.querySelectorAll(".ch"), {
      yPercent: 115,
      duration: 1.05,
      stagger: 0.028,
      ease: "power4.out",
      delay: delay || 0
    });
  }

  // ---------- scena „Stworzenie” ----------
  var stage = document.querySelector(".creation");
  var adamImg = stage.querySelector(".creation__hand--adam img");
  var godImg = stage.querySelector(".creation__hand--god img");
  var adamDrift = stage.querySelector(".creation__hand--adam .drift");
  var godDrift = stage.querySelector(".creation__hand--god .drift");
  var sparkBox = stage.querySelector(".creation__spark");
  var spark = window.Spark ? window.Spark.create(sparkBox) : null;
  var floats = [];

  function startFloat() {
    if (!gsap || reduced || floats.length) return;
    floats.push(gsap.to(adamImg, { y: 6, rotation: 0.6, duration: 3.6, yoyo: true, repeat: -1, ease: "sine.inOut" }));
    floats.push(gsap.to(godImg, { y: -5, rotation: -0.5, duration: 3.1, yoyo: true, repeat: -1, ease: "sine.inOut", delay: 0.4 }));
  }

  function playIntro(short) {
    var pe = document.getElementById("prompt-engineering");
    if (!gsap || reduced) {
      revealTitle(pe);
      return;
    }
    var tl = gsap.timeline();
    var dur = short ? 1.2 : 2.6;
    var ease = short ? "expo.out" : "power3.out";
    tl.from(adamImg, { xPercent: short ? -40 : -118, duration: dur, ease: ease }, short ? 0 : 0.2)
      .from(godImg, { xPercent: short ? 40 : 118, duration: dur, ease: ease }, short ? 0 : 0.2);
    if (spark) {
      tl.fromTo(spark.state, { scale: 0 }, { scale: 1, duration: short ? 0.7 : 1.4, ease: "back.out(1.7)" }, 0)
        .fromTo(spark.state, { speed: 7 }, { speed: 1, duration: short ? 1.4 : 2.6, ease: "power3.out" }, 0)
        .add(function () { spark.pulse(); }, short ? 0.8 : 2.0);
    }
    tl.add(revealTitle(pe) || function () {}, short ? 0.1 : 1.3);
    if (!short) tl.from(pe.querySelector(".lede"), { opacity: 0, y: 10, duration: 0.9, ease: "power2.out" }, 1.9);
    tl.add(startFloat, short ? 0.9 : 2.6);
  }

  // ręce lekko podążają za myszką, a przy przewijaniu się rozchodzą
  if (gsap && !reduced) {
    var qa = gsap.quickTo(adamDrift, "x", { duration: 0.9, ease: "power3.out" });
    var qg = gsap.quickTo(godDrift, "x", { duration: 0.9, ease: "power3.out" });
    var qay = gsap.quickTo(adamDrift, "y", { duration: 1.1, ease: "power3.out" });
    var qgy = gsap.quickTo(godDrift, "y", { duration: 1.1, ease: "power3.out" });
    var pointer = { x: 0, y: 0 };
    var scrollApart = 0;

    function applyDrift() {
      qa(-scrollApart + pointer.x * 10);
      qg(scrollApart + pointer.x * 10);
      qay(pointer.y * 8);
      qgy(pointer.y * -6);
      if (spark) {
        spark.state.tiltX = pointer.y * 0.25;
        spark.state.tiltY = pointer.x * 0.25;
      }
    }

    window.addEventListener("pointermove", function (e) {
      if (current !== "prompt-engineering" || e.pointerType === "touch") return;
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
      applyDrift();
    }, { passive: true });

    window.addEventListener("scroll", function () {
      if (current !== "prompt-engineering") return;
      var p = Math.min(1, window.scrollY / Math.max(1, stage.offsetHeight));
      scrollApart = p * Math.min(160, window.innerWidth * 0.12);
      applyDrift();
    }, { passive: true });
  }

  if (spark) {
    sparkBox.addEventListener("click", function () { spark.spin(); });
    // render tylko, gdy gwiazdka jest widoczna
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && current === "prompt-engineering") spark.start();
          else spark.stop();
        });
      }).observe(sparkBox);
    }
  }

  // ---------- moduły zakładek ----------
  var terminal = window.CsTerminal ? window.CsTerminal.mount(document.querySelector(".term")) : null;
  var mb = window.Multiblock ? window.Multiblock.mount(document.getElementById("minecraft")) : null;
  var mirkoBox = document.querySelector(".mirko-scene");
  var mirko = window.MirkoScene && mirkoBox ? window.MirkoScene.mount(mirkoBox) : null;
  var mirkoSeen = false;
  if (mirko && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      mirkoSeen = entries[0].isIntersecting;
      if (mirkoSeen && current === "prompt-engineering") mirko.start();
      else mirko.stop();
    }).observe(mirkoBox);
  }

  // ---------- przełączanie zakładek ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));
  var ink = document.querySelector(".tabs__ink");

  function moveInk(instant) {
    var active = tabs.filter(function (t) { return t.getAttribute("aria-current") === "page"; })[0];
    if (!active || !ink) return;
    if (active.scrollIntoView && active.parentNode.scrollWidth > active.parentNode.clientWidth) {
      active.parentNode.scrollTo({ left: Math.max(0, active.offsetLeft - 16), behavior: instant ? "auto" : "smooth" });
    }
    var x = active.offsetLeft;
    var w = active.offsetWidth;
    if (gsap && !instant && !reduced) gsap.to(ink, { x: x, width: w, duration: 0.55, ease: "expo.out" });
    else { ink.style.transform = "translateX(" + x + "px)"; ink.style.width = w + "px"; }
  }

  function enter(id, first) {
    var view = document.getElementById(id);
    VIEWS.forEach(function (v) { document.getElementById(v).hidden = v !== id; });
    body.setAttribute("data-tab", id);
    tabs.forEach(function (t) {
      if (t.getAttribute("data-tab") === id) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    moveInk(first);
    document.title = view.getAttribute("data-title") + " – " + NAME;

    if (id === "prompt-engineering") {
      if (spark) spark.start();
      playIntro(introPlayed);
      introPlayed = true;
    } else {
      if (spark) spark.stop();
      if (gsap && !reduced && !first) gsap.from(view, { opacity: 0, y: 14, duration: 0.5, ease: "power2.out" });
      revealTitle(view, first ? 0.1 : 0.05);
    }
    if (id === "programowanie" && terminal) terminal.start();
    if (mb) { if (id === "minecraft") mb.start(); else mb.stop(); }
    if (mirko) { if (id === "prompt-engineering" && mirkoSeen) mirko.start(); else mirko.stop(); }
  }

  function show(id, first) {
    if (VIEWS.indexOf(id) < 0) id = VIEWS[0];
    if (id === current) return;
    var prev = current ? document.getElementById(current) : null;
    current = id;
    if (prev && gsap && !reduced) {
      gsap.to(prev, {
        opacity: 0,
        y: -10,
        duration: 0.22,
        ease: "power1.in",
        onComplete: function () {
          prev.hidden = true;
          gsap.set(prev, { clearProps: "opacity,transform" });
          window.scrollTo(0, 0);
          enter(id, false);
        }
      });
    } else {
      if (prev) prev.hidden = true;
      window.scrollTo(0, 0);
      enter(id, first);
    }
  }

  function fromHash() {
    return (location.hash || "").replace("#", "");
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function (e) {
      e.preventDefault();
      var id = t.getAttribute("data-tab");
      if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
      show(id, false);
    });
  });
  document.querySelector(".bar__name").addEventListener("click", function (e) {
    e.preventDefault();
    history.replaceState(null, "", "#o-mnie");
    show("o-mnie", false);
  });
  Array.prototype.slice.call(document.querySelectorAll(".index a")).forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var id = a.getAttribute("href").slice(1);
      history.replaceState(null, "", "#" + id);
      show(id, false);
    });
  });
  window.addEventListener("hashchange", function () { show(fromHash(), false); });
  window.addEventListener("resize", function () { moveInk(true); });

  // ---------- okno z grą ----------
  var player = document.querySelector(".player");
  var frame = player.querySelector("iframe");
  var playerTitle = player.querySelector(".player__title");
  var playerOpen = player.querySelector("[data-open]");
  var playerClose = player.querySelector("[data-close]");
  var lastFocus = null;

  function openGame(src, title) {
    lastFocus = document.activeElement;
    frame.src = src;
    playerTitle.textContent = title;
    playerOpen.href = src;
    player.hidden = false;
    document.documentElement.style.overflow = "hidden";
    if (spark) spark.stop();
    if (gsap && !reduced) gsap.from(player, { opacity: 0, duration: 0.3 });
    playerClose.focus();
  }

  function closeGame() {
    player.hidden = true;
    frame.src = "about:blank";
    document.documentElement.style.overflow = "";
    if (spark && current === "prompt-engineering") spark.start();
    if (lastFocus) lastFocus.focus();
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-play]");
    if (!a) return;
    e.preventDefault();
    openGame(a.getAttribute("href"), a.getAttribute("data-play"));
  });
  playerClose.addEventListener("click", closeGame);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !player.hidden) closeGame();
  });

  // start
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveInk(true); });
  show(fromHash(), true);
})();
