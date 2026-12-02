/* Ambiente navideño: se activa solo del 1 de diciembre al 7 de enero (hora de Madrid).
   Fuera de esas fechas no hace nada. Para quitarlo antes, borrar la línea de navidad.js en index.html. */
(function () {
  var hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  var m = hoy.getMonth(), d = hoy.getDate();
  if (!(m === 11 || (m === 0 && d <= 7))) return;
  var gl = location.pathname.indexOf("/gl/") === 0;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var css = document.createElement("style");
  css.textContent =
    ".mcs-xmas-wrap{position:relative}" +
    ".mcs-xmas-lights{position:absolute;left:0;right:0;top:0;height:70px;pointer-events:none;z-index:2}" +
    ".mcs-xmas-lights circle{animation:mcsTw 2.6s ease-in-out infinite}" +
    "@keyframes mcsTw{0%,100%{opacity:1}50%{opacity:.45}}" +
    ".mcs-xmas-tag{position:absolute;right:16px;top:58px;z-index:3;background:rgba(18,18,18,.78);color:#E9D6B4;" +
    "font-family:'Playfair Display',serif;font-style:italic;font-size:17px;padding:8px 16px;letter-spacing:.02em;" +
    "border:1px solid rgba(197,168,128,.6);backdrop-filter:blur(2px)}" +
    ".mcs-xmas-star{display:inline-block;width:14px;height:14px;margin-left:6px;vertical-align:top}" +
    "#mcs-xmas-snow{position:fixed;inset:0;pointer-events:none;z-index:40}" +
    /* cabecera oscura */
    "header.mcs-xmas-header{background:#15110D!important;border-bottom:1px solid rgba(197,168,128,.45)!important}" +
    "header.mcs-xmas-header .mcs-brandname,header.mcs-xmas-header nav a,header.mcs-xmas-header button.lg\\:hidden{color:#F4ECDF!important}" +
    "header.mcs-xmas-header .mcs-brandsub{color:#BDB1A3!important}" +
    "header.mcs-xmas-header .mcs-brandzona{color:#D9BC8C!important}" +
    "header.mcs-xmas-header nav a:hover{color:#D9BC8C!important}" +
    "header.mcs-xmas-header .rounded-full.overflow-hidden{border-color:rgba(197,168,128,.5)!important}" +
    "header.mcs-xmas-header .rounded-full.overflow-hidden button{color:#BDB1A3!important;background:transparent!important}" +
    "header.mcs-xmas-header .rounded-full.overflow-hidden button.text-white{background:#C5A880!important;color:#15110D!important}" +
    "header.mcs-xmas-header .mcs-ap-pulse{background:#C5A880!important;color:#15110D!important}" +
    ".mcs-xmas-star path{fill:#D9BC8C}" +
    /* estrellas colgantes de la cabecera, a la izquierda, sobre el titular */
    ".mcs-xmas-trees{display:block;pointer-events:none;background:url(/images/navidad/estrellas.svg) left top/contain no-repeat;" +
    "width:84px;height:126px;margin-bottom:10px}" +
    "@media (min-width:1024px){.mcs-xmas-trees{width:150px;height:225px;margin-bottom:6px}}" +
    "@media (prefers-reduced-motion:reduce){.mcs-xmas-lights circle{animation:none}}";
  document.head.appendChild(css);

  function lights(w) {
    var n = Math.max(9, Math.round(w / 55)), pts = [], s = "";
    for (var i = 0; i <= n; i++) {
      var x = (i / n) * w, y = 14 + Math.sin((i / n) * Math.PI * 3) * 9 + (i % 2 ? 10 : 0);
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    var path = "M" + pts.join(" L");
    for (var j = 1; j < n; j++) {
      var p = pts[j].split(","), c = j % 3 === 0 ? "#FFF4D6" : "#F2C46B";
      s += '<circle cx="' + p[0] + '" cy="' + (+p[1] + 7) + '" r="4.2" fill="' + c + '" style="animation-delay:' + ((j * 0.37) % 2.6).toFixed(2) + 's;filter:drop-shadow(0 0 5px ' + c + ')"/>';
    }
    return '<svg class="mcs-xmas-lights" viewBox="0 0 ' + w + ' 70" preserveAspectRatio="none"><path d="' + path + '" stroke="#2b2620" stroke-width="1.3" fill="none" opacity=".7"/>' + s + "</svg>";
  }

  function colocar(sec, tr) {
    var h1 = sec.querySelector("h1"), host = h1 && h1.parentElement;
    if (!host) return;
    if (tr.parentElement !== host) host.insertBefore(tr, host.firstChild);
    // que cuelgue justo desde el borde inferior de la cabecera
    var cab = document.querySelector("header");
    tr.style.marginTop = "0px";
    // en ordenador el logo ocupa todo el alto de la cabecera: los árboles cuelgan a su derecha, desde la parte oscura
    var lg = document.querySelector('img[src*="logo-mcs"]');
    tr.style.marginLeft = "0px";
    if (innerWidth >= 1024 && lg && cab && lg.getBoundingClientRect().bottom >= cab.getBoundingClientRect().bottom - 2) {
      tr.style.marginLeft = Math.max(0, Math.round(lg.getBoundingClientRect().right - tr.getBoundingClientRect().left + 14)) + "px";
    }
    if (cab) {
      var gap = tr.getBoundingClientRect().top - cab.getBoundingClientRect().bottom;
      tr.style.marginTop = (-Math.max(0, Math.round(gap))) + "px";
    }
  }

  function decorar() {
    var hero = document.querySelector('img[src*="foto-hero"]');
    if (hero && !document.querySelector(".mcs-xmas-lights")) {
      var box = hero.parentElement;
      if (getComputedStyle(box).position === "static") box.classList.add("mcs-xmas-wrap");
      var tag = document.createElement("div");
      tag.className = "mcs-xmas-tag";
      tag.textContent = gl ? "Boas festas" : "Felices fiestas";
      box.appendChild(tag);
    }
    var cab = document.querySelector("header");
    if (cab && !cab.classList.contains("mcs-xmas-header")) cab.classList.add("mcs-xmas-header");
    var h1 = document.querySelector("h1"), sec = h1 && h1.closest("section");
    var tr = document.querySelector(".mcs-xmas-trees");
    if (sec && !tr) {
      tr = document.createElement("div"); tr.className = "mcs-xmas-trees"; tr.setAttribute("aria-hidden", "true");
    }
    if (sec && tr) colocar(sec, tr);
    var logo = document.querySelector('img[src*="logo-mcs"]');
    if (logo && !document.querySelector(".mcs-xmas-star")) {
      logo.insertAdjacentHTML("afterend", '<svg class="mcs-xmas-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="#C5A880" d="M12 1l2.9 7.1L22 9l-5.5 4.7L18.2 21 12 17.3 5.8 21l1.7-7.3L2 9l7.1-.9z"/></svg>');
    }
    return !!hero;
  }

  function nieve() {
    if (reduce) return;
    var cv = document.createElement("canvas"); cv.id = "mcs-xmas-snow"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d"), W, H, dpr = Math.min(2, window.devicePixelRatio || 1), f = [];
    function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener("resize", size);
    var N = W < 640 ? 22 : 40;
    for (var i = 0; i < N; i++) f.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.2, v: 0.25 + Math.random() * 0.5, o: Math.random() * 6.28, g: Math.random() < 0.55 });
    (function loop() {
      if (!document.hidden) {
        ctx.clearRect(0, 0, W, H);
        for (var k = 0; k < f.length; k++) {
          var p = f[k]; p.y += p.v; p.o += 0.01; p.x += Math.sin(p.o) * 0.3;
          if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283);
          ctx.fillStyle = p.g ? "rgba(197,168,128,.55)" : "rgba(255,255,255,.75)"; ctx.fill();
        }
      }
      requestAnimationFrame(loop);
    })();
  }

  function start() {
    // La app vuelve a pintar la portada al arrancar: se repone la decoración si desaparece.
    decorar();
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(decorar, 60); })
      .observe(document.body, { childList: true, subtree: true });
    nieve();
    addEventListener("resize", function () { var h = document.querySelector("h1"), sec = h && h.closest("section"), tr = document.querySelector(".mcs-xmas-trees"); if (sec && tr) colocar(sec, tr); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
