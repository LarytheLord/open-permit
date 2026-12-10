'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const backendDir = path.resolve(__dirname, '..');

// Runs against the local JSON data, no network, no .env.
function runInServer(snippet) {
  const code = `
    process.env.SUPABASE_URL = '';
    process.env.SUPABASE_KEY = '';
    process.env.ENABLE_PERMIT_SYNC = 'false';
    const s = require('./server');
    const srv = s.app.listen(0);
    const base = 'http://127.0.0.1:' + srv.address().port;
    const get = async (p) => (await fetch(base + p)).json();
    const out = (async () => { ${snippet} })();
    Promise.resolve(out).then((v) => { process.stdout.write('@@' + JSON.stringify(v)); process.exit(0); },
      (e) => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });
  `;
  const res = spawnSync(process.execPath, ['-e', code], { cwd: backendDir, encoding: 'utf8', timeout: 60000 });
  assert.equal(res.status, 0, res.stderr);
  const marker = res.stdout.lastIndexOf('@@');
  assert.ok(marker >= 0, 'no result marker in stdout');
  return JSON.parse(res.stdout.slice(marker + 2));
}

test('cached permit list: filters and paging match filtering the full list, order kept', () => {
  const out = runInServer(`
    const all = await get('/api/permits');
    const again = await get('/api/permits');
    const countries = [...new Set(all.map((p) => p.country))];
    const c = countries[0];
    const byCountry = await get('/api/permits?country=' + encodeURIComponent(c));
    const paged = await get('/api/permits?limit=3&page=2');
    return {
      n: all.length,
      same: JSON.stringify(all) === JSON.stringify(again),
      countryOk: JSON.stringify(byCountry.map((p) => p.id)) === JSON.stringify(all.filter((p) => String(p.country).toLowerCase().includes(c.toLowerCase())).map((p) => p.id)),
      pagedOk: JSON.stringify(paged.map((p) => p.id)) === JSON.stringify(all.slice(3, 6).map((p) => p.id)),
      sorted: all.every((p, i) => i === 0 || (all[i - 1].objection_priority_score || 0) >= (p.objection_priority_score || 0)),
    };
  `);
  assert.ok(out.n > 0);
  assert.equal(out.same, true);
  assert.equal(out.countryOk, true);
  assert.equal(out.pagedOk, true);
  assert.equal(out.sorted, true);
});
