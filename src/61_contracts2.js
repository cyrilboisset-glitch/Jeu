/* ============================================================ Nouveaux contrats : poursuite, convoi, raid au sol, escorte, et primes de style */
ENEMY_MODELS.freighter = () => {
  const h = [], n = [], sec = [{ z: -1.5, w: .42, h: .34, y: 0 }, { z: -.9, w: .5, h: .42, y: 0 }, { z: .9, w: .46, h: .38, y: 0 }, { z: 1.35, w: .3, h: .24, y: .05 }, { z: 1.6, w: .12, h: .10, y: .05 }];
  h.push(paint(loft(sec), C.H1));
  enemyDetail(h, n, { sec, seed: 811, count: 90, size: 1.1, wings: [], nozzles: [[-.3, .12, -1.5, .17], [.3, .12, -1.5, .17], [0, -.2, -1.5, .17]], cannons: [[0, .5, .5, .5, .035]] });
  h.push(paint(box(.2, .16, .26, 0, .44, .2), C.H3), paint(box(.36, .22, .34, 0, .3, 1.02), C.H2)); n.push(paint(box(.30, .06, .02, 0, .34, 1.2), C.CY));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {                    // conteneurs arrimés de part et d'autre
    const z = -.95 + i * .52; h.push(paint(box(.42, .46, .46, s * .74, -.02, z), [C.HR, C.OR.map(v => Math.min(v * .3, .5)), C.H2, C.HR][(i + (s > 0 ? 1 : 0)) % 4]), paint(box(.44, .05, .48, s * .74, .1, z), C.H3), paint(box(.44, .05, .48, s * .74, -.14, z), C.H3));
    n.push(paint(box(.02, .05, .12, s * .965, .16, z), C.OR));
  }
  for (const s of [-1, 1]) h.push(paint(bar([s * .5, .22, -1.2], [s * .5, .22, 1], .035), C.H3), paint(bar([s * .97, .26, -1.2], [s * .97, .26, .9], .03), C.H3));
  n.push(paint(ball(.05, 0, .62, .2), C.RD));
  return model(h, n);
};
ENEMY_MODELS.runner = () => {
  const h = [], n = [], sec = [{ z: -1.0, w: .34, h: .2, y: 0 }, { z: -.2, w: .42, h: .26, y: 0 }, { z: .7, w: .2, h: .16, y: 0 }, { z: 1.7, w: .03, h: .03, y: 0 }];
  h.push(paint(loft(sec), [.10, .11, .13]));
  enemyDetail(h, n, { sec, seed: 877, count: 46, size: .8, wings: [[[[.3, -.8], [1.35, -1.25], [1.42, -.9], [.38, .5]], .05, 14]], nozzles: [[-.24, 0, -1.0, .2], [.24, 0, -1.0, .2]], cannons: [] });
  for (const s of [-1, 1]) { h.push(paint(plate([[s * .3, -.8], [s * 1.35, -1.25], [s * 1.42, -.9], [s * .38, .5]], .06), [.46, .28, .04]), paint(box(.05, .5, .5, s * .34, .3, -.8, -s * .3), C.H3)); n.push(paint(bar([s * .4, .03, .48], [s * 1.4, .03, -.9], .022), C.OR)); }
  h.push(paint(new THREE.CapsuleGeometry(.13, .5, 4, 12).rotateX(Math.PI / 2).translate(0, .2, .35), [.02, .05, .07]));
  return model(h, n);
};
Object.assign(ENEMY, {
  freighter: { name: 'Cargo armé', hp: 560, speed: 36, turn: .5, rate: 2.6, burst: 1, spread: 5, dmg: 8, r: 13, scale: 5.4, bounty: 260, role: 'far' },
  runner:    { name: 'Contrebandier', hp: 430, speed: 100, turn: 2.6, rate: 3, burst: 1, spread: 0, dmg: 9, r: 4.6, scale: 2.5, bounty: 500, custom: true, role: 'far' }
});
const BRAINS = {
  freighter(e, dt, dist, to, tp, tv, aim) { aim.copy(e.goal || e.p).addScaledVector(e.dir, 40); return 1; },
  /* le fuyard serpente, accélère si on le serre, garde juste assez d'avance pour rester rattrapable */
  runner(e, dt, dist, to, tp, tv, aim) {
    if (dist > 900 && !e.woke) { aim.copy(e.p).addScaledVector(e.dir, 100); return .2; }
    e.woke = true;
    if (!e.goal || e.p.distanceTo(e.goal) < 70 || (e.goalT -= dt) <= 0) {
      e.goalT = 7; e.goal ||= new V3();
      e.goal.copy(e.dir).applyAxisAngle(UP, rand(-1, 1)).setY(clamp(e.dir.y + rand(-.5, .5), -.5, .5)).normalize().multiplyScalar(rand(260, 420)).add(e.p);
      if (env === 'space' && e.home && e.p.distanceTo(e.home) > 2600) e.goal.copy(e.home);
      for (const r of rocks) if (r.p.distanceTo(e.goal) < r.r + 26) e.goal.y += r.r + 40;
    }
    aim.copy(e.goal); swerve(e, aim, dist < 260 ? 55 : 24, 2.1);
    return ST.speed * (dist < 200 ? 1.12 : dist < 420 ? .96 : dist < 700 ? .84 : .7) / e.t.speed;
  }
};
ENEMY_AI.runner = (e, dt, dist, tp, tv) => {
  if (e.fireT > 0 || dist > 420 || !player.alive) return;
  e.fireT = e.t.rate * rand(.8, 1.3) / aggression();
  e.dir.negate(); enemyShoot(e, tp, tv, 0); enemyShoot(e, tp, tv, 0); e.dir.negate();               // tourelle de queue
  Sound.fx.enemyShot();
};

TASKS.chase = {
  enter(rt) { rt.e = null; rt.far = 0; },
  update(rt, dt) {
    const at = atVec(rt.task.at);
    if (!rt.e) {
      if (player.pos.distanceTo(at) > 1500) return;
      const [e] = spawnGroup(['runner'], rt.task.faction, at, 10); rt.e = e; e.home = at; e.dir.copy(at).sub(player.pos).normalize();
      spawnGroup(['fighter', 'drone'], rt.task.faction, at, 90);
      toast('Le contrebandier s’enfuit : rattrapez-le !'); Sound.fx.alarm();
      return;
    }
    if (!rt.e.alive) return completeTask(rt);
    const d = rt.e.p.distanceTo(player.pos);
    rt.far = d > 1050 ? rt.far + dt : Math.max(0, rt.far - dt * 2);
    if (rt.far > 14) failTask(rt, 'Le contrebandier s’est échappé. Il repasse par le même point.');
  },
  exit(rt) { if (rt.e?.alive) removeEnemy(rt.e); },
  marks: rt => rt.e ? [] : [{ p: atVec(rt.task.at), label: 'Contrebandier' }],
  timer: rt => rt.far > 0 ? 14 - rt.far : null
};
TASKS.convoy = {
  enter(rt) { rt.list = null; rt.time = rt.task.time; },
  update(rt, dt) {
    const at = atVec(rt.task.at), d = dataOf(rt);
    if (!rt.list) {
      if (player.pos.distanceTo(at) > 1500) return;
      const dir = at.clone().setY(0).normalize().applyAxisAngle(UP, 1.3), goal = at.clone().addScaledVector(dir, 9000);
      rt.list = Array.from({ length: rt.task.n - (d.n || 0) }, (_, i) => { const e = spawnEnemy('freighter', at.clone().addScaledVector(dir, -i * 95).add(new V3(0, i % 2 ? 16 : -10, 0)), rt.task.faction, { goal, noBounty: false }); e.dir.copy(dir); return e; });
      rt.dir = dir; rt.goal = goal;
      spawnGroup(['fighter', 'fighter', 'drone', 'drone'], rt.task.faction, at.clone().addScaledVector(dir, 60), 90);
      toast('Convoi en vue : détruisez-le avant son saut'); Sound.fx.alarm();
      return;
    }
    if (rt.list.every(e => !e.alive)) return completeTask(rt);
    if ((rt.time -= dt) <= 0) {
      for (const e of rt.list) if (e.alive) { streak(e.p, rt.dir.x * 900, rt.dir.y * 900, rt.dir.z * 900, .5, .6, 1, 2, 3); }
      fx.flash = Math.max(fx.flash, .2); failTask(rt, 'Le convoi a sauté. Le prochain passe bientôt au même endroit.');
    }
  },
  kill(rt, e) { if (rt.list?.includes(e)) { const d = dataOf(rt); d.n = (d.n || 0) + 1; popup(`Cargo ${d.n}/${rt.task.n}`, e.p, '#ffb23e'); } },
  exit(rt) { for (const e of rt.list || []) if (e.alive) removeEnemy(e); },
  marks: rt => rt.list ? rt.list.filter(e => e.alive).map(e => ({ p: e.p, label: 'Cargo' })) : [{ p: atVec(rt.task.at), label: 'Convoi' }],
  count: rt => `${dataOf(rt).n || 0}/${rt.task.n}`,
  timer: rt => rt.list ? rt.time : null
};

/* ---------- Raid : un camp ennemi à raser en rase-mottes ---------- */
const raidList = [];
TARGETS.push(() => raidList); LOCKABLE.push(() => raidList);
const raidGeo = {};
function raidModels() {
  if (raidGeo.base) return raidGeo;
  const oct = (r1, r2, h, y) => new THREE.CylinderGeometry(r1, r2, h, 8).translate(0, y, 0), M = [.24, .25, .28], D = [.09, .095, .11], R = [.42, .07, .03];
  raidGeo.base = model([paint(oct(5.2, 6.4, 3.2, 1.2), M), paint(oct(4.2, 5.2, 1.2, 3.4), D), paint(oct(3.2, 3.8, 2.6, 5.2), M), paint(oct(3.9, 3.9, .5, 6.7), R), ...[0, 1, 2, 3].map(i => paint(box(1.6, 2.6, 2.2, 0, 1, 5.6).rotateY(i * Math.PI / 2 + Math.PI / 4), D))],
    [paint(new THREE.TorusGeometry(3.95, .12, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8).translate(0, 6.4, 0), [3, .35, .1]), ...[0, 1, 2, 3].map(i => paint(box(.7, .3, .1, 0, 2.2, 5.9).rotateY(i * Math.PI / 2), [2.6, 1.1, .2]))]);
  raidGeo.head = model([paint(new THREE.SphereGeometry(2.5, 20, 12, 0, TAU, 0, Math.PI / 2), M), paint(box(3.4, 1.4, 2.6, 0, .9, .4), D), ...[-1, 1].flatMap(s => [paint(new THREE.CylinderGeometry(.34, .42, 6.4, 12).rotateX(Math.PI / 2).translate(s * 1.05, 1.1, 4.2), D), paint(new THREE.CylinderGeometry(.5, .5, .9, 12).rotateX(Math.PI / 2).translate(s * 1.05, 1.1, 7.2), M)])],
    [paint(box(1, .3, .1, 0, 1.75, 1.72), [3, .3, .1]), ...[-1, 1].map(s => paint(hoop(.4, .06, s * 1.05, 1.1, 7.7, 16), [3, .5, .15]))]);
  const tank = [], tn = [];
  for (const [x, z, r, h] of [[-4.6, 0, 3.6, 9], [4.4, 1.5, 3.2, 7.4], [0, -5.6, 2.8, 6.4]]) { tank.push(paint(new THREE.CylinderGeometry(r, r, h, 28).translate(x, h / 2, z), [.48, .46, .42]), paint(new THREE.SphereGeometry(r, 28, 10, 0, TAU, 0, Math.PI / 2).scale(1, .42, 1).translate(x, h, z), [.42, .40, .37]), paint(new THREE.CylinderGeometry(r * 1.015, r * 1.015, .9, 28).translate(x, h * .68, z), R)); tn.push(paint(new THREE.TorusGeometry(r * 1.02, .08, 6, 28).rotateX(Math.PI / 2).translate(x, h * .9, z), [3, 1, .15])); }
  tank.push(paint(bar([-4.6, 1.2, 0], [4.4, 1.2, 1.5], .4), D), paint(bar([-4.6, 1.2, 0], [0, 1.2, -5.6], .4), D), paint(box(15, .8, 13, 0, .1, -1.5), D));
  raidGeo.tank = model(tank, tn);
  return raidGeo;
}
function raidBuild(rt) {
  const g = raidModels(), d = dataOf(rt), r = seeded(rt.task.seed), group = rt.group = new THREE.Group(), mat = hullMaterial([.2, .05, .01], .5, .02), done = d.gone || (d.gone = []);
  let best = null;
  for (let k = 0; k < 26; k++) {                                            // un plateau assez plat, hors de l'eau, loin des bâtiments
    const a = r() * TAU, dist = 600 + r() * 420, x = Math.cos(a) * dist, z = Math.sin(a) * dist, h = heightAt(x, z), hs = [[70, 0], [-70, 0], [0, 70], [0, -70]].map(([i, j]) => heightAt(x + i, z + j));
    const bad = Math.max(...hs, h) - Math.min(...hs, h) + (Math.min(h, ...hs) < 4 ? 400 : 0); if (!best || bad < best.bad) best = { x, z, bad };
  }
  rt.at = new V3(best.x, heightAt(best.x, best.z) + 10, best.z);
  [['tour', 0, -75], ['cuve', 46, -8], ['tour', 88, 36], ['cuve', -50, 14], ['tour', -84, 52], ['tour', 8, 82]].slice(0, rt.task.n).forEach(([kind, dx, dz], i) => {
    if (done.includes(i)) return;
    const x = best.x + dx, z = best.z + dz, y = heightAt(x, z) - .4, o = new THREE.Group(), m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey;
    o.position.set(x, y, z); const parts = kind === 'tour' ? g.base : g.tank;
    const hull = new THREE.Mesh(parts.hull, m); hull.castShadow = hull.receiveShadow = true; o.add(hull, new THREE.Mesh(parts.neon, enemyNeon));
    const head = kind === 'tour' ? new THREE.Group() : null;
    if (head) { const hh = new THREE.Mesh(g.head.hull, m); hh.castShadow = true; head.add(hh, new THREE.Mesh(g.head.neon, enemyNeon)); head.position.y = 6.9; head.rotation.order = 'YXZ'; o.add(head); }
    group.add(o);
    const hp = (kind === 'tour' ? 170 : 240) * (1 + Math.min(G.story, 11) * .05);
    raidList.push({ alive: true, raid: true, i, kind, p: new V3(x, y + (head ? 7 : 5), z), r: head ? 6.5 : 9, hp, max: hp, name: head ? 'Tourelle' : 'Cuve', o, head, mat: m, fireT: rand(1, 3), burst: 0, flash: 0, rt,
      hurt(dmg, at) { if (!this.alive) return; if (style.over > 0) dmg *= 1.4; this.hp -= dmg; this.flash = 1; hitFeedback(this, dmg, this.hp <= 0); Sound.fx.hit(); if (at) sparkAt(at, 1, .6, .3, 3, 20); if (this.hp <= 0) raidDown(this); } });
  });
  clearFlora([[best.x, best.z, 46], ...raidList.filter(t => t.rt === rt).map(t => [t.p.x, t.p.z, 32])]);
  surfGroup.add(group);
}
function raidDown(t) {
  t.alive = false;
  const d = dataOf(t.rt), k = raidList.indexOf(t); if (k >= 0) raidList.splice(k, 1);
  explode(t.p, t.kind === 'cuve' ? 4.6 : 2.4, true); Sound.fx.boom(2.4); fx.hit = .1;
  shatter(raidModels()[t.kind === 'cuve' ? 'tank' : 'base'].hull, t.o.position, t.o.quaternion, 1, tmp3.set(0, 16, 0), 20, 5, 6);
  t.o.removeFromParent(); t.mat.dispose();
  d.gone.push(t.i); addStyle(STYLE_GAIN.kill * 1.5); earn(Math.round(150 * rewardK() * styleK())); popup(`${t.name} ${d.gone.length}/${t.rt.task.n}`, t.p, '#ffb23e');
  if (t.kind === 'cuve') for (const o of [...raidList]) if (o.p.distanceTo(t.p) < 74) pendingHurt.push({ t: .35 + Math.random() * .3, o, d: 190 });     // la cuve emporte ses voisines
}
const pendingHurt = [];
function raidClear(rt) { for (const t of [...raidList]) if (t.rt === rt) { t.o.removeFromParent(); t.mat.dispose(); raidList.splice(raidList.indexOf(t), 1); } rt.group?.removeFromParent(); rt.group = null; rt.at = null; pendingHurt.length = 0; }
TASKS.raid = {
  onSurface: true,
  enter(rt) { rt.group = null; dataOf(rt).gone ||= []; },
  update(rt, dt) {
    const on = env === 'surface' && air.arrived && planetHere?.id === rt.task.planet;
    if (!on) { if (rt.group) raidClear(rt); return; }
    if (!rt.group) { raidBuild(rt); rt.help = false; toast('Camp repéré : volez bas pour échapper aux tourelles'); }
    for (let i = pendingHurt.length - 1; i >= 0; i--) if ((pendingHurt[i].t -= dt) <= 0) { const h = pendingHurt.splice(i, 1)[0]; h.o.hurt(h.d, h.o.p); }
    const d = dataOf(rt), low = player.pos.y - heightAt(player.pos.x, player.pos.z) < 26;
    if (!rt.help && d.gone.length >= Math.floor(rt.task.n / 2)) { rt.help = true; spawnGroup(['fighter', 'drone', 'drone'], rt.task.faction, rt.at.clone().add(new V3(0, 90, 0)), 80); toast('Renforts ennemis en approche'); Sound.fx.alarm(); }
    for (const t of [...raidList]) {
      t.flash = Math.max(0, t.flash - dt * 6); t.mat.emissive.setRGB(1, .6, .35).multiplyScalar(t.flash * .2);
      if (!t.head) continue;
      const dist = t.p.distanceTo(player.pos); tmp.copy(player.pos).addScaledVector(player.vel, dist / 270).sub(t.p);
      t.head.rotation.y = dampAngle(t.head.rotation.y, Math.atan2(tmp.x, tmp.z), 3, dt); t.head.rotation.x = damp(t.head.rotation.x, -clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -.1, 1.2), 3, dt);
      if (!player.alive || dist > (low ? 330 : 620) || squad.shaken > 0) continue;
      t.fireT -= dt;
      if (t.fireT <= 0) { t.burst = 4; t.fireT = 3.1 / aggression() * rand(.8, 1.3); t.bt = 0; }
      if (t.burst > 0 && (t.bt -= dt) <= 0) {
        t.bt = .13; t.burst--; tmp2.set(t.burst % 2 ? 1.05 : -1.05, 1.1, 8).applyEuler(t.head.rotation).add(t.o.position); tmp2.y += 6.9;
        tmp3.copy(tmp).normalize().add(tmp4.randomDirection().multiplyScalar(.018)).normalize().multiplyScalar(300);
        spawnBolt(tmp2, tmp3, 0, 1.1, 8 * aggression()); if (dist < 420) Sound.fx.enemyShot();
      }
    }
    if (d.gone.length >= rt.task.n) { style.wordT = 0; completeTask(rt); }
  },
  exit(rt) { raidClear(rt); },
  surfMarks: rt => raidList.length > 1 && player.pos.distanceTo(rt.at) > 420 ? [{ p: rt.at, label: 'Camp ennemi' }] : raidList.map(t => ({ p: t.p, label: t.name })),
  marks: rt => { const p = planetById(rt.task.planet); return [{ p: p.pos, label: p.name }]; },
  count: rt => `${dataOf(rt).gone?.length || 0}/${rt.task.n}`
};

/* ---------- Fabrique ---------- */
CONTRACT_KINDS.port.push('escorte', 'raid', 'poursuite'); CONTRACT_KINDS.forge.push('convoi', 'raid'); CONTRACT_KINDS.relais.push('poursuite', 'raid');
CONTRACT_KINDS.repaire.push('convoi', 'poursuite', 'convoi'); CONTRACT_KINDS.citadelle.push('poursuite', 'raid', 'convoi');
const RAID_WORLDS = ['verdance', 'ossane', 'boree', 'cendre', 'scorie', 'mycene'];
const NEW_CONTRACTS = {
  poursuite: (h, base, around, r) => ({ ...base, title: 'Poursuite : le contrebandier', desc: 'Un pilote rapide transporte des données volées. Collez-lui au train : ses réacteurs sont son point faible.', reward: round10(1700 + r() * 500),
    stages: [{ type: 'chase', at: arr(around(h.pos, 2400, 3800)), faction: base.foe, text: 'Rattrapez et abattez le contrebandier' }] }),
  convoi: (h, base, around, r) => { const n = 2 + Math.floor(r() * 2); return { ...base, title: 'Embuscade : convoi ennemi', desc: `${n} cargos armés et leur escorte. Ils sautent en hyperespace au bout de deux minutes.`, reward: round10(1500 + n * 520),
    stages: [{ type: 'convoy', at: arr(around(h.pos, 2800, 4400)), n, time: 120, faction: base.foe, text: 'Détruisez les cargos du convoi' }] }; },
  raid: (h, base, around, r, worlds) => { const list = worlds.filter(p => RAID_WORLDS.includes(p.id)), p = list[Math.floor(r() * list.length)], n = 4 + Math.floor(r() * 3); return { ...base, title: `Raid : camp ennemi sur ${p.name}`, desc: `${n} installations à raser au sol. Volez bas : les tourelles portent moins loin.`, reward: round10(2100 + n * 180 + h.pos.distanceTo(p.pos) * .03),
    stages: [{ type: 'raid', planet: p.id, n, seed: Math.floor(r() * 1e6), faction: base.foe, text: `Rasez le camp ennemi (${p.name})` }] }; },
  escorte: (h, base) => ({ ...base, title: 'Escorte : le Bellérophon', desc: 'Le cargo part vers le large, et des pillards le savent. Trois assauts à repousser.', reward: 2600,
    stages: [{ type: 'escort', station: h.id, text: 'Escortez le Bellérophon' }] })
};
/* prime facultative : une façon de jouer, pas une obligation */
const BONUS = {
  intact: 'Prime +35 % : sans abîmer la coque', elan: 'Prime +35 % : atteindre l’élan Fulgurant', surcharge: 'Prime +35 % : déclencher une surcharge', crit: 'Prime +35 % : abattre trois appareils en dérive'
};
const FIGHTS = new Set(['prime', 'sauvetage', 'poursuite', 'convoi', 'raid', 'escorte']);
function withBonus(c, r) { const list = FIGHTS.has(c.kind) ? ['intact', 'elan', 'surcharge', 'crit'] : ['intact']; if (c.kind !== 'course' && c.kind !== 'minage') c.bonus = list[Math.floor(r() * list.length)]; return c; }
const bonusState = () => G?.contract?.bonus && !G.contract.bonusLost ? G.contract : null;
function bonusWon(c) { c.bonusOk = true; popup('PRIME OBTENUE', tmp4.copy(player.pos).setY(player.pos.y + 9), '#ffc040'); Sound.fx.perfect(); }
hook('damage', () => { const c = bonusState(); if (c?.bonus === 'intact' && player.hull < ST.hull - .5 && player.shield <= 0) { c.bonusLost = true; toast('Prime perdue : coque touchée'); } });
hook('enemyKilled', () => { const c = bonusState(); if (c?.bonus === 'crit' && !c.bonusOk && (drift.on || drift.kick > 0) && (c.drifts = (c.drifts || 0) + 1) >= 3) bonusWon(c); });
hook('flight', () => { const c = bonusState(); if (!c || c.bonusOk) return; if (c.bonus === 'elan' && style.v >= 72 && style.over <= 0 || c.bonus === 'surcharge' && style.over > 0) bonusWon(c); });
const bonusK = c => c.bonus && !c.bonusLost && (c.bonusOk || c.bonus === 'intact') ? 1.35 : 1;
