/* =========================================================================
   terminal.js – konsola, w której działają moje programy z C#
   Każdy program to wierne przepisanie Program.cs na JavaScript:
   te same teksty, te same obliczenia, ten sam wygląd w konsoli.
   Udostępnia window.CsTerminal = { mount(root) }.
   ========================================================================= */
(function () {
  "use strict";

  var ABORT = { aborted: true };

  // Liczby jak w .NET z polskimi ustawieniami (przecinek zamiast kropki).
  function fmt(x) {
    if (x === Infinity) return "∞";
    if (x === -Infinity) return "-∞";
    if (Number.isNaN(x)) return "NaN";
    return String(x).replace(".", ",");
  }

  function FormatError(text) {
    this.text = text;
  }

  function parseDouble(s) {
    var t = String(s).trim().replace(",", ".");
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) throw new FormatError(s);
    return parseFloat(t);
  }

  function parseInt32(s) {
    var t = String(s).trim();
    if (!/^[-+]?\d+$/.test(t)) throw new FormatError(s);
    return parseInt(t, 10);
  }

  // ---------- proste podświetlanie składni C# ----------
  var KEYWORDS = "namespace|internal|class|static|void|string|int|double|bool|if|else|while|do|for|foreach|in|break|new|using|return|try|catch|private|public|true|false|var";
  var TYPES = "Console|ConsoleColor|ConsoleKey|ConsoleKeyInfo|Random|Program|List|Convert|System";

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlight(src) {
    var re = new RegExp(
      "(//[^\\n]*)" +                         // komentarz
      '|(\\$?"(?:[^"\\\\\\n]|\\\\.)*")' +     // napis
      "|\\b(" + KEYWORDS + ")\\b" +           // słowo kluczowe
      "|\\b(" + TYPES + ")\\b" +              // typ
      "|\\b(\\d+(?:\\.\\d+)?)\\b",            // liczba
      "g"
    );
    var out = "";
    var last = 0;
    src.replace(re, function (m, cm, str, kw, ty, num, idx) {
      out += esc(src.slice(last, idx));
      var cls = cm ? "cm" : str ? "s" : kw ? "k" : ty ? "t" : "n";
      out += '<span class="' + cls + '">' + esc(m) + "</span>";
      last = idx + m.length;
      return m;
    });
    return out + esc(src.slice(last));
  }

  // ---------- sam terminal ----------
  function Terminal(screen, keysBar) {
    this.screen = screen;
    this.keysBar = keysBar;
    this.line = null;
    this.pending = null;
    this.interactive = false; // czy użytkownik już kliknął w terminal (wtedy wolno ustawić fokus)
  }

  Terminal.prototype.newLine = function () {
    this.line = document.createElement("div");
    this.line.className = "term__line";
    this.screen.appendChild(this.line);
    return this.line;
  };

  Terminal.prototype.write = function (text, cls) {
    if (!this.line) this.newLine();
    var span = document.createElement("span");
    if (cls) span.className = cls;
    span.textContent = text;
    this.line.appendChild(span);
    this.screen.scrollTop = this.screen.scrollHeight;
  };

  Terminal.prototype.print = function (text, cls) {
    this.write(text || "", cls);
    this.line = null;
  };

  Terminal.prototype.clear = function () {
    this.screen.textContent = "";
    this.line = null;
  };

  Terminal.prototype.abort = function () {
    if (this.pending) {
      var p = this.pending;
      this.pending = null;
      p.cleanup();
      p.reject(ABORT);
    }
  };

  Terminal.prototype.readLine = function () {
    var self = this;
    return new Promise(function (resolve, reject) {
      if (!self.line) self.newLine();
      var input = document.createElement("input");
      input.className = "term__input";
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("aria-label", "Wpisz odpowiedź i naciśnij Enter");
      input.addEventListener("input", function () {
        input.style.width = Math.max(12, input.value.length + 2) + "ch";
      });
      self.line.appendChild(input);
      self.screen.scrollTop = self.screen.scrollHeight;
      if (self.interactive) input.focus({ preventScroll: true });

      function onKey(e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        var value = input.value;
        cleanup();
        self.pending = null;
        var echo = document.createElement("span");
        echo.textContent = value;
        input.replaceWith(echo);
        self.line = null;
        resolve(value);
      }
      function cleanup() { input.removeEventListener("keydown", onKey); }
      input.addEventListener("keydown", onKey);
      self.pending = { reject: reject, cleanup: cleanup, focus: function () { input.focus({ preventScroll: true }); } };
    });
  };

  // Console.ReadKey(): klawiatura albo przyciski pod ekranem
  Terminal.prototype.readKey = function (showKeys) {
    var self = this;
    return new Promise(function (resolve, reject) {
      self.keysBar.hidden = !showKeys;
      function done(key) {
        cleanup();
        self.pending = null;
        resolve(key);
      }
      function onKey(e) {
        if (e.target && e.target.tagName === "INPUT") return;
        if (["ArrowLeft", "ArrowRight", "Escape"].indexOf(e.key) >= 0 || !showKeys) {
          e.preventDefault();
          done(e.key);
        }
      }
      function onClick(e) {
        var b = e.target.closest("button[data-key]");
        if (b) done(b.getAttribute("data-key"));
      }
      function cleanup() {
        self.screen.removeEventListener("keydown", onKey);
        self.keysBar.removeEventListener("click", onClick);
        self.keysBar.hidden = true;
      }
      self.screen.addEventListener("keydown", onKey);
      self.keysBar.addEventListener("click", onClick);
      if (self.interactive) self.screen.focus({ preventScroll: true });
      self.pending = { reject: reject, cleanup: cleanup, focus: function () { self.screen.focus({ preventScroll: true }); } };
    });
  };

  // ---------- programy (przepisane z Program.cs) ----------
  var PROGRAMS = {
    // Project006_WorldsExploration
    worlds: async function (t) {
      var land = [
        "Diamentowa 33, Dom Ognia Tartaru",
        "Torowa, Kraina Piekielnie Dobrego Internetu",
        "Godula, Królestwo Szczurów",
        "Dom Pajpecia, Pole Zniewolonego Oszołoma",
        "Działka w Górach, Altanka Bogów (W budowie)"
      ];
      var number = 0;
      // na wąskim ekranie odstępy są krótsze, żeby linia się zmieściła
      function sp(n) {
        var cols = Math.floor(t.screen.clientWidth / 8.6) || 80;
        var k = Math.min(1, Math.max(0.15, (cols - 30) / 90));
        return " ".repeat(Math.max(1, Math.round(n * k)));
      }
      while (true) {
        t.clear();
        t.print("");
        t.print("");
        t.print(sp(17) + "FANTASY WORLDS EXPLORATION");
        t.print("");
        t.print("");
        if (number > 0) t.write(sp(7) + "<< LEFT", "c-red");
        t.write(sp(18) + land[number], "c-green");
        if (number < land.length - 1) t.write(sp(18) + "RIGHT >>", "c-red");
        t.print("");
        var key = await t.readKey(true);
        if (key === "ArrowRight" && number < land.length - 1) number++;
        if (key === "ArrowLeft" && number > 0) number--;
        if (key === "Escape") break;
      }
    },

    // Project004_SpareChange
    reszta: async function (t) {
      var cena = 10 + Math.floor(Math.random() * 491); // rnd.Next(10, 501)
      t.print("Kwota do zapłaty: " + cena + " zł");
      t.write("Wpłata: ");
      var wplata = parseInt32(await t.readLine());
      var reszta = wplata - cena;
      t.print("Reszta: " + reszta + " zł");
      [200, 100, 50, 20, 10, 5, 2].forEach(function (nom) {
        t.print(Math.trunc(reszta / nom) + "x " + nom + " zł");
        reszta %= nom;
      });
      t.print(reszta + "x 1 zł");
    },

    // Project002_TripStats
    podroz: async function (t) {
      t.print("=== Statystyki Podrozy ===");
      t.write("Podaj dlugosc trasy (km): ");
      var km = parseDouble(await t.readLine());
      t.write("Podaj czas przejazdu (h): ");
      var time = parseDouble(await t.readLine());
      t.write("Podaj cenę benzyny (zl za litr): ");
      var price = parseDouble(await t.readLine());
      t.write("Podaj spalanie samochodu (L/100km): ");
      var consumption = parseDouble(await t.readLine());
      var speed = km / time;
      var cost = (km / 100) * consumption * price;
      t.print("Srednia predkosc: " + fmt(speed) + " km/h");
      t.print("Koszt podrozy: " + fmt(cost) + " zl");
    },

    // Project001_Hello (konwerter temperatur)
    temperatura: async function (t) {
      t.print("Converter temperatur C -- F");
      t.print("---------------------------");
      t.print("");
      t.print("Wybierz kierunek konwersji");
      t.print("c: C -> F");
      t.print("f: F -> C");
      var select = await t.readLine();
      if (select === "c") {
        t.print("Podaj temperature w C: ");
        var celsius = parseDouble(await t.readLine());
        var fahrenheit = (celsius * 9) / 5 + 32;
        t.print("Wynik w Frajerhajtach: " + fmt(fahrenheit));
      } else if (select === "f") {
        t.print("Podaj temperature w F: ");
        var f = parseDouble(await t.readLine());
        var c = ((f - 32.0) * 5) / 9; // eslint-disable-line no-unused-vars
        t.print("Wynik w Frajerhajtach: " + fmt(f));
      }
      await t.readKey(false);
    }
  };

  var PIDS = { worlds: 4120, reszta: 9932, podroz: 7716, temperatura: 3308 };

  function mount(root) {
    var screen = root.querySelector(".term__screen");
    var codeEl = root.querySelector(".term__code");
    var keysBar = root.querySelector(".term__keys");
    var tabs = Array.prototype.slice.call(root.querySelectorAll(".term__tab"));
    var modeBtns = Array.prototype.slice.call(root.querySelectorAll(".term__mode button"));
    var restartBtn = root.querySelector("[data-restart]");
    var fileLabel = root.querySelector("[data-file]");
    var term = new Terminal(screen, keysBar);
    var current = "worlds";
    var mode = "run";
    var runId = 0;
    var started = false;

    async function run(name) {
      var id = ++runId;
      term.abort();
      term.clear();
      keysBar.hidden = true;
      var project = window.CS_SOURCES[name].project;
      try {
        await PROGRAMS[name](term);
        if (id !== runId) return;
        term.print("");
        term.print("C:\\Projekty\\C#\\" + project + "\\bin\\Debug\\net10.0\\" + project + ".exe (proces " + PIDS[name] + ") zakończył działanie z kodem 0 (0x0).", "c-dim");
      } catch (e) {
        if (e === ABORT || id !== runId) return;
        if (e instanceof FormatError) {
          term.print("");
          term.print("Unhandled exception. System.FormatException: The input string '" + e.text + "' was not in a correct format.", "c-red");
          term.print("   at " + project + ".Program.Main(String[] args) in Program.cs", "c-dim");
          term.print("");
          term.print("C:\\Projekty\\C#\\" + project + "\\bin\\Debug\\net10.0\\" + project + ".exe (proces " + PIDS[name] + ") zakończył działanie z kodem -532462766 (0xe0434352).", "c-dim");
        } else {
          throw e;
        }
      }
    }

    function showMode() {
      var code = mode === "code";
      screen.hidden = code;
      codeEl.hidden = !code;
      if (code) keysBar.hidden = true;
      modeBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === mode)); });
      restartBtn.hidden = code;
    }

    function select(name, userAction) {
      current = name;
      tabs.forEach(function (tb) { tb.setAttribute("aria-selected", String(tb.getAttribute("data-prog") === name)); });
      fileLabel.textContent = window.CS_SOURCES[name].project + "/Program.cs";
      codeEl.innerHTML = highlight(window.CS_SOURCES[name].source);
      if (userAction) term.interactive = true;
      run(name);
      showMode();
    }

    tabs.forEach(function (tb) {
      tb.addEventListener("click", function () { select(tb.getAttribute("data-prog"), true); });
    });
    modeBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        mode = b.getAttribute("data-mode");
        showMode();
        if (mode === "run" && term.pending) term.pending.focus();
      });
    });
    restartBtn.addEventListener("click", function () { term.interactive = true; run(current); });
    screen.addEventListener("click", function () {
      term.interactive = true;
      if (term.pending) term.pending.focus();
    });

    return {
      start: function () {
        if (started) return;
        started = true;
        select(current, false);
      }
    };
  }

  window.CsTerminal = { mount: mount };
})();
