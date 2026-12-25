/* ============================================================ À pied, en mieux : visée à l'épaule, réacteurs dorsaux, esquive, grenades, araignées et gardiens */
Object.assign(foot, { jet: 100, dash: 0, dashCd: 0, dashX: 0, dashZ: 0, aimT: 0, sh: 0, nades: 3, nadeT: 0, air: 0, thrust: 0, used: false });
const threatNear = r => foot.place?.sentries.some(s => s.alive && (s.awake || r > 40) && s.p.distanceToSquared(foot.p) < r * r);

/* sol, ou toit d'un volume sur lequel on peut se poser */
function footGround(x, z, y) {
  let g = foot.place.ground(x, z);
  for (const w of foot.place.walls) if (w.h !== undefined && w.h > g && y > w.h - .75 && x > w.x0 - .3 && x < w.x1 + .3 && z > w.z0 - .3 && z < w.z1 + .3) g = w.h;
  return g;
}
function footDash() {
  if (mode !== 'foot' || foot.rover || foot.dashCd > 0) return;
  const inp = footInput(), fx1 = -Math.sin(foot.yaw), fz1 = -Math.cos(foot.yaw);
  let dx = fx1 * inp.mz - fz1 * inp.mx, dz = fz1 * inp.mz + fx1 * inp.mx, l = Math.hypot(dx, dz);
  if (l < .1) { dx = fx1; dz = fz1; l = 1; }
  foot.dash = .24; foot.dashCd = 1.1; foot.dashX = dx / l; foot.dashZ = dz / l;
  Sound.fx.dodge(); vibrate(15);
  for (let i = 0; i < 14; i++) exhaust.spawn(foot.p.x, foot.p.y + 1, foot.p.z, -foot.dashX * rand(4, 12) + rand(-1, 1), rand(-1, 1), -foot.dashZ * rand(4, 12) + rand(-1, 1), rand(.15, .4), rand(.12, .3), .15, .6, 1, 1);
}
/* déplacements supplémentaires ; rend vrai pendant l'esquive */
function footExtras(dt) {
  foot.dashCd -= dt; foot.aimT -= dt; footTrack(dt);
  if (foot.nades < 3 && (foot.nadeT -= dt) <= 0) { foot.nades++; foot.nadeT = 7; }
  if (foot.dash <= 0) return false;
  foot.dash -= dt;
  moveWithWalls(foot.p, foot.dashX * 21 * dt, foot.dashZ * 21 * dt, .5);
  return true;
}
/* réacteurs dorsaux : garder Saut enfoncé en l'air */
function footJet(dt, jump, onGround) {
  foot.thrust = damp(foot.thrust, 0, 8, dt);
  if (onGround) { foot.air = 0; foot.jet = Math.min(100, foot.jet + 55 * dt); return; }
  foot.air += dt;
  if (!jump || foot.air < .16 || foot.jet <= 0) return;
  foot.jet = Math.max(0, foot.jet - 34 * dt); foot.thrust = 1; foot.used = true;
  foot.vy = Math.min(foot.vy + (foot.place.gravity + 15) * dt, 7.2);
  for (const s of [-.17, .17]) {
    const c = Math.cos(foot.face), si = Math.sin(foot.face), x = foot.p.x + s * c + .22 * si, z = foot.p.z - s * si + .22 * c;
    if (Math.random() < dt * 70) exhaust.spawn(x, foot.p.y + 1.0, z, rand(-.6, .6), rand(-9, -6), rand(-.6, .6), rand(.16, .34), rand(.10, .2), .25, .75, 1, 1);
    if (Math.random() < dt * 16) sparks.spawn(x, foot.p.y + .9, z, rand(-1.5, 1.5), rand(-9, -5), rand(-1.5, 1.5), rand(.2, .5), .03, 1, .8, .5, .5);
  }
  if (Math.random() < dt * 9) Sound.fx.jet();
}
/* écart entre le viseur et la direction tmp (unitaire) ; avec l'aide, la hauteur compte moins : une cible qui flotte juste au-dessus reste prenable */
function footOff() {
  let y = Math.atan2(-tmp.x, -tmp.z) - Math.atan2(-footAimDir.x, -footAimDir.z); y = Math.atan2(Math.sin(y), Math.cos(y));
  return Math.hypot(y * Math.hypot(tmp.x, tmp.z), (Math.asin(clamp(tmp.y, -1, 1)) - Math.asin(clamp(footAimDir.y, -1, 1))) * (settings.aim ? .4 : 1));
}
/* pendant le tir, la vue accompagne la cible la plus proche du viseur : au doigt, on ne peut pas suivre et tirer à la fois */
function footTrack(dt) {
  if (!settings.aim || foot.aimT < 1.25 || foot.rover) return;
  camera.getWorldDirection(footAimDir);
  let best = null, bs = settings.aim > 1 ? 1 : .7;
  for (const s of foot.place.sentries) {
    if (!s.alive || !(s.awake || s.p.distanceToSquared(foot.p) < 400)) continue;
    tmp.subVectors(s.p, camera.position); const d = tmp.length(); if (d > 34) continue;
    tmp.divideScalar(d); const a = footOff() + d * .006; if (a < bs && clearLine(foot.p, s.p, foot.place.walls)) { bs = a; best = s; }
  }
  if (!best) return;
  tmp.subVectors(best.p, camera.position).normalize();
  let turn = Math.atan2(-tmp.x, -tmp.z) - Math.atan2(-footAimDir.x, -footAimDir.z); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const k = 1 - Math.exp(-(settings.aim > 1 ? 5.5 : 3) * (isTouch ? 1.4 : 1) * dt);
  foot.yaw += turn * k; const lift = (Math.asin(clamp(footAimDir.y, -1, 1)) - Math.asin(clamp(tmp.y, -1, 1))) * k;
  if (lift > 0 ? foot.pitch < .45 : foot.pitch > -.22) foot.pitch += lift;                      // sans plaquer la caméra au sol quand la cible est au-dessus
}
/* point visé au centre de l'écran, aimanté par les cibles proches de l'axe */
const footAimDir = new V3();
function footAim(from, out) {
  camera.getWorldDirection(footAimDir);
  let best = null, bs = settings.aim > 1 ? .22 : settings.aim ? .13 : .05;
  for (const s of foot.place.sentries) {
    if (!s.alive) continue;
    tmp.subVectors(s.p, camera.position); const d = tmp.length(); if (d > 60) continue;
    tmp.divideScalar(d); const a = footOff() - Math.atan((s.rad || .8) / d); if (a < bs && clearLine(foot.p, s.p, foot.place.walls)) { bs = a; best = s; }
  }
  foot.target = best;
  if (best) return out.subVectors(best.p, from).normalize();
  tmp.copy(camera.position).addScaledVector(footAimDir, 55);
  for (let i = 1; i < 40; i++) { const t = i * 1.4; tmp2.copy(camera.position).addScaledVector(footAimDir, t); if (t > 6 && tmp2.y < foot.place.ground(tmp2.x, tmp2.z)) { tmp.copy(tmp2); break; } }
  return out.subVectors(tmp, from).normalize();
}

/* ---------- Grenades ---------- */
const nades = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.4, 1.6, 2.4) })); m.visible = false; return { m, v: new V3(), t: 0 }; });
function footNade() {
  if (mode !== 'foot' || foot.rover || !foot.place.armed) return;
  if (foot.nades <= 0) { toast('Grenades : rechargement en cours'); Sound.fx.deny(); return; }
  const g = nades.find(n => n.t <= 0); if (!g) return;
  if (foot.nades === 3) foot.nadeT = 7;
  foot.nades--; foot.aimT = 1.4;
  g.t = 1.5; camera.getWorldDirection(g.v); g.v.y = Math.max(g.v.y, -.1) + .32; g.v.normalize().multiplyScalar(17);
  g.m.position.copy(foot.p).add(tmp.set(0, 1.6, 0)); g.m.visible = true; foot.place.scene.add(g.m); Sound.fx.missile();
}
function updateNades(dt) {
  for (const g of nades) {
    if (g.t <= 0) continue;
    g.t -= dt; const p = g.m.position; g.v.y -= 15 * dt;
    if (blocked(p.x + g.v.x * dt * 1.5, p.z, .15)) g.v.x *= -.5; if (blocked(p.x, p.z + g.v.z * dt * 1.5, .15)) g.v.z *= -.5;
    p.addScaledVector(g.v, dt);
    const y = foot.place.ground(p.x, p.z) + .16; if (p.y < y) { p.y = y; g.v.y = Math.abs(g.v.y) * .42; g.v.x *= .7; g.v.z *= .7; }
    if (Math.random() < dt * 40) sparks.spawn(p.x, p.y, p.z, rand(-1, 1), rand(0, 2), rand(-1, 1), .3, .05, .4, 1.2, 2, 1);
    const near = foot.place.sentries.some(s => s.alive && s.p.distanceTo(p) < 1.5);
    if (g.t > 0 && !near) continue;
    g.t = 0; g.m.visible = false; explode(p, .4, false); Sound.fx.boom(1); fx.trauma = Math.min(1, fx.trauma + .25);
    for (const s of [...foot.place.sentries]) if (s.alive && s.p.distanceTo(p) < 7) { s.stun = 1.6; s.hurt(5); }
    if (foot.p.distanceTo(p) < 3.2 && foot.dash <= 0) hurtHero(12);
  }
}

/* ---------- Araignée mécanique : trois pattes à la fois, puis elle bondit ---------- */
const crawlGeo = {};
function crawlerModel() {
  if (crawlGeo.body) return crawlGeo;
  const D = [.10, .105, .12], M = [.24, .25, .28], R = [.45, .06, .03], h = [], n = [];
  h.push(paint(loft([{ z: -.62, w: .16, h: .10, y: .52 }, { z: -.3, w: .40, h: .22, y: .56 }, { z: .15, w: .36, h: .20, y: .54 }, { z: .55, w: .18, h: .10, y: .48 }], 5), M));
  h.push(paint(loft([{ z: -.5, w: .10, h: .05, y: .74 }, { z: -.2, w: .28, h: .09, y: .78 }, { z: .2, w: .24, h: .07, y: .72 }, { z: .42, w: .08, h: .03, y: .64 }], 4), R));
  for (const s of [-1, 1]) { h.push(paint(bar([s * .12, .46, .5], [s * .16, .28, .78], .035), D), paint(bar([s * .16, .28, .78], [s * .05, .22, .86], .022), D)); n.push(paint(ball(.045, s * .12, .54, .52, 8, 6), [3.4, .3, .1])); }
  n.push(paint(ball(.065, 0, .56, .56, 10, 8), [3.4, .3, .1]), paint(bar([0, .87, -.42], [0, .835, .30], .018), [2.4, .3, .1]), paint(bar([-.13, .85, -.30], [.13, .85, -.30], .012), [2.0, .25, .08]));
  const legs = set => { const l = []; for (const [i, s, z] of [[0, 1, .34], [1, -1, .34], [1, 1, 0], [0, -1, 0], [0, 1, -.34], [1, -1, -.34]]) if (i === set) { const o = z * 1.6;
    l.push(paint(ball(.09, s * .34, .52, z, 8, 6), D), paint(bar([s * .34, .52, z], [s * .82, .92, z + o * .55], .045), M), paint(ball(.06, s * .82, .92, z + o * .55, 8, 6), R), paint(bar([s * .82, .92, z + o * .55], [s * 1.22, .02, z + o], .03), D)); } return mergeGeometries(l); };
  return Object.assign(crawlGeo, { body: mergeGeometries(h), neon: mergeGeometries(n), a: legs(0), b: legs(1) });
}
function crawler(place, x, z, level = 1, o = {}) {
  const q = crawlerModel(), g = new THREE.Group(), mat = hullMaterial([.12, .02, .01], 1.4, 0), la = new THREE.Mesh(q.a, mat), lb = new THREE.Mesh(q.b, mat);
  g.add(new THREE.Mesh(q.body, mat), new THREE.Mesh(q.neon, enemyNeon), la, lb); castAll(g); g.scale.setScalar(.9);
  place.group.add(g);
  const hp = 2 + level, s = { g, la, lb, mat, kind: 'crawler', p: new V3(x, 0, z), alive: true, hp, max: hp, rad: .8, phase: rand(0, 6), home: new V3(x, 0, z), awake: false, vy: 0, y: 0, jump: 0, bite: 0, stun: 0, t: { scale: 1 }, ...o };
  s.hurt = (d = 1) => { if (!s.alive) return; s.awake = true; s.hp -= d; hitFeedback(s, d * 10, s.hp <= 0); sparkAt(s.p, 1, .6, .2, 6, 8); mat.emissive.setRGB(.5, .12, .05);
    if (s.hp > 0) return Sound.fx.hit(); s.alive = false; g.visible = false; explode(s.p, .26, false); Sound.fx.boom(.5); shatterSmall(q.body, s, .9); s.onDown?.(); };
  place.sentries.push(s); return s;
}
const shatterSmall = (geo, s, k) => shatter(geo, s.g.position, s.g.quaternion, k, tmp3.set(0, 3, 0), 5, 4, 1.6);
function updateCrawler(s, dt) {
  const place = foot.place, dx = foot.p.x - s.p.x, dz = foot.p.z - s.p.z, d = Math.hypot(dx, dz) || 1;
  s.mat.emissive.multiplyScalar(Math.exp(-9 * dt)); s.bite -= dt; s.stun -= dt;
  if (!s.awake) { if (d < 22 && !foot.rover && clearLine(s.p, foot.p, place.walls)) { s.awake = true; Sound.fx.alarm(); } }
  let vx = 0, vz = 0;
  if (s.awake && s.stun <= 0 && d < 70) {
    const weave = Math.sin(worldTime * 3 + s.phase) * (d > 6 ? .55 : .1), k = s.jump > 0 ? 12 : 7.4;
    vx = (dx / d - dz / d * weave) * k; vz = (dz / d + dx / d * weave) * k;
    if (s.jump <= 0 && d < 5.5 && s.bite <= 0) { s.jump = .55; s.vy = 5.4; Sound.fx.lockBeep(.4); }
    if (d < 1.5 && s.bite <= 0 && Math.abs(s.p.y - foot.p.y - .6) < 1.6) { s.bite = 1.3; hurtHero(11); vx = -vx; vz = -vz; }
    if (d < 1.7 && s.jump <= 0) { vx = -dx / d * 3 - dz / d * 3; vz = -dz / d * 3 + dx / d * 3; }      // à portée : elle tourne autour de sa proie
    for (const o of place.sentries) if (o !== s && o.alive && o.kind === 'crawler') { const ax = s.p.x - o.p.x, az = s.p.z - o.p.z, q = ax * ax + az * az; if (q < 2.6 && q > .001) { vx += ax / q * 5; vz += az / q * 5; } }
  }
  s.jump -= dt; const nx = s.p.x + vx * dt, nz = s.p.z + vz * dt;
  const free = (x, z) => !place.walls.some(w => x > w.x0 - .5 && x < w.x1 + .5 && z > w.z0 - .5 && z < w.z1 + .5 && (w.h ?? 99) > s.y + .8) && (place.passable?.(x, z) ?? true);
  if (free(nx, s.p.z)) s.p.x = nx; if (free(s.p.x, nz)) s.p.z = nz;
  s.vy -= 16 * dt; s.y += s.vy * dt; const gy = place.ground(s.p.x, s.p.z); if (s.y < gy) { s.y = gy; s.vy = 0; }
  s.p.y = s.y + .6; s.g.position.set(s.p.x, s.y, s.p.z);
  const mv = Math.hypot(vx, vz); if (mv > .5) s.g.rotation.y = dampAngle(s.g.rotation.y, Math.atan2(vx, vz), 10, dt);
  s.gait = (s.gait || 0) + dt * (mv > .5 ? 17 : .8);
  const c = Math.cos(s.gait), a = mv > .5 ? .26 : .02; s.la.rotation.y = c * a; s.lb.rotation.y = -c * a; s.la.position.y = Math.max(0, Math.sin(s.gait)) * a * .55; s.lb.position.y = Math.max(0, -Math.sin(s.gait)) * a * .55;
}
/* gardien : sentinelle lourde, tire par rafales de trois */
function guardian(place, x, z, level = 1, o = {}) {
  const s = sentry(place, x, z, level); s.g.scale.setScalar(1.75); s.rad = 1.5; s.hp = s.max = 9 + level * 3; s.heavy = true; s.kind = 'gardien'; Object.assign(s, o);
  return s;
}
/* cache gardée : tant qu'il reste un garde, elle est verrouillée */
function guardSite(place, p, level) {
  const list = [], spot = i => { const a = i * 2.4 + p.x, r = 5 + (i % 3) * 2.6; return [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r]; };
  const n = 3 + Math.min(3, level);
  for (let i = 0; i < n; i++) list.push(i % 2 ? sentry(place, ...spot(i), level) : crawler(place, ...spot(i), level));
  if (level > 1) list.push(guardian(place, ...spot(n), level));
  return () => list.some(s => s.alive);
}
function footPlusHud() {                                        // appelé par footHud : l'affichage de vol s'arrête avant d'arriver ici
  const armed = foot.place.armed && !foot.rover;
  gauge('footjetfill', foot.jet / 100); $('footjet').classList.toggle('hidden', foot.rover || foot.jet >= 99.5 && foot.thrust < .05);
  $('footaim').classList.toggle('on', armed && (foot.sh > .4)); $('footaim').classList.toggle('lock', !!foot.target?.alive);
  $('fbnade').classList.toggle('hidden', !armed); $('fbdash').classList.toggle('hidden', !!foot.rover); $('fbdash').classList.toggle('cooling', foot.dashCd > 0);
  setText('fbnade', `Grenade ${foot.nades}`);
}
for (const [id, fn] of [['fbdash', footDash], ['fbnade', footNade]]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); fn(); });
addEventListener('keydown', e => { if (mode !== 'foot' || e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k === 'r') footDash(); else if (k === 'g') footNade(); });
