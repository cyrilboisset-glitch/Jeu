/* ============================================================ Ailiers : des alliés que l'on recrute et que l'on commande */
const WINGMEN = {
  nyx:   { name: 'Nyx', ship: 'faucon', paint: 'corsaire', cost: 8000, hp: 260, dmg: .5, rate: .34, speed: 1.3, color: '#ff9a2e', desc: 'Ancienne des Corbeaux. Rapide, mord fort, parle peu.',
    hello: 'Tu paies, je te couvre. On ne devient pas amies pour autant.' },
  brann: { name: 'Brann', ship: 'atlas', paint: 'jungle', cost: 14000, hp: 620, dmg: .75, rate: .55, speed: 1.0, color: '#4dffa6', desc: 'Convoyeur à la retraite qui s’ennuyait. Encaisse tout.',
    hello: 'Ta sœur me devait un café. Je le mettrai sur ta note.' },
  ilse:  { name: 'Ilse', ship: 'pie', paint: 'glacier', cost: 22000, hp: 340, dmg: .65, rate: .3, speed: 1.2, color: '#9fd8ff', desc: 'Pilote d’essai de Korda. Précise comme un scalpel.',
    hello: 'Korda m’envoie. Essayez de ne pas voler comme dans ses récits.' }
};
for (const id in WINGMEN) CHARS[id] = { name: WINGMEN[id].name.toUpperCase() + ' — ailier', color: WINGMEN[id].color, pitch: id === 'brann' ? .7 : 1.25 };
const WING_MAX = 2;
const ORDERS = { form: 'FORMATION', attack: 'ATTAQUE', defend: 'DÉFENSE' };
hook('newGame', g => { g.wingmen = []; g.wingOwned = []; g.wingOrder = 'form'; });
const wings = [];
function buildWing(id, slot) {
  const def = WINGMEN[id], model = SHIP_MODELS[def.ship], paintDef = PAINTS.find(p => p.id === def.paint);
  const group = new THREE.Group(), hull = assembleShip(model.build(), paintDef);
  group.add(hull);
  for (let i = 0; i < model.engines.length; i++) {
    const glow = new THREE.Mesh(quadGeo, glowMaterial('#ff7a2a', 1.1));
    glow.position.copy(model.engines[i]).z += .05; glow.scale.setScalar(model.engineR[i] * 4);
    group.add(glow);
  }
  group.scale.setScalar(model.scale * .82);
  actors.add(group);
  return { id, def, slot, group, p: group.position, v: new V3(), hp: def.hp, max: def.hp, down: 0, fireT: rand(.2, .8), target: null, breakT: 0 };
}
function removeWings() {
  for (const w of wings) { actors.remove(w.group); disposeGroup(w.group); }
  wings.length = 0;
}
function syncWings() {
  const ids = G.arena ? [] : [...G.wingmen, ...storyAllies()];
  if (ids.length === wings.length && wings.every((w, i) => w.id === ids[i])) return;
  removeWings();
  ids.forEach((id, i) => { const w = buildWing(id, i); formationSpot(w, w.p); wings.push(w); });
}
function formationSpot(w, out) {
  const s = w.slot % 2 ? 1 : -1, row = Math.floor(w.slot / 2);
  return out.set(s * (11 + row * 5), .6, 6 + row * 10).applyQuaternion(player.q).add(player.pos);
}
function nextOrder() {
  if (!G.wingmen.length) { toast('Aucun ailier : recrutez-en un à une station (onglet Équipage)'); return; }
  const keys = Object.keys(ORDERS);
  G.wingOrder = keys[(keys.indexOf(G.wingOrder) + 1) % keys.length];
  toast('Ailiers : ' + ORDERS[G.wingOrder].toLowerCase());
  Sound.fx.ui();
}
function updateWing(w, dt) {
  if (w.down > 0) {
    if ((w.down -= dt) <= 0) { w.hp = w.max; formationSpot(w, w.p); say([[w.id, 'De retour en ligne.']]); }
    w.group.visible = false;
    return;
  }
  const hidden = player.cruise !== 'off' || !player.alive || env === 'surface' && player.pos.y < PAD_Y + 25;
  w.group.visible = !hidden;
  if (hidden || w.p.distanceTo(player.pos) > 900) { formationSpot(w, w.p); w.v.copy(player.vel); w.target = null; w.group.quaternion.copy(player.q); return; }
  w.hp = Math.min(w.max, w.hp + (enemies.length || boss.active ? 3 : 25) * dt);
  /* choix de cible selon l'ordre */
  const order = G.wingOrder;
  let target = null, best = order === 'attack' ? 700 : order === 'defend' ? 230 : 380;
  const from = order === 'defend' ? player.pos : w.p;
  if (order === 'attack' && lockTarget && !lockTarget.ore) target = lockTarget;
  else for (const e of enemies) { const d = e.p.distanceTo(from); if (e.alive && d < best) { best = d; target = e; } }
  if (!target && boss.active && boss.phase === 'fight' && order !== 'defend') target = boss.parts.find(p => p.alive && !(p.core && boss.shielded)) || null;
  w.target = target;
  const speed = ST.speed * w.def.speed;
  let want;
  if (target && order !== 'form') {
    const d = w.p.distanceTo(target.p);
    if ((w.breakT -= dt) > 0) want = tmp.copy(w.v).setLength(speed);
    else {
      if (d < 40 + (target.r || 5)) w.breakT = 1.2;
      want = tmp.subVectors(target.p, w.p).setLength(speed * (d > 180 ? 1.2 : .7));
      if (order === 'defend' && w.p.distanceTo(player.pos) > 140) want = tmp.subVectors(player.pos, w.p).setLength(speed);
    }
    w.v.lerp(want, 1 - Math.exp(-2.2 * dt));
  } else {
    formationSpot(w, tmp2);
    want = tmp.subVectors(tmp2, w.p).multiplyScalar(2.6).add(player.vel);
    w.v.lerp(want.clampLength(0, speed * 2.6), 1 - Math.exp(-4 * dt));
  }
  w.p.addScaledVector(w.v, dt);
  if (env === 'surface') w.p.y = Math.max(w.p.y, heightAt(w.p.x, w.p.z) + 12);
  const look = target ? tmp3.subVectors(target.p, w.p).normalize() : forwardOf(player.q, tmp3);
  lookQuat(w.p, tmp2.copy(w.p).add(target && order !== 'form' && w.v.lengthSq() > 4 ? tmp4.copy(w.v).normalize() : forwardOf(player.q, tmp4)), tmpQ);
  w.group.quaternion.slerp(tmpQ, 1 - Math.exp(-6 * dt));
  if ((w.fireT -= dt) > 0 || !target) return;
  const d = w.p.distanceTo(target.p);
  if (d > 420) return;
  if (order === 'form' && forwardOf(player.q, fwdV).dot(look) < .7) return;
  w.fireT = w.def.rate * rand(.85, 1.3);
  shotDir.copy(target.p);
  if (target.v) shotDir.addScaledVector(target.v, d / 620);
  shotDir.sub(w.p).normalize();
  spawnLaser(w.p, shotDir, tmp.set(0, 0, 0), 3, ST.dmg * w.def.dmg, { speed: 620, w: .8, len: .7 });
}
function hurtWing(w, dmg) {
  w.hp -= dmg;
  if (w.hp > 0) return;
  w.down = 75; w.hp = 0;
  explode(w.p, 1.4, false); Sound.fx.boom(1.2);
  say([[w.id, 'Touché ! Je m’éjecte… je vous rejoins dès que possible.']]);
}
{                                                     // les tirs ennemis touchent aussi les ailiers
  const previous = boltFilter;
  boltFilter = b => {
    for (const w of wings) if (w.down <= 0 && w.group.visible && segHit(b.prev, b.p, w.p, 3.2)) { sparkAt(b.p, 1, .5, .2, 4); hurtWing(w, b.dmg * .7); return true; }
    return previous(b);
  };
}
hook('flight', dt => { syncWings(); for (const w of wings) updateWing(w, dt); });
hook('always', () => { if (mode !== 'flight' && mode !== 'cine' && mode !== 'pause' && mode !== 'dead') for (const w of wings) w.group.visible = false; });
hook('reset', removeWings);
hook('markers', () => { for (const w of wings) if (w.down <= 0 && w.group.visible && w.p.distanceTo(player.pos) > 30) mark(w.p, 'place', w.def.name, w.def.color, false, false, w.hp < w.max ? w.hp / w.max : undefined); });
hook('hud', () => { const b = $('btnwing'); b.classList.toggle('hidden', !G.wingmen.length || !!G.arena); setText('btnwing', 'AILIERS : ' + ORDERS[G.wingOrder]); });
$('btnwing').addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); nextOrder(); });

/* ---------- Recrutement (onglet Équipage des stations) ---------- */
const STATION_SECTIONS = [];
STATION_TABS.equipage = () => STATION_SECTIONS.map(f => f()).join('');
function wingmenHtml() {
  let html = `<h4>Ailiers (${G.wingmen.length} / ${WING_MAX} en vol)</h4>`;
  for (const [id, w] of Object.entries(WINGMEN)) {
    if (w.hidden) continue;
    const owned = G.wingOwned.includes(id), flying = G.wingmen.includes(id);
    html += `<div class="card ${flying ? 'active-card' : ''}"><h3>${w.name}<em>${owned ? (flying ? 'AVEC VOUS' : 'AU REPOS') : fmt(w.cost) + ' CR'}</em></h3><p>${w.desc}</p><div class="foot"><span>Vole sur ${SHIPS[w.ship].name}</span>` +
      (!owned ? btn('wing-hire', 'Recruter', id, G.credits < w.cost) : flying ? btn('wing-rest', 'Mettre au repos', id) : btn('wing-call', 'Appeler', id, G.wingmen.length >= WING_MAX)) + '</div></div>';
  }
  return html;
}
STATION_SECTIONS.push(wingmenHtml);
STATION_ACTS['wing-hire'] = id => {
  const w = WINGMEN[id];
  if (!w || G.wingOwned.includes(id) || G.credits < w.cost) return;
  G.credits -= w.cost; G.wingOwned.push(id); Sound.fx.cash();
  if (G.wingmen.length < WING_MAX) G.wingmen.push(id);
  say([[id, w.hello]]);
};
STATION_ACTS['wing-rest'] = id => { G.wingmen = G.wingmen.filter(x => x !== id); };
STATION_ACTS['wing-call'] = id => { if (G.wingOwned.includes(id) && G.wingmen.length < WING_MAX && !G.wingmen.includes(id)) G.wingmen.push(id); };

/* ---------- Boutons et touches du combat ---------- */
function nextAbility() {
  const ids = Object.keys(ABILITIES).filter(unlocked);
  G.ability = ids[(ids.indexOf(G.ability) + 1) % ids.length];
  toast(ABILITIES[G.ability].long + ' : bouton ' + ABILITIES[G.ability].name);
  Sound.fx.ui();
}
$('btnpower').addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); useAbility(); });
$('btnpowernext').addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); nextAbility(); });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === 'g') useAbility('iem');
  else if (key === 'h') useAbility('ralenti');
  else if (key === 'j') useAbility('miroir');
  else if (key === 'o' && mode === 'flight') nextOrder();
});
hook('hud', () => {
  if (!unlocked(G.ability)) G.ability = 'iem';
  const a = ABILITIES[G.ability], cd = abil.cd[G.ability];
  setText('btnpower', cd > 0 ? `${a.name} ${Math.ceil(cd)}` : a.name);
  $('btnpower').classList.toggle('cool', cd > 0);
  setText('abilbar', Object.entries(ABILITIES).map(([id, x]) => `<span style="--c:${x.color}" class="${!unlocked(id) ? 'lock' : abil.cd[id] > 0 ? 'cool' : ''}">${x.key} · ${x.name}<b>${!unlocked(id) ? 'niv. ' + x.level : abil.cd[id] > 0 ? Math.ceil(abil.cd[id]) + ' s' : 'OK'}</b></span>`).join(''));
});
