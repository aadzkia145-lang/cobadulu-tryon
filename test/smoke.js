// Smoke tests: run `node test/smoke.js`
process.env.CLOTHSY_API_KEY = '';
const assert = require('assert');
const { parseDataUrl, server } = require('../server.js');

// 1x1 transparent PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

assert.ok(parseDataUrl(PNG), 'valid PNG accepted');
assert.strictEqual(parseDataUrl('data:text/html;base64,PHNjcmlwdD4='), null, 'non-image rejected');
assert.strictEqual(parseDataUrl(''), null, 'empty rejected');
assert.strictEqual(parseDataUrl(null), null, 'null rejected');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await (await fetch(`${base}/health`)).json();
    assert.strictEqual(health.ok, true);
    assert.strictEqual(health.mode, 'demo', 'no key = demo mode');

    const home = await (await fetch(`${base}/`)).text();
    assert.ok(home.includes('Coba'), 'homepage renders');
    assert.ok(home.includes('Clothsy'), 'homepage credits Clothsy API');
    assert.ok(!home.includes('CLOTHSY_API_KEY='), 'no key material in page');

    const noConsent = await fetch(`${base}/api/tryon`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personDataUrl: PNG, garmentDataUrl: PNG, consent: false }),
    });
    assert.strictEqual(noConsent.status, 403, 'consent enforced');

    const noKey = await fetch(`${base}/api/tryon`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personDataUrl: PNG, garmentDataUrl: PNG, consent: true, title: 'Test' }),
    });
    assert.strictEqual(noKey.status, 503, 'demo mode reports NO_API_KEY');
    assert.strictEqual((await noKey.json()).code, 'NO_API_KEY');

    console.log('smoke: 9/9 PASS');
  } finally {
    server.close();
  }
});
