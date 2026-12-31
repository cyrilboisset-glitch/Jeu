// relevé des scènes : node cap.js scène,scène…   (PORT, DPR, TOON)
process.env.FREEZE = '1'; process.env.BOOT ||= '170000'; process.env.TMO ||= '120000'; const h = require('../harness'), path = require('path'), fs = require('fs'), http = require('http');
const toon = process.env.TOON !== '0', out = path.join(__dirname, toon ? 'raw' : 'raw0'); fs.mkdirSync(out, { recursive: true });
const want = [], on = n => want.includes(n), port = 8800 + (process.pid % 90);
const srv = http.createServer((q, r) => { r.setHeader('access-control-allow-origin', '*'); if (q.method !== 'POST') { r.end(); return; } const f = fs.createWriteStream(path.join(out, path.basename(q.url))); q.pipe(f); f.on('finish', () => r.end('ok')); }).listen(port, '127.0.0.1');
(async () => {
  const browser = await h.launch(); const goto = 'http://localhost:8799/index.html';
  const { page, logs } = await h.open(browser, { viewport: { width: +(process.env.W || 1120), height: +(process.env.H || 630) }, deviceScaleFactor: +(process.env.DPR || 2) }, toon ? '#debug-toon' : '#debug', 'ultra');
  const ev = (f, a) => page.evaluate(f, a); console.log('prêt', process.uptime() | 0); await ev(() => window.__freeze(true)); await page.waitForTimeout(60);
  const shot = async (n, t = 3) => { await ev(t => window.__tick(t), t); await ev(([n, u]) => window.__dump(n, u), [n, `http://127.0.0.1:${port}/`]); if (process.env.PNG) await page.screenshot({ path: path.join(out, n + '.png') }); console.log('ok', n, process.uptime() | 0); };
  await ev(() => { const g = window.__game; g.startNewGame(); g.G.flags.god = true; g.G.credits = 50000; const V = window.V = g.player.pos.constructor; if (g.settings) { g.settings.camera = 'calm'; }
    window.lookAtP = p => { const m = new (g.camera.matrix.constructor)().lookAt(g.player.pos, p, new V(0, 1, 0)); g.player.q.setFromRotationMatrix(m); };
    window.at = (p, off, target, settle = 1.2) => { g.player.pos.copy(p).add(new V(...off)); g.player.vel.set(0, 0, 0); g.player.throttle = 0; window.lookAtP(target || p); g.sim(settle, () => { g.player.vel.set(0, 0, 0); g.player.throttle = 0; }); };
    window.near = (id, k, a = .5, y = .12) => { const p = g.planets.find(p => p.id === id), s = p.pos.clone().negate().setY(0).normalize(), t = new V(-s.z, 0, s.x); const d = s.multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)); d.y = y; window.at(p.pos, d.normalize().multiplyScalar(p.R * k).toArray(), p.pos); };
    window.cam = (pos, look, fov = 45, roll = 0) => { g.camHook = cam => { const c = g.shipRoot.position, q = g.shipRoot.quaternion; cam.position.set(...pos).applyQuaternion(q).add(c); cam.up.set(Math.sin(roll), Math.cos(roll), 0).applyQuaternion(q); cam.lookAt(new V(...look).applyQuaternion(q).add(c)); cam.fov = fov; cam.updateProjectionMatrix(); }; };
    window.clean = () => { while (g.enemies.length) { const e = g.enemies.pop(); e.group.parent?.remove(e.group); } }; });
  const run = async (n, f, a, t) => { if (!on(n)) return; try { const r = await ev(f, a); if (r !== undefined) console.log(n, JSON.stringify(r)); await shot(n, t); } catch (e) { console.log('KO', n, String(e).slice(0, 400)); } };
  console.log('studio ouvert', process.uptime() | 0);
  const ctl = http.createServer(async (q, r) => { const list = decodeURIComponent(q.url.slice(1)).split(','); want.length = 0; want.push(...list); delete require.cache[require.resolve('./scenes')]; const n0 = logs.length;
    try { await require('./scenes')({ ev, run, on, page, shot }); r.end('fait ' + (logs.slice(n0, n0 + 4).join(' | ') || 'sans erreur') + '\n'); } catch (e) { r.end('KO ' + String(e).slice(0, 500) + '\n'); } }).listen(+process.env.CTL, '127.0.0.1');
})().catch(e => { console.error(e); process.exit(1); });
