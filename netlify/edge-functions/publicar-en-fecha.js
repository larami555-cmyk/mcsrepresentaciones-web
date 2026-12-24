// Mantiene oculta una noticia hasta su fecha de publicación, aunque los archivos ya estén subidos.
// Antes de la fecha: su página da 404 y se quita de sitemap, llms.txt y de los enlaces relacionados.
// Desde la fecha no hace nada (la web se sirve tal cual). Se puede borrar cuando haya pasado.
const PROGRAMADAS = [
  { slug: "casa-decor-2027", desde: "2027-01-07T00:00:00+01:00" },
  { slug: "intergift-2027", desde: "2099-01-01T00:00:00+01:00" }, // aplazado sin fecha (24/12/2026); no antes del 1/02/2027
];

const pendientes = () => PROGRAMADAS.filter((n) => Date.now() < Date.parse(n.desde));

const PAGINA_404 = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página no encontrada · MCS Representaciones</title></head><body style="margin:0;font-family:Georgia,serif;background:#FAF8F5;color:#121212;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center"><div><p style="font:600 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.2em;color:#C1633D">MCS REPRESENTACIONES</p><h1 style="font-weight:500">Página no encontrada</h1><p><a href="/" style="color:#C1633D">Ir a la portada</a></p></div></body></html>`;

export function filtrar(texto, slug) {
  const s = slug.replace(/[-]/g, "\\-");
  return texto
    .replace(new RegExp(`\\s*<url>(?:(?!</url>)[\\s\\S])*?${s}[\\s\\S]*?</url>`, "g"), "")
    .replace(new RegExp(`[ \\t]*<li><a href="[^"]*${s}[^"]*"[\\s\\S]*?</li>\\n?`, "g"), "")
    .replace(new RegExp(`^.*${s}.*\\n`, "gm"), (linea) => (linea.trim().startsWith("- [") ? "" : linea));
}

export default async (req, context) => {
  const ocultas = pendientes();
  if (!ocultas.length) return; // ya publicadas: no se toca nada
  const ruta = new URL(req.url).pathname;
  if (ocultas.some((n) => new RegExp(`^(/gl)?/${n.slug}(\\.html)?/?$`).test(ruta))) {
    return new Response(PAGINA_404, { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
  }
  const res = await context.next();
  const tipo = res.headers.get("content-type") || "";
  if (res.status !== 200 || !/(xml|html|text\/plain)/.test(tipo)) return res;
  let texto = await res.text();
  for (const n of ocultas) texto = filtrar(texto, n.slug);
  const h = new Headers(res.headers);
  h.delete("content-length");
  h.set("cache-control", "no-cache");
  return new Response(texto, { status: res.status, headers: h });
};

export const config = {
  path: [
    "/casa-decor-2027", "/casa-decor-2027.html", "/gl/casa-decor-2027", "/gl/casa-decor-2027.html",
    "/intergift-2027", "/intergift-2027.html", "/gl/intergift-2027", "/gl/intergift-2027.html",
    "/sitemap.xml", "/llms.txt", "/agenda-ferias-2027", "/gl/agenda-ferias-2027",
  ],
};
