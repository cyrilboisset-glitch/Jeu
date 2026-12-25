/* ============================================================ Progression : expérience, compétences, butin, trophées, journaux */
const skill = id => (G && G.skills[id]) || 0;
const equipped = () => G.inv.filter(m => m.eq);
function modBonus(stat) {
  let v = 0;
  if (G) for (const m of G.inv) if (m.eq && MODULES[m.t] && MODULES[m.t].stat === stat) v += MODULES[m.t].base * RARITIES[m.r].k;
  return v;
}
function applyProgress() {                 // compétences et modules appliqués aux caractéristiques du vaisseau
  const dmg = 1 + .06 * skill('armes') + modBonus('dmg');
  ST.dmg *= dmg; ST.missileDmg *= dmg;
  ST.fireInterval /= 1 + modBonus('rate');
  ST.shield = Math.round(ST.shield * (1 + .08 * skill('defense') + modBonus('shield')));
  ST.hull = Math.round(ST.hull * (1 + .08 * skill('defense') + modBonus('hull')));
  ST.speed *= 1 + .03 * skill('pilotage') + modBonus('speed');
  ST.repair = modBonus('repair');
  runHooks('apply');
}
const rewardK = () => (1 + .05 * skill('commerce')) * (1 + .25 * (G?.ng || 0));

/* ---------- Expérience ---------- */
const xpNeed = level => Math.round(100 * Math.pow(level, 1.4));
function gainXP(n) {
  if (!G || G.arena) return;
  G.xp = (G.xp || 0) + (Math.round(n) || 0);
  let up = 0;
  while (G.xp >= xpNeed(G.level)) { G.xp -= xpNeed(G.level); G.level++; G.points++; up++; }
  if (!up) return;
  const reward = 150 * G.level;
  earn(reward);
  banner(`Niveau ${G.level}`, `+${up} point${up > 1 ? 's' : ''} de compétence · +${fmt(reward)} CR · ${isTouch ? 'bouton PILOTE' : 'touche I'}`, '#4dffa6', 3000);
  Sound.fx.level();
  saveGame();
}
function learnSkill(id) {
  if (G.points < 1 || skill(id) >= SKILL_MAX) { Sound.fx.deny(); return; }
  G.points--;
  G.skills[id] = skill(id) + 1;
  refreshShip();
  Sound.fx.level();
  saveGame();
}
function refreshShip() {                    // applique un changement d'équipement sans rendre gratuitement de la coque
  const hull = player.hull / ST.hull, shield = player.shield / ST.shield, missiles = player.missiles;
  applyShip();
  player.hull = ST.hull * hull; player.shield = ST.shield * shield; player.missiles = Math.min(missiles, ST.missiles);
}

/* ---------- Butin : caisses de modules ---------- */
const crates = Array.from({ length: 10 }, () => {
  const group = new THREE.Group(), color = new THREE.Color(1, 1, 1);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color }));
  const cage = new THREE.Mesh(new THREE.OctahedronGeometry(2), new THREE.MeshBasicMaterial({ color, wireframe: true }));
  const glow = new THREE.Mesh(quadGeo, glowMaterial('#ffffff', 1.2, 1));
  glow.scale.setScalar(11);
  group.add(core, cage, glow);
  group.visible = false;
  actors.add(group);
  return { alive: false, group, core, cage, glow, p: group.position, v: new V3(), t: 0, item: null };
});
const moduleName = m => `${MODULES[m.t].name} ${RARITIES[m.r].name.toLowerCase()}`;
const moduleEffect = m => MODULES[m.t].text(MODULES[m.t].base * RARITIES[m.r].k);
function spawnLoot(pos, item) {
  const c = crates.find(x => !x.alive) || crates[0];
  c.alive = true; c.t = 0; c.item = item;
  c.p.copy(pos);
  c.v.randomDirection().multiplyScalar(9);
  const color = new THREE.Color(item.color || RARITIES[item.r].color);      // bonus d’arène ou module
  c.core.material.color.copy(color).multiplyScalar(2.2);
  c.cage.material.color.copy(color).multiplyScalar(1.3);
  c.glow.material.uniforms.uColor.value.copy(color);
  c.group.visible = true;
}
function dropLoot(pos, chance, bonus = 0) {
  if (G.arena) return;
  if (Math.random() > chance * (1 + .12 * skill('butin') + modBonus('loot'))) return;
  const roll = Math.random() + .025 * skill('butin') + bonus;
  const r = roll > .985 ? 3 : roll > .9 ? 2 : roll > .65 ? 1 : 0;
  const kinds = Object.keys(MODULES);
  spawnLoot(pos, { t: kinds[Math.floor(Math.random() * kinds.length)], r });
}
function takeModule(item) {
  const rarity = RARITIES[item.r];
  if (item.r === 3) G.stats.legend++;
  if (G.inv.length >= MODULE_MAX) {
    earn(rarity.sell);
    toast(`Soute à modules pleine : ${moduleName(item)} revendu ${fmt(rarity.sell)} CR`);
    return;
  }
  const m = { t: item.t, r: item.r, eq: false };
  G.inv.push(m);
  const free = equipped().length < MODULE_SLOTS && !equipped().some(x => x.t === m.t);
  if (free) { m.eq = true; refreshShip(); }
  toast(`${moduleName(m)} : ${moduleEffect(m)}${free ? ' · installé' : isTouch ? ' · bouton PILOTE pour l’installer' : ' · touche I pour l’installer'}`);
  popup(moduleName(m), player.pos, rarity.color);
}
function toggleModule(i) {
  const m = G.inv[i];
  if (!m) return;
  if (m.eq) m.eq = false;
  else {
    const same = equipped().find(x => x.t === m.t);
    if (same) same.eq = false;
    else if (equipped().length >= MODULE_SLOTS) { toast('Trois modules au maximum : retirez-en un'); Sound.fx.deny(); return; }
    m.eq = true;
  }
  refreshShip(); Sound.fx.dock(); saveGame();
}
function sellModule(i) {
  const m = G.inv[i];
  if (!m || m.eq) return;
  G.inv.splice(i, 1);
  earn(RARITIES[m.r].sell);
  Sound.fx.cash(); saveGame();
}
function updateCrates(dt) {
  const flying = mode === 'flight' && player.alive;
  for (const c of crates) {
    if (!c.alive) continue;
    c.t += dt;
    c.v.multiplyScalar(Math.exp(-1.2 * dt));
    const d = c.p.distanceTo(player.pos);
    if (flying && d < Math.max(60, ST.tractor * 1.4) && player.cruise === 'off') c.v.addScaledVector(tmp.subVectors(player.pos, c.p).normalize(), 260 * dt);
    c.p.addScaledVector(c.v, dt);
    if (flying && d < 60 && player.vel.lengthSq() > 1) c.p.lerp(player.pos, 1 - Math.exp(-2.5 * dt));
    if (flying && d < 9) {
      c.alive = false; c.group.visible = false; Sound.fx.loot(c.item.r || 1);
      if (c.item.power) applyPower(c.item.power); else { takeModule(c.item); saveGame(); }
      continue;
    }
    if (c.t > 60 || d > 6000) { c.alive = false; c.group.visible = false; continue; }
    c.core.rotation.y += dt * 2; c.cage.rotation.x += dt; c.cage.rotation.y -= dt * 1.4;
    c.group.scale.setScalar(1 + Math.sin(c.t * 5) * .08 + clamp(d / 500, 0, 1.2));
  }
}
function clearCrates() { for (const c of crates) { c.alive = false; c.group.visible = false; } }

/* ---------- Journaux de Sacha ---------- */
function logPos(log, out) {
  const [kind, id, x, y, z] = log.at;
  const base = kind === 'station' ? STATIONS.find(s => s.id === id).pos : kind === 'planet' ? planetById(id).pos : SITES[id].pos;
  return out.copy(base).add(tmp3.set(x, y, z));
}
const capsule = (() => {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, .7, 2.6), wireframe: true }));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 3.2) }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, .14, 6, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 2.2, 1.8) }));
  const glow = new THREE.Mesh(quadGeo, glowMaterial('#a070ff', 1.3, 1));
  glow.scale.setScalar(22);
  group.add(shell, core, ring, glow);
  group.visible = false;
  actors.add(group);
  return { group, shell, ring, log: null };
})();
const logV = new V3();
function updateLogs() {
  capsule.group.visible = false; capsule.log = null;
  if (G.arena || env !== 'space') return;
  for (const log of LOGS) {
    if (G.logs.includes(log.id) || logPos(log, logV).distanceTo(player.pos) > 3000) continue;
    capsule.log = log;
    capsule.group.position.copy(logV);
    capsule.group.visible = true;
    capsule.shell.rotation.set(worldTime * .5, worldTime * .7, 0);
    capsule.ring.rotation.set(Math.sin(worldTime) * .6, worldTime, 0);
    if (mode === 'flight' && player.alive && player.cruise === 'off' && logV.distanceTo(player.pos) < 22) collectLog(log);
    break;
  }
}
function collectLog(log) {
  G.logs.push(log.id);
  Sound.fx.loot(2);
  say([['sacha', `« ${log.text} »`]]);
  toast(`Journal de Sacha ${G.logs.length} / ${LOGS.length}`);
  gainXP(150); earn(Math.round(400 * rewardK()));
  popup('+400 CR', player.pos, '#b88cff');
  if (G.logs.length >= LOGS.length && !G.paints.includes('echo')) {
    G.paints.push('echo');
    banner('PEINTURE « ÉCHO »', 'Disponible dans le hangar des stations', '#b88cff', 3200);
  }
  saveGame();
}

/* ---------- Trophées ---------- */
let achT = 0;
function updateAchievements(dt) {
  if ((achT -= dt) > 0 || mode === 'title' || G.flags.practice) return;
  achT = 1;
  for (const a of ACHIEVEMENTS) {
    if (G.ach[a.id] || !a.test(G)) continue;
    G.ach[a.id] = true;
    earn(a.reward);
    toast(`Trophée « ${a.name} » · +${fmt(a.reward)} CR`);
    Sound.fx.level();
    saveGame();
    break;
  }
}
function note(kind, data) {                 // petits compteurs alimentés par le jeu
  if (!G) return;
  if (kind === 'perfect') G.stats.perfect++;
  else if (kind === 'rock') { G.stats.rocks++; gainXP(6); }
  else if (kind === 'landed') { if (!G.stats.landed[data]) { G.stats.landed[data] = 1; gainXP(120); } }
  hint(kind);
}
function onEnemyKilled(e) {
  gainXP(({ drone: 14, fighter: 40, bomber: 110 }[e.type] ?? Math.round(e.t.bounty * .3)) * (e.ace ? 4 : 1));
  if (e.ace) { G.stats.aces++; dropLoot(e.p, 1, .35); eventAceDown(e); }
  else dropLoot(e.p, { drone: .07, fighter: .2, bomber: .6 }[e.type] ?? .5);
  if (G.arena) arenaKill(e);
}
function onBossKilled(pos) {
  G.stats.bosses++;
  gainXP(700);
  if (G.arena) { arenaBossDown(); return; }
  for (let i = 0; i < 3; i++) dropLoot(pos, 1, .1 + i * .02);
}

/* ---------- Conseils au fil du jeu (chacun une seule fois) ---------- */
const HINTS = {
  low: ['Rase-mottes : le souffle du vaisseau soulève le sol. Ralentissez au-dessus d’un terrain plat pour vous poser où vous voulez', 'Rase-mottes : le souffle du vaisseau soulève le sol. Ralentissez au-dessus d’un terrain plat pour vous poser où vous voulez'],
  land: ['Pour l’explorer : ralentissez près du sol, puis « Se poser ici »', 'Pour l’explorer : ralentissez près du sol, puis « Se poser ici »'],
  surcharge: ['Jauge d’élan pleine : touche B pour la surcharge', 'Jauge d’élan pleine : touchez Surcharge'],
  dodge: ['Gardez R enfoncé : le vaisseau dérive et pivote librement. Relâchez pour repartir dans l’axe', 'Gardez Esquive enfoncé : le vaisseau dérive et pivote librement. Relâchez pour repartir dans l’axe'],
  fight: ['Esquive : touchez deux fois Q ou D, ou la touche R', 'Esquive : bouton Esquive, juste avant que les tirs arrivent'],
  start: ['Touche V : changer de vue (cockpit) · touche I : pilote, butin et trophées', 'Bouton Vue : cockpit · bouton Pilote : compétences, butin et trophées']
};
function hint(kind) {
  if (!HINTS[kind]) return;
  const seen = G.flags.hints || (G.flags.hints = {});
  if (seen[kind]) return;
  seen[kind] = 1;
  toast(HINTS[kind][isTouch ? 1 : 0]);
}
function updateProgress(dt) {
  updateCrates(dt);
  updateLogs();
  updateAchievements(dt);
  if (mode === 'flight' && player.alive && ST.repair && player.shieldDelay <= 0) player.hull = Math.min(ST.hull, player.hull + ST.repair * dt);
  if (mode === 'flight') {
    if (enemies.length && enemies.some(e => e.p.distanceToSquared(player.pos) < 360000)) hint('fight');
    else if (G.stats.time > 25) hint('start');
  }
}
