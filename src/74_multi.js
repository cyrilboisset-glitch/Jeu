/* ============================================================ À plusieurs : classement entre amis, pilotes en direct, arène en coopération.
   Tout passe par les capacités de la page (db, room, user). Sans elles, le jeu reste entier en solo.
   Rien n'est publié sans un réglage explicite, et tout ce qui vient des autres est vérifié avant usage. */
const NET_KEY = 'nd6.net', COOP_KEY = 'nd6.coop', BOARD_MAX = 30, GHOST_MAX = 6;
const netCfg = readKey(NET_KEY, { share: false, live: false });
const saveNetCfg = () => store.set(NET_KEY, JSON.stringify(netCfg));
const net = { state: 'off', db: null, room: null, user: null, uid: null, peers: [], ghosts: new Map(), names: {}, tab: 'board', cat: 'arena',
              board: [], boardState: '', unsub: null, writing: false, again: false, denied: false, sent: false, sig: '', ui: 0 };
const coop = { role: null, host: null, join: 0, down: 0, perkT: 0, gone: 0, paused: false, lastPh: '', rr: 0, nextId: 0, bossN: 0, bossRef: null,
               dmg: {}, bdmg: { n: 0, d: {} }, applied: new Map(), puppets: new Map(), clock: 0 };

let netPromise = null;
function netConnect() {
  if (netPromise) return netPromise;
  net.state = 'wait';
  setTimeout(() => { if (net.state === 'wait') { net.state = 'none'; renderMulti(); } }, 12000);
  return netPromise = Promise.all([claudeCap('db'), claudeCap('room'), claudeCap('user')]).then(async ([db, room, user]) => {
    Object.assign(net, { db, room, user });
    net.uid = user ? await Promise.resolve(user.id()).catch(() => null) : null;
    if (room) {
      room.onPeers(c => { net.peers = c.peers; }, () => { net.room = null; net.peers = []; });
      setInterval(netTick, 90);
    }
    net.state = db || room ? 'on' : 'none';
    if (!$('multi').classList.contains('hidden')) watchBoard();
    renderMulti(); syncScores();
  }).catch(() => { net.state = 'none'; renderMulti(); });
}

/* ---------- Classement ---------- */
const CATS = {
  arena: ['Arène', r => r.arena, r => `${fmt(r.arena)} · vague ${r.wave}`],
  coop: ['Coopération', r => r.coop, r => `vague ${r.coop}`],
  daily: ['Défi du jour', r => r.day === today() ? r.daily : 0, r => fmt(r.daily)],
  rush: ['Boss à la chaîne', r => r.rush ? 1e7 - r.rush : 0, r => fmtTime(r.rush)],
  story: ['Histoire', r => r.ng * 100 + r.chapter, r => `${r.ng ? `partie+ ${r.ng} · ` : ''}${r.chapter} chapitres`]
};
const posNum = (v, max = 1e9) => Number.isFinite(+v) && +v > 0 ? Math.min(+v, max) : 0;
function cleanRecord(d) {
  d = d || {};
  return { arena: Math.round(posNum(d.arena)), wave: Math.round(posNum(d.wave, 999)), coop: Math.round(posNum(d.coop, 999)), rush: posNum(d.rush, 36000),
           day: /^\d{4}-\d\d-\d\d$/.test(d.day) ? d.day : '', daily: Math.round(posNum(d.daily)), chapter: Math.round(posNum(d.chapter, 99)), ng: Math.round(posNum(d.ng, 99)) };
}
function myRecords() {
  const a = arenaBest(), r = readKey(RUSH_KEY, { time: 0 }), d = readKey(DAILY_KEY, { day: '', score: 0 }), c = readKey(COOP_KEY, { wave: 0 }), s = loadSave();
  return cleanRecord({ arena: a.score, wave: a.wave, coop: c.wave, rush: r.time, day: d.day, daily: d.score, chapter: s?.story, ng: s?.ng });
}
function mergeRecords(a, b) {                       // le meilleur des deux : un record ne recule jamais
  const day = a.day > b.day ? a.day : b.day, story = (a.ng * 100 + a.chapter) > (b.ng * 100 + b.chapter) ? a : b;
  return { arena: Math.max(a.arena, b.arena), wave: Math.max(a.wave, b.wave), coop: Math.max(a.coop, b.coop),
           rush: a.rush && b.rush ? Math.min(a.rush, b.rush) : a.rush || b.rush,
           day, daily: Math.max(a.day === day ? a.daily : 0, b.day === day ? b.daily : 0), chapter: story.chapter, ng: story.ng };
}
async function syncScores() {                       // une seule écriture à la fois, et seulement si quelque chose change
  if (!netCfg.share || !net.db || !net.uid) return;
  if (net.writing) { net.again = true; return; }
  net.writing = true;
  try {
    const ref = net.db.doc('scores/' + net.uid), snap = await ref.get(), old = snap.exists ? cleanRecord(snap.data()) : null;
    const next = old ? mergeRecords(old, myRecords()) : myRecords();
    if (!old || Object.keys(next).some(k => next[k] !== old[k])) await ref.set(next);
    net.denied = false;
  } catch (e) { net.denied = e?.code === 'invalid_argument'; }
  net.writing = false;
  if (net.again) { net.again = false; syncScores(); }
  renderMulti();
}
async function setShare(on) {
  netCfg.share = on; saveNetCfg(); renderMulti();
  if (!net.db || !net.uid) return;
  if (on) return syncScores();
  try { await net.db.doc('scores/' + net.uid).delete(); } catch { toast('Impossible de retirer vos records pour l’instant'); }
}
function watchBoard() {
  if (net.unsub || !net.db) return;
  net.boardState = 'load';
  const timer = setTimeout(() => { if (net.boardState === 'load') { net.boardState = 'slow'; renderMulti(); } }, 10000);
  net.unsub = net.db.collection('scores').limit(200).onSnapshot(snap => {
    clearTimeout(timer);
    net.board = snap.docs.map(d => ({ id: d.id, ...cleanRecord(d.data()) }));
    net.boardState = 'ok';
    resolveNames(net.board.map(r => r.id));
    renderMulti();
  }, () => { clearTimeout(timer); net.boardState = 'error'; net.unsub = null; renderMulti(); });
}
function resolveNames(ids) {
  const missing = ids.filter(id => id && !(id in net.names));
  if (!missing.length || !net.user) return;
  for (const id of missing) net.names[id] = '';
  Promise.resolve(net.user.profiles(missing)).then(ps => { for (const id of missing) net.names[id] = ps?.[id]?.name || ''; renderMulti(); }).catch(() => {});
}
const peerName = p => (p.by && net.names[p.by]) || 'Pilote ' + p.peer.slice(0, 3).toUpperCase();

/* ---------- Présence : ce que je montre aux autres ---------- */
const myPeer = () => net.peers.find(p => p.sameTab)?.peer || null;
const others = () => net.peers.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence?.nd === 1);
const teammates = () => { const me = myPeer(); return others().filter(p => p.presence.co?.r === 'g' && p.presence.co.to === me).slice(0, 3); };
const hostPeer = () => others().find(p => p.peer === coop.host && p.presence.co?.r === 'h') || null;
const crewSize = () => !coop.role ? 1 : coop.role === 'host' ? 1 + teammates().length : 2 + others().filter(p => p.presence.co?.to === coop.host).length;
const worldTag = () => !G.arena ? 'story' : coop.role ? 'c:' + (coop.role === 'host' ? myPeer() : coop.host) : 'solo';
const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
const ENEMY_TYPES = () => Object.keys(ENEMY), FACTIONS_NET = ['pirates', 'consortium', 'choir'];
const EMPTY_PRESENCE = { nd: null, w: null, s: null, p: null, q: null, sh: null, pa: null, pc: null, hp: null, b: null, f: null, co: null };

function coopPresence() {
  if (!coop.role || !G.arena || G.arena.kind !== 'coop') return null;
  const A = G.arena, down = coop.down > 0 || mode === 'dead' || mode === 'arenaover' ? 1 : 0;
  if (coop.role === 'guest') return { r: 'g', to: coop.host, j: coop.join, d: { ...coop.dmg }, bd: { n: coop.bdmg.n, d: { ...coop.bdmg.d } }, dn: down };
  const types = ENEMY_TYPES();
  const e = enemies.filter(x => x.alive).slice(0, 24).map(x => {
    x.netId ||= ++coop.nextId;
    return [x.netId, types.indexOf(x.type), FACTIONS_NET.indexOf(x.faction), Math.round(x.p.x), Math.round(x.p.y), Math.round(x.p.z), Math.max(1, Math.round(x.hp / x.max * 100)), x.tgt || 0];
  });
  let b = null;
  if (boss.active) {
    if (coop.bossRef !== boss.parts) { coop.bossRef = boss.parts; coop.bossN++; }
    b = { n: coop.bossN, k: boss.kind, p: [r1(boss.pos.x), r1(boss.pos.y), r1(boss.pos.z)], q: boss.q.toArray().map(r3), sh: boss.shielded ? 1 : 0, ph: boss.phase,
          hp: boss.parts.map(p => p.alive ? Math.max(1, Math.round(p.hp / p.max * 100)) : 0) };
  }
  return { r: 'h', w: A.wave, ph: mode === 'arenaover' || mode === 'dead' ? 'over' : A.phase, sc: A.score, pz: mode === 'pause' ? 1 : 0, dn: down, e, b };
}
function netTick() {
  const room = net.room;
  if (!room || !G) return;
  if (mode === 'title' && coop.role) leaveCoop();
  if (!netCfg.live && !coop.role) {
    if (net.sent) { net.sent = false; room.presence(EMPTY_PRESENCE).catch(() => {}); }
    return;
  }
  const visible = env === 'space' && player.alive && coop.down <= 0 && (mode === 'flight' || mode === 'pause' || mode === 'map');
  net.sent = true;
  room.presence({
    nd: 1, w: worldTag(), s: here(), p: visible ? [r1(player.pos.x), r1(player.pos.y), r1(player.pos.z)] : null, q: player.q.toArray().map(r3),
    sh: G.ship, pa: G.paint, pc: G.paint === 'perso' && G.custom ? { ...G.custom } : null, hp: Math.round(clamp(player.hull / ST.hull, 0, 1) * 100),
    b: player.boosting || player.cruise === 'on' ? 1 : 0, f: player.fireT > 0 && coop.down <= 0 ? 1 : 0, co: coopPresence()
  }).catch(() => {});
}

/* ---------- Les autres vaisseaux ---------- */
const vec3In = a => Array.isArray(a) && a.length === 3 && a.every(v => Number.isFinite(v) && Math.abs(v) < 1e6) ? new V3(...a) : null;
const quatIn = a => Array.isArray(a) && a.length === 4 && a.every(Number.isFinite) ? new Quat(...a).normalize() : null;
function paintOf(id, c) {
  if (id === 'perso' && c && ['hull', 'armor', 'accent', 'neon', 'neon2'].every(k => /^#[0-9a-f]{6}$/i.test(c[k]))) {
    const int = h => parseInt(h.slice(1), 16), hdr = h => { const k = new THREE.Color(h); return [k.r * 3.1 + .05, k.g * 3.1 + .05, k.b * 3.1 + .05]; };
    return { id, hull: int(c.hull), armor: int(c.armor), accent: int(c.accent), neon: hdr(c.neon), neon2: hdr(c.neon2) };
  }
  return PAINTS.find(x => x.id === id && id !== 'perso') || PAINTS[0];
}
function makeGhost(shipId, paintId, custom) {
  const def = Object.hasOwn(SHIP_MODELS, shipId) ? SHIP_MODELS[shipId] : SHIP_MODELS.pie;
  const group = new THREE.Group(), body = assembleShip(def.build(), paintOf(paintId, custom));
  body.scale.setScalar(def.scale);
  group.add(body);
  def.engines.forEach((e, i) => {
    const glow = new THREE.Mesh(quadGeo, glowMaterial('#1aa8ff', .9));
    glow.position.copy(e).multiplyScalar(def.scale); glow.position.z += .05;
    glow.scale.setScalar(def.engineR[i] * 3.6 * def.scale);
    group.add(glow);
  });
  actors.add(group);
  return { group, pos: new V3(), target: null, vel: new V3(), q: new Quat(), tq: new Quat(), at: 0, data: null, look: '', name: '', hp: 1, down: false };
}
function removeGhost(key) {
  const g = net.ghosts.get(key);
  if (!g) return;
  actors.remove(g.group); disposeGroup(g.group);
  net.ghosts.delete(key);
}
function updateGhosts(dt) {
  if (!net.room || !G) return;
  const world = worldTag(), seen = new Set(), now = performance.now() / 1000, system = here();
  if (world !== 'solo' && env === 'space' && mode !== 'title') for (const peer of others()) {
    if (seen.size >= GHOST_MAX) break;
    const d = peer.presence, p = vec3In(d.p), q = quatIn(d.q);
    if (d.w !== world || d.s !== system || !p || !q) continue;
    const look = `${d.sh}/${d.pa}/${d.pc ? Object.values(d.pc).join() : ''}`;
    let g = net.ghosts.get(peer.peer);
    if (!g || g.look !== look) { removeGhost(peer.peer); g = makeGhost(d.sh, d.pa, d.pc); g.look = look; g.pos.copy(p); g.q.copy(q); net.ghosts.set(peer.peer, g); }
    if (d !== g.data) {
      if (g.target) g.vel.subVectors(p, g.target).divideScalar(Math.max(.06, now - g.at)).clampLength(0, 900);
      g.data = d; g.target = p; g.tq.copy(q); g.at = now;
    }
    resolveNames([peer.by]);
    g.name = peerName(peer);
    g.hp = clamp((+d.hp || 0) / 100, 0, 1);
    tmp.copy(g.target).addScaledVector(g.vel, Math.min(.25, now - g.at));
    if (g.pos.distanceToSquared(tmp) > 160000) g.pos.copy(tmp); else g.pos.lerp(tmp, 1 - Math.exp(-10 * dt));
    g.q.slerp(g.tq, 1 - Math.exp(-10 * dt));
    g.group.position.copy(g.pos); g.group.quaternion.copy(g.q);
    if (d.f && Math.random() < dt * 14) {                       // ses tirs, pour l'œil seulement
      tmp2.set(0, 0, -1).applyQuaternion(g.q);
      sparks.spawn(g.pos.x + tmp2.x * 3, g.pos.y + tmp2.y * 3, g.pos.z + tmp2.z * 3, tmp2.x * 420, tmp2.y * 420, tmp2.z * 420, .4, .9, .2, 1.2, 1.6, 0);
    }
    seen.add(peer.peer);
  }
  for (const key of [...net.ghosts.keys()]) if (!seen.has(key)) removeGhost(key);
}
hook('always', updateGhosts);
hook('markers', () => {
  for (const g of net.ghosts.values()) if (g.pos.distanceTo(player.pos) > 25) mark(g.pos, 'place', g.name, '#4dffa6', !!coop.role, true, g.hp < 1 ? g.hp : undefined);
});

/* ---------- Coopération : l'hôte fait tourner la partie, les invités la rejoignent ---------- */
function startCoop() {
  closeMulti();
  show('arenaover', false);
  leaveCoop();
  startArena('coop');
  Object.assign(coop, { role: 'host', nextId: 0, bossN: 0, bossRef: null, rr: 0 });
  coop.applied.clear();
}
function joinCoop(peer) {
  closeMulti();
  show('arenaover', false);
  leaveCoop();
  startArena('coop');
  Object.assign(coop, { role: 'guest', host: peer, join: Date.now() % 1e9, gone: 0, lastPh: '', bdmg: { n: 0, d: {} } });
  coop.dmg = {};
  G.arena.phase = 'guest';
}
function leaveCoop() {
  for (const e of coop.puppets.values()) if (e.alive) removeEnemy(e);
  coop.puppets.clear();
  if (coop.role && boss.active) removeBoss();
  Object.assign(coop, { role: null, host: null, down: 0, perkT: 0, paused: false, dmg: {}, bdmg: { n: 0, d: {} } });
  $('perks').classList.remove('live');
}
hook('reset', leaveCoop);

function coopDown() {                              // à plusieurs, on ne meurt pas tant qu'un équipier tient
  if (!coop.role || !G.arena || G.arena.kind !== 'coop') return false;
  const mateUp = coop.role === 'host' ? teammates().some(m => !m.presence.co.dn) : !!hostPeer() && !hostPeer().presence.co.dn;
  if (!mateUp) return false;
  if (coop.down > 0) return true;
  coop.down = 6; player.invuln = 8;
  explode(player.pos, 2.4, true); Sound.fx.boom(2);
  shipRoot.visible = false; fx.trauma = 1;
  banner('VAISSEAU HORS SERVICE', 'Vos équipiers tiennent : retour dans 6 s', '#ff3a5e', 3000);
  return true;
}
function coopStep(dt) {
  const A = G.arena;
  if (!coop.role || !A || A.kind !== 'coop' || mode !== 'flight') return;
  if (coop.down > 0) {
    coop.down -= dt;
    player.invuln = Math.max(player.invuln, .5); player.fireT = player.missileT = .3;
    shipRoot.visible = false;
    if (coop.down <= 0) {
      player.hull = ST.hull * .6; player.shield = ST.shield; player.invuln = 2.5; shipRoot.visible = true;
      banner('Réparé', 'De retour au combat', '#4dffa6', 1600); Sound.fx.level();
    }
  }
  if (coop.perkT > 0) {
    if ($('perks').classList.contains('hidden')) coop.perkT = 0;
    else if ((coop.perkT -= dt) <= 0 && A.offer.length) { A.armed = 0; choosePerk(A.offer[0].id); }
  }
  if (coop.role === 'host') hostStep(); else guestStep(dt);
}
hook('flight', coopStep);

function hostStep() {
  const mates = teammates(), up = mates.filter(m => !m.presence.co.dn).map(m => m.peer);
  G.arena.mods = [{ count: 1 + .35 * mates.length, hp: 1 + .3 * mates.length }];     // la vague grossit avec l'équipage
  const targets = coop.down > 0 && up.length ? up : [null, ...up];
  for (const e of enemies) if (e.tgt === undefined || (e.tgt && !up.includes(e.tgt)) || (!e.tgt && coop.down > 0 && up.length)) e.tgt = targets[coop.rr++ % targets.length];
  for (const m of mates) {                          // les dégâts des invités arrivent en totaux : un message perdu ne perd rien
    const co = m.presence.co, key = m.peer + ':' + co.j;
    let done = coop.applied.get(key);
    if (!done) coop.applied.set(key, done = { e: {}, n: 0, b: {} });
    for (const [id, total] of Object.entries(co.d || {}).slice(0, 40)) {
      const delta = posNum(total) - (done.e[id] || 0);
      if (delta <= 0) continue;
      done.e[id] = posNum(total);
      const e = enemies.find(x => x.netId === +id && x.alive);
      if (e) hurtEnemy(e, Math.min(delta, e.max), null);
    }
    if (co.bd && boss.active && co.bd.n === coop.bossN) {
      if (done.n !== co.bd.n) { done.n = co.bd.n; done.b = {}; }
      for (const [i, total] of Object.entries(co.bd.d || {}).slice(0, 16)) {
        const part = boss.parts[+i], delta = posNum(total) - (done.b[i] || 0);
        if (!part?.alive || delta <= 0) continue;
        done.b[i] = posNum(total);
        hurtBoss(part, Math.min(delta, part.max), part.p);
      }
    }
  }
  if (coop.down > 0 && !up.length) { coop.down = 0; player.hull = 0; player.invuln = 0; shipRoot.visible = true; killPlayer(); }
}
function guestStep(dt) {
  const A = G.arena, host = hostPeer();
  if (!host) {
    if ((coop.gone += dt) > 6) { toast('L’hôte a quitté la partie'); endCoopRun(); }
    return;
  }
  coop.gone = 0;
  const co = host.presence.co;
  coop.paused = !!co.pz;
  A.score = Math.round(posNum(co.sc));
  const wave = Math.round(posNum(co.w, 999));
  if (wave !== A.wave) { A.wave = wave; if (wave) { Sound.fx.alarm(); banner(`VAGUE ${wave}`, 'En équipe', '#ff9a2e', 1700); } }
  if (co.ph === 'over') return endCoopRun();
  if (co.ph !== coop.lastPh) { coop.lastPh = co.ph; if (co.ph === 'clear') openPerks(); }
  const at = vec3In(host.presence.p);
  if (at && player.pos.distanceTo(at) > 2500) {            // l'hôte a sauté : on le rejoint
    player.pos.copy(at).add(tmp.randomDirection().multiplyScalar(90));
    clearProjectiles(); resetTrails();
    fx.flash = .8; fx.flashColor.set(.6, .9, 1); fx.aberr = 1; Sound.fx.drop();
  }
  syncPuppets(Array.isArray(co.e) ? co.e.slice(0, 24) : []);
  syncBoss(co.b);
}
function syncPuppets(list) {
  const types = ENEMY_TYPES(), alive = new Set(), now = performance.now() / 1000, me = myPeer();
  for (const row of list) {
    if (!Array.isArray(row)) continue;
    const [id, ti, fi, x, y, z, hp, tgt] = row, at = vec3In([x, y, z]), type = types[ti], faction = FACTIONS_NET[fi];
    if (!at || !type || !faction || !Number.isFinite(id)) continue;
    alive.add(id);
    let e = coop.puppets.get(id);
    if (!e) {
      e = spawnEnemy(type, at, faction, { puppet: true, netId: id, noBounty: true, goal: at.clone(), gv: new V3(), gt: now });
      coop.puppets.set(id, e);
    } else if (!e.goal.equals(at)) {
      e.gv.subVectors(at, e.goal).divideScalar(Math.max(.06, now - e.gt)).clampLength(0, 400);
      e.goal.copy(at); e.gt = now;
    }
    e.mine = tgt === me;
    e.hp = Math.min(e.hp, e.max * clamp((+hp || 0) / 100, 0, 1)) || 1;
  }
  for (const [id, e] of coop.puppets) {
    if (alive.has(id)) continue;
    if (e.alive) {                                     // abattu chez l'hôte : il explose ici aussi
      explode(e.p, e.type === 'bomber' || e.type === 'carrier' ? 2.4 : 1.3, false); Sound.fx.boom(1.1);
      if (coop.dmg[id]) G.arena.kills++;
      removeEnemy(e);
    }
    coop.puppets.delete(id); delete coop.dmg[id];
  }
}
function updatePuppet(e, dt) {                        // ennemi « marionnette » : position de l'hôte, tirs contre soi
  const want = tmp.copy(e.goal).addScaledVector(e.gv, clamp(performance.now() / 1000 - e.gt, 0, .3));
  if (e.p.distanceToSquared(want) > 250000) e.p.copy(want); else e.p.lerp(want, 1 - Math.exp(-9 * dt));
  e.v.copy(e.gv);
  if (e.gv.lengthSq() > 25) e.dir.lerp(tmp3.copy(e.gv).normalize(), Math.min(1, 5 * dt)).normalize();
  if (e.mine) e.dir.lerp(tmp3.subVectors(player.pos, e.p).normalize(), Math.min(1, 2 * dt)).normalize();
  lookQuat(tmp3.copy(e.p).add(e.dir), e.p, e.group.quaternion);
  if (e.stun > 0) { e.stun -= dt; e.burst = 0; return; }
  if (coop.paused || coop.down > 0 || !player.alive) return;
  e.fireT -= dt;
  if (e.burst > 0 && (e.burstT -= dt) <= 0) { e.burst--; e.burstT = .14; enemyShoot(e, player.pos, player.vel, 0); }
  if (e.fireT > 0 || e.t.custom) return;
  apRel.subVectors(player.pos, e.p);
  const dist = apRel.length() || 1;
  if (dist < 520 && apRel.dot(e.dir) / dist > .88) {
    e.fireT = e.t.rate * rand(.85, 1.35) / aggression() * (e.mine ? 1 : 2);
    e.dmgK = .65 + G.arena.wave * .045;
    if (e.t.spread) enemyShoot(e, player.pos, player.vel, e.t.spread); else { e.burst = e.t.burst; e.burstT = 0; }
    if (dist < 380) Sound.fx.enemyShot();
  } else e.fireT = .25;
}
function syncBoss(b) {
  if (!b || !Object.hasOwn(BOSSES, b.k)) {
    if (boss.active && boss.puppet && boss.phase === 'fight') killBoss();
    return;
  }
  const at = vec3In(b.p), q = quatIn(b.q);
  if (!at || !q || !Array.isArray(b.hp)) return;
  if (b.n !== coop.bdmg.n) {
    if (b.ph !== 'fight') return;
    if (boss.active) removeBoss();
    spawnBoss(b.k, at);
    boss.puppet = true; boss.q.copy(q);
    coop.bdmg = { n: b.n, d: {} };
  }
  if (!boss.active || boss.phase !== 'fight') return;
  boss.pos.lerp(at, .2); boss.q.slerp(q, .2);
  if (boss.shielded && !b.sh) { banner('NOYAU EXPOSÉ', boss.def.exposed || 'Visez le cœur', '#ff9a2e', 2200); }
  boss.shielded = !!b.sh;
  boss.parts.forEach((p, i) => {
    const k = clamp((+b.hp[i] || 0) / 100, 0, 1);
    if (p.alive && k <= 0 && !p.core) { explode(p.p, 4, true); Sound.fx.boom(2); }
    p.alive = k > 0;
    p.hp = p.alive ? Math.min(p.hp, p.max * k) || p.max * k : 0;
    if (!p.core) p.turret.group.visible = p.alive;
  });
  if (b.ph === 'dying') killBoss();
}
function coopHit(e, dmg, at) {                        // chez l'invité, on note les dégâts : l'hôte les applique
  if (!e.alive) return;
  coop.dmg[e.netId] = Math.round((coop.dmg[e.netId] || 0) + dmg);
  e.hp = Math.max(1, e.hp - dmg); e.flash = 1;
  hitFeedback(e, dmg, false);
  if (at) for (let i = 0; i < 3; i++) sparks.spawn(at.x, at.y, at.z, rand(-18, 18), rand(-18, 18), rand(-18, 18), rand(.12, .3), .5, 1, .6, .25, 3);
  Sound.fx.hit();
}
function coopHitBoss(part, dmg, at) {
  const i = boss.parts.indexOf(part);
  coop.bdmg.d[i] = Math.round((coop.bdmg.d[i] || 0) + dmg);
  part.hp = Math.max(1, part.hp - dmg); part.flash = 1;
  hitFeedback(part, dmg, false);
  sparkAt(at, 1, .6, .25, 3, 26);
  Sound.fx.hit();
}
function endCoopRun() {
  if (mode !== 'flight') return;
  for (const e of coop.puppets.values()) if (e.alive) removeEnemy(e);
  coop.puppets.clear();
  if (boss.active) removeBoss();
  stopBeam(); clearProjectiles();
  shipRoot.visible = true; show('perks', false);
  arenaOver();
  leaveCoop();
}
hook('arenaOver', () => syncScores());

/* ---------- L'écran « À plusieurs » ---------- */
function openMulti(tab) {
  if (tab) net.tab = tab;
  net.sig = '';
  for (const id in net.names) if (!net.names[id]) delete net.names[id];
  $('multititle').innerHTML = neonText('À PLUSIEURS');
  show('multi', true);
  netConnect(); watchBoard(); renderMulti();
  clearInterval(net.ui);
  net.ui = setInterval(renderMulti, 700);
}
function closeMulti() {
  show('multi', false);
  clearInterval(net.ui);
  net.unsub?.(); net.unsub = null;
}
function netUnavailable() {
  if (net.state === 'wait') return 'Connexion…';
  if (net.state === 'none') return 'Indisponible ici. Le jeu à plusieurs fonctionne quand cette page est ouverte sur claude.ai par des personnes connectées, avec qui elle est partagée.';
  return '';
}
function multiModel() {                              // ce que l'écran doit montrer, sous forme de données
  const out = [], note = text => out.push({ note: text }), buttons = list => out.push({ buttons: list });
  const problem = netUnavailable();
  if (net.tab === 'board') {
    buttons(Object.entries(CATS).map(([id, c]) => ({ act: 'cat', arg: id, text: c[0], on: net.cat === id })));
    const [, value, label] = CATS[net.cat], mine = myRecords();
    if (problem) note(problem);
    else if (!net.db) note('Le classement n’est pas disponible pour vous sur cette page.');
    else if (net.boardState === 'load') note('Chargement du classement…');
    else if (net.boardState === 'slow') note('Le classement ne répond pas encore.');
    else if (net.boardState === 'error') note('Le classement n’a pas pu être lu.');
    else {
      const rows = net.board.filter(r => value(r) > 0).sort((a, b) => value(b) - value(a)).slice(0, BOARD_MAX);
      if (!rows.length) note('Personne n’a encore publié de record ici.');
      rows.forEach((r, i) => out.push({ row: [`${i + 1}.`, (net.names[r.id] || 'Pilote') + (r.id === net.uid ? ' (vous)' : ''), label(r)], me: r.id === net.uid }));
    }
    note(`Votre record sur cet appareil : ${value(mine) > 0 ? label(mine) : 'aucun'}`);
    if (net.db && net.uid) {
      buttons([{ act: 'share', text: `Publier mes records : ${netCfg.share ? 'oui' : 'non'}`, on: netCfg.share }]);
      note(net.denied ? 'Publication refusée : la page doit vous être partagée avec le droit d’interagir (Contributeur).'
        : netCfg.share ? 'Votre nom claude.ai et vos records sont visibles par les personnes qui ouvrent cette page. « Non » les retire.'
        : 'Rien n’est publié tant que ce réglage est sur « non ».');
    }
  } else if (net.tab === 'live') {
    buttons([{ act: 'live', text: `Voler visible des autres : ${netCfg.live ? 'oui' : 'non'}`, on: netCfg.live }]);
    if (problem) note(problem);
    else if (!net.room) note('Le direct n’est pas disponible pour vous sur cette page.');
    else {
      const list = others().filter(p => p.presence.w);
      note(list.length ? `${list.length} autre(s) pilote(s) en ligne` : 'Aucun autre pilote visible pour le moment.');
      for (const p of list.slice(0, 12)) {
        resolveNames([p.by]);
        const d = p.presence;
        out.push({ row: ['●', peerName(p), d.w.startsWith('c:') ? 'en coopération' : d.w === 'solo' ? 'dans l’arène' : SYSTEM_NAMES[d.s === 1 ? 1 : 0]] });
      }
      note('Dans la partie histoire, les pilotes visibles d’un même système se voient voler. Ce réglage montre votre position et votre nom.');
    }
  } else {
    if (problem) note(problem);
    else if (!net.room) note('La coopération n’est pas disponible pour vous sur cette page.');
    else {
      buttons([{ act: 'host', text: 'Créer une partie', primary: true }]);
      const hosts = others().filter(p => p.presence.co?.r === 'h' && p.presence.co.ph !== 'over');
      note(hosts.length ? 'Parties ouvertes :' : 'Aucune partie ouverte pour le moment.');
      for (const p of hosts.slice(0, 8)) {
        resolveNames([p.by]);
        out.push({ join: p.peer, text: `Rejoindre ${peerName(p)} · vague ${Math.round(posNum(p.presence.co.w, 999))}` });
      }
      note('L’arène à quatre au plus. Chacun choisit ses améliorations, et personne ne tombe tant qu’un équipier tient.');
      note('Chaque équipier doit avoir ouvert cette page sur claude.ai.');
    }
  }
  return out;
}
function renderMulti() {
  if ($('multi').classList.contains('hidden')) return;
  const model = multiModel(), sig = net.tab + JSON.stringify(model);
  if (sig === net.sig) return;                        // on ne reconstruit que si quelque chose a changé
  net.sig = sig;
  for (const b of $('multitabs').children) b.classList.toggle('on', b.dataset.mtab === net.tab);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const button = (text, act, arg, cls) => { const b = el('button', cls, text); b.dataset.act = act; if (arg !== undefined) b.dataset.arg = arg; return b; };
  $('multibody').replaceChildren(...model.map(item => {
    if (item.note !== undefined) return el('div', 'note', item.note);
    if (item.row) { const r = el('div', 'mrow' + (item.me ? ' me' : '')); r.append(...item.row.map((t, i) => el('span', '', t))); if (net.tab !== 'coop') r.children[1].dataset.noi18n = ''; return r; }
    if (item.join) return button(item.text, 'join', item.join, 'mjoin');
    const row = el('div', 'row');
    row.append(...item.buttons.map(b => button(b.text, b.act, b.arg, (b.primary ? 'primary' : '') + (b.on ? ' on' : ''))));
    return row;
  }));
}
function multiAction(act, arg) {
  if (act === 'cat') net.cat = arg;
  else if (act === 'share') setShare(!netCfg.share);
  else if (act === 'live') { netCfg.live = !netCfg.live; saveNetCfg(); }
  else if (act === 'host') startCoop();
  else if (act === 'join') joinCoop(arg);
  renderMulti();
}
$('multibody').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) { Sound.init(); multiAction(b.dataset.act, b.dataset.arg); } });
$('multitabs').addEventListener('click', e => { const b = e.target.closest('button[data-mtab]'); if (b) { net.tab = b.dataset.mtab; renderMulti(); } });
$('multiclose').addEventListener('click', closeMulti);
$('multibtn').addEventListener('click', () => { Sound.init(); openMulti(); });
if (netCfg.live || netCfg.share) setTimeout(netConnect, 1500);
