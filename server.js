// CobaDulu — HackTheFashion Global'26 prototype (Try-On Commerce track)
// Zero dependencies. The Clothsy API key lives ONLY here (server env),
// never in browser code or the repo, per Clothsy docs.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 4173;
const API = 'https://api.clothsyai.fabricvton.com/api/v1';
const KEY = process.env.CLOTHSY_API_KEY || '';

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

function parseDataUrl(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length === 0 || buf.length > 4 * 1024 * 1024) return null;
  return { buf, type: m[1] };
}

async function uploadImage(img, name) {
  const form = new FormData();
  form.append('file', new Blob([img.buf], { type: img.type }), name);
  const r = await fetch(`${API}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}` },
    body: form,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.id) throw new Error(data.code || `UPLOAD_${r.status}`);
  return data.id;
}

async function handleTryOn(req, res) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 12 * 1024 * 1024) return send(res, 413, { error: 'Payload too large', code: 'TOO_LARGE' });
  }
  let body;
  try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Bad JSON', code: 'BAD_JSON' }); }

  if (body.consent !== true) return send(res, 403, { error: 'Consent required', code: 'CONSENT_REQUIRED' });
  const person = parseDataUrl(body.personDataUrl);
  const garment = parseDataUrl(body.garmentDataUrl);
  if (!person || !garment) return send(res, 400, { error: 'JPEG/PNG up to 4 MB each', code: 'UNSUPPORTED_IMAGE' });

  if (!KEY) {
    return send(res, 503, {
      error: 'CLOTHSY_API_KEY not set on server. Use Demo mode, or set the key and retry.',
      code: 'NO_API_KEY',
    });
  }

  try {
    const [personImageId, garmentImageId] = await Promise.all([
      uploadImage(person, 'person.jpg'),
      uploadImage(garment, 'garment.jpg'),
    ]);
    const r = await fetch(`${API}/tryons/sync`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KEY}`,
        'Idempotency-Key': crypto.randomUUID(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personImageId,
        garmentImageId,
        title: String(body.title || 'Garment').slice(0, 120),
        consent: true,
      }),
      signal: AbortSignal.timeout(75000),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 202 && data.pollUrl) {
      // Poll briefly so the demo stays one request end to end.
      for (let i = 0; i < 20; i++) {
        await new Promise((ok) => setTimeout(ok, 3000));
        const p = await fetch(`https://api.clothsyai.fabricvton.com${data.pollUrl}`, {
          headers: { Authorization: `Bearer ${KEY}` },
        });
        const pd = await p.json().catch(() => ({}));
        if (pd.status === 'success' || pd.status === 'failed') return send(res, 200, pd);
      }
      return send(res, 202, data);
    }
    return send(res, r.ok ? 200 : r.status, data);
  } catch (e) {
    return send(res, 502, { error: 'Try-on service error', code: String(e.message || 'START_FAILED') });
  }
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { ok: true, apiKeyConfigured: Boolean(KEY), mode: KEY ? 'live' : 'demo' });
  }
  if (req.method === 'POST' && req.url === '/api/tryon') return handleTryOn(req, res);
  return send(res, 404, { error: 'Not found', code: 'NOT_FOUND' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`CobaDulu http://localhost:${PORT} mode=${KEY ? 'live' : 'demo'}`));
}
module.exports = { parseDataUrl, server };
