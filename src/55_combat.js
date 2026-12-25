/* ============================================================ Ennemis */
const ENEMY = {
  drone:   { name: 'Drone', hp: 38, speed: 68, turn: 2.3, rate: 1.8, burst: 1, spread: 0, dmg: 8, r: 2.8, scale: 2.2, bounty: 40 },
  fighter: { name: 'Chasseur', hp: 105, speed: 88, turn: 1.8, rate: 2.0, burst: 3, spread: 0, dmg: 8, r: 4.4, scale: 2.3, bounty: 120 },
  bomber:  { name: 'Canonnière', hp: 400, speed: 46, turn: .9, rate: 2.9, burst: 1, spread: 5, dmg: 13, r: 8.5, scale: 2.9, bounty: 350 }
};
const factionCache = {};
const ENEMY_MODELS = { drone: () => droneModel(), fighter: () => fighterModel(), bomber: () => bomberModel() };
function factionModel(faction, type) {
  const key = faction + type;
  if (!factionCache[key]) {
    const saved = { ...C };
    if (faction === 'consortium') Object.assign(C, { H1: [.33, .35, .39], H2: [.60, .62, .66], HR: [.045, .10, .22], MG: [2.2, .12, .1], OR: [.3, 1.6, 2.3] });
    if (faction === 'choir') Object.assign(C, { H1: [.06, .045, .12], H2: [.17, .13, .28], HR: [.02, .15, .16], MG: [1.2, .25, 2.4], OR: [.15, 2.0, 1.5], CY: [.2, 2.2, 1.6] });
    factionCache[key] = ENEMY_MODELS[type]();
    Object.assign(C, saved);
  }
  return factionCache[key];
}
const enemyNeon = neonMaterial();
enemyNeon.color.setScalar(.55);
const enemyGlow = { pirates: glowMaterial('#ff5a18', 1.1), consortium: glowMaterial('#30b8ff', 1.1), choir: glowMaterial('#a050ff', 1.1) };
const enemies = [];
const ENEMY_AI = {};                     // comportements particuliers des nouveaux ennemis
let boltFilter = () => false;            // un bouclier peut intercepter les tirs ennemis
const aggression = () => 1 + Math.min(G.story, 11) * .055 + clamp(G.story - 12, 0, 8) * .03 + (G.ng || 0) * .25;
let ally = null;                 // cargo escorté ou station à défendre

function spawnEnemy(type, pos, faction = 'pirates', opts = {}) {
  const t = ENEMY[type], m = factionModel(faction, type);
  const mat = hullMaterial(faction === 'pirates' ? [.30, .06, .015] : faction === 'choir' ? [.16, .03, .3] : [.03, .13, .28], .9, .03);
  const group = new THREE.Group();
  const glow = new THREE.Mesh(quadGeo, enemyGlow[faction]);
  glow.position.z = -1.15; glow.scale.setScalar(2.1);
  const shell = new THREE.Mesh(m.hull, mat);
  shadeWith(m.hull, shell);
  group.add(shell, new THREE.Mesh(m.neon, enemyNeon), glow);
  group.scale.setScalar(t.scale);
  group.position.copy(pos);
  actors.add(group);
  const hp = t.hp * (1 + Math.min(G.story, 11) * .045) * (1 + (G.ng || 0) * .3);
  const e = { kind: 'enemy', type, t, faction, alive: true, p: group.position, v: new V3(), dir: new V3(), hp, max: hp, r: t.r, group, mat,
              flash: 0, state: 'attack', timer: 0, fireT: rand(1.2, 2.8), burst: 0, burstT: 0, away: new V3(), name: t.name, dmgK: 1, ...opts };
  e.dir.subVectors(player.pos, pos).normalize();
  enemies.push(e);
  return e;
}
function removeEnemy(e, keep) {
  e.alive = false;
  if (!keep) { actors.remove(e.group); e.mat.dispose(); }
  const i = enemies.indexOf(e);
  if (i >= 0) enemies.splice(i, 1);
}
/* fait apparaître un groupe devant le joueur (ou autour d'un point) */
function spawnGroup(types, faction, center, spread = 90, opts) {
  return formUp(types.map((type, i) => {
    const p = tmp4.randomDirection().multiplyScalar(spread * (.35 + .65 * (i + 1) / types.length)).add(center).clone();
    if (env === 'surface') p.y = Math.max(p.y, heightAt(p.x, p.z) + 45);
    return spawnEnemy(type, p, faction, opts);
  }));
}
function pointAhead(dist, lift = 0) {
  forwardOf(player.q, fwdV);
  return new V3().copy(player.pos).addScaledVector(fwdV, dist).add(new V3(0, lift, 0));
}

const lastVel = new V3(), accel = new V3();
function trackAccel(dt) {
  if (dt <= 0) return;
  accel.lerp(tmp4.subVectors(player.vel, lastVel).divideScalar(dt).clampLength(0, 160), Math.min(1, dt * 6));
  lastVel.copy(player.vel);
}
function enemyShoot(e, tp, tv, spread) {
  const origin = tmp3.copy(e.p).addScaledVector(e.dir, e.r * 1.1);
  const speed = 270;
  const time = origin.distanceTo(tp) / speed;
  tmp4.copy(tp).addScaledVector(tv, time * rand(.88, 1.05));
  if (tp === player.pos) tmp4.addScaledVector(accel, time * time * rand(0, .65));
  tmp4.sub(origin).normalize();
  tmp4.x += rand(-.012, .012); tmp4.y += rand(-.012, .012); tmp4.z += rand(-.012, .012);
  const dmg = e.t.dmg * aggression() * e.dmgK, color = e.faction === 'consortium' ? 2 : e.faction === 'choir' ? 1 : 0;
  if (!spread) spawnBolt(origin, tmp.copy(tmp4).normalize().multiplyScalar(speed), color, 1, dmg);
  else for (let k = -2; k <= 2; k++) spawnBolt(origin, tmp.copy(tmp4).applyAxisAngle(UP, k * .075).normalize().multiplyScalar(speed * .85), 1, 1.4, dmg);
}
function updateEnemies(dt) {
  trackAccel(dt);
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.timer -= dt;
    e.flash = Math.max(0, e.flash - dt * 7);
    e.mat.emissive.setRGB(1, .62, .38).multiplyScalar(e.flash * .26);
    if (e.puppet) { updatePuppet(e, dt); continue; }
    if (e.stun > 0) {                       // sonné par une impulsion : il dérive
      e.stun -= dt; e.charge = 0; e.burst = 0;
      e.v.multiplyScalar(Math.exp(-2.2 * dt)); e.p.addScaledVector(e.v, dt);
      if (Math.random() < dt * 7) sparkAt(e.p, .3, .8, 1, 2, 14);
      continue;
    }
    if (e.passive && !(e.leaving > 0)) {    // contrôle pacifique : il se range à côté, sans jamais percuter
      const hold = tmp.set((e.side || 1) * 30, 9, -52).applyQuaternion(player.q).add(player.pos);
      e.v.lerp(tmp3.subVectors(hold, e.p).multiplyScalar(1.3).clampLength(0, e.t.speed * 2).add(player.vel), 1 - Math.exp(-3 * dt));
      e.p.addScaledVector(e.v, dt);
      tmp2.subVectors(player.pos, e.p);
      const gap = tmp2.length();
      if (gap < 26) e.p.addScaledVector(tmp2, -(26 - gap) / (gap || 1));
      e.dir.lerp(gap > 130 ? tmp2.normalize() : forwardOf(player.q, tmp2), Math.min(1, 3 * dt)).normalize();
      lookQuat(tmp3.copy(e.p).add(e.dir), e.p, e.group.quaternion);
      continue;
    }
    const prey = e.prey && ally && ally.alive ? ally : null;
    const mate = e.tgt ? net.ghosts.get(e.tgt) : null;             // en coopération, il peut viser un équipier
    const tp = prey ? prey.p : mate ? mate.pos : player.pos, tv = prey ? prey.v : mate ? mate.vel : player.vel;
    const to = tmp.subVectors(tp, e.p), dist = to.length() || 1;
    const aim = tmp2;
    const pacing = enemyBrain(e, dt, dist, to, tp, tv, prey, aim);
    aim.sub(e.p).normalize();
    for (const o of enemies) {
      if (o === e) continue;
      tmp3.subVectors(e.p, o.p);
      const d2 = tmp3.lengthSq();
      if (d2 < 500 && d2 > .01) aim.addScaledVector(tmp3, 7 / d2);
    }
    e.dir.lerp(aim.normalize(), Math.min(1, e.t.turn * (pacing > 1.3 ? 1.5 : 1) * dt)).normalize();
    const speed = e.t.speed * Math.max(pacing, dist > 700 ? 2.4 : dist > 380 ? 1.35 : 1);
    e.v.lerp(tmp3.copy(e.dir).multiplyScalar(speed), 1 - Math.exp(-3 * dt));
    e.p.addScaledVector(e.v, dt);
    if (env === 'surface') {
      const floor = heightAt(e.p.x, e.p.z) + 14;
      if (e.p.y < floor) { e.p.y = floor; e.dir.y = Math.abs(e.dir.y) + .2; e.away.y = 1; }
    }
    lookQuat(tmp3.copy(e.p).add(e.dir), e.p, e.group.quaternion);     // le nez des ennemis est vers +Z
    tmp3.copy(e.dir).sub(e.lastDir ||= e.dir.clone()).divideScalar(dt || 1); e.lastDir.copy(e.dir);          // il s'incline dans ses virages
    e.bank = damp(e.bank || 0, clamp(tmp3.dot(tmp4.set(1, 0, 0).applyQuaternion(e.group.quaternion)) * (e.r > 7 ? .5 : 1.1), -1.25, 1.25), 4, dt);
    e.group.rotateZ(-e.bank);

    if (dist > 9000) { removeEnemy(e); continue; }
    if (dist < 300 && Math.random() < dt * 34) {             // traînée des réacteurs
      tmp3.copy(e.p).addScaledVector(e.dir, -e.t.scale * (e.type === 'bomber' ? 1.7 : 1.15));
      const tail = e.faction === 'consortium' ? [.08, .4, .85] : e.faction === 'choir' ? [.45, .1, .85] : [.8, .26, .04];
      exhaust.spawn(tmp3.x, tmp3.y, tmp3.z, e.v.x * .45, e.v.y * .45, e.v.z * .45, rand(.2, .42), e.t.scale * rand(.14, .24), tail[0], tail[1], tail[2], 1);
    }
    e.fireT -= dt;
    if (e.burst > 0 && (e.burstT -= dt) <= 0) { e.burst--; e.burstT = .14; enemyShoot(e, tp, tv, 0); }
    ENEMY_AI[e.type]?.(e, dt, dist, tp, tv);
    if (!e.t.custom && !e.passive && e.fireT <= 0 && player.alive && e.state !== 'flee' && e.state !== 'ram' && squad.shaken <= 0) {
      apRel.subVectors(tp, e.p);
      if (dist < 520 && apRel.dot(e.dir) / dist > (e.t.spread ? .25 : .88)) {
        e.fireT = e.t.rate * rand(.85, 1.35) / aggression() * (e.token || e.t.spread || prey ? .82 : 2.4);          // les autres se contentent de tirs isolés
        if (e.t.spread) enemyShoot(e, tp, tv, e.t.spread);
        else { e.burst = e.t.burst; e.burstT = 0; }
        if (dist < 380) Sound.fx.enemyShot();
      } else e.fireT = .25;
    }
  }
}
function hurtEnemy(e, dmg, at, dir) {
  if (e.passive) runHooks('provoke', e);
  if (!e.alive) return;
  if (e.puppet) return coopHit(e, dmg, at);
  if (perk('crit') && Math.random() < .12 * perk('crit')) dmg *= 3;
  if (style.over > 0) dmg *= 1.4;
  const crit = isCrit(e, dir);
  if (crit) { dmg *= CRIT; e.critT = .3; addStyle(STYLE_GAIN.crit); Sound.fx.crit(); if (at) sparkAt(at, 1.6, .9, .25, 5, 34); }
  if (e.guarded > 0) { dmg *= .12; if (at) sparkAt(at, .2, .8, 1, 4, 22); }
  e.hp -= dmg; e.flash = 1;
  hitFeedback(e, dmg, e.hp <= 0, crit);
  if (at) for (let i = 0; i < 3; i++) sparks.spawn(at.x, at.y, at.z, rand(-18, 18), rand(-18, 18), rand(-18, 18), rand(.12, .3), .5, 1, .6, .25, 3);
  Sound.fx.hit();
  if (e.hp <= 0) killEnemy(e); else reactToHit(e);
}
function killEnemy(e) {
  const big = e.type === 'bomber' || e.type === 'carrier';
  const fall = e.t.scale && (big || Math.random() < .42);                    // certains partent en vrille avant d'exploser
  if (fall) { explode(e.p, .8, false); Sound.fx.boom(.8); }
  else {
    explode(e.p, big ? 2.4 : e.type === 'fighter' ? 1.5 : 1.1, big);
    shatter(e.group.children[0].geometry, e.p, e.group.quaternion, e.t.scale, tmp3.copy(e.v).multiplyScalar(.7), 20, e.type === 'drone' ? 3 : 4);
    Sound.fx.boom(big ? 2 : 1.1);
  }
  G.stats.kills++;
  if (!e.noBounty) { const pay = Math.round(e.t.bounty * rewardK() * styleK()); earn(pay); popup('+' + pay + ' CR', e.p, '#ff9a2e'); }
  if (fall) startFall(e, big ? 2.1 : rand(.7, 1.3));
  removeEnemy(e, fall);
  onEnemyKilled(e);
  runHooks('enemyKilled', e);
  emit('kill', e);
}

/* ============================================================ Visée et tir du joueur */
let lockTarget = null;
function findLock() {
  forwardOf(player.q, fwdV);
  let best = null, bestScore = 1e9;
  const consider = (t, cone, maxD, bias) => {
    apRel.subVectors(t.p, player.pos);
    const d = apRel.length();
    if (d > maxD || d < 1) return;
    const ang = Math.acos(clamp(apRel.dot(fwdV) / d, -1, 1)), size = Math.atan(t.r / d);
    if (ang > cone + size) return;
    const score = Math.max(0, ang - size) * 600 + d * .25 + bias;
    if (score < bestScore) { bestScore = score; best = t; }
  };
  for (const e of enemies) if (e.alive && !e.passive) consider(e, settings.aim > 1 ? .25 : .17, 650, e === lockTarget ? -15 : 0);
  for (const m of torpedoes) if (m.alive) consider(m, .2, 460, -70);
  if (boss.active) for (const p of boss.parts) if (p.alive && !(p.core && boss.shielded)) consider(p, .12, 900, -25);
  for (const list of LOCKABLE) for (const t of list()) if (t.alive) consider(t, .14, 560, 10);
  if (env === 'space') {
    for (const m of mines) if (m.alive) consider(m, .09, 420, 20);
    if (!best) for (const r of rocks) if (r.ore !== 'plain') consider(r, .035, 320, 60);
  }
  return best;
}
function leadPoint(t, out, speed = weaponDef().speed) {
  const d = player.pos.distanceTo(t.p);
  out.copy(t.p);
  if (t.v) out.addScaledVector(tmp4.subVectors(t.v, player.vel), d / speed);
  else out.addScaledVector(player.vel, -d / speed);
  return out;
}
const aimPt = new V3(), gunPt = new V3(), shotDir = new V3();
function fireGuns(dt, pressed) {
  player.fireT -= dt;
  player.missileT -= dt;
  let wants = pressed;
  const reach = lockTarget?.ore ? 270 : WEAPON_REACH[G.weapon] ?? 540;
  if (!wants && settings.autofire && lockTarget) wants = player.pos.distanceTo(lockTarget.p) < reach;
  if (!wants || player.fireT > 0 || player.cruise !== 'off' || !player.alive) return;
  shootWeapon();
  if (buffed('triple')) {                      // deux salves latérales en plus
    for (const s of [-1, 1]) {
      gunPt.set(s * shipDef.wingX, shipDef.wingY, 0);
      shipBody.localToWorld(gunPt);
      forwardOf(player.q, shotDir).addScaledVector(tmp.set(s, 0, 0).applyQuaternion(player.q), .11).normalize();
      spawnLaser(gunPt, shotDir, player.vel, 1, ST.dmg);
    }
  }
  if (buffed('turbo')) player.fireT /= 1.6;
  if (style.over > 0) player.fireT /= 1.7;
}

/* distance d'une sphère au segment parcouru pendant l'image */
function segHit(a, b, c, r) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const len = abx * abx + aby * aby + abz * abz;
  const t = len > 0 ? clamp(((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / len, 0, 1) : 0;
  const dx = a.x + abx * t - c.x, dy = a.y + aby * t - c.y, dz = a.z + abz * t - c.z;
  return dx * dx + dy * dy + dz * dz < r * r;
}
function sparkAt(p, r, g, b, n = 4, speed = 16) {
  for (let i = 0; i < n; i++) sparks.spawn(p.x, p.y, p.z, rand(-speed, speed), rand(-speed, speed), rand(-speed, speed), rand(.1, .3), .5, r, g, b, 3);
}
function laserHits(L) {
  if (boss.active && bossLaser(L)) return true;
  for (const list of TARGETS) for (const t of list()) if (t.alive && segHit(L.prev, L.p, t.p, t.r + L.w)) { t.hurt(L.dmg, L.p); return true; }
  for (const e of enemies) {
    if (!e.alive || (L.pierce && L.hit.has(e)) || !segHit(L.prev, L.p, e.p, e.r + 1.2 * L.w)) continue;
    hurtEnemy(e, L.dmg, L.p, tmp3.copy(L.v).normalize());
    if (!L.pierce) return true;
    L.hit.add(e);                              // les ions traversent
  }
  if (env === 'surface') {
    if (L.p.y < heightAt(L.p.x, L.p.z)) { sparkAt(L.p, .9, .6, .3); return true; }
    return false;
  }
  for (const m of mines) if (m.alive && segHit(L.prev, L.p, m.p, m.r + 1.4)) {
    m.hp -= L.dmg;
    sparkAt(L.p, 1, .4, .2);
    if (m.hp <= 0) popMine(m);
    return true;
  }
  for (const r of rocks) {
    const reach = r.r + 14;
    if (Math.abs(r.p.x - L.p.x) > reach || Math.abs(r.p.y - L.p.y) > reach || Math.abs(r.p.z - L.p.z) > reach) continue;
    if (!segHit(L.prev, L.p, r.p, r.r * .95)) continue;
    if (!r.giant) { r.hp -= L.dmg; rockDamage.set(r.id, r.hp); }
    if (r.ore === 'cristal') sparkAt(L.p, .2, .8, 1); else sparkAt(L.p, 1, .55, .15, 3);
    Sound.fx.clink();
    if (r.hp <= 0) destroyRock(r);
    return true;
  }
  return false;
}
function updateLasers(dt) {
  for (const L of lasers) {
    if (!L.alive) continue;
    L.age += dt;
    L.prev.copy(L.p);
    if (L.seek) {                              // trait qui se dirige vers sa cible
      if (L.seek.alive === false) L.seek = null;
      else {
        const speed = L.v.length();
        L.v.lerp(apRel.subVectors(L.seek.p, L.p).setLength(speed), 1 - Math.exp(-7 * dt)).setLength(speed);
        L.q.setFromUnitVectors(FWD, tmp4.copy(L.v).normalize());
        if (Math.random() < dt * 30) sparks.spawn(L.p.x, L.p.y, L.p.z, 0, 0, 0, .25, .6, 1, .5, .15, 1);
      }
    }
    L.p.addScaledVector(L.v, dt);
    if ((L.life -= dt) <= 0 || laserHits(L)) L.alive = false;
  }
  drawLasers();
}
function updateBolts(dt) {
  for (const b of bolts) {
    if (!b.alive) continue;
    b.t += dt;
    b.prev.copy(b.p);
    b.p.addScaledVector(b.v, dt);
    if ((b.life -= dt) <= 0 || boltFilter(b)) { b.alive = false; continue; }
    if (player.alive && player.dodgeT > 0) grazeBolt(b);        // en tonneau, les tirs passent au travers
    else if (player.alive) {            // test dans le repère du joueur, qui bouge vite lui aussi
      tmp.copy(b.prev).addScaledVector(player.vel, dt);
      if (segHit(tmp, b.p, player.pos, (SHIPS[G.ship].size > 1.1 ? 4 : 3) + b.size * .5)) {
        b.alive = false; sparkAt(b.p, 1, .4, .5, 5); damagePlayer(b.dmg, tmp.copy(player.pos).addScaledVector(b.v, -.2).addScaledVector(player.vel, .2)); continue;
      }
    }
    if (ally && ally.alive && segHit(b.prev, b.p, ally.p, ally.r)) {
      b.alive = false; sparkAt(b.p, 1, .5, .2, 4);
      ally.hp -= b.dmg; continue;
    }
    if (env === 'surface' && b.p.y < heightAt(b.p.x, b.p.z)) b.alive = false;
  }
  drawBolts();
}

/* ============================================================ Missiles */
function nearestHostile(range, cone = -1) {
  forwardOf(player.q, fwdV);
  let best = null, bd = range;
  const consider = t => {
    apRel.subVectors(t.p, player.pos);
    const d = apRel.length();
    if (d < bd && apRel.dot(fwdV) / d > cone) { bd = d; best = t; }
  };
  for (const e of enemies) if (e.alive && !e.passive) consider(e);
  if (boss.active) for (const p of boss.parts) if (p.alive && !(p.core && boss.shielded)) consider(p);
  for (const list of LOCKABLE) for (const t of list()) if (t.alive) consider(t);
  return best;
}
function fireMissile() {
  if (mode !== 'flight' || !player.alive || player.cruise !== 'off' || player.missileT > 0) return;
  if (!ST.missiles) { toast('Pas de lance-missiles : voyez l’atelier d’une station'); Sound.fx.deny(); return; }
  if (player.missiles <= 0) { toast(G.arena ? 'Plus de missiles : ramassez une recharge' : 'Plus de missiles : amarrez-vous pour recharger'); Sound.fx.deny(); return; }
  const m = freeSlot(missiles);
  if (!m) return;
  player.missiles--;
  player.missileT = .45;
  forwardOf(player.q, fwdV);
  m.alive = true; m.life = 4.5; m.spd = player.speed + 70;
  m.target = lockTarget && !lockTarget.ore ? lockTarget : nearestHostile(800, .5);
  m.p.copy(player.pos).addScaledVector(fwdV, 3).add(tmp.set(0, -.9, 0).applyQuaternion(player.q));
  m.v.copy(fwdV).multiplyScalar(m.spd);
  Sound.fx.missile();
}
function blastMissile(m) {
  m.alive = false;
  explode(m.p, 1.2, false);
  Sound.fx.boom(1.2);
  const dmg = ST.missileDmg;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e && e.p.distanceTo(m.p) < e.r + 20) hurtEnemy(e, e === m.target ? dmg : dmg * .6);
  }
  for (const list of LOCKABLE) for (const t of [...list()]) if (t.alive && t.p.distanceTo(m.p) < t.r + 12) t.hurt(dmg, m.p);
  for (const x of mines) if (x.alive && x.p.distanceTo(m.p) < 26) popMine(x);
  if (boss.active) for (const p of boss.parts) if (p.alive && p.p.distanceTo(m.p) < p.r + 6) { hurtBoss(p, dmg, m.p); break; }
}
function updateMissiles(dt) {
  for (const m of missiles) {
    if (!m.alive) continue;
    m.life -= dt;
    m.spd = Math.min(m.spd + 240 * dt, Math.max(330, m.spd));
    const t = m.target;
    if (t && t.alive !== false) {
      apRel.subVectors(t.p, m.p).normalize().multiplyScalar(m.spd);
      m.v.lerp(apRel, 1 - Math.exp(-5.5 * dt)).setLength(m.spd);
    } else m.v.setLength(m.spd);
    m.p.addScaledVector(m.v, dt);
    sparks.spawn(m.p.x, m.p.y, m.p.z, rand(-4, 4), rand(-4, 4), rand(-4, 4), rand(.2, .45), .8, 1, .45, .12, 2);
    let hit = t && t.alive !== false && m.p.distanceTo(t.p) < t.r + 4;
    if (!hit) hit = enemies.some(e => m.p.distanceTo(e.p) < e.r + 3);
    if (hit || m.life <= 0) blastMissile(m);
  }
  drawMissiles();
}

/* ============================================================ Mines et collisions */
function popMine(m) {
  m.alive = false;
  explode(m.p, 1.3, false);
  Sound.fx.boom(1.2);
}
function updateMineAI(dt) {
  for (const m of mines) {
    if (!m.alive) continue;
    const d = m.p.distanceTo(player.pos);
    if (d > 80 || !player.alive) continue;
    m.p.addScaledVector(tmp.subVectors(player.pos, m.p).normalize(), 16 * dt);
    if (d < m.r + 3.5) { popMine(m); damagePlayer(30 * aggression(), m.p); }
  }
}
function pushOut(center, min, damageK) {
  apRel.subVectors(player.pos, center);
  const d = apRel.length();
  if (d >= min || d < .001) return false;
  apRel.divideScalar(d);
  player.pos.copy(center).addScaledVector(apRel, min);
  const into = player.vel.dot(apRel);
  if (into < 0) {
    player.vel.addScaledVector(apRel, -into * 1.35);
    if (damageK && -into > 18 && player.invuln <= 0) { damagePlayer(clamp(-into * damageK, 3, 35)); player.invuln = .7; sparkAt(player.pos, 1, .6, .3, 14, 30); }
  }
  if (player.cruise === 'on') dropCruise('Croisière coupée : obstacle');
  return true;
}
let sunTick = 0;
function collideSpace(dt) {
  if (player.cruise !== 'on') for (const r of rocks) {
    const min = r.r * .92 + 2.2, reach = min + 2;
    if (Math.abs(r.p.x - player.pos.x) > reach || Math.abs(r.p.y - player.pos.y) > reach || Math.abs(r.p.z - player.pos.z) > reach) continue;
    pushOut(r.p, min, .16);
  }
  for (const s of activeStations()) pushOut(s.pos, s.radius + 2, .08);
  for (const m of moonObjs) pushOut(m.def.pos, m.def.R * 1.03, .1);
  pushOut(derelict.position, 17, .06);
  const sun = sunOf(player.pos), sd = player.pos.distanceTo(sun.pos);
  if (sd < sun.r * 1.6) {
    fx.heat = Math.max(fx.heat, clamp((sun.r * 1.6 - sd) / (sun.r * .4), 0, .8));
    if ((sunTick -= dt) <= 0) { sunTick = .6; damagePlayer(9); toast('Température critique : éloignez-vous du soleil'); }
    pushOut(sun.pos, sun.r * 1.18, 0);
  }
  for (const e of enemies) {
    if (e.p.distanceTo(player.pos) < e.r + 2 && player.invuln <= 0) {
      damagePlayer(14, e.p); player.invuln = .8;
      hurtEnemy(e, 40, player.pos);
      break;
    }
  }
}
let ceilingWarn = 0;
function collideSurface(dt) {
  const p = player.pos;
  let ground = heightAt(p.x, p.z);
  if (surfType === 'terra') ground = Math.max(ground, 1.2);
  if (surfType === 'gas') ground = Math.max(ground, -70);
  const floor = ground + 3.4;
  forwardOf(player.q, fwdV);
  if (p.y < floor) {
    const sink = -player.vel.y;
    p.y = floor;
    if (sink > 34 && player.invuln <= 0) { damagePlayer(sink * .22); player.invuln = .8; sparkAt(p, .8, .6, .4, 14, 24); }
    player.vel.y = Math.max(player.vel.y, 0);
    if (fwdV.y < 0) player.q.multiply(tmpQ.setFromAxisAngle(AXX, Math.min(-fwdV.y, 2.2 * dt)));
  }
  ceilingWarn -= dt;
  if (p.y > 720) {
    p.y = 720; player.vel.y = Math.min(0, player.vel.y);
    if (ceilingWarn <= 0) { ceilingWarn = 5; toast('Pour quitter la planète : Regagner l’espace'); }
  }
  if (Math.hypot(p.x, p.z) > 2100) {
    lookQuat(p, apPt.set(0, p.y, 0), tmpQ2);
    player.q.rotateTowards(tmpQ2, dt * 1.3);
    if (ceilingWarn <= 0) { ceilingWarn = 4; toast('Limite de la zone : demi-tour'); }
  }
}

/* ============================================================ Drone d'escorte */
const buddy = new THREE.Group();
meshPair(buddy, [paint(new THREE.OctahedronGeometry(.55, 0).scale(.8, .6, 1.5), C.H2), paint(box(2.2, .09, .5, 0, 0, .2), C.H1)],
         [paint(bar([-1.1, 0, -.05], [-1.1, 0, .5], .05), C.GN), paint(bar([1.1, 0, -.05], [1.1, 0, .5], .05), C.GN), paint(ball(.16, 0, 0, .8), C.GN)], [.1, .8, .4]);
buddy.visible = false;
buddy.scale.setScalar(.5);
actors.add(buddy);
let buddyCool = 1;
function updateBuddy(dt) {
  const lvl = G.up.drone;
  buddy.visible = lvl > 0 && player.alive;
  if (!buddy.visible) return;
  const t = worldTime * 1.1;
  tmp.set(Math.cos(t) * 4.2, 1.6 + Math.sin(t * 2.1) * .5, Math.sin(t) * 2.4 - 1).applyQuaternion(player.q).add(player.pos);
  if (player.cruise === 'on' || buddy.position.distanceTo(tmp) > 60) buddy.position.copy(tmp);
  else buddy.position.lerp(tmp, 1 - Math.exp(-9 * dt)).addScaledVector(player.vel, dt * .6);
  buddy.quaternion.copy(player.q);
  if ((buddyCool -= dt) > 0 || mode !== 'flight' || player.cruise !== 'off') return;
  const target = nearestHostile(380);
  if (!target) return;
  buddyCool = 1.15 - lvl * .22;
  shotDir.copy(target.p);
  if (target.v) shotDir.addScaledVector(target.v, buddy.position.distanceTo(target.p) / 560);
  shotDir.sub(buddy.position).normalize();
  spawnLaser(buddy.position, shotDir, tmp.set(0, 0, 0), 3, 6 + 6 * lvl);
}

function clearProjectiles() {
  for (const L of lasers) L.alive = false;
  for (const b of bolts) b.alive = false;
  for (const m of missiles) m.alive = false;
  laserMesh.count = boltMesh.count = missileHull.count = missileNeon.count = 0;
}
function clearCombat() {
  for (const e of [...enemies]) removeEnemy(e);
  clearProjectiles();
  lockTarget = null;
}
