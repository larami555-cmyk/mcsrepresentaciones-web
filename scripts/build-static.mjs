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
import {createHash} from "node:crypto";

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
  const src = optimizeHomeSource(read("index.html"));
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
      const isCat = src.includes("/catalogo/");
      const [w1, w2] = isCat ? [400, 640] : [800, 1100];
      const small = await mini(src.replace(/&amp;/g, "&"), w2);
      if (!small) continue;
      before += fs.statSync(path.join(ROOT, decodeURIComponent(src.replace(/&amp;/g, "&").replace(/^\.?\//, "")))).size;
      after += fs.statSync(path.join(ROOT, small)).size;
      // En móvil, una copia más pequeña (srcset); el navegador elige según el ancho de pantalla.
      const smaller = /\ssrcset=/.test(tag) ? null : await mini(src.replace(/&amp;/g, "&"), w1);
      const set = smaller && smaller !== small
        ? ` srcset="${smaller} ${w1}w, ${small} ${w2}w" sizes="${isCat ? "(max-width: 640px) 50vw, 33vw" : "(max-width: 900px) 100vw, 860px"}"`
        : "";
      html = html.split(tag).join(tag.replace(`src="${src}"`, `src="${small}"${set}`));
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
  "karibian-descanso-galicia.html", "llogran-tapizados-galicia.html",
  "normativa-mueble.html", "guia-tejidos-naturales.html", "novedad-sweetbedding.html",
  "balance-feria-habitat-2026.html",
  "agenda-ferias-2027.html",
  "bidea-treku.html",
  "ayuda-co300c-2027.html",
  "casa-decor-2027.html",
  "intergift-2027.html",
  "representante-muebles-galicia.html", "representante-sofas-galicia.html", "representante-colchones-galicia.html",
  "agente-comercial-muebles-a-coruna.html", "representante-fabricantes-muebles.html",
  "interiorismo-contract-galicia.html", "asesoramiento-comercial-tiendas-muebles-galicia.html",
];
const GL_INDEX = {
  title: "Axente comercial de mobles en Galicia: MCS Representaciones",
  desc: "Axente comercial de mobles, tapicería e descanso para tendas en Galicia: Treku, Baixmoduls, Tobisa, Essenzia Dormire, SweetBedding, Tapizados Mayor, KingSofá.",
};
// Dirección oficial: sin ".html" (las versiones con .html redirigen con 301 en _redirects).
const slug = (f) => (f === "index.html" ? "" : f.replace(/\.html$/, ""));
const esUrl = (f) => SITE + "/" + slug(f);
const glUrl = (f) => SITE + "/gl/" + slug(f);
const inGl = (glSet, p) => glSet.has(p) || glSet.has(p + ".html");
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
    else if (inGl(glSet, p.slice(1))) a.setAttribute("href", "/gl/" + slug(p.slice(1)) + h);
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
      const f = p ? (glSet.has(p) ? p : p + ".html") : "index.html";
      return glSet.has(f) ? glUrl(f) + (hash ? "#" + hash : "") : u;
    };
    for (const n of ld["@graph"] || []) {
      if (n["@type"] === "BreadcrumbList") {
        n.itemListElement.forEach((it, i, all) => {
          it.item = toGl(it.item);
          it.name = i > 0 && i === all.length - 1 ? h1 || it.name : CRUMB_GL[it.name] || it.name;
        });
      } else if (n["@type"] === "FAQPage") {
        // Preguntas frecuentes: el texto en gallego sale de las mismas preguntas visibles (.faq-lead/.faq: h2, h3 o summary + p).
        const qs = [...doc.querySelectorAll(".faq-lead, .faq")].map((el) => [el.querySelector("h2, h3, summary")?.textContent.trim(), el.querySelector("p")?.textContent.trim()]);
        if (qs.length === (n.mainEntity || []).length && qs.every(([q, a]) => q && a)) {
          n.inLanguage = "gl";
          if (n["@id"]) n["@id"] = toGl(n["@id"]);
          n.mainEntity.forEach((it, i) => { it.name = qs[i][0]; it.acceptedAnswer.text = qs[i][1]; });
        }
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

// ---------------------------------------------------------------- optimización de portada y metadatos
// Se conserva la fuente original y su proceso de prerenderizado; React sigue
// funcionando en el navegador. Los cambios se aplican antes del pintado estático.
function optimizeHomeSource(src) {
  // La carga diferida debe mantenerse: antes se forzaba eager tras 1,2 s.
  src = src.replace(/  \/\/ Con la página ya cargada,[\s\S]*?\n  \}\);\n(?=  if\(!initReveal\(\)\))/, "");
  // El contenido principal debe verse desde el primer pintado, sin esperar al observer.
  src = src.replace("'#inicio, #quien-soy, #test-marca, #marcas, #servicios, #novedades, footer#contacto'", "'#quien-soy, #test-marca, #marcas, #servicios, #novedades, footer#contacto'");
  src = src.replace(/loading:"lazy",/g, 'loading:"lazy",decoding:"async",');
  if (!src.includes('link:"./balance-feria-habitat-2026"')) {
    const anchor = '{id:"sweetbedding-feria",';
    if (!src.includes(anchor)) throw new Error("No se encontró la sección Novedades para enlazar el balance de Hábitat");
    const news = {id:"balance-habitat-2026",dia:"2026-10-02",fecha:"Ferias",fechaGl:"Feiras",titulo:"Balance de Feria Hábitat València 2026",tituloGl:"Balance da Feira Hábitat València 2026",desc:"Un balance de la feria y de los encuentros con los profesionales que visitaron las marcas representadas.",descGl:"Un balance da feira e dos encontros cos profesionais que visitaron as marcas representadas.",cover:1,link:"./balance-feria-habitat-2026",linkLabel:"Leer el balance de Hábitat",linkLabelGl:"Ler o balance de Hábitat"};
    src = src.replace(anchor, JSON.stringify(news)+","+anchor);
  }
  // Contacto comercial que ya aparece en la propia web. Facebook se asocia a la fundadora.
  src = src.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (whole, json) => {
    const ld = JSON.parse(json);
    const business = ld["@graph"]?.find(n => n["@type"] === "ProfessionalService");
    if (!business) throw new Error("Datos de negocio no encontrados");
    business.email = "mcsrepresentaciones@gmail.com";
    if (business.founder) {
      business.founder.sameAs = [...new Set([...(business.founder.sameAs || []), "https://www.facebook.com/MCarmen.Sanchez.792"])];
    }
    return '<script type="application/ld+json">'+JSON.stringify(ld)+'</script>';
  });
  return src;
}

// En la publicación se extrae el módulo JS a un recurso con huella de contenido.
// El HTML estático incluye toda la portada; el módulo es reutilizable entre ES y GL.
function externalizeHome() {
  const pattern = /<script type="module">([\s\S]*?)<\/script>/;
  for (const file of ["index.html", "gl/index.html"]) {
    if (!fs.existsSync(path.join(ROOT,file))) continue;
    const before = read(file);
    const match = before.match(pattern);
    if (!match) throw new Error(file + ": no se encuentra el módulo inline");
    const js = match[1];
    const hash = createHash("sha256").update(js).digest("hex").slice(0,20);
    const name = "assets/mcs-home/app-"+hash+".js";
    fs.mkdirSync(path.join(ROOT,"assets/mcs-home"),{recursive:true});
    write(name,js);
    const after = before.replace(pattern,'<script type="module" src="/'+name+'"></script>');
    write(file,after);
    console.log("[static] "+file+" HTML: "+Buffer.byteLength(before)+" -> "+Buffer.byteLength(after)+" bytes; JS: "+Buffer.byteLength(js)+" bytes, separado y cacheable");
  }
}

// Autoría y fecha que ya constan en Article, ahora visibles, sin inventar fechas.
async function buildArticleBylines() {
  const {JSDOM,VirtualConsole} = await import("jsdom");
  const format = (lang,date) => new Intl.DateTimeFormat(lang,{dateStyle:"long",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
  let count = 0;
  for (const file of GL_PAGES) {
    if (!fs.existsSync(path.join(ROOT,file))) continue;
    const src = read(file);
    if (!src.includes('"Article"')) continue;
    const dom = new JSDOM(src,{virtualConsole:new VirtualConsole()});
    const doc = dom.window.document;
    let article;
    for (const sc of doc.querySelectorAll('script[type="application/ld+json"]')) {
      const ld = JSON.parse(sc.textContent);
      article = (ld["@graph"] || [ld]).find(n => n["@type"] === "Article");
      if (article?.author?.name && /^\d{4}-\d{2}-\d{2}$/.test(article.datePublished || "")) {
        const h1 = doc.querySelector("h1");
        if (!h1 || doc.querySelector(".mcs-article-byline")) break;
        const byline = doc.createElement("p");
        byline.className = "mcs-article-byline";
        byline.style.cssText = "font-size:.875rem;line-height:1.55;margin:.8rem 0 1.15rem;color:inherit;opacity:.82";
        const a = doc.createElement("a");
        a.href = article.author["@type"]==="Person" && /MCarmen Sánchez/i.test(article.author.name) ? "/#quien-soy" : "/";
        a.textContent = article.author.name;
        const label = doc.createElement("span");
        label.textContent = "Publicado el";
        label.dataset.gl = "Publicado o";
        const date = doc.createElement("time");
        date.dateTime = article.datePublished;
        date.textContent = format("es-ES",article.datePublished);
        date.dataset.gl = format("gl-ES",article.datePublished);
        byline.append(a," · ",label," ",date);
        h1.after(byline);
        if (a.getAttribute("href")==="/#quien-soy") article.author.url=SITE+"/#quien-soy";
        sc.textContent=JSON.stringify(ld);
        write(file,dom.serialize());
        count++;
        break;
      }
    }
    dom.window.close();
  }
  console.log("[static] autoría y fecha visibles en "+count+" artículos");
}

// Tarjetas 1200 x 630 para compartir. La foto original se encaja completa en
// un área de la composición: no se corta, deforma ni modifica el archivo original.
async function buildBrandSocialCards() {
  const sharp = (await import("sharp")).default;
  const {JSDOM,VirtualConsole} = await import("jsdom");
  const brands = [
    ["treku-galicia.html","Treku","Mobiliario"],
    ["baixmoduls-galicia.html","Baixmoduls","Mobiliario modular"],
    ["tobisa-galicia.html","Tobisa","Mobiliario a medida"],
    ["essenzia-dormire-galicia.html","Essenzia Dormire","Colchones y descanso"],
    ["sweetbedding-galicia.html","SweetBedding","Colchones y descanso"],
    ["tapizados-mayor-galicia.html","Tapizados Mayor","Sofás y tapicería"],
    ["kingsofa-galicia.html","KingSofá","Sofás"],
    ["karibian-descanso-galicia.html","Karibian Descanso","Colchones y descanso"],
    ["llogran-tapizados-galicia.html","Llogran Tapizados","Sofás"]
  ];
  const bg = "#F2EBDF";
  fs.mkdirSync(path.join(ROOT,"images/og-marcas"),{recursive:true});
  const logo = await sharp(path.join(ROOT,"images/logo-mcs-h.png")).resize({width:220,height:105,fit:"inside",withoutEnlargement:false}).png().toBuffer();
  for (const [file,brand,category] of brands) {
    const src = read(file);
    const dom = new JSDOM(src,{virtualConsole:new VirtualConsole()});
    const doc=dom.window.document;
    const image=doc.querySelector('meta[property="og:image"]')?.content;
    const rel=new URL(image).pathname.slice(1);
    const photo=await sharp(path.join(ROOT,rel)).rotate().resize({width:650,height:574,fit:"inside",withoutEnlargement:true}).toBuffer({resolveWithObject:true});
    const x=520+Math.floor((650-photo.info.width)/2), y=28+Math.floor((574-photo.info.height)/2);
    const title = '<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect x="36" y="221" width="72" height="3" fill="#A66648"/><text x="36" y="280" fill="#282421" font-family="Georgia,serif" font-size="46" font-weight="bold">'+esc(brand)+'</text><text x="36" y="329" fill="#51483E" font-family="Arial,sans-serif" font-size="26">'+esc(category)+'</text><text x="36" y="374" fill="#51483E" font-family="Arial,sans-serif" font-size="25">Representación en Galicia</text><text x="36" y="474" fill="#85543F" font-family="Arial,sans-serif" font-size="20" font-weight="bold">SOLO PROFESIONALES · B2B</text><text x="36" y="548" fill="#51483E" font-family="Arial,sans-serif" font-size="20">mcsrepresentaciones.es</text></svg>';
    const out="images/og-marcas/"+file.replace(/\.html$/,".jpg");
    await sharp({create:{width:1200,height:630,channels:3,background:bg}})
      .composite([{input:Buffer.from(title),top:0,left:0},{input:logo,left:36,top:65},{input:photo.data,left:x,top:y}])
      .jpeg({quality:86,mozjpeg:true}).toFile(path.join(ROOT,out));
    const meta=await sharp(path.join(ROOT,out)).metadata();
    if (meta.width!==1200 || meta.height!==630) throw new Error("Tarjeta social incorrecta: "+file);
    setMeta(doc,'meta[property="og:image"],meta[name="twitter:image"]',SITE+"/"+out);
    setMeta(doc,'meta[property="og:image:width"]',"1200");
    setMeta(doc,'meta[property="og:image:height"]',"630");
    const alt=doc.querySelector('meta[property="og:image:alt"]');
    if (alt) alt.content=brand+" · "+category+" en Galicia · MCS Representaciones";
    write(file,dom.serialize());
    dom.window.close();
  }
  console.log("[static] "+brands.length+" tarjetas sociales de marca 1200×630");
}

// ---------------------------------------------------------------- velocidad
// 1) Fuentes: mientras carga Inter o Playfair se usa Arial/Times ajustada a sus medidas,
//    para que el texto no «salte» al llegar la fuente (CLS). Medidas calculadas con fontTools.
// 2) fonts.css va dentro de la página (una petición menos que bloquea el pintado).
// 3) cookies.js con defer: ya espera al DOM por sí mismo.
const FALLBACK_FONTS = "@font-face{font-family:'Inter Fallback';src:local('Arial'),local('Helvetica'),local('Liberation Sans'),local('Roboto');size-adjust:106.43%;ascent-override:91.02%;descent-override:22.66%;line-gap-override:0%}"
  + "@font-face{font-family:'Playfair Display Fallback';src:local('Times New Roman'),local('Times'),local('Liberation Serif'),local('Noto Serif');size-adjust:110.54%;ascent-override:97.88%;descent-override:22.71%;line-gap-override:0%}";
function speedUp() {
  const fontsCss = read("fonts/fonts.css").replace(/url\('\.\//g, "url('/fonts/");
  const files = [
    ...fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")),
    ...(fs.existsSync(path.join(ROOT, "gl")) ? fs.readdirSync(path.join(ROOT, "gl")).filter((f) => f.endsWith(".html")).map((f) => "gl/" + f) : []),
  ];
  let n = 0;
  for (const file of files) {
    let html = read(file);
    if (!/<head[\s>]/i.test(html) || html.includes("Inter Fallback")) continue;
    const orig = html;
    html = html.replace(/(font-family\s*:\s*|font\s*:[^;'"{}<>]*?)(['"]?)(Inter|Playfair Display)\2(?=\s*,)/g, (m, pre, q, fam) => `${pre}${q}${fam}${q},${q}${fam} Fallback${q}`);
    html = html.replace(/<link rel="stylesheet" href="\.?\/fonts\/fonts\.css">/, `<style>${fontsCss}</style>`);
    html = html.replace(/<script src="(\.?\/cookies\.js)"><\/script>/, '<script src="$1" defer></script>');
    if (html === orig) continue;
    html = html.replace(/<\/title>/i, `</title>\n<style>${FALLBACK_FONTS}</style>`);
    write(file, html);
    n++;
  }
  console.log(`[static] velocidad: ${n} páginas con fuentes de reserva ajustadas, fuentes en línea y cookies.js diferido`);
}

// ---------------------------------------------------------------- ejecución
let failed = false;
for (const [name, step] of [["portada", buildIndex], ["catálogo", buildCatalog], ["fotos ligeras", buildThumbs], ["autoría y fechas", buildArticleBylines], ["tarjetas para compartir", buildBrandSocialCards], ["versión en gallego", buildGalician], ["velocidad", speedUp], ["módulo JS externo", externalizeHome]]) {
  try {
    await step();
  } catch (e) {
    failed = true;
    console.error(`[static] AVISO: no se pudo generar ${name}: ${e.message}`);
  }
}
if (failed && STRICT) process.exit(1);
