/* ============================================================ Se poser où l'on veut, et trouver ce que les cartes ignorent */
const FAR_KINDS = ['epave', 'ruine', 'caisse', 'gisement', 'sonde'];
const FAR_NAMES = { epave: 'Épave de cargo', ruine: 'Cercle de stèles', caisse: 'Camp de contrebandiers', gisement: 'Grand filon', sonde: 'Sonde perdue' };
const FAR_DO = { epave: 'Fouiller l’épave', ruine: 'Déchiffrer les stèles', caisse: 'Ouvrir la réserve', gisement: 'Extraire le filon', sonde: 'Lire la sonde' };
const FAR_TINT = { epave: [3, 1.2, .25], ruine: [1.6, .5, 3], caisse: [.2, 2.4, 1], gisement: [2.6, 1.2, .2], sonde: [.2, 1.8, 2.8] };
const FAR_MARK = { epave: '#ff9a3e', ruine: '#b88cff', caisse: '#4dffa6', gisement: '#ffb23e', sonde: '#27f3ff' };
const WRECK_NOTES = {
  cendre: 'Le cargo Mésange. Son équipage a tenu quarante jours dans la soute froide, puis une navette est venue.',
  verdance: 'Le cargo Bruyère. Il transportait des semences : une clairière entière a poussé autour de lui.',
  ossane: 'Le cargo Sirocco. Le sable a poli son nom, mais les réservoirs sont encore pleins.',
  boree: 'Le cargo Aurore. Quelqu’un a gravé une marelle dans la glace, juste devant le sas.',
  ysol: 'Le cargo Marée Haute. Les coraux ont adopté ses ailerons.',
  mycene: 'Le cargo Spore. Ses capteurs ont enregistré une chanson que personne n’a chantée.',
  scorie: 'Le cargo Poussière. Il n’a jamais eu d’équipage : seulement une très longue lettre.'
};
let surfSites = [], wildLand = false;
const siteKey = (planet, i) => `loin-${planet.id}-${i}`;
const sitesSeen = g => Object.keys(g.zones || {}).filter(k => k.startsWith('vu-')).length;
ACHIEVEMENTS.push({ id: 'survey', name: 'Hors des cartes', desc: 'Découvrir 15 sites isolés sur les planètes', reward: 3500, test: g => sitesSeen(g) >= 15 });

/* leur place est choisie avant la forêt, pour que rien n'y pousse */
function placeFarSites(planet) {
  surfSites = []; if (planet.type === 'gas') return;
  const rnd = seeded(Math.round(planet.seed * 131) + 7), sea = surfType === 'terra' || surfType === 'ocean';
  FAR_KINDS.forEach((kind, i) => {
    const a0 = i / FAR_KINDS.length * TAU + .5; let best = null, bs = 1e9;
    for (let k = 0; k < 90; k++) {
      const a = a0 + (rnd() - .5) * 1.1, d = 820 + rnd() * 900, x = Math.cos(a) * d, z = Math.sin(a) * d, y = meshAt(x, z);
      if (sea && y < 4 || surfType === 'lava' && y < 7) continue;
      let lo = 1e9, hi = -1e9; for (let q = 0; q < 8; q++) { const h = meshAt(x + Math.cos(q * .785) * 15, z + Math.sin(q * .785) * 15); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const s = hi - lo + Math.max(0, y - 90) * .05; if (s < bs) { bs = s; best = new V3(x, y, z); }
    }
    if (!best || bs > 14) return;
    surfSites.push({ kind, i, p: best, key: siteKey(planet, i), planet });
    surfBuildings.push({ x0: best.x - 17, x1: best.x + 17, z0: best.z - 17, z1: best.z + 17, h: -999 });         // clairière, sans mur
  });
}
function* buildFarSites(group) {
  for (const s of surfSites) {
    let m;
    if (s.kind === 'epave') { m = new THREE.Group(); const w = derelictModel(true); w.scale.setScalar(1.9); w.rotation.set(.10, 0, -.16); w.position.y = 1.7; m.add(w); m.rotation.y = s.i * 2.1 + .6; }
    else { m = siteModel(s.kind, ['ice', 'ocean', 'bio'].includes(surfType) ? 'cristal' : 'ferrite', Math.round(s.planet.seed * 10) + 40 + s.i); m.scale.setScalar({ ruine: 1.7, gisement: 1.9, caisse: 1.2, sonde: 1.5 }[s.kind]); }
    m.position.copy(s.p); group.add(m); castAll(m);
    s.beam = lightPillar(FAR_TINT[s.kind], 170); s.beam.position.copy(s.p); s.beam.visible = !G?.zones?.[s.key]; group.add(s.beam);
    yield;
  }
}
/* depuis le ciel : un signal, puis un nom */
let siteT = 0;
hook('flight', dt => {
  if (env !== 'surface' || air.on || !surfSites.length || (siteT -= dt) > 0) return; siteT = .25;
  for (const s of surfSites) {
    const seen = 'vu-' + s.key; if (G.zones[seen] || s.p.distanceTo(player.pos) > 190) continue;
    G.zones[seen] = true; gainXP(70); Sound.fx.scan(); popup('SITE DÉCOUVERT', player.pos, FAR_MARK[s.kind]); toast(`Site découvert : ${FAR_NAMES[s.kind]}`); hint('land');
    if (surfSites.every(o => G.zones['vu-' + o.key]) && !G.zones['carte-' + s.planet.id]) {
      G.zones['carte-' + s.planet.id] = true; const cr = Math.round(2400 * rewardK()); earn(cr); Sound.fx.level(); banner(s.planet.name.toUpperCase() + ' CARTOGRAPHIÉE', `+ ${fmt(cr)} CR`, '#27f3ff', 3400);
    }
    saveGame();
  }
});
hook('markers', () => {
  if (mode !== 'flight' || env !== 'surface' || air.on || enemies.length || raidList.length || impair.radar) return;
  for (const s of surfSites) {
    if (G.zones[s.key]) continue; const d = s.p.distanceTo(player.pos), seen = G.zones['vu-' + s.key];
    if (d < 1500 && d > 60) mark(tmp3.copy(s.p).setY(s.p.y + 14), 'place', seen ? FAR_NAMES[s.kind] : 'Signal inconnu', seen ? FAR_MARK[s.kind] : '#cfe2ec', false);
  }
});
/* à pied : mêmes gestes que près de la base, en mieux payé */
function farSpots(place) {
  for (const s of surfSites) {
    const p = s.p, w = { epave: 7, ruine: 5, gisement: 4.6, caisse: 3.2, sonde: 3.4 }[s.kind]; place.walls.push(boxWall(p.x, p.z, w, s.kind === 'epave' ? 9 : w, p.y + 3));
    const level = s.planet.R > 700 ? 3 : 2, guarded = s.kind === 'caisse' && !G.zones[s.key] ? guardSite(place, p, level) : () => false;
    place.spots.push({ p, r: s.kind === 'epave' ? 11 : 9.5, label: FAR_DO[s.kind], visible: () => !G.zones[s.key], marker: { label: FAR_NAMES[s.kind], color: FAR_MARK[s.kind], lift: 9, far: 650 }, fn: () => {
      if (guarded()) { Sound.fx.deny(); return toast('Gardes encore actifs : éliminez-les d’abord'); }
      const kinds = Object.keys(MODULES), item = r => ({ t: kinds[Math.floor(Math.random() * kinds.length)], r });
      if (s.kind === 'gisement') { const ore = ['ice', 'ocean', 'bio'].includes(surfType) ? 'cristal' : 'ferrite'; let got = 0; for (let k = 0; k < (ore === 'cristal' ? 5 : 9); k++) if (addCargo(ore, 1)) got++; if (!got) { Sound.fx.deny(); return toast('Soute pleine : impossible d’extraire'); } toast(`+${got} ${GOODS[ore].name}`); Sound.fx.pickup(); }
      else if (s.kind === 'ruine') { gainXP(360); Sound.fx.scan(); say([['echo', RUINS[s.planet.id]]]); takeModule(item(2)); note('ruin'); emit('ruin', s.planet.id); }
      else if (s.kind === 'caisse') { takeModule(item(Math.random() < .35 ? 3 : 2)); const cr = Math.round((1200 + Math.random() * 900) * rewardK()); earn(cr); Sound.fx.loot(2); toast(`Réserve vidée : +${fmt(cr)} CR`); }
      else { const cr = Math.round((s.kind === 'epave' ? 2300 + Math.random() * 1500 : 1300 + Math.random() * 900) * rewardK()); earn(cr); Sound.fx.cash(); toast(`${s.kind === 'epave' ? 'Cargaison récupérée' : 'Mémoire de la sonde revendue'} : +${fmt(cr)} CR`); if (s.kind === 'epave') { say([['echo', WRECK_NOTES[s.planet.id] || 'Les données de bord sont illisibles.']]); takeModule(item(1)); } }
      G.zones[s.key] = G.zones['vu-' + s.key] = true; if (s.beam) s.beam.visible = false; const c = FAR_TINT[s.kind];
      sparkAt(tmp.copy(p).add(tmp2.set(0, 3, 0)), c[0] / 3, c[1] / 3, c[2] / 3, 26, 14); note('site'); saveGame();
    } });
    if (s.kind === 'caisse') place.armed = true;
  }
}

/* ---------- Atterrissage libre ---------- */
const treesAt = (x, z) => { const W = woodMask.value?.image; if (!W || W.width < 8) return 0; const u = Math.floor((x / HT_SIZE + .5) * W.width), v = Math.floor((z / HT_SIZE + .5) * W.width); return u < 0 || v < 0 || u >= W.width || v >= W.width ? 0 : W.data[u + v * W.width] / 255; };
const landN = new V3(); let landWhy = '';                       // ce qui empêche de se poser, s'il y a lieu
function landSpot() {                                          // terrain dégagé, assez plat, au sec : rend la hauteur du sol, ou null
  const x = player.pos.x, z = player.pos.z; landWhy = ''; if (surfType === 'gas' || air.on || Math.hypot(x, z) < 150 || Math.hypot(x, z) > 2040) return null;
  const y = meshAt(x, z), sea = surfType === 'terra' || surfType === 'ocean'; if (player.pos.y - y > 48) return null; if (player.speed > ST.speed * .95 || player.boosting) { landWhy = 'trop vite'; return null; }
  if (sea && y < 2.4 || surfType === 'lava' && y < 6) { landWhy = surfType === 'lava' ? 'lave' : 'eau'; return null; } if (treesAt(x, z) > .10) { landWhy = 'forêt'; return null; }
  const a = meshAt(x + 5, z), b = meshAt(x - 5, z), c = meshAt(x, z + 5), d = meshAt(x, z - 5); landN.set((b - a) / 10, 1, (d - c) / 10);
  if (Math.hypot(landN.x, landN.z) > .34 || Math.max(a, b, c, d) - Math.min(a, b, c, d) > 4.2) { landWhy = 'pente trop forte'; return null; } landN.normalize(); return y;
}
function landHere() {
  const y0 = landSpot(); if (y0 === null) return;
  const from = player.pos.clone(), fromQ = player.q.clone(), n = landN.clone(), vel = player.vel.clone().setY(0).multiplyScalar(.5), to = new V3(from.x + vel.x, 0, from.z + vel.z);
  player.pos.x = to.x; player.pos.z = to.z; if (landSpot() === null) { to.set(from.x, 0, from.z); } player.pos.copy(from); to.y = meshAt(to.x, to.z) + 2.15;       // on glisse sur sa lancée si le terrain le permet
  forwardOf(player.q, fwdV); const yaw = Math.atan2(-fwdV.x, -fwdV.z), flat = new Quat().setFromAxisAngle(UP, yaw), toQ = new Quat().setFromUnitVectors(UP, n).multiply(flat);
  const spot = new V3(16, 8, 21).applyQuaternion(flat).add(to); spot.y = Math.max(spot.y, meshAt(spot.x, spot.z) + 3); clearProjectiles(); Sound.fx.thrusters();
  const tint = WAKE_TINT[surfType];
  startCine(3.4, k => {
    const a = smooth(k, 0, .75), b = smooth(k, .35, 1); player.pos.set(lerp(from.x, to.x, a), lerp(lerp(from.y, to.y + 9, a), to.y, b), lerp(from.z, to.z, a));
    player.q.slerpQuaternions(fromQ, k < .7 ? flat : toQ, k < .7 ? smooth(k, 0, .5) : 1); if (k >= .7) player.q.slerpQuaternions(flat, toQ, smooth(k, .7, 1));
    player.vel.set(0, 0, 0); blendCamera(spot, 1 - smooth(k, 0, .4));
    if (k > .3 && k < .98) for (let i = 0; i < 2; i++) { const an = rand(0, TAU), r = rand(2, 5); wake.puff(to.x + Math.cos(an) * r, to.y - 1.8, to.z + Math.sin(an) * r, Math.cos(an) * rand(12, 24), rand(1, 4), Math.sin(an) * rand(12, 24), rand(.7, 1.5), rand(.5, 1.1), rand(2.5, 4.5), tint, .20); }
  }, () => {
    mode = 'landed'; wildLand = true; player.throttle = 0; player.boosting = false; player.speed = 0; player.vel.set(0, 0, 0); Sound.fx.dock(); vibrate(30);
    stationAngle = Math.atan2(camera.position.x - player.pos.x, camera.position.z - player.pos.z); syncTasks();
    const near = surfSites.find(s => s.p.distanceTo(player.pos) < 260); toast(near && !G.zones[near.key] ? `Posé près de : ${FAR_NAMES[near.kind]}` : 'Posé. Vous pouvez sortir à pied');
  });
}
