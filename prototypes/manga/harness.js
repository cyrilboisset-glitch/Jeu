const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const lib = path.join(__dirname, 't/node_modules/three/');
exports.devices = devices;
exports.launch = () => chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'] });
exports.open = async (browser, opts, hash = '#debug', quality) => {
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  const logs = []; page.setDefaultTimeout(+(process.env.TMO || 30000));
  page.on('console', m => { const t = m.text(); if (!t.includes('ReadPixels') && !t.includes('AudioContext')) logs.push(m.type()+': '+t.slice(0,900)); });
  page.on('pageerror', e => logs.push('PAGEERROR: '+e.message+'\n'+(e.stack||'').slice(0,600)));
  await page.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ body: fs.readFileSync(lib + r.request().url().split('three@0.188.0/')[1]), contentType: 'text/javascript', headers: {'access-control-allow-origin':'*'} }));
  if (process.env.OLD) await page.route('http://localhost:8798/index.html*', r => r.fulfill({ body: fs.readFileSync(path.join(__dirname, process.env.OLDFILE || 'old.html')), contentType: 'text/html; charset=utf-8' })); else if (process.env.LITE) await page.route('http://localhost:8798/index.html*', r => { let b = fs.readFileSync(process.env.SRC || '/home/user/Jeu/index.html', 'utf8'); for (const q of process.env.LITE.split(',')) b = b.replace(new RegExp('^  ' + q + '\\(.*\\);$', 'm'), ''); for (const [x, y] of JSON.parse(process.env.REPL || '[]')) { if (!b.includes(x)) console.log('ABSENT', x.slice(0, 60)); b = b.split(x).join(y); } r.fulfill({ body: b, contentType: 'text/html; charset=utf-8' }); });
  if (process.env.FREEZE) await page.addInitScript(() => { const real = window.requestAnimationFrame.bind(window), q = []; let on = false; window.requestAnimationFrame = f => on ? q.push(f) : real(f);
    let clock = 0; window.__freeze = v => { on = v; clock = performance.now(); }; window.__tick = async (n = 1) => { for (let i = 0; i < n; i++) { const l = q.splice(0); clock += 17; l.forEach(f => f(clock)); await new Promise(r => real(r)); } }; });
  if (quality) await page.addInitScript(q => localStorage.setItem('nd.quality', q), quality);
  await page.goto((process.env.GAME ? 'file://' + process.env.GAME : (process.env.BASE || 'http://localhost:8798') + '/index.html') + hash);
  await page.waitForFunction(() => window.__started, null, { timeout: +(process.env.BOOT || 60000) }).catch(e => { console.log(logs.join('\n')); throw e; });
  return { ctx, page, logs };
};
/* pilote automatique : vise la cible la plus proche et esquive les tirs */
exports.installBot = page => page.evaluate(() => {
  window.__bot = () => {
    const g = window.__game, P = g.P, bx = g.view.boundX, by = g.view.boundY;
    let best = null, bs = 1e9;
    for (const e of g.enemies) if (e.alive && e.z < -5 && e.z > -125) { const s = -e.z + (e.type.startsWith('rock') ? 40 : 0) + Math.hypot(e.x-P.x, e.y-P.y) * 3; if (s < bs) { bs = s; best = e; } }
    if (g.boss.active && g.boss.phase === 'fight') for (const p of g.boss.parts) if (p.alive && !(p.core && g.boss.turretsAlive > 0)) { const s = Math.hypot(p.x-P.x, p.y-P.y); if (s < bs) { bs = s; best = p; } }
    let tx = best ? best.x : 0, ty = best ? best.y : 0, ax = 0, ay = 0;
    const avoid = (x, y, w, h) => { const dx = P.x - x, dy = P.y - y; if (Math.abs(dx) < w && Math.abs(dy) < h) { ax += (dx >= 0 ? 1 : -1) * 3; ay += (dy >= 0 ? 1 : -1) * 2; } };
    for (const b of g.bullets) if (b.alive && b.z < 0 && b.vz > 0) { const t = -b.z / b.vz; if (t < .45) avoid(b.x + b.vx * t, b.y + b.vy * t, 1.7, 1.2); }
    for (const e of g.enemies) if (e.alive && e.z < 0 && e.z > -14) avoid(e.x, e.y, e.r + 1.2, e.r + .9);
    g.target.set(Math.max(-bx, Math.min(bx, tx + ax)), Math.max(-by, Math.min(by, ty + ay)));
    if (g.game.nova >= 1 && g.enemies.filter(e => e.alive).length + g.bullets.filter(b => b.alive).length > 8) g.fireNova();
  };
});

exports.manual = true;
