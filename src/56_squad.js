/* ============================================================ Tactique des ennemis : attaques à tour de rôle, contournements, esquives, repli, torpilles, points faibles */
const squad = { tick: 0, threat: 0, warn: 0, shaken: 0, form: 0 };
const maxAttackers = () => Math.max(1, ({ easy: 2, normal: 3, hard: 4 }[settings.difficulty] || 3) + (enemies.length > 8 ? 1 : 0) - (settings.difficulty !== 'hard' && player.hull < ST.hull * .35 ? 2 : 0));      // coque critique : ils lèvent un peu le pied
const brainV = new V3(), brainW = new V3();
function assignTokens() {                    // peu d'assaillants à la fois : les autres prennent position
  const live = enemies.filter(e => e.alive && !e.passive && !e.puppet && !(e.stun > 0) && e.t.role !== 'far');
  let n = 0;
  for (const e of live) { if (e.token && (e.tokenT <= 0 || e.state === 'flee')) { e.token = false; e.rest = rand(1.5, 3.2); } if (e.token) n++; }
  if (squad.shaken > 0) return;
  forwardOf(player.q, fwdV);
  const wait = live.filter(e => !e.token && !(e.rest > 0) && e.state !== 'flee')
    .map(e => { const d = brainV.subVectors(e.p, player.pos).length(); return { e, s: d - brainV.dot(fwdV) / (d || 1) * 130 - (e.ace || e.lead ? 120 : 0) }; }).sort((a, b) => a.s - b.s);
  for (const w of wait) { if (n >= maxAttackers()) break; w.e.token = true; w.e.tokenT = rand(5, 8.5); if (w.e.state === 'flank') w.e.state = 'attack'; n++; }
}
function updateSquad(dt) {
  squad.shaken = Math.max(0, squad.shaken - dt);
  if ((squad.tick -= dt) <= 0) { squad.tick = .35; assignTokens(); }
  updateTorpedoes(dt); updateThreat(dt); updateFalls(dt); updateChunks(dt);
}
/* choisit où aller (aim, point du monde) et rend l'allure voulue */
function enemyBrain(e, dt, dist, to, tp, tv, prey, aim) {
  if (BRAINS[e.type]) return BRAINS[e.type](e, dt, dist, to, tp, tv, aim);
  const t = e.type, agile = t === 'drone' || t === 'fighter';
  e.tokenT = (e.tokenT || 0) - dt; e.rest = (e.rest || 0) - dt; e.jinkCd = (e.jinkCd || 0) - dt;
  const R = (prey ? prey.r : 6);
  /* formation serrée à l'approche */
  if (e.wing && e.wing.lead.alive && dist > 430 && e.state === 'attack') {
    const L = e.wing.lead;
    if (L !== e) { aim.copy(e.wing.off).applyQuaternion(L.group.quaternion).add(L.p).addScaledVector(L.v, .6); return aim.distanceTo(e.p) > 40 ? 1.55 : 1.02; }
  }
  if (e.state === 'ram') {                   // drone suicide : il fonce, on l'entend venir
    aim.copy(tp).addScaledVector(tv, Math.min(.9, dist / 190));
    if ((e.beep = (e.beep || 0) - dt) <= 0) { e.beep = clamp(dist / 700, .08, .5); if (dist < 420) Sound.fx.lockBeep(1); e.flash = .8; }
    if (dist < 12 && !prey) { if (player.dodgeT <= 0) damagePlayer(24 * aggression(), e.p); hurtEnemy(e, 999, e.p); }
    return 1.75;
  }
  if (e.state === 'flee') {                  // touché, il décroche en fumant
    if (Math.random() < dt * 26) exhaust.spawn(e.p.x, e.p.y, e.p.z, rand(-4, 4), rand(-4, 4), rand(-4, 4), rand(.5, 1.1), e.t.scale * rand(.3, .6), .5, .16, .04, 1);
    aim.copy(e.p).addScaledVector(e.away, 100); swerve(e, aim, 26, 2.3);
    if (e.timer <= 0 || dist > 640) { e.state = 'attack'; e.token = false; e.rest = 2; }
    return 1.4;
  }
  if (e.state === 'jink') {                  // esquive sous le feu : vrille autour de sa trajectoire
    aim.copy(e.p).addScaledVector(e.away, 70); swerve(e, aim, 40, 5.4);
    if (e.timer <= 0) e.state = e.token ? 'attack' : 'flank';
    return 1.5;
  }
  if (e.state === 'break') {
    aim.copy(e.p).addScaledVector(e.away, 100); if (agile) swerve(e, aim, 34, 3.1);
    if (e.timer <= 0) e.state = e.token ? 'attack' : 'flank';
    return 1.25;
  }
  /* il sent le viseur sur lui */
  if (agile && e === lockTarget && dist < 430 && e.jinkCd <= 0) {
    e.eyed = (e.eyed || 0) + dt;
    if (e.eyed > (t === 'fighter' ? .9 : 1.7) / Math.sqrt(aggression())) startJink(e, to, dist);
  } else e.eyed = Math.max(0, (e.eyed || 0) - dt * .5);
  if (t === 'bomber' || t === 'carrier') {   // les gros tournent au large, flanc tourné, toutes tourelles dehors
    const orbit = t === 'carrier' ? 430 : 290;
    e.side ||= Math.random() < .5 ? 1 : -1;
    brainV.subVectors(e.p, tp).setY(brainV.y * .5).normalize(); brainW.crossVectors(UP, brainV).multiplyScalar(e.side);
    aim.copy(tp).addScaledVector(brainV, orbit).addScaledVector(brainW, orbit * .8);
    if (dist > orbit * 1.7) aim.copy(tp);
    return 1;
  }
  if (!e.token && !prey && t !== 'sniper' && dist < 620 && e.t.role !== 'far') {        // en attente : il contourne pour se placer dans le dos
    e.state = 'flank'; e.side ||= Math.random() < .5 ? 1 : -1; e.ring ||= rand(190, 300); e.lift ??= rand(-70, 80);
    brainV.subVectors(e.p, tp).normalize();
    forwardOf(player.q, brainW); const ahead = brainV.dot(brainW);
    brainW.crossVectors(UP, brainV).normalize().multiplyScalar(e.side * (ahead > -.6 ? 1 : .35));
    aim.copy(tp).addScaledVector(tv, .5).addScaledVector(brainV, e.ring).addScaledVector(brainW, e.ring * .75); aim.y += e.lift;
    if ((e.sideT = (e.sideT ?? rand(3, 7)) - dt) <= 0) { e.sideT = rand(3, 7); e.side *= -1; e.lift = rand(-70, 80); }
    return 1.35;
  }
  if (e.state === 'flank') e.state = 'attack';
  aim.copy(tp).addScaledVector(tv, Math.min(1.1, dist / 240));
  if (dist < R + 52 && t !== 'sniper') {     // passage : il file sur le côté, jamais droit dessus
    e.state = 'break'; e.timer = rand(1.4, 2.6); if (Math.random() < .55) e.tokenT = 0;
    e.away.randomDirection().addScaledVector(to, -.8 / dist).normalize();
  }
  return 1;
}
function swerve(e, aim, amp, freq) {
  e.ph ??= rand(0, TAU);
  brainV.set(0, 1, 0).cross(e.dir).normalize(); brainW.crossVectors(e.dir, brainV);
  aim.addScaledVector(brainV, Math.sin(worldTime * freq + e.ph) * amp).addScaledVector(brainW, Math.cos(worldTime * freq * .8 + e.ph) * amp);
}
function startJink(e, to, dist) {
  e.state = 'jink'; e.timer = rand(.8, 1.4); e.jinkCd = rand(3.2, 6); e.eyed = 0;
  e.away.randomDirection(); e.away.addScaledVector(to, -e.away.dot(to) / (dist * dist)).normalize().addScaledVector(e.dir, .5).normalize();
}
function reactToHit(e) {                     // une cible touchée ne reste pas sage
  if (!e.alive || e.puppet || e.stun > 0 || e.state === 'ram') return;
  const k = e.hp / e.max;
  if (e.type === 'drone' && k < .55 && !e.rammed && !e.prey && Math.random() < .22 * aggression()) { e.rammed = true; e.state = 'ram'; return; }
  if (e.type === 'fighter' && k < .32 && !e.fled && enemies.length > 1 && !e.ace && Math.random() < .55) { e.fled = true; e.state = 'flee'; e.timer = rand(3, 5); e.away.subVectors(e.p, player.pos).normalize().add(tmp3.randomDirection().multiplyScalar(.7)).normalize(); return; }
  if ((e.type === 'drone' || e.type === 'fighter') && e.jinkCd <= 0 && Math.random() < .2) startJink(e, tmp3.subVectors(player.pos, e.p), e.p.distanceTo(player.pos) || 1);
}
/* un groupe arrive en formation ; le premier chasseur mène. L'abattre fait douter les autres */
function formUp(list) {
  const live = list.filter(e => e.alive && !e.prey && e.type !== 'carrier' && e.type !== 'sniper');
  if (live.length < 3) return list;
  const lead = live.find(e => e.type === 'fighter') || live[0], wing = { lead, members: live };
  let k = 0;
  for (const e of live) {
    const row = Math.ceil(++k / 2), s = k % 2 ? 1 : -1;
    e.wing = { lead, off: e === lead ? new V3() : new V3(s * row * 24, row * 5, -row * 22) };
    if (e === lead) k--;
  }
  if (live.length >= 4 && lead.type === 'fighter' && !lead.ace) { lead.lead = live; lead.hp *= 1.35; lead.max = lead.hp; lead.name = 'Chef d’escadrille'; }
  return list;
}
hook('enemyKilled', e => {
  if (!e.lead) return;
  const left = e.lead.filter(o => o.alive);
  if (!left.length) return;
  squad.shaken = 5;
  for (const o of left) { o.token = false; o.state = 'break'; o.timer = rand(1.6, 3); o.away.randomDirection(); }
  popup('CHEF ABATTU', tmp2.copy(e.p).setY(e.p.y + 10), '#ffc040'); gainXP(20);
});

/* ---------- Point faible : les tirs qui arrivent par l'arrière touchent les réacteurs ---------- */
const CRIT = 1.7;
const isCrit = (e, dir) => !!dir && e.t.weak !== false && !(e.guarded > 0) && dir.dot(e.dir) > .62;

/* ---------- Torpilles : lentes, puissantes, et on peut les abattre ---------- */
const TORP_N = 10;
const torpedoes = Array.from({ length: TORP_N }, () => ({ alive: false, p: new V3(), v: new V3(), r: 3.2, hp: 1, torpedo: true, hurt(d, at) { this.hp -= d; Sound.fx.hit(); hitFeedback(this, d, this.hp <= 0); sparkAt(at || this.p, 1, .6, .2, 5, 20); if (this.hp <= 0) popTorpedo(this, true); } }));
const torpHull = instanced(mergeGeometries([paint(new THREE.CapsuleGeometry(.42, 2.6, 4, 12).rotateX(Math.PI / 2), [.26, .27, .30]), paint(new THREE.CylinderGeometry(.30, .46, .5, 12).rotateX(Math.PI / 2).translate(0, 0, 1.75), [.08, .08, .10]),
  ...[0, 1, 2, 3].map(i => paint(box(.05, .9, .8, 0, .55, 1.2).rotateZ(i * Math.PI / 2), [.5, .06, .03])), paint(new THREE.CylinderGeometry(.445, .445, .3, 14).rotateX(Math.PI / 2).translate(0, 0, -.7), [.55, .30, .05])]), hullMaterial([.4, .06, .02]), TORP_N);
const torpNeon = instanced(mergeGeometries([paint(hoop(.45, .05, 0, 0, -1.05, 18), [3.4, .22, .08]), paint(ball(.26, 0, 0, -1.72), [4, .5, .15]), paint(ball(.30, 0, 0, 2.0), [2.4, 1.2, .3])]), neonMaterial(), TORP_N);
torpHull.count = torpNeon.count = 0;
TARGETS.push(() => torpedoes);
function launchTorpedo(e, tp) {
  const m = torpedoes.find(x => !x.alive);
  if (!m) return false;
  m.alive = true; m.hp = 22 * (1 + Math.min(G.story, 11) * .06); m.life = 13; m.beep = 0; m.goal = tp; m.dmg = 34 * aggression() * e.dmgK; m.acc = 0;
  m.p.copy(e.p).addScaledVector(e.dir, e.r); m.v.copy(e.dir).multiplyScalar(60);
  Sound.fx.missile();
  if (tp === player.pos && squad.warn <= 0) { squad.warn = 6; toast('Torpille ! Abattez-la ou semez-la'); }
  return true;
}
function popTorpedo(m, shot) {
  m.alive = false; explode(m.p, shot ? 1.1 : 1.7, !shot); Sound.fx.boom(shot ? 1 : 1.7);
  if (shot) { styleEvent('torpille', m.p); for (let i = enemies.length - 1; i >= 0; i--) { const o = enemies[i]; if (o && o.p.distanceTo(m.p) < 34) hurtEnemy(o, 90, o.p); } }
}
function updateTorpedoes(dt) {
  let n = 0;
  for (const m of torpedoes) {
    if (!m.alive) continue;
    m.life -= dt;
    const goal = m.goal === player.pos || !m.goal ? player.pos : m.goal, d = m.p.distanceTo(goal);
    const k = player.dodgeT > 0 && d < 60 ? 0 : 1.15;                                         // une esquive au dernier moment la sème
    m.v.lerp(tmp.subVectors(goal, m.p).setLength(128), 1 - Math.exp(-k * dt)).setLength(Math.min(128, m.v.length() + 40 * dt));
    m.p.addScaledVector(m.v, dt);
    exhaust.spawn(m.p.x - m.v.x * .02, m.p.y - m.v.y * .02, m.p.z - m.v.z * .02, rand(-2, 2), rand(-2, 2), rand(-2, 2), rand(.5, .9), rand(.7, 1.3), .9, .16, .05, 1);
    if (goal === player.pos && (m.beep -= dt) <= 0) { m.beep = clamp(d / 600, .1, .8); if (d < 520) Sound.fx.lockBeep(1 - d / 520); }
    if (d < 8 && goal === player.pos) { popTorpedo(m); if (player.dodgeT <= 0) damagePlayer(m.dmg, m.p); continue; }
    if (goal !== player.pos && ally && ally.alive && m.p.distanceTo(ally.p) < ally.r + 4) { popTorpedo(m); ally.hp -= m.dmg * 1.4; continue; }
    if (m.life <= 0 || env === 'surface' && m.p.y < heightAt(m.p.x, m.p.z)) { popTorpedo(m); continue; }
    dummy.position.copy(m.p); dummy.quaternion.setFromUnitVectors(FWD, tmp4.copy(m.v).normalize()); dummy.scale.setScalar(1.7); dummy.updateMatrix();
    torpHull.setMatrixAt(n, dummy.matrix); torpNeon.setMatrixAt(n, dummy.matrix); n++;
  }
  torpHull.count = torpNeon.count = n; torpHull.visible = torpNeon.visible = n > 0;
  if (n) { commit(torpHull); commit(torpNeon); }
}
ENEMY_AI.bomber = (e, dt, dist, tp) => {
  if ((e.torpT = (e.torpT ?? rand(4, 7)) - dt) > 0 || dist > 620 || dist < 120 || !player.alive) return;
  e.torpT = rand(8, 12) / aggression();
  launchTorpedo(e, tp);
};

/* ---------- Danger dans le dos : le bord de l'écran prévient avant le tir ---------- */
const threatEl = $('threat');
function updateThreat(dt) {
  squad.warn = Math.max(0, squad.warn - dt);
  let hot = 0;
  if (player.alive && mode === 'flight' && player.cruise === 'off') {
    forwardOf(player.q, fwdV);
    for (const e of enemies) {
      if (!e.token || e.passive || e.state !== 'attack') continue;
      brainV.subVectors(e.p, player.pos); const d = brainV.length();
      if (d < 330 && brainV.dot(fwdV) / d < -.45 && -brainV.dot(e.dir) / d > .85) hot++;
    }
  }
  squad.threat = damp(squad.threat, hot ? 1 : 0, 5, dt);
  threatEl.classList.toggle('on', squad.threat > .55);
}
hook('reset', () => { for (const m of torpedoes) m.alive = false; torpHull.count = torpNeon.count = 0; squad.shaken = squad.threat = 0; threatEl.classList.remove('on'); clearChunks(); });
