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
    /* felicitación en lugar de la foto principal */
    ".mcs-xmas-card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;text-align:center;" +
    "padding:5% 7% 0;background:radial-gradient(120% 80% at 50% 28%,#2A2119 0%,#17120E 55%,#0F0C09 100%);color:#F4ECDF}" +
    ".mcs-xmas-card .mx-in{display:flex;flex-direction:column;align-items:center;transform-origin:50% 0}" +
    ".mcs-xmas-card .mx-art{width:26%;max-width:130px;margin-bottom:4%}" +
    ".mcs-xmas-card .mx-t1{font-family:'Playfair Display',serif;font-weight:500;line-height:1.12;font-size:clamp(29px,3.6vw,50px);max-width:15ch}" +
    ".mcs-xmas-card .mx-rule{width:60px;height:1px;background:#C5A880;margin:4.5% 0 4%}" +
    ".mcs-xmas-card .mx-t2{font-family:'Inter',sans-serif;font-weight:300;font-size:clamp(17px,1.65vw,22px);line-height:1.45;color:#D8CDBE;max-width:24ch}" +
    ".mcs-xmas-card .mx-t2 b{font-weight:600;color:#D9BC8C;letter-spacing:.04em}" +
    ".mcs-xmas-card .mx-t3{font-family:'Playfair Display',serif;font-style:italic;font-size:clamp(34px,4.1vw,58px);color:#D9BC8C;margin-top:3.5%}" +
    "@media (min-width:1024px){.mcs-xmas-wrap-c{left:50%!important;right:auto!important;transform:translateX(-50%)}}" +
    ".mcs-xmas-star{display:inline-block;width:14px;height:14px;margin-left:6px;vertical-align:top}" +
    "@media (max-width:639px){.mcs-xmas-star{width:10px;height:10px;margin:0 -5px 0 -6px;flex-shrink:0}}" +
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
    "@media (min-width:1024px){.mcs-xmas-trees{width:150px;height:225px;margin-bottom:6px}}";
  document.head.appendChild(css);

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

  // que el texto no quede debajo de la tarjeta "7 marcas" que va sobre la foto
  function encajar() {
    var card = document.querySelector(".mcs-xmas-card"); if (!card) return;
    var inn = card.querySelector(".mx-in"), box = card.parentElement, par = box.parentElement;
    inn.style.transform = "";
    var cTop = card.getBoundingClientRect().top, limite = card.getBoundingClientRect().bottom;
    [].forEach.call(par.children, function (el) {
      if (el === box) return;
      var r = el.getBoundingClientRect();
      if (r.height && r.top > cTop + 40 && r.top < limite) limite = r.top;
    });
    var disp = limite - cTop - 18, alto = inn.getBoundingClientRect().bottom - cTop;
    if (alto > disp && disp > 80) inn.style.transform = "scale(" + Math.max(0.6, disp / alto).toFixed(3) + ")";
  }

  function decorar() {
    var hero = document.querySelector('img[src*="foto-hero"]');
    if (hero && !document.querySelector(".mcs-xmas-card")) {
      var box = hero.parentElement;
      if (getComputedStyle(box).position === "static") box.classList.add("mcs-xmas-wrap");
      var card = document.createElement("div");
      card.className = "mcs-xmas-card";
      card.setAttribute("role", "img");
      card.setAttribute("aria-label", gl ? "Felicitación de Nadal de MCS Representaciones" : "Felicitación navideña de MCS Representaciones");
      card.innerHTML = '<div class="mx-in">' +
        '<svg class="mx-art" viewBox="0 0 120 110" aria-hidden="true" fill="none" stroke="#D9BC8C" stroke-width="1.6" stroke-linecap="round">' +
        '<path d="M60 4l2.6 6.2 6.7.6-5.1 4.4 1.6 6.6-5.8-3.5-5.8 3.5 1.6-6.6-5.1-4.4 6.7-.6z" fill="#D9BC8C" stroke="none"/>' +
        '<path d="M52 32q8-8 16 0M44 46q16-12 32 0M36 60q24-15 48 0M28 74q32-18 64 0M20 88q40-21 80 0"/><path d="M60 92v12"/>' +
        '<path d="M14 30v8M10 34h8M106 26v6M103 29h6M8 64v6M5 67h6M112 60v8M108 64h8" stroke-width="1.2"/></svg>' +
        '<div class="mx-t1">' + (gl ? "O deseño tamén é unha forma de compartir." : "El diseño también es una forma de compartir.") + '</div>' +
        '<div class="mx-rule"></div>' +
        '<div class="mx-t2">' + (gl ? "Grazas por seguir creando espazos con <b>MCS</b>" : "Gracias por seguir creando espacios con <b>MCS</b>") + '</div>' +
        '<div class="mx-t3">' + (gl ? "Boas festas" : "Felices fiestas") + '</div></div>';
      box.appendChild(card);
    }
    // centrar la tarjeta "7 marcas" bajo la felicitación
    var fc = document.querySelector(".mcs-xmas-card");
    if (fc) [].forEach.call(fc.parentElement.parentElement.children, function (el) {
      if (el !== fc.parentElement && !el.classList.contains("mcs-xmas-wrap-c")) el.classList.add("mcs-xmas-wrap-c");
    });
    encajar();
    // foto navideña en "Quién soy"
    var qs = document.querySelector('.mcs-quiensoy-photo img');
    if (qs && qs.getAttribute("src").indexOf("mcarmen-navidad") < 0) {
      qs.setAttribute("src", "/images/navidad/mcarmen-navidad.webp?v=2");
      qs.removeAttribute("srcset");
      qs.style.objectPosition = "50% 22%";
    }
    var lc = document.querySelector('img[src*="logo-mcs-cabecera.webp"]');
    if (lc) lc.setAttribute("src", "/images/portada/logo-mcs-cabecera-claro.webp"); // sobre la cabecera oscura, letras claras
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
    addEventListener("resize", function () { var h = document.querySelector("h1"), sec = h && h.closest("section"), tr = document.querySelector(".mcs-xmas-trees"); if (sec && tr) colocar(sec, tr); encajar(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
