// Paso de publicación (lo ejecuta Netlify en cada deploy; ver netlify.toml).
//
// Deja HTML ya pintado en las dos páginas que dependían de JavaScript, para que
// Google y los asistentes de IA lean el contenido sin ejecutar nada:
//   1. index.html    -> pinta la app React dentro de <div id="root"> (con jsdom, sin navegador).
//   2. catalogo.html -> escribe las tarjetas de fotos a partir de content/catalogo/*/*.md.
//   3. /gl/           -> versión en gallego con dirección propia de la portada, el catálogo,
//                        las páginas de marca y los artículos, a partir de los textos data-gl
//                        que ya llevan las páginas. Añade hreflang es/gl y las URLs al sitemap.
//
// Los archivos del repositorio NO cambian: solo se modifica la copia que publica Netlify.
// Si un paso falla, la página se publica como estaba (sigue funcionando con JavaScript).
// En las vistas previas de un pull request el fallo sí detiene el deploy, para verlo a tiempo.
//
// Probar en local:  npm install && node scripts/build-static.mjs   (y después `git checkout index.html catalogo.html`)

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const STRICT = process.env.CONTEXT === "deploy-preview" || process.argv.includes("--strict");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// ---------------------------------------------------------------- portada
const EMPTY_ROOT = '<div id="root"></div>';
let INDEX_SRC = null; // index.html original, para pintar también la versión en gallego

async function renderApp(src, lang) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const EMPTY = EMPTY_ROOT;
  if (!src.includes(EMPTY)) throw new Error('index.html: no encuentro <div id="root"></div> vacío');

  // Solo se ejecuta la app (el <script type="module">); el resto de scripts no hace falta para pintar.
  const m = src.match(/<script type="module">([\s\S]*?)<\/script>\s*(?=<script>|<\/body>)/);
  if (!m) throw new Error("index.html: no encuentro el script de la app");
  const head = src.slice(0, src.indexOf("</head>")).replace(/<script[\s\S]*?<\/script>/g, "");
  const page = `${head}</head><body>${EMPTY}<script>${m[1]}</script></body></html>`;

  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(String(e.message || e).slice(0, 300)));
  const dom = new JSDOM(page, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "https://mcsrepresentaciones.es/" + (lang === "gl" ? "gl/" : ""), // la app elige idioma por la dirección
    virtualConsole: vc,
    beforeParse(w) {
      const noop = () => {};
      w.matchMedia = () => ({ matches: false, addListener: noop, removeListener: noop, addEventListener: noop, removeEventListener: noop });
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.scrollTo = noop;
    },
  });
  await new Promise((r) => setTimeout(r, 1500));
  const root = dom.window.document.getElementById("root");
  const first = root.firstElementChild;
  const h1 = root.querySelector("h1")?.textContent.trim();
  const ids = ["inicio", "quien-soy", "test-marca", "marcas", "servicios", "novedades", "contacto"].filter((i) => !root.querySelector("#" + i));
  if (errors.length) throw new Error("index.html: error al pintar: " + errors[0]);
  if (!first || !h1 || ids.length) throw new Error(`index.html: el pintado salió incompleto (h1: ${h1}; faltan: ${ids.join(", ")})`);

  // Marca para que los scripts de animación y de anclas esperen a que React sustituya este HTML.
  first.setAttribute("data-static", "1");
  const html = root.innerHTML;
  dom.window.close();
  return { html, h1 };
}

async function buildIndex() {
  const src = read("index.html");
  const { html, h1 } = await renderApp(src, "es");
  INDEX_SRC = src;
  write("index.html", src.replace(EMPTY_ROOT, `<div id="root">${html}</div>`));
  console.log(`[static] index.html: portada pintada (${Math.round(html.length / 1024)} KB, h1: "${h1}")`);
}

// ---------------------------------------------------------------- catálogo
const BRANDS = [
  { key: "treku", label: "TREKU", cat: "mueble de diseño", catGl: "moble de deseño" },
  { key: "baixmoduls", label: "BAIXMODULS", cat: "mueble modular", catGl: "moble modular" },
  { key: "tobisa", label: "Tobisa", cat: "mueble juvenil", catGl: "moble xuvenil" },
  { key: "kingsofa", label: "KingSofá", cat: "sofás", catGl: "sofás" },
  { key: "tapizadosmayor", label: "Tapizados Mayor", cat: "tapicería", catGl: "tapicería" },
  { key: "essenzia", label: "Essenzia Dormire", cat: "colchones y descanso", catGl: "colchóns e descanso" },
];

function frontmatter(text) {
  const m = text.match(/^---\s*([\s\S]*?)\s*---/);
  const data = {};
  if (m) for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > -1) data[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  return data;
}

function buildCatalog() {
  const src = read("catalogo.html");
  const EMPTY = '<div id="grid" class="grid"></div>';
  if (!src.includes(EMPTY)) throw new Error("catalogo.html: no encuentro la rejilla vacía");
  const items = [];
  for (const b of BRANDS) {
    const dir = path.join(ROOT, "content/catalogo", b.key);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".md"))) {
      const d = frontmatter(fs.readFileSync(path.join(dir, f), "utf8"));
      if (!d.imagen && !d.video) continue;
      const t = f.match(/-(\d+)-(\d+)\.md$/);
      items.push({ b, imagen: d.imagen, video: d.video, ts: t ? Number(t[1]) : 0, n: t ? Number(t[2]) : 0 });
    }
  }
  if (!items.length) throw new Error("catalogo.html: no hay fotos en content/catalogo");
  items.sort((a, b) => b.ts - a.ts || b.n - a.n); // más reciente primero
  const cards = items.map((it, i) => {
    const alt = `${it.b.label}: ${it.b.cat} para tiendas en Galicia`;
    const media = it.video
      ? `<video src="${esc(it.video)}#t=0.1" controls playsinline preload="metadata"></video>`
      : `<img src="${esc(it.imagen)}" alt="${esc(alt)}" width="480" height="440" ${i < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;
    return `<div class="card" data-brand="${it.b.key}">${media}<div class="label">${esc(it.b.label)}</div></div>`;
  });
  write("catalogo.html", src.replace(EMPTY, `<div id="grid" class="grid" data-static="1">\n${cards.join("\n")}\n</div>`));
  console.log(`[static] catalogo.html: ${cards.length} tarjetas escritas`);
}

// ---------------------------------------------------------------- fotos ligeras
// Las fotos se suben a tamaño original (hasta 2 MB). Aquí se genera una copia WebP de cada una en /images/mini/
// y las páginas cargan esa copia. Los originales no se tocan. Si una foto falla, se queda la original.
async function buildThumbs() {
  const sharp = (await import("sharp")).default;
  const made = new Map();
  async function mini(url, width) {
    const rel = decodeURIComponent(url.replace(/^\.?\//, "").split("?")[0]);
    const key = rel + "@" + width;
    if (made.has(key)) return made.get(key);
    let out = null;
    const file = path.join(ROOT, rel);
    if (/^images\/.+\.(jpe?g|png|webp)$/i.test(rel) && fs.existsSync(file) && fs.statSync(file).size > 25 * 1024) {
      try {
        const buf = await sharp(file).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
        if (buf.length < fs.statSync(file).size * 0.9) {
          const name = `images/mini/${rel.slice(7).replace(/\.[^.]+$/, "").replace(/[^\w./-]+/g, "_")}-${path.extname(rel).slice(1)}-${width}.webp`;
          fs.mkdirSync(path.dirname(path.join(ROOT, name)), { recursive: true });
          fs.writeFileSync(path.join(ROOT, name), buf);
          out = "/" + name;
        }
      } catch (e) {
        console.error(`[static] AVISO: foto sin versión ligera (${rel}): ${e.message}`);
      }
    }
    made.set(key, out);
    return out;
  }
  let before = 0, after = 0;
  for (const file of GL_PAGES) {
    if (!fs.existsSync(path.join(ROOT, file))) continue;
    let html = read(file);
    const body = html.indexOf("<body");
    const tags = [...new Set(html.slice(body).match(/<img\b[^>]*>/g) || [])];
    for (const tag of tags) {
      const src = tag.match(/\ssrc="([^"$]+)"/)?.[1];
      if (!src || /\/logo[^/]*$/.test(src)) continue;
      const small = await mini(src.replace(/&amp;/g, "&"), src.includes("/catalogo/") ? 640 : 1100);
      if (!small) continue;
      before += fs.statSync(path.join(ROOT, decodeURIComponent(src.replace(/&amp;/g, "&").replace(/^\.?\//, "")))).size;
      after += fs.statSync(path.join(ROOT, small)).size;
      html = html.split(tag).join(tag.replace(`src="${src}"`, `src="${small}"`));
    }
    write(file, html);
  }
  console.log(`[static] fotos ligeras: ${[...made.values()].filter(Boolean).length} copias, de ${(before / 1048576).toFixed(1)} MB a ${(after / 1048576).toFixed(1)} MB`);
}

// ---------------------------------------------------------------- gallego (/gl/)
const SITE = "https://mcsrepresentaciones.es";
const GL_PAGES = [
  "catalogo.html",
  "treku-galicia.html", "baixmoduls-galicia.html", "tobisa-galicia.html", "essenzia-dormire-galicia.html",
  "sweetbedding-galicia.html", "tapizados-mayor-galicia.html", "kingsofa-galicia.html",
  "normativa-mueble.html", "guia-tejidos-naturales.html", "novedad-sweetbedding.html",
  "balance-feria-habitat-2026.html",
  "agenda-ferias-2027.html",
  "bidea-treku.html",
  "representante-muebles-galicia.html", "representante-sofas-galicia.html", "representante-colchones-galicia.html",
];
const GL_INDEX = {
  title: "Axente comercial de mobles en Galicia: MCS Representaciones",
  desc: "Axente comercial de mobles, tapicería e descanso para tendas en Galicia: Treku, Baixmoduls, Tobisa, Essenzia Dormire, SweetBedding, Tapizados Mayor, KingSofá.",
};
const esUrl = (f) => SITE + "/" + (f === "index.html" ? "" : f);
const glUrl = (f) => SITE + "/gl/" + (f === "index.html" ? "" : f);
// Recuerda el gallego para las páginas sin versión /gl/ (suscripción). El resto decide el idioma por la dirección.
const FORCE_GL = '<script>try{localStorage.setItem("mcsLang","gl")}catch(e){}</script>';

const CRUMB_GL = { Inicio: "Inicio", Marcas: "Marcas", Novedades: "Novidades", "Catálogo": "Catálogo" };
const ARIA_GL = {
  "Migas de pan": "Ruta de navegación", "Otras marcas": "Outras marcas", "Más contenidos": "Máis contidos",
  "Catálogo de fotos por marca": "Catálogo de fotos por marca", "MCS Representaciones, inicio": "MCS Representaciones, inicio",
};

function setMeta(doc, sel, value) {
  doc.querySelectorAll(sel).forEach((el) => el.setAttribute("content", value));
}

// Convierte un documento ya cargado en su versión gallega (cabecera, enlaces internos, idioma).
function toGalician(doc, file, title, desc, glSet) {
  doc.documentElement.lang = "gl";
  if (title) {
    doc.title = title;
    setMeta(doc, 'meta[property="og:title"], meta[name="twitter:title"]', title);
  }
  if (desc) setMeta(doc, 'meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]', desc);
  setMeta(doc, 'meta[property="og:url"]', glUrl(file));
  setMeta(doc, 'meta[property="og:locale"]', "gl_ES");
  const canon = doc.querySelector('link[rel="canonical"]');
  if (canon) canon.setAttribute("href", glUrl(file));
  // Enlaces internos absolutos: llevan a la versión gallega cuando existe.
  doc.querySelectorAll("a[href^='/']").forEach((a) => {
    const href = a.getAttribute("href");
    if (href.startsWith("//") || href.startsWith("/gl/")) return;
    const [p, hash = ""] = href.split("#");
    const h = hash ? "#" + hash : "";
    if (p === "/" || p === "/index.html") a.setAttribute("href", "/gl/" + h);
    else if (glSet.has(p.slice(1))) a.setAttribute("href", "/gl" + p + h);
  });
  // Etiquetas de navegación para lectores de pantalla.
  doc.querySelectorAll("[aria-label]").forEach((el) => {
    const v = ARIA_GL[el.getAttribute("aria-label")];
    if (v) el.setAttribute("aria-label", v);
  });
  // Datos estructurados (incluidas las migas de pan que enseña Google): textos y direcciones en gallego.
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((sc) => {
    const ld = JSON.parse(sc.textContent);
    const h1 = doc.querySelector("h1")?.innerHTML.replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const toGl = (u) => {
      if (typeof u !== "string" || !u.startsWith(SITE + "/")) return u;
      const [p, hash] = u.slice(SITE.length + 1).split("#");
      return glSet.has(p || "index.html") ? glUrl(p || "index.html") + (hash ? "#" + hash : "") : u;
    };
    for (const n of ld["@graph"] || []) {
      if (n["@type"] === "BreadcrumbList") {
        n.itemListElement.forEach((it, i, all) => {
          it.item = toGl(it.item);
          it.name = i > 0 && i === all.length - 1 ? h1 || it.name : CRUMB_GL[it.name] || it.name;
        });
      } else if (["WebPage", "Article", "CollectionPage", "Service"].includes(n["@type"])) {
        if (n["@type"] !== "Service") n.inLanguage = "gl";
        for (const k of ["@id", "url", "mainEntityOfPage"]) if (n[k]) n[k] = toGl(n[k]);
        if (n.headline) n.headline = h1 || n.headline;
        if (n.name && title) n.name = title.split(" | ")[0];
        if (desc) n.description = n["@type"] === "Service" ? doc.querySelector(".intro")?.textContent.trim() || desc : desc;
        if (n.mainEntity?.["@id"]) n.mainEntity["@id"] = toGl(n.mainEntity["@id"]);
        if (n["@type"] === "Service" && n.audience?.audienceType) n.audience.audienceType = "Profesionais do mobiliario";
      }
    }
    sc.textContent = JSON.stringify(ld);
  });
  doc.head.insertAdjacentHTML("afterbegin", FORCE_GL);
}

function hreflang(file) {
  return `<link rel="alternate" hreflang="es" href="${esUrl(file)}">\n<link rel="alternate" hreflang="gl" href="${glUrl(file)}">\n<link rel="alternate" hreflang="x-default" href="${esUrl(file)}">\n`;
}

async function buildGalician() {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  fs.mkdirSync(path.join(ROOT, "gl"), { recursive: true });
  const glSet = new Set(["index.html", ...GL_PAGES.filter((f) => fs.existsSync(path.join(ROOT, f)))]);
  const done = [];

  // --- portada
  if (!INDEX_SRC) throw new Error("gl: la portada en castellano no se generó, no hay base para la gallega");
  {
    const { html, h1 } = await renderApp(INDEX_SRC, "gl");
    const dom = new JSDOM(INDEX_SRC.replace(EMPTY_ROOT, '<div id="root"><!--GLROOT--></div>'), { virtualConsole: new VirtualConsole() });
    const doc = dom.window.document;
    toGalician(doc, "index.html", GL_INDEX.title, GL_INDEX.desc, glSet);
    // "Castellano" en /gl/ lleva a la portada en castellano (si no, la dirección /gl/ mostraría castellano).
    doc.body.insertAdjacentHTML("beforeend", '<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");if(b&&b.textContent.trim()==="Castellano"){e.stopPropagation();try{localStorage.setItem("mcsLang","es")}catch(x){}location.href="/"+location.hash}},true);</script>');
    write("gl/index.html", dom.serialize().replace("<!--GLROOT-->", html));
    dom.window.close();
    done.push("index.html");
    console.log(`[static] gl/index.html: portada en gallego (h1: "${h1}")`);
  }

  // --- resto de páginas: aplicar los textos data-gl
  for (const file of GL_PAGES) {
    if (!glSet.has(file)) continue;
    const src = read(file);
    const dom = new JSDOM(src, { virtualConsole: new VirtualConsole() }); // sin avisos de CSS en el log
    const doc = dom.window.document;
    // Se aplica el texto gallego y se retira el atributo, para que el script de la página no lo vuelva a pisar.
    doc.querySelectorAll("[data-gl]").forEach((el) => { el.innerHTML = el.getAttribute("data-gl"); el.removeAttribute("data-gl"); el.removeAttribute("data-es"); });
    doc.querySelectorAll("[data-gl-alt]").forEach((el) => { el.setAttribute("alt", el.getAttribute("data-gl-alt")); el.removeAttribute("data-gl-alt"); });
    doc.querySelectorAll("[data-gl-href]").forEach((el) => { el.setAttribute("href", el.getAttribute("data-gl-href")); el.removeAttribute("data-gl-href"); });
    const t = src.match(/document\.title\s*=\s*("(?:[^"\\]|\\.)*")/);
    const d = doc.querySelector('meta[name="description"]')?.getAttribute("data-gl-content");
    const glTitle = doc.querySelector("title")?.getAttribute("data-gl-title") || (t ? JSON.parse(t[1]) : null);
    toGalician(doc, file, glTitle, d, glSet);
    if (file === "catalogo.html") {
      for (const b of BRANDS) doc.querySelectorAll(`.card[data-brand="${b.key}"] img`).forEach((img) => img.setAttribute("alt", `${b.label}: ${b.catGl} para tendas en Galicia`));
    }
    write("gl/" + file, dom.serialize());
    dom.window.close();
    done.push(file);
  }

  // --- hreflang recíproco en las dos versiones, y direcciones gallegas en el sitemap
  for (const file of done) {
    for (const f of [file, "gl/" + file]) write(f, read(f).replace("</head>", hreflang(file) + "</head>"));
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = done.map((f) => `  <url><loc>${glUrl(f)}</loc><lastmod>${today}</lastmod></url>\n`).join("");
  write("sitemap.xml", read("sitemap.xml").replace("</urlset>", urls + "</urlset>"));
  // En la portada en castellano, "Galego" lleva a /gl/.
  write("index.html", read("index.html").replace("</body>", '<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");if(b&&b.textContent.trim()==="Galego"){e.stopPropagation();try{localStorage.setItem("mcsLang","gl")}catch(x){}location.href="/gl/"+location.hash}},true);</script>\n</body>'));
  console.log(`[static] gl/: ${done.length} páginas en gallego, con hreflang y sitemap`);
}

// ---------------------------------------------------------------- preguntas frecuentes (FAQPage)
// Lee las preguntas visibles de cada página (portada: .mcs-faq-item; resto: .faq con h3 + p) y añade
// su FAQPage en el idioma de la página. Así el marcado siempre coincide con lo que se ve.
async function buildFaqSchema() {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const files = ["index.html", ...GL_PAGES].flatMap((f) => [f, "gl/" + f]).filter((f) => fs.existsSync(path.join(ROOT, f)));
  let n = 0;
  for (const file of files) {
    const src = read(file);
    if (src.includes('"FAQPage"')) continue;
    const doc = new JSDOM(src, { virtualConsole: new VirtualConsole() }).window.document;
    const clean = (el) => el?.textContent.replace(/\s+/g, " ").trim();
    const qa = [...doc.querySelectorAll(".mcs-faq-item, .faq")]
      .map((it) => [clean(it.querySelector(".mcs-faq-q, h3, summary")), clean(it.querySelector(".mcs-faq-a, p"))])
      .filter(([q, a]) => q && a);
    if (!qa.length) continue;
    const ld = {
      "@context": "https://schema.org", "@type": "FAQPage",
      inLanguage: file.startsWith("gl/") ? "gl" : "es",
      mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    };
    const tag = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n`;
    write(file, src.replace("</head>", tag + "</head>"));
    n++;
  }
  console.log(`[static] FAQPage: ${n} páginas con preguntas frecuentes`);
}

// ---------------------------------------------------------------- app de la portada en archivo aparte
// El código de la app (~260 KB) iba dentro del HTML de la portada. Se saca a /app-<hash>.js para que el
// HTML pese menos (se pinta antes) y el navegador guarde el script en caché entre visitas.
// El repositorio no cambia: index.html sigue llevando el script dentro (lo necesita renderApp).
async function buildAppFile() {
  const { createHash } = await import("node:crypto");
  const RE = /<script type="module">([\s\S]*?)<\/script>/;
  const files = ["index.html", "gl/index.html"].filter((f) => fs.existsSync(path.join(ROOT, f)));
  let code = null, name = null;
  for (const file of files) {
    const src = read(file);
    const m = src.match(RE);
    if (!m) throw new Error(`${file}: no encuentro el script de la app`);
    if (code === null) {
      code = m[1];
      name = `app-${createHash("sha256").update(code).digest("hex").slice(0, 10)}.js`;
      write(name, code);
    } else if (m[1] !== code) throw new Error(`${file}: el script de la app no coincide con el de la portada`);
    write(file, src.replace(RE, () => `<script type="module" src="/${name}"></script>`));
  }
  console.log(`[static] app: ${name} (${Math.round(code.length / 1024)} KB) fuera del HTML de ${files.length} páginas`);
}

// ---------------------------------------------------------------- ejecución
let failed = false;
for (const [name, step] of [["portada", buildIndex], ["catálogo", buildCatalog], ["fotos ligeras", buildThumbs], ["versión en gallego", buildGalician], ["preguntas frecuentes", buildFaqSchema], ["app en archivo aparte", buildAppFile]]) {
  try {
    await step();
  } catch (e) {
    failed = true;
    console.error(`[static] AVISO: no se pudo generar ${name}: ${e.message}`);
  }
}
if (failed && STRICT) process.exit(1);
