// v2 - forzar redeploy de la función
const crypto = require('crypto');
const GITHUB_API = 'https://api.github.com';
const OWNER = 'larami555-cmyk';
const REPO = 'mcsrepresentaciones-web';
const BRANCH = 'main';

const MARCAS_VALIDAS = ['treku', 'baixmoduls', 'tobisa', 'kingsofa', 'tapizadosmayor', 'essenzia', 'feria'];
const EXT_FOTO = ['jpg', 'jpeg', 'png', 'webp'];
const EXT_VIDEO = ['mp4', 'mov', 'm4v', 'webm'];
const EXT_DOC = ['pdf'];
const MAX_TEXTO = 2000;

function jsonResponse(statusCode, obj) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(obj)
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Método no permitido' });
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    return jsonResponse(500, { error: 'Falta configurar GITHUB_TOKEN en Netlify' });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return jsonResponse(400, { error: 'JSON inválido' });
  }

  const { password, marca } = payload;
  const files = Array.isArray(payload.files) ? payload.files : [];
  const texto = marca === 'feria' ? String(payload.texto || '').replace(/\r/g, '').trim().slice(0, MAX_TEXTO) : '';

  const expected = process.env.FOTOS_PASSWORD || '';
  if (expected.length < 10) {
    return jsonResponse(500, { error: 'Falta configurar FOTOS_PASSWORD en Netlify (mínimo 10 caracteres)' });
  }
  const sha = (x) => crypto.createHash('sha256').update(String(x)).digest();
  if (!crypto.timingSafeEqual(sha(password || ''), sha(expected))) {
    await new Promise((r) => setTimeout(r, 1200)); // frena los intentos por fuerza bruta
    return jsonResponse(401, { error: 'Contraseña incorrecta' });
  }

  if (!marca || !MARCAS_VALIDAS.includes(marca)) {
    return jsonResponse(400, { error: 'Marca no válida' });
  }

  if (files.length === 0 && !texto) {
    return jsonResponse(400, { error: 'No se han recibido fotografías' });
  }

  const ghHeaders = {
    Authorization: `token ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  try {
    // 1. SHA actual de la rama
    const refRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/ref/heads/${BRANCH}`, { headers: ghHeaders });
    if (!refRes.ok) throw new Error('No se pudo leer la rama: ' + (await refRes.text()));
    const refData = await refRes.json();
    const latestCommitSha = refData.object.sha;

    // 2. Árbol base del último commit
    const commitRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/commits/${latestCommitSha}`, { headers: ghHeaders });
    if (!commitRes.ok) throw new Error('No se pudo leer el commit base');
    const commitData = await commitRes.json();
    const baseTreeSha = commitData.tree.sha;

    // 2b. Huella (SHA de git) de lo que ya hay publicado en esta marca, para no subir repetidos
    const gitSha = (buf) => crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
    const yaSubidos = new Set();
    const fullTreeRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/trees/${baseTreeSha}?recursive=1`, { headers: ghHeaders });
    if (fullTreeRes.ok) {
      const prefijos = [`images/catalogo/${marca}/`, marca === 'feria' ? 'documentos/feria/' : null].filter(Boolean);
      for (const t of (await fullTreeRes.json()).tree || []) {
        if (t.type === 'blob' && prefijos.some((p) => t.path.startsWith(p))) yaSubidos.add(t.sha);
      }
    }
    const repetidas = [];

    // 3. Un blob de imagen + un blob de ficha (.md) por cada foto
    const treeItems = [];
    const timestamp = Date.now();

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
      const esVideo = EXT_VIDEO.includes(ext);
      const esDoc = marca === 'feria' && EXT_DOC.includes(ext);
      const tipo = esDoc ? 'documento' : (esVideo ? 'video' : 'imagen');
      const safeExt = (esVideo || esDoc) ? ext : (EXT_FOTO.includes(ext) ? ext : 'jpg');
      const baseName = `${esDoc ? 'doc' : (esVideo ? 'video' : 'foto')}-${timestamp}-${i + 1}`;
      const imgPath = esDoc ? `documentos/feria/${baseName}.${safeExt}` : `images/catalogo/${marca}/${baseName}.${safeExt}`;
      const nombre = String(f.name || '').replace(/\.[^.]+$/, '').replace(/["\n\r\\]/g, ' ').slice(0, 120);
      const mdPath = `content/catalogo/${marca}/${baseName}.md`;

      // Si el archivo es idéntico a uno ya publicado (o repetido en esta misma subida), se salta
      const huella = gitSha(Buffer.from(String(f.base64 || ''), 'base64'));
      if (yaSubidos.has(huella)) { repetidas.push(String(f.name || '').slice(0, 120)); continue; }
      yaSubidos.add(huella);

      const imgBlobRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/blobs`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({ content: f.base64, encoding: 'base64' })
      });
      if (!imgBlobRes.ok) throw new Error(`Error subiendo ${f.name}: ` + (await imgBlobRes.text()));
      const imgBlob = await imgBlobRes.json();

      const mdContent = `---\n${tipo}: "/${imgPath}"\nslug: "${baseName}"\n${esDoc ? `nombre: "${nombre}"\n` : ''}---\n`;
      const mdBlobRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/blobs`, {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({ content: Buffer.from(mdContent).toString('base64'), encoding: 'base64' })
      });
      if (!mdBlobRes.ok) throw new Error(`Error creando ficha de ${f.name}`);
      const mdBlob = await mdBlobRes.json();

      treeItems.push({ path: imgPath, mode: '100644', type: 'blob', sha: imgBlob.sha });
      treeItems.push({ path: mdPath, mode: '100644', type: 'blob', sha: mdBlob.sha });
    }

    // Comentario / reseña (solo Feria): va en el cuerpo del .md
    if (texto) {
      const notaName = `nota-${timestamp}-0`;
      const notaMd = `---\ntipo: "nota"\nslug: "${notaName}"\n---\n${texto}\n`;
      const notaRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/blobs`, {
        method: 'POST', headers: ghHeaders,
        body: JSON.stringify({ content: Buffer.from(notaMd).toString('base64'), encoding: 'base64' })
      });
      if (!notaRes.ok) throw new Error('Error guardando el comentario');
      treeItems.push({ path: `content/catalogo/${marca}/${notaName}.md`, mode: '100644', type: 'blob', sha: (await notaRes.json()).sha });
    }

    const subidas = files.length - repetidas.length;
    if (treeItems.length === 0) {
      return jsonResponse(200, { ok: true, subidas: 0, repetidas, comentario: false });
    }

    // 4. Árbol nuevo
    const treeRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/trees`, {
      method: 'POST',
      headers: ghHeaders,
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems })
    });
    if (!treeRes.ok) throw new Error('Error creando árbol: ' + (await treeRes.text()));
    const treeData = await treeRes.json();

    // 5. Commit único
    const newCommitRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/commits`, {
      method: 'POST',
      headers: ghHeaders,
      body: JSON.stringify({
        message: `Subida de ${subidas} archivo(s)${texto ? ' + comentario' : ''} a ${marca} vía panel de fotos`,
        tree: treeData.sha,
        parents: [latestCommitSha]
      })
    });
    if (!newCommitRes.ok) throw new Error('Error creando commit: ' + (await newCommitRes.text()));
    const newCommitData = await newCommitRes.json();

    // 6. Mover la rama al nuevo commit (esto dispara UN solo despliegue en Netlify)
    const updateRefRes = await fetch(`${GITHUB_API}/repos/${OWNER}/${REPO}/git/refs/heads/${BRANCH}`, {
      method: 'PATCH',
      headers: ghHeaders,
      body: JSON.stringify({ sha: newCommitData.sha })
    });
    if (!updateRefRes.ok) throw new Error('Error actualizando la rama: ' + (await updateRefRes.text()));

    return jsonResponse(200, { ok: true, subidas, repetidas, comentario: !!texto });
  } catch (err) {
    return jsonResponse(500, { error: err.message });
  }
};
