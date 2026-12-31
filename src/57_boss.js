/* ============================================================ Boss : on tourne autour, on détruit les organes, puis le cœur */
const BOSSES = {
  leviathan: { name: 'Léviathan', K: 10, turretHp: 1300, coreHp: 4200, turretR: 1.55, coreR: 1.75, hull: [7.6, 1.7, 5.6], mouth: [0, 0, 5], turn: .17, color: 2 },
  oracle:    { name: 'Oracle', K: 9, turretHp: 1500, coreHp: 6000, turretR: 1.35, coreR: 1.9, hull: [2.7, 2.7, 1.2], mouth: [0, 0, 2.6], turn: .55, color: 1 }
};
const bossModels = {};
const boss = { active: false, parts: [], pos: new V3(), q: new Quat(), K: 9, shielded: true, phase: 'fight' };
const beamCore = makeBeam('#ff1e8c', .34), beamHalo = makeBeam('#ff1e8c', .16), beamWarn = makeBeam('#ff1060', .3);
const chargeGlow = new THREE.Mesh(quadGeo, glowMaterial('#ff2f9c', 1.4, 1));
chargeGlow.visible = false; chargeGlow.frustumCulled = false;
actors.add(chargeGlow);
const beamState = { phase: 'off', t: 0, a: new V3(), b: new V3(), tick: 0 };
const mouthPt = new V3(), beamEnd = new V3(), bossA = new V3(), bossB = new V3(), bossDir = new V3(), bossAim = new V3(), invQ = new Quat();

function bossWorld(local, out) { return out.copy(local).multiplyScalar(boss.K).applyQuaternion(boss.q).add(boss.pos); }
function bossLocal(world, out) { return out.copy(world).sub(boss.pos).applyQuaternion(invQ.copy(boss.q).invert()).divideScalar(boss.K); }

function spawnBoss(kind, pos, onDeath) {
  const def = BOSSES[kind];
  const model = bossModels[kind] || (bossModels[kind] = def.model ? def.model() : kind === 'leviathan' ? leviathanModel() : oracleModel());
  model.group.scale.setScalar(def.K);
  model.core.visible = true;
  scene.add(model.group); setTimeout(() => comic('gronde'), 2600);
  Object.assign(boss, { active: true, kind, def, model, K: def.K, shielded: true, phase: 'fight', t: 0, angle: 0, onDeath, name: def.name,
                        attackT: 4, coreT: 5, pattern: 0, spiral: 0, spiralT: 0, spiralA: 0, volleys: 0, volleyT: 0, rage: false, shieldHit: 0, dieT: 0, dieAcc: 0, puppet: false });
  boss.pos.copy(pos);
  lookQuat(player.pos, boss.pos, boss.q);
  const hpK = 1 + (G.ng || 0) * .35;
  boss.regrown = false;
  boss.parts = model.turrets.map((turret, i) => ({ core: false, i, turret, alive: true, p: new V3(), local: new V3(), r: def.turretR * def.K, hp: def.turretHp * hpK, max: def.turretHp * hpK, flash: 0, fireT: 3 + i * .8, burst: 0, burstT: 0 }));
  boss.parts.push({ core: true, alive: true, p: new V3(), local: new V3(0, 0, def.coreZ ?? (kind === 'leviathan' ? 3.2 : .5)), r: def.coreR * def.K, hp: def.coreHp * hpK, max: def.coreHp * hpK, flash: 0 });
  for (const t of model.turrets) t.group.visible = true;
  layoutBoss(0);
  Sound.fx.siren();
  banner(def.name, def.intro || (kind === 'leviathan' ? 'Détruisez les tourelles, puis le réacteur' : 'Détruisez les quatre nœuds'), '#ff2fc4', 3500);
  fx.trauma = 1;
}
const bossCore = () => boss.parts[boss.parts.length - 1];
function removeBoss() {
  if (!boss.active) return;
  boss.active = false; boss.parts = [];
  scene.remove(boss.model.group);
  stopBeam();
}
function layoutBoss(dt) {
  const m = boss.model;
  m.group.position.copy(boss.pos);
  m.group.quaternion.copy(boss.q);
  if (boss.def.layout) boss.def.layout(m, boss.parts, boss.t, boss.rage);
  else if (boss.kind === 'oracle') {
    boss.angle += dt * (boss.rage ? .7 : .4);
    m.ring.scale.set(1.25, 1, 1);
    m.outer.rotation.set(Math.sin(boss.t * .5) * .5, Math.cos(boss.t * .37) * .5, 0);
    m.spin.rotation.z = boss.angle;
    m.core.lookAt(player.pos);
  }
  for (const p of boss.parts) {
    if (!p.core) {
      if (boss.def.layout) { /* placé par le modèle */ }
      else if (boss.kind === 'leviathan') p.local.set((p.i ? 1 : -1) * 4.7, .62, -1.7);
      else { const a = boss.angle + p.i * Math.PI / 2; p.local.set(Math.cos(a) * 6.2, Math.sin(a) * 5, .5); }
      p.turret.group.position.copy(p.local);
    }
    bossWorld(p.local, p.p);
    p.flash = Math.max(0, p.flash - dt * 7);
    if (!p.core) p.turret.mat.emissive.setRGB(1, .62, .38).multiplyScalar(p.flash * .26);
  }
  const core = bossCore();
  m.coreMat.uniforms.uT.value = boss.t;
  m.coreMat.uniforms.uHit.value = core.flash * .7;
  if (boss.kind === 'leviathan') { m.rings[0].rotation.set(boss.t * 1.7, boss.t * .9, 0); m.rings[1].rotation.set(-boss.t * 1.1, boss.t * 1.5, 0); }
  if (boss.kind !== 'leviathan') m.coreMat.uniforms.uCharge.value = beamState.phase === 'warn' ? Math.min(1, beamState.t / 1.5) : beamState.phase === 'fire' ? 1 : 0;
  m.shield.visible = boss.shielded && boss.phase !== 'dying';
  m.shield.material.uniforms.uT.value = boss.t;
  m.shield.material.uniforms.uI.value = .22 + boss.shieldHit * .8;
}

function bossLaser(L) {
  if (boss.phase === 'dying') return false;
  for (const p of boss.parts) {
    if (!p.alive) continue;
    if (segHit(L.prev, L.p, p.p, p.core && boss.shielded ? 2.15 * boss.K : p.r)) { hurtBoss(p, L.dmg, L.p); return true; }
  }
  bossLocal(L.p, bossA);
  const h = boss.def.hull;
  if ((bossA.x / h[0]) ** 2 + (bossA.y / h[1]) ** 2 + (bossA.z / h[2]) ** 2 > 1) return false;
  if ((boss.kind === 'leviathan' || boss.kind === 'hydre') && bossA.z > 2.4 && Math.hypot(bossA.x, bossA.y) < 2.3) return false;   // la gueule ouverte devant le réacteur
  sparkAt(L.p, .5, .3, .7, 3, 14);
  return true;
}
function hurtBoss(part, dmg, at) {
  if (!boss.active || boss.phase !== 'fight') return;
  if (part.core && boss.shielded) { boss.shieldHit = 1; sparkAt(at, .2, .8, 1, 5, 25); Sound.fx.clink(); return; }
  if (perk('crit') && Math.random() < .12 * perk('crit')) dmg *= 3;
  if (boss.puppet) return coopHitBoss(part, dmg, at);
  part.hp -= dmg; part.flash = 1;
  hitFeedback(part, dmg, part.hp <= 0);
  sparkAt(at, 1, .6, .25, 3, 26);
  Sound.fx.hit();
  if (part.hp > 0) return;
  part.alive = false;
  if (part.core) { killBoss(); return; }
  part.turret.group.visible = false;
  explode(part.p, 4.5, true); Sound.fx.boom(2);
  fx.trauma = 1;
  if (!G.arena) { earn(600); popup('+600 CR', part.p, '#ff9a2e'); }
  if (boss.parts.every(p => p.core || !p.alive)) {
    boss.shielded = false; boss.attackT = 2;
    banner('NOYAU EXPOSÉ', boss.def.exposed || (boss.kind === 'leviathan' ? 'Attaquez le réacteur de face' : 'Visez l’œil'), '#ff9a2e', 2600);
    const s = shocks.get(bossCore().p, 55, 1);
    s.mesh.material.uniforms.uColor.value.set('#20e8ff');
  }
}

/* ---------- Attaques ---------- */
function bossShot(from, target, speed, color, size = 2) {
  tmp.subVectors(target, from).normalize().multiplyScalar(speed);
  spawnBolt(from, tmp, color, size, 11 * aggression(), 6.5);
}
function aimBasis() {                    // deux axes perpendiculaires à la ligne boss → joueur
  bossDir.subVectors(player.pos, bossCore().p).normalize();
  bossA.crossVectors(bossDir, Math.abs(bossDir.y) > .95 ? AXX : UP).normalize();
  bossB.crossVectors(bossDir, bossA);
}
function patternRing(radius) {
  aimBasis();
  const gap = Math.floor(rand(0, 17));
  for (let i = 0; i < 22; i++) {
    if (i >= gap && i < gap + 5) continue;
    const a = i / 22 * TAU;
    bossShot(bossCore().p, bossAim.copy(player.pos).addScaledVector(bossA, Math.cos(a) * radius).addScaledVector(bossB, Math.sin(a) * radius), 165, boss.def.color);
  }
  Sound.fx.enemyShot();
}
function patternFan() {
  aimBasis();
  const axis = Math.random() < .5 ? bossA : bossB;
  for (let i = -5; i <= 5; i++) bossShot(bossCore().p, bossAim.copy(player.pos).addScaledVector(axis, i * 10), 190, 1);
  Sound.fx.enemyShot();
}
function patternWall() {
  aimBasis();
  const hx = Math.floor(rand(-2, 3)), hy = Math.floor(rand(-1, 2));
  for (let x = -4; x <= 4; x++) for (let y = -3; y <= 3; y++) {
    if (Math.abs(x - hx) < 2 && Math.abs(y - hy) < 2) continue;
    bossShot(bossCore().p, bossAim.copy(player.pos).addScaledVector(bossA, x * 9).addScaledVector(bossB, y * 9), 135, 0, 1.6);
  }
  Sound.fx.enemyShot();
}
function stopBeam() {
  beamState.phase = 'off';
  beamCore.visible = beamHalo.visible = beamWarn.visible = chargeGlow.visible = false;
}
function startBeam() {
  aimBasis();
  const axis = Math.random() < .6 ? bossA : bossB, s = Math.random() < .5 ? -34 : 34;
  beamState.a.copy(player.pos).addScaledVector(axis, s);
  beamState.b.copy(player.pos).addScaledVector(axis, -s);
  beamState.phase = 'warn'; beamState.t = 0;
  Sound.fx.charge(1.5);
}
function updateBeam(dt) {
  const s = beamState;
  if (s.phase === 'off') return;
  s.t += dt;
  bossWorld(bossAim.set(...boss.def.mouth), mouthPt);
  chargeGlow.visible = true;
  chargeGlow.position.copy(mouthPt);
  if (s.phase === 'warn') {
    const k = s.t / 1.5;
    beamEnd.lerpVectors(s.a, s.b, 0).sub(mouthPt).normalize().multiplyScalar(1400).add(mouthPt);
    stretchBeam(beamWarn, mouthPt, beamEnd, .25 + k * .5, s.t);
    beamWarn.material.uniforms.uI.value = .18 + .3 * k * (Math.sin(s.t * 34) > -.2 ? 1 : .2);
    chargeGlow.scale.setScalar(10 + k * 36);
    if (s.t >= 1.5) { s.phase = 'fire'; s.t = 0; s.tick = 0; beamWarn.visible = false; Sound.fx.beam(2.2); }
    return;
  }
  const k = s.t / 2.2;
  if (k >= 1) { stopBeam(); return; }
  beamEnd.lerpVectors(s.a, s.b, smooth(k, 0, 1)).sub(mouthPt).normalize().multiplyScalar(1500).add(mouthPt);
  const on = smooth(s.t, 0, .15) * (1 - smooth(k, .9, 1));
  stretchBeam(beamCore, mouthPt, beamEnd, 2.2 * on, s.t);
  stretchBeam(beamHalo, mouthPt, beamEnd, 5.5 * on, s.t * .7);
  chargeGlow.scale.setScalar(38 + Math.sin(s.t * 50) * 4);
  fx.trauma = Math.max(fx.trauma, .22);
  s.tick -= dt;
  if (s.tick <= 0 && segHit(mouthPt, beamEnd, player.pos, 6.5)) { s.tick = .28; damagePlayer(20 * aggression(), mouthPt); }
}
function bossAttacks(dt) {
  const d = boss.rage ? 1.35 : 1, core = bossCore();
  for (const p of boss.parts) {
    if (p.core || !p.alive) continue;
    p.fireT -= dt;
    if (p.fireT < .45) p.flash = Math.max(p.flash, .35);
    if (p.fireT <= 0) { p.fireT = (boss.def.turretRate || (boss.kind === 'oracle' ? 3.6 : 2.6)) + rand(0, .9); p.burst = 3; p.burstT = 0; }
    if (p.burst > 0 && (p.burstT -= dt) <= 0) {
      p.burst--; p.burstT = .18;
      bossShot(p.p, bossAim.copy(player.pos).addScaledVector(player.vel, p.p.distanceTo(player.pos) / 210 * rand(.3, .9)), 210, boss.def.color, 1.4);
      Sound.fx.enemyShot();
    }
  }
  if (boss.def.regrow && !boss.puppet && !boss.regrown && !boss.shielded && core.hp < core.max * .5) {   // le Chœur reprend son souffle
    boss.regrown = true; boss.shielded = true; boss.coreT = 4;
    for (const p of boss.parts.filter(p => !p.core).filter((p, i) => i % 2 === 0)) { p.alive = true; p.hp = p.max * .5; p.fireT = 3 + p.i * .5; p.turret.group.visible = true; }
    banner('LE CHŒUR REPREND', 'Trois masques renaissent', '#c070ff', 2800);
    say([['vael', 'Encore un couplet.']]);
    Sound.fx.siren(); fx.trauma = 1;
  }
  if (boss.shielded) {
    if ((boss.coreT -= dt) <= 0) { boss.coreT = 6.5; if (boss.pattern++ % 3 === 2) startBeam(); else patternRing(24); }
    return;
  }
  if (!boss.rage && core.hp < core.max * .4) {
    boss.rage = true;
    banner('SURCHARGE', 'Le cœur devient instable', '#ff3050', 2000);
    Sound.fx.siren(); fx.trauma = 1;
    if (!boss.puppet) spawnGroup(['drone', 'drone', 'drone'], boss.def.minions || 'consortium', boss.pos.clone().addScaledVector(bossDir, 60), 60);
  }
  if (boss.spiral > 0) {
    boss.spiral -= dt;
    if ((boss.spiralT -= dt) <= 0) {
      boss.spiralT = .08; boss.spiralA += .5;
      aimBasis();
      const rad = 10 + 30 * Math.abs(Math.sin(boss.spiral * 1.7));
      for (let arm = 0; arm < (boss.rage ? 2 : 1); arm++) {
        const a = boss.spiralA + arm * Math.PI;
        bossShot(core.p, bossAim.copy(player.pos).addScaledVector(bossA, Math.cos(a) * rad).addScaledVector(bossB, Math.sin(a) * rad), 170, arm ? 0 : 1, 1.6);
      }
      Sound.fx.enemyShot();
    }
  }
  if (boss.volleys > 0 && (boss.volleyT -= dt) <= 0) { boss.volleys--; boss.volleyT = .55; patternFan(); }
  boss.attackT -= dt;
  if (boss.attackT > 0 || beamState.phase !== 'off' || boss.spiral > 0 || boss.volleys > 0) return;
  const order = boss.def.order || (boss.kind === 'oracle' ? ['spiral', 'beam', 'wall', 'fan', 'beam'] : ['wall', 'fan', 'beam', 'spiral']);
  const next = order[boss.pattern++ % order.length];
  if (next === 'wall') patternWall();
  if (next === 'fan') { boss.volleys = boss.rage ? 4 : 3; boss.volleyT = 0; }
  if (next === 'beam') startBeam();
  if (next === 'spiral') { boss.spiral = 2.4; boss.spiralT = 0; }
  boss.attackT = 2.6 / d;
}

function killBoss() {
  boss.phase = 'dying'; boss.dieT = 0; boss.dieAcc = 0;
  stopBeam(); clearProjectiles();
  for (const e of [...enemies]) { e.noBounty = true; killEnemy(e); }
  for (const p of boss.parts) p.alive = false;
  fx.slow = 3.8; fx.flash = .5; fx.flashColor.set(1, .5, .8); fx.trauma = 1;
  player.invuln = 6;
  Sound.fx.boom(2.6);
}
function updateBossDeath(realDt) {
  boss.dieT += realDt;
  const h = boss.def.hull;
  if ((boss.dieAcc -= realDt) <= 0) {
    boss.dieAcc = .13;
    bossWorld(bossAim.set(rand(-h[0], h[0]) * .85, rand(-h[1], h[1]), rand(-h[2], h[2]) * .85), bossA);
    explode(bossA, rand(1.6, 3.8), false);
    Sound.fx.boom(rand(1, 2));
    fx.trauma = Math.max(fx.trauma, .45);
  }
  boss.model.core.visible = boss.dieT < 2.2 || Math.sin(boss.dieT * 40) > 0;
  if (boss.dieT < 3.4) return;
  const pos = boss.pos.clone(), done = boss.onDeath;
  explode(pos, 11, true);
  for (let i = 0; i < 6; i++) explode(bossA.randomDirection().multiplyScalar(boss.K * 4).add(pos), rand(3, 6), false);
  for (const [size, color, dur] of [[190, '#ff30c0', 1.4], [130, '#20e8ff', 1.1]]) {
    const s = shocks.get(pos, size, dur);
    s.mesh.material.uniforms.uColor.value.set(color);
    s.mesh.quaternion.copy(camera.quaternion);
  }
  fx.flash = .9; fx.flashColor.set(1, .75, .9); fx.trauma = 1; fx.aberr = 1;
  Sound.fx.nova();
  removeBoss();
  onBossKilled(pos);
  done?.(pos);
}
function updateBoss(dt, realDt) {
  if (!boss.active) return;
  boss.t += dt;
  boss.shieldHit = Math.max(0, boss.shieldHit - dt * 3);
  if (boss.phase === 'fight' && !boss.puppet) {
    lookQuat(player.pos, boss.pos, tmpQ2);
    boss.q.rotateTowards(tmpQ2, dt * boss.def.turn * (beamState.phase === 'off' ? 1 : .15));
    const d = boss.pos.distanceTo(player.pos);
    if (d > 520) boss.pos.addScaledVector(bossDir.subVectors(player.pos, boss.pos).normalize(), dt * Math.min(70, (d - 520) * .15));
  }
  layoutBoss(dt);
  if (boss.phase === 'fight' && mode === 'flight' && player.alive) { bossAttacks(dt); updateBeam(dt); }
  if (boss.phase === 'dying') updateBossDeath(realDt);
}
function collideBoss() {
  if (!boss.active || boss.phase !== 'fight') return;
  bossLocal(player.pos, bossA);
  const h = boss.def.hull, m = 2.5 / boss.K;
  const q = (bossA.x / (h[0] + m)) ** 2 + (bossA.y / (h[1] + m)) ** 2 + (bossA.z / (h[2] + m)) ** 2;
  if (q >= 1 || q < 1e-6) return;
  bossA.divideScalar(Math.sqrt(q));
  bossWorld(bossA, bossB);
  bossDir.subVectors(bossB, player.pos).normalize();
  player.pos.copy(bossB);
  player.vel.addScaledVector(bossDir, 30);
  if (player.invuln <= 0) { damagePlayer(22, boss.pos); player.invuln = .9; }
}
function bossHealth() {
  let hp = 0, max = 0;
  for (const p of boss.parts) { hp += p.alive ? Math.max(0, p.hp) : 0; max += p.max; }
  return max ? hp / max : 0;
}
