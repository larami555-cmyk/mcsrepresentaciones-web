// Envío automático de una campaña de Brevo en una fecha (función programada de Netlify).
// Horario en netlify.toml: cada hora de 9:00 a 13:00 (hora de Madrid) del día indicado.
// Si la campaña ya se envió (por aquí o desde el panel), no la repite.
const SITE = 'https://mcsrepresentaciones.es';
const SENDER = { name: 'MCS Representaciones', email: 'novedades@mcsrepresentaciones.es' };
const PROGRAMADA = {
  desde: '2027-01-07T09:00:00+01:00',
  hasta: '2027-01-08T00:00:00+01:00',
  // Mismos datos que 'casa-decor-2027' en campana.js (el nombre evita envíos dobles)
  name: 'Casa Decor 2027 - Santa Catalina 6',
  subject: 'Casa Decor 2027 ya tiene sede: Santa Catalina 6, en Madrid',
  previewText: 'Del 8 de abril al 23 de mayo en un edificio de 1851 junto al Congreso. Concepto: «Un lienzo infinito».',
  file: '/email/casa-decor-2027.html'
};

async function brevo(path, method, key, body) {
  const r = await fetch('https://api.brevo.com/v3' + path, {
    method, headers: { 'api-key': key, 'accept': 'application/json', 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const t = await r.text(); let d = {}; try { d = t ? JSON.parse(t) : {}; } catch (e) { d = { message: t }; }
  if (!r.ok) throw new Error(d.message || ('Brevo ' + r.status));
  return d;
}

exports.handler = async () => {
  const c = PROGRAMADA, ahora = Date.now();
  if (ahora < Date.parse(c.desde) || ahora >= Date.parse(c.hasta)) {
    console.log('campana-programada: fuera de fecha, no se envía');
    return { statusCode: 200, body: 'fuera de fecha' };
  }
  const key = process.env.BREVO_API_KEY, list = Number(process.env.BREVO_LIST_ID);
  if (!key || !list) { console.error('campana-programada: falta configuración de Brevo'); return { statusCode: 500, body: 'sin configuración' }; }
  try {
    const all = await brevo('/emailCampaigns?type=classic&limit=100&sort=desc', 'GET', key);
    const prev = (all.campaigns || []).find(x => x.name === c.name);
    if (prev && prev.status !== 'draft') { console.log('campana-programada: ya enviada', prev.id, prev.status); return { statusCode: 200, body: 'ya enviada' }; }
    const html = await (await fetch(SITE + c.file + '?v=' + ahora)).text();
    if (!html.includes('</html>')) throw new Error('No se pudo leer el diseño del correo');
    const datos = { name: c.name, subject: c.subject, previewText: c.previewText, sender: SENDER, htmlContent: html, recipients: { listIds: [list] } };
    let id = prev && prev.id;
    if (id) await brevo(`/emailCampaigns/${id}`, 'PUT', key, datos);
    else id = (await brevo('/emailCampaigns', 'POST', key, datos)).id;
    await brevo(`/emailCampaigns/${id}/sendNow`, 'POST', key);
    console.log('campana-programada: enviada', id);
    return { statusCode: 200, body: 'enviada ' + id };
  } catch (e) {
    console.error('campana-programada: error', e.message); // se reintenta en la siguiente hora
    return { statusCode: 502, body: e.message };
  }
};
