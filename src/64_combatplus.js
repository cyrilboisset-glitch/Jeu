/* ============================================================ Combat : armes ajoutées, pouvoirs, nouveaux ennemis, avaries, ailiers */

/* ---------- Rayon continu ---------- */
const rayCore = makeBeam('#ff6a2a', .5), rayHalo = makeBeam('#ffc040', .2);
const ray = { t: 0, from: new V3(), to: new V3() };
SPECIAL_WEAPONS.rayon = (w, aimFrom) => {
  aimFrom(0); aimFrom(1);
  const origin = ray.from.copy(player.pos).addScaledVector(forwardOf(player.q, fwdV), 3);
  const dir = shotDir.subVectors(aimPt, origin).normalize();
  const REACH = 430;
  let hit = null, at = REACH, kind = '';
  const test = (t, r, k) => {
    apRel.subVectors(t.p, origin);
    const along = apRel.dot(dir);
    if (along < 0 || along - r > at) return;
    if (apRel.lengthSq() - along * along > r * r) return;
    hit = t; at = Math.max(0, along - r * .6); kind = k;
  };
  for (const e of enemies) if (e.alive) test(e, e.r + 1.5, 'enemy');
  if (boss.active) for (const p of boss.parts) if (p.alive) test(p, p.core && boss.shielded ? 2.15 * boss.K : p.r, 'boss');
  if (env === 'space') {
    for (const m of mines) if (m.alive) test(m, m.r + 1.4, 'mine');
    for (const r of rocks) if (Math.abs(r.p.x - origin.x) < 460 && Math.abs(r.p.z - origin.z) < 460) test(r, r.r * .95, 'rock');
  }
  ray.to.copy(origin).addScaledVector(dir, at);
  ray.t = player.fireT + .06;
  const dmg = ST.dmg * w.dmg * (ST.fourGuns ? 1.35 : 1);
  if (!hit) return;
  sparkAt(ray.to, 1, .7, .2, 2, 20);
  if (kind === 'enemy') hurtEnemy(hit, dmg, ray.to);
  else if (kind === 'boss') hurtBoss(hit, dmg, ray.to);
  else if (kind === 'mine') { if ((hit.hp -= dmg) <= 0) popMine(hit); }
  else { hit.hp -= dmg; rockDamage.set(hit.id, hit.hp); if (hit.hp <= 0) destroyRock(hit); }
  Sound.fx.hit();
};
hook('always', dt => {
  const on = ray.t > 0 && player.alive && mode === 'flight';
  ray.t -= dt;
  if (!on) { rayCore.visible = rayHalo.visible = false; return; }
  const from = ray.from.copy(player.pos).addScaledVector(forwardOf(player.q, fwdV), 3).add(tmp.set(0, -.5, 0).applyQuaternion(player.q));
  stretchBeam(rayCore, from, ray.to, .22 + rand(0, .08), worldTime);
  stretchBeam(rayHalo, from, ray.to, .7 + rand(0, .2), worldTime * 1.7);
  muzzleFlash(Math.random() < .5 ? 0 : 1, '#ffb040');
});

/* ---------- Mines larguées ---------- */
const mineGeo = new THREE.IcosahedronGeometry(1.3, 0);
const dropMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, .1), wireframe: true });
const dropCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .5, .1) });
const drops = Array.from({ length: 14 }, () => {
  const g = new THREE.Group(), core = new THREE.Mesh(mineGeo, dropCoreMat), cage = new THREE.Mesh(mineGeo, dropMat);
  core.scale.setScalar(.45); g.add(core, cage); g.visible = false; actors.add(g);
  return { g, alive: false, p: g.position, v: new V3(), t: 0 };
});
SPECIAL_WEAPONS.mines = () => {
  const n = ST.fourGuns ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const m = drops.find(x => !x.alive) || drops.reduce((a, b) => a.t > b.t ? a : b);
    m.alive = true; m.t = 0; m.g.visible = true;
    m.p.copy(player.pos).addScaledVector(forwardOf(player.q, fwdV), -6);
    m.v.copy(player.vel).multiplyScalar(.25).add(tmp.set((i - (n - 1) / 2) * 14, rand(-5, 5), 0).applyQuaternion(player.q));
  }
  Sound.fx.clink();
};
function popDrop(m) {
  m.alive = false; m.g.visible = false;
  explode(m.p, 1.5, false); Sound.fx.boom(1.3);
  const dmg = ST.dmg * WEAPONS.find(w => w.id === 'mines').dmg;
  for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; if (e && e.p.distanceTo(m.p) < e.r + 30) hurtEnemy(e, dmg, m.p); }
  if (boss.active) for (const p of boss.parts) if (p.alive && p.p.distanceTo(m.p) < p.r + 14) { hurtBoss(p, dmg, m.p); break; }
}
hook('flight', dt => {
  if (G.weapon === 'mines' && settings.autofire && player.fireT <= 0 && player.cruise === 'off' && player.alive && enemies.some(e => e.p.distanceTo(player.pos) < 190)) shootWeapon();
  for (const m of drops) {
    if (!m.alive) continue;
    m.t += dt;
    let near = null, nd = 90;
    for (const e of enemies) { const d = e.p.distanceTo(m.p) - e.r; if (d < nd) { nd = d; near = e; } }
    if (near && m.t > .5) m.v.addScaledVector(tmp.subVectors(near.p, m.p).normalize(), 90 * dt);
    m.v.multiplyScalar(Math.exp(-.8 * dt));
    m.p.addScaledVector(m.v, dt);
    m.g.rotation.x += dt * 1.6; m.g.rotation.y += dt * 2.1;
    if ((m.t > .5 && near && nd < 9) || (boss.active && boss.parts.some(p => p.alive && p.p.distanceTo(m.p) < p.r + 4)) || m.t > 14) popDrop(m);
  }
});

/* ---------- Essaim de micro-missiles (des traits qui se dirigent) ---------- */
SPECIAL_WEAPONS.essaim = (w, aimFrom) => {
  const n = ST.fourGuns ? 9 : 6;
  const targets = enemies.filter(e => e.alive && e.p.distanceTo(player.pos) < 560);
  if (boss.active) targets.push(...boss.parts.filter(p => p.alive && !(p.core && boss.shielded)));
  if (lockTarget) targets.unshift(lockTarget);
  for (let i = 0; i < n; i++) {
    aimFrom(i % 2).add(coneV.randomDirection().multiplyScalar(.55)).normalize();
    spawnLaser(gunPt, shotDir, player.vel, 2, ST.dmg * w.dmg * (6 / n), { speed: w.speed, life: 2.4, w: 1.5, len: .3, seek: targets.length ? targets[i % targets.length] : null });
  }
  Sound.fx.missile();
};

/* ---------- Pouvoirs ---------- */
const ABILITIES = {
  iem:     { name: 'IEM', long: 'Impulsion électromagnétique', desc: 'Sonne les vaisseaux proches et efface leurs tirs.', cd: 22, level: 1, color: '#7ad8ff', key: 'G' },
  ralenti: { name: 'Ralenti', long: 'Ralenti', desc: 'Le temps ralentit pour vos adversaires pendant cinq secondes.', cd: 30, level: 3, color: '#b88cff', key: 'H' },
  miroir:  { name: 'Miroir', long: 'Bouclier miroir', desc: 'Renvoie les tirs vers leurs auteurs pendant quatre secondes.', cd: 26, level: 5, color: '#ff5ad8', key: 'J' }
};
const abil = { cd: { iem: 0, ralenti: 0, miroir: 0 }, slow: 0, mirror: 0, wave: 0 };
hook('newGame', g => { g.ability = 'iem'; });
const unlocked = id => !!G.arena || G.level >= ABILITIES[id].level;
const emp = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color('#58c8ff') } }, vertexShader: fxVert,
  fragmentShader: /* glsl */`uniform float uK; uniform vec3 uC; varying vec3 vP, vN, vV; ${NOISE}
    void main(){                                          // front d'onde : bord brillant, filaments électriques qui courent sur la sphère
      vec3 d = normalize(vP); float f = 1. - abs(dot(normalize(vN), normalize(vV)));
      float n = noise(d*7. + uK*5.), arcs = pow(1. - abs(noise(d*5. + n*.7 - uK*3.)*2. - 1.), 22.) * smoothstep(.35, .7, noise(d*2.3 + 9.));
      float k = (1. - uK); gl_FragColor = vec4((uC*(pow(f, 5.)*1.5 + pow(f, 2.)*.10*n + arcs*1.1) + arcs*arcs*.9 + pow(f, 14.)*.8)*k*k*1.25, 1.); }` }));
const mirrorBubble = new THREE.Mesh(new THREE.SphereGeometry(6.5, 32, 20), shieldMaterial('#ff3dc0'));
emp.visible = mirrorBubble.visible = false;
actors.add(emp, mirrorBubble);
function useAbility(id = G.ability) {
  if (mode !== 'flight' || !player.alive || player.cruise !== 'off') return false;
  const a = ABILITIES[id];
  if (!a) return false;
  if (!unlocked(id)) { toast(`${a.long} : niveau ${a.level} requis`); Sound.fx.deny(); return false; }
  if (abil.cd[id] > 0) { toast(`${a.long} : encore ${Math.ceil(abil.cd[id])} s`); return false; }
  abil.cd[id] = a.cd * (hasCrew('tech') ? .75 : 1);
  if (id === 'iem') {
    comic('zap', player.pos);
    abil.wave = .001; emp.position.copy(player.pos); emp.material.uniforms.uC.value.set('#58c8ff');
    fx.flash = .7; fx.flashColor.set(.5, .85, 1); fx.trauma = Math.min(1, fx.trauma + .35); fx.aberr = 1;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e && e.p.distanceTo(player.pos) < 260) { e.stun = e.type === 'carrier' ? 2 : 4; hurtEnemy(e, 20, e.p); }
    }
    for (const b of bolts) if (b.alive && b.p.distanceTo(player.pos) < 300) { b.alive = false; sparkAt(b.p, .3, .8, 1, 2, 10); }
    for (const m of mines) if (m.alive && m.p.distanceTo(player.pos) < 200) popMine(m);
    if (boss.active) { for (const p of boss.parts) p.fireT = (p.fireT || 0) + 3.5; boss.attackT += 3.5; stopBeam(); }
    Sound.fx.boom(1.4); Sound.fx.drop();
  } else if (id === 'ralenti') { abil.slow = 5; fx.aberr = .8; Sound.fx.drop(); }
  else { abil.mirror = 4.2; Sound.fx.shield(); }
  note('ability', id);
  return true;
}
boltFilter = b => {
  if (abil.mirror <= 0 || !player.alive || b.p.distanceTo(player.pos) > 9) return false;
  const t = nearestHostile(900);
  shotDir.copy(b.v).negate();
  if (t) shotDir.copy(t.p).sub(b.p);
  spawnLaser(b.p, shotDir.normalize(), tmp.set(0, 0, 0), 3, Math.max(b.dmg * 4, ST.dmg * 3), { speed: 620, w: 1.8, seek: t });
  sparkAt(b.p, 1, .4, .9, 4, 18);
  return true;
};
hook('always', dt => {
  for (const k in abil.cd) abil.cd[k] = Math.max(0, abil.cd[k] - dt);
  abil.slow = Math.max(0, abil.slow - dt); abil.mirror = Math.max(0, abil.mirror - dt);
  hostileK = abil.slow > 0 ? .3 : 1;
  if (abil.slow > 0) fx.aberr = Math.max(fx.aberr, .25);
  mirrorBubble.visible = abil.mirror > 0 && player.alive;
  if (mirrorBubble.visible) { mirrorBubble.position.copy(player.pos); mirrorBubble.material.uniforms.uT.value = worldTime; mirrorBubble.material.uniforms.uI.value = .3 * clamp(abil.mirror, 0, 1); }
  emp.visible = abil.wave > 0;
  if (emp.visible) {
    abil.wave += dt * 1.7;
    emp.scale.setScalar(8 + Math.min(1, abil.wave) * 250);
    emp.material.uniforms.uK.value = Math.min(1, abil.wave);
    if (abil.wave >= 1) abil.wave = 0;
  }
});
hook('reset', () => {
  Object.assign(abil.cd, { iem: 0, ralenti: 0, miroir: 0 }); abil.slow = abil.mirror = abil.wave = 0; hostileK = 1;
  for (const m of drops) { m.alive = false; m.g.visible = false; }
  ray.t = 0; rayCore.visible = rayHalo.visible = emp.visible = mirrorBubble.visible = false;
});

/* ---------- Nouveaux ennemis ---------- */
Object.assign(ENEMY, {
  sniper:   { name: 'Tireur embusqué', hp: 90, speed: 84, turn: 1.6, rate: 5.2, burst: 1, spread: 0, dmg: 30, r: 4, scale: 2.2, bounty: 220, custom: true },
  carrier:  { name: 'Porte-chasseurs', hp: 950, speed: 28, turn: .5, rate: 3.6, burst: 1, spread: 5, dmg: 10, r: 15, scale: 4.6, bounty: 900 },
  shielder: { name: 'Porte-bouclier', hp: 190, speed: 56, turn: 1.4, rate: 3.0, burst: 1, spread: 0, dmg: 7, r: 5.5, scale: 2.6, bounty: 260 }
});
ENEMY_MODELS.sniper = () => {
  const h = [], n = [];
  const sec = [{ z: -1.3, w: .1, h: .1, y: 0 }, { z: -.5, w: .34, h: .3, y: 0 }, { z: .4, w: .22, h: .2, y: 0 }, { z: 1.0, w: .1, h: .1, y: 0 }];
  h.push(paint(loft(sec), C.H1));
  enemyDetail(h, n, { sec, seed: 401, count: 40, size: .9, wings: [[[[.25, -.9], [1.5, -1.25], [1.55, -.55], [.3, -.1]], .06, 14]],
    nozzles: [[-.18, 0, -1.3, .12], [.18, 0, -1.3, .12]], cannons: [] });
  h.push(paint(bar([0, -.12, .5], [0, -.12, 2.7], .09), C.H3), paint(box(.16, .16, .5, 0, -.12, 2.55), C.H2));
  for (const z of [1.3, 1.8, 2.3]) n.push(paint(hoop(.17, .025, 0, -.12, z, 16), C.RD));
  n.push(paint(ball(.13, 0, -.12, 2.83), C.RD), paint(ball(.15, 0, .26, .1), C.OR));
  for (const s of [-1, 1]) { h.push(paint(box(.05, .7, .45, s * .2, .4, -.9, -s * .35), C.HR)); n.push(paint(bar([s * .3, .02, -.15], [s * 1.5, .02, -.55], .025), C.RD)); }
  return model(h, n);
};
ENEMY_MODELS.carrier = () => {
  const h = [], n = [];
  const sec = [{ z: -1.5, w: .7, h: .28, y: 0 }, { z: -.8, w: 1.15, h: .42, y: 0 }, { z: .6, w: 1.05, h: .38, y: 0 }, { z: 1.4, w: .75, h: .22, y: 0 }];
  h.push(paint(loft(sec), C.H1));
  enemyDetail(h, n, { sec, seed: 501, count: 110, size: 1.2, wings: [],
    nozzles: [[-.65, 0, -1.5, .2], [-.22, 0, -1.5, .2], [.22, 0, -1.5, .2], [.65, 0, -1.5, .2]], cannons: [[-.95, -.18, 1.1, .7, .04], [.95, -.18, 1.1, .7, .04]] });
  h.push(paint(box(.34, .34, .8, .7, .52, -.45), C.H2), paint(box(.24, .14, .4, .7, .76, -.35), C.HR));
  h.push(paint(box(1.0, .07, 2.1, -.22, .4, 0), C.H3));
  for (let i = 0; i < 6; i++) n.push(paint(box(.04, .02, .2, -.22, .45, -.8 + i * .33), C.CY));
  for (const s of [-1, 1]) {
    h.push(paint(box(.3, .3, 1.5, s * 1.3, -.06, -.1), C.HR));
    for (let i = 0; i < 3; i++) n.push(paint(box(.03, .14, .26, s * 1.47, -.06, -.6 + i * .48), C.OR));
    n.push(paint(bar([s * .73, .24, 1.35], [s * 1.05, .34, .6], .025), C.MG));
  }
  n.push(paint(ball(.07, .7, .9, -.3), C.RD));
  return model(h, n);
};
ENEMY_MODELS.shielder = () => {
  const h = [], n = [];
  const sec = [{ z: -.8, w: .2, h: .16, y: 0 }, { z: 0, w: .5, h: .36, y: 0 }, { z: .8, w: .18, h: .14, y: 0 }];
  h.push(paint(loft(sec), C.H2));
  enemyDetail(h, n, { sec, seed: 601, count: 36, size: .9, wings: [], nozzles: [[-.2, 0, -.8, .12], [.2, 0, -.8, .12]], cannons: [] });
  h.push(paint(new THREE.TorusGeometry(1.15, .12, 8, 40), C.H1), paint(new THREE.TorusGeometry(1.15, .05, 6, 40).translate(0, 0, -.22), C.HR));
  n.push(paint(hoop(1.32, .03, 0, 0, .02, 48), C.CY), paint(hoop(.62, .03, 0, 0, .1, 32), C.CY), paint(ball(.2, 0, .3, .2), C.CY));
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + Math.PI / 4, x = Math.cos(a), y = Math.sin(a);
    h.push(paint(bar([x * .35, y * .25, 0], [x * 1.1, y * 1.1, 0], .06), C.H3), paint(box(.24, .24, .4, x * 1.15, y * 1.15, 0, a), C.H2));
    n.push(paint(ball(.09, x * 1.15, y * 1.15, .24), C.CY));
  }
  return model(h, n);
};
/* tireur embusqué : reste loin, vise (trait rouge), puis tire un coup très rapide qu'il faut esquiver */
ENEMY_AI.sniper = (e, dt, dist, tp, tv) => {
  if (dist < 590 && e.state === 'attack') { e.state = 'break'; e.timer = 2.2; e.away.subVectors(e.p, tp).normalize(); }
  if (e.state === 'attack' && dist < 760) e.v.multiplyScalar(Math.exp(-2 * dt));          // à bonne distance, il se pose pour viser
  if (e.charge > 0) {
    e.charge -= dt;
    e.v.multiplyScalar(Math.exp(-4 * dt));
    if (e.charge > .38) e.aim.lerp(tp, Math.min(1, dt * 5));
    if (e.charge <= 0) {
      const from = tmp3.copy(e.p).addScaledVector(e.dir, e.r * 1.2);
      spawnBolt(from, tmp.copy(e.aim).sub(from).normalize().multiplyScalar(820), 2, 1.6, e.t.dmg * aggression() * e.dmgK, 2);
      Sound.fx.enemyShot(); e.fireT = e.t.rate * rand(.9, 1.3);
    }
  } else if (e.fireT <= 0 && player.alive && dist < 900) { e.charge = 1.35; (e.aim ||= new V3()).copy(tp); }
};
/* porte-chasseurs : lance des drones tant qu'il est debout */
ENEMY_AI.carrier = (e, dt) => {
  if ((e.spawnT = (e.spawnT ?? 3) - dt) > 0) return;
  e.spawnT = 7;
  if (enemies.filter(o => o.owner === e).length >= 4 || enemies.length > 16) return;
  const d = spawnEnemy('drone', tmp3.copy(e.p).add(tmp.set(rand(-6, 6), -10, rand(-6, 6))).clone(), e.faction, { noBounty: true, owner: e, dmgK: e.dmgK });
  d.hp = d.max = d.max * .7;
  sparkAt(d.p, 1, .6, .2, 10, 24);
};
/* trait de visée des tireurs et bulles des porte-boucliers */
const aimBeams = [0, 1, 2, 3].map(() => makeBeam('#ff1030', .2));
const wardBubbles = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), shieldMaterial('#2fc8ff')); m.visible = false; actors.add(m); return m; });
const WARD = 85;
hook('flight', () => {
  let b = 0, w = 0;
  for (const e of enemies) e.guarded = 0;
  for (const e of enemies) {
    if (e.type === 'shielder' && !(e.stun > 0)) {
      for (const o of enemies) if (o !== e && o.type !== 'shielder' && o.p.distanceTo(e.p) < WARD) o.guarded = 1;
      const m = wardBubbles[w++];
      if (m) { m.visible = true; m.position.copy(e.p); m.scale.setScalar(WARD); m.material.uniforms.uT.value = worldTime; m.material.uniforms.uI.value = .1; }
    }
    if (e.charge > 0 && aimBeams[b]) stretchBeam(aimBeams[b++], e.p, e.aim, .25 + (e.charge < .4 ? .35 : 0), worldTime);
  }
  for (; b < aimBeams.length; b++) aimBeams[b].visible = false;
  for (; w < wardBubbles.length; w++) wardBubbles[w].visible = false;
});
const hideAim = () => { for (const m of aimBeams) m.visible = false; for (const m of wardBubbles) m.visible = false; };
hook('reset', hideAim);
hook('always', () => { if (!enemies.length) hideAim(); });

/* ---------- Avaries ---------- */
const BREAKS = {
  reactor: { name: 'RÉACTEUR TOUCHÉ', time: 18 },
  weapon:  { name: 'ARMES TOUCHÉES', time: 18 },
  radar:   { name: 'CAPTEURS TOUCHÉS', time: 22 },
  shield:  { name: 'GÉNÉRATEUR DE BOUCLIER TOUCHÉ', time: 16 }
};
const broken = { reactor: 0, weapon: 0, radar: 0, shield: 0 };
let breakGrace = 0, radarJam = false;
function breakSystem(id) {
  if (broken[id] > 0) return;
  broken[id] = BREAKS[id].time * (hasCrew('engineer') ? .45 : 1);
  banner(BREAKS[id].name, hasCrew('engineer') ? 'L’ingénieur est déjà dessus' : 'Réparation automatique en cours', '#ff3a5e', 1500);
  Sound.fx.alarm();
}
hook('damage', (dmg, rest) => {
  if (rest < 5 || breakGrace > 0 || !player.alive || player.hull <= 0) return;
  if (Math.random() < .09 + rest / 200) {
    const ids = Object.keys(BREAKS).filter(k => broken[k] <= 0);
    if (ids.length) { breakSystem(ids[Math.floor(Math.random() * ids.length)]); breakGrace = 25; }
  }
});
function repairAll() { for (const k in broken) broken[k] = 0; applyImpair(); }
function applyImpair() {
  impair.speed = broken.reactor > 0 ? .62 : 1;
  impair.fire = broken.weapon > 0 ? 1.9 : 1;
  impair.regen = broken.shield > 0 ? 0 : 1;
  impair.radar = broken.radar > 0 || (radarJam && !hasCrew('tech'));
}
hook('always', dt => {
  if (mode === 'station') { if (Object.values(broken).some(v => v > 0)) repairAll(); return; }
  if (mode === 'flight') { breakGrace -= dt; for (const k in broken) broken[k] = Math.max(0, broken[k] - dt); }
  applyImpair();
  const box = $('damagebox');
  const html = mode === 'flight' ? Object.keys(broken).filter(k => broken[k] > 0).map(k => `<span>${BREAKS[k].name} ${Math.ceil(broken[k])} s</span>`).join('') : '';
  if (box.innerHTML !== html) box.innerHTML = html;
});
hook('reset', () => { breakGrace = 0; radarJam = false; repairAll(); });
