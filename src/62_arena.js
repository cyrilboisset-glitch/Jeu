/* ============================================================ Arène : survie par vagues, un boss toutes les cinq, une amélioration entre chaque */
const ARENA_KEY = 'nd3.arena';
function arenaBest() {
  try { return Object.assign({ score: 0, wave: 0 }, JSON.parse(store.get(ARENA_KEY))); }
  catch { return { score: 0, wave: 0 }; }
}
const PERKS = [
  { id: 'dmg', name: 'Surcharge', desc: '+25 % de dégâts', color: '#ff3a5e', max: 6 },
  { id: 'rate', name: 'Cadence', desc: '+20 % de cadence de tir', color: '#ff9a2e', max: 5 },
  { id: 'shield', name: 'Condensateurs', desc: '+30 % de bouclier, rechargé à fond', color: '#27f3ff', max: 5 },
  { id: 'hull', name: 'Blindage', desc: '+25 % de coque, réparée à fond', color: '#ff9a2e', max: 5 },
  { id: 'repair', name: 'Nanorobots', desc: 'La coque se répare en vol', color: '#4dffa6', max: 3 },
  { id: 'missiles', name: 'Râtelier', desc: '+4 missiles, soute à missiles refaite', color: '#ffd84a', max: 3 },
  { id: 'drone', name: 'Drone ailier', desc: 'Un allié tire à vos côtés (puis tire plus vite)', color: '#4dffa6', max: 3 },
  { id: 'speed', name: 'Postcombustion', desc: '+12 % de vitesse et +30 % de boost', color: '#ff2fc4', max: 3 },
  { id: 'vamp', name: 'Siphon', desc: 'Chaque victime recharge le bouclier', color: '#b88cff', max: 3 },
  { id: 'gyro', name: 'Réflexes', desc: 'Esquive rechargée 25 % plus vite', color: '#27f3ff', max: 2 },
  { id: 'shock', name: 'Onde de choc', desc: 'Chaque esquive frappe les ennemis proches', color: '#b88cff', max: 3 },
  { id: 'crit', name: 'Coup au but', desc: '12 % de chances de tripler les dégâts', color: '#ff3a5e', max: 3 }
];
const POWERS = {
  triple:   { name: 'TIR TRIPLE', color: '#ff2fc4' },
  turbo:    { name: 'TURBO', color: '#ff9a2e' },
  repair:   { name: 'RÉPARATION', color: '#4dffa6' },
  shield:   { name: 'BOUCLIER', color: '#27f3ff' },
  missiles: { name: 'MISSILES', color: '#ffd84a' }
};
/* ---------- Défi du jour (le même pour tout le monde) et boss à la chaîne ---------- */
const DAILY_KEY = 'nd6.daily', RUSH_KEY = 'nd6.rush';
const readKey = (k, def) => { try { return Object.assign(def, JSON.parse(store.get(k))); } catch { return def; } };
const today = () => new Date().toISOString().slice(0, 10);          // jour universel (UTC)
const daySeed = day => [...day].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0, 97);
const DAILY_MODS = [
  { name: 'Canon de verre', desc: 'dégâts +60 %, coque divisée par deux', score: 1.2, apply: () => { ST.dmg *= 1.6; ST.hull = Math.round(ST.hull * .5); } },
  { name: 'Essaim', desc: 'moitié plus d’ennemis', score: 1.3, count: 1.5 },
  { name: 'Sans filet', desc: 'bouclier réduit, cadence +40 %', score: 1.2, apply: () => { ST.shield = Math.round(ST.shield * .35); ST.fireInterval /= 1.4; } },
  { name: 'Fureur', desc: 'les tirs ennemis font plus mal', score: 1.5, dmg: 1.35 },
  { name: 'Arsenal', desc: 'dix missiles de plus', score: 1, apply: () => { ST.missiles += 10; } },
  { name: 'Réacteurs dopés', desc: 'vitesse et boost +30 %', score: 1.1, apply: () => { ST.speed *= 1.3; ST.boost *= 1.3; } },
  { name: 'Blindés', desc: 'ennemis deux fois plus solides', score: 1.6, hp: 2 }
];
function dailyMods(day = today()) {
  const r = seeded(daySeed(day)), pool = [...DAILY_MODS], out = [];
  while (out.length < 2) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
const RUSH = ['leviathan', 'oracle', 'hydre', 'choeur'];
const modK = (key, def = 1) => (G.arena?.mods || []).reduce((k, m) => k * (m[key] || 1), def);
const fmtTime = s => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
const perk = id => (G && G.arena && G.arena.perks[id]) || 0;
const buffed = id => !!(G.arena && G.arena.buff[id] > 0);

function applyArena() {
  ST.dmg *= 1 + .25 * perk('dmg'); ST.missileDmg *= 1 + .25 * perk('dmg');
  ST.fireInterval /= 1 + .2 * perk('rate');
  ST.shield = Math.round(ST.shield * (1 + .3 * perk('shield')));
  ST.hull = Math.round(ST.hull * (1 + .25 * perk('hull')));
  ST.repair += 1.6 * perk('repair');
  ST.missiles += 4 * perk('missiles');
  ST.speed *= 1 + .12 * perk('speed'); ST.boost *= 1 + .3 * perk('speed');
  for (const m of G.arena?.mods || []) m.apply?.();
}
function arenaSpot() {                     // un coin de la Ceinture, au hasard, le soleil dans le dos
  const deg = rand(30, 170);
  player.pos.copy(orbit(BELT.r + rand(-300, 300), deg, rand(-80, 80)));
  lookQuat(player.pos, tmp.copy(player.pos).multiplyScalar(1.3).add(tmp2.set(-player.pos.z, 0, player.pos.x).multiplyScalar(.2)), player.q);
  camQ.copy(player.q);
  player.vel.copy(forwardOf(player.q, fwdV)).multiplyScalar(ST.speed * .5);
  resetTrails();
}
function startArena(kind = 'survie') {
  const save = loadSave();
  resetWorld();
  G = newGame();
  G.flags.practice = true; G.active = false;
  G.ship = save?.ship || 'faucon';
  G.paint = save?.paint || 'origine'; G.paints = save?.paints || ['origine'];
  Object.assign(G.up, { canons: 2, bouclier: 2, coque: 2, moteurs: 2, missiles: 2, tracteur: 1 });
  G.weapons = WEAPONS.map(w => w.id);
  G.arena = { kind, wave: 0, score: 0, kills: 0, combo: 1, comboT: 0, perks: {}, buff: { triple: 0, turbo: 0 }, phase: 'intro', t: 2.2, warp: 0, jumped: true, offer: [], time: 0,
              mods: kind === 'daily' ? dailyMods() : [], rng: kind === 'daily' ? seeded(daySeed(today())) : Math.random, day: today() };
  if (kind === 'rush') { Object.assign(G.up, { canons: 4, bouclier: 4, coque: 4, missiles: 3 }); G.arena.perks = { drone: 1, repair: 1 }; G.up.drone = 1; }
  applyShip(); player.hull = ST.hull; restoreShip();
  arenaSpot();
  player.throttle = .6;
  mode = 'flight';
  fx.fade = 1;
  Sound.fx.drop();
  if (kind === 'daily') banner('DÉFI DU JOUR', G.arena.mods.map(m => `${m.name} : ${m.desc}`).join(' · '), '#ffd84a', 4200);
  else if (kind === 'rush') banner('BOSS À LA CHAÎNE', 'Quatre cuirassés, le plus vite possible', '#ff3a5e', 3200);
  else if (kind === 'coop') banner('COOPÉRATION', 'Tenez ensemble', '#4dffa6', 2400);
  else banner('ARÈNE', 'Tenez le plus longtemps possible', '#ff2fc4', 2000);
}
function arenaWave() {
  const A = G.arena;
  A.wave++; A.phase = 'fight';
  if (A.kind === 'rush') {
    spawnBoss(RUSH[A.wave - 1], pointAhead(850));
    for (const p of boss.parts) p.hp = p.max = p.max * .45;
    return;
  }
  if (A.wave % 5 === 0) {
    const kind = ['leviathan', 'oracle', 'hydre', 'choeur'][(A.wave / 5 - 1) % 4];
    spawnBoss(kind, pointAhead(850));
    const k = .42 + .22 * (A.wave / 5 - 1);
    for (const p of boss.parts) p.hp = p.max = p.max * k;
    return;
  }
  const n = Math.round(Math.min(2 + A.wave + Math.floor(A.wave / 4), 13) * modK('count'));
  const types = Array.from({ length: n }, (_, i) => A.wave >= 3 && i % 5 === 4 ? 'bomber' : A.wave >= 2 && i % 3 === 2 ? 'fighter' : 'drone');
  if (A.wave >= 4 && n > 2) types[1] = 'sniper';
  if (A.wave >= 6 && n > 3) types[3] = 'shielder';
  if (A.wave >= 7 && A.wave % 2 && n > 6) types[6] = 'carrier';
  const list = spawnGroup(types, A.wave % 10 > 5 ? 'consortium' : 'pirates', pointAhead(430), 130, { noBounty: true });
  for (const e of list) { e.hp = e.max = e.max * (1 + A.wave * .08) * modK('hp'); e.dmgK = (.65 + A.wave * .045) * modK('dmg'); }
  if (A.wave % 3 === 0) makeAce(list[0]);
  Sound.fx.alarm();
  banner(`VAGUE ${A.wave}`, `${n} contacts${A.wave % 3 === 0 ? ' · un as parmi eux' : ''}`, '#ff9a2e', 1700);
}
function arenaKill(e) {
  const A = G.arena;
  const pts = Math.round(e.t.bounty * A.combo * (e.ace ? 5 : 1) * modK('score'));
  A.kills++; A.score += pts;
  popup(`+${fmt(pts)}${A.combo > 1 ? '  ×' + A.combo : ''}`, e.p, '#ffd84a');
  A.combo = Math.min(8, A.combo + 1); A.comboT = 4;
  if (perk('vamp')) player.shield = Math.min(ST.shield, player.shield + 6 * perk('vamp'));
  if (!boss.active && Math.random() < (e.ace ? 1 : .15)) dropPower(e.p);
}
function dropPower(pos) {
  const need = player.hull < ST.hull * .5 && Math.random() < .5;
  const kinds = Object.keys(POWERS), id = need ? 'repair' : kinds[Math.floor(Math.random() * kinds.length)];
  spawnLoot(pos, { power: id, color: POWERS[id].color });
}
function applyPower(id) {
  const A = G.arena;
  if (!A) return;
  if (id === 'triple') A.buff.triple = 12;
  else if (id === 'turbo') { A.buff.turbo = 9; player.boost = ST.boost; }
  else if (id === 'repair') player.hull = Math.min(ST.hull, player.hull + ST.hull * .35);
  else if (id === 'shield') player.shield = ST.shield;
  else if (id === 'missiles') player.missiles = ST.missiles;
  banner(POWERS[id].name, '', POWERS[id].color, 900);
}
function arenaBossDown() {
  const A = G.arena, pts = Math.round(6000 * (A.kind === 'rush' ? A.wave : A.wave / 5) * modK('score'));
  A.score += pts;
  popup(`+${fmt(pts)}`, boss.pos, '#ffd84a');
  for (let i = 0; i < 4; i++) dropPower(tmp.copy(player.pos).add(tmp2.randomDirection().multiplyScalar(60)));
}
function openPerks() {
  const A = G.arena;
  const pool = PERKS.filter(p => perk(p.id) < p.max);
  A.offer = [];
  while (A.offer.length < 3 && pool.length) A.offer.push(pool.splice(Math.floor(A.rng() * pool.length), 1)[0]);
  const team = A.kind === 'coop';             // à plusieurs, le choix se fait sans figer la partie
  A.phase = team && coop.role === 'guest' ? 'guest' : 'perk';
  if (!A.offer.length) return A.phase === 'perk' ? nextJump() : undefined;
  if (team) { coop.perkT = 10; $('perks').classList.add('live'); }
  else mode = 'perk';
  A.armed = performance.now() + 450;           // évite un choix involontaire en plein tir
  $('perktitle').innerHTML = neonText(`VAGUE ${A.wave} NETTOYÉE`, '#4dffa6');
  $('perklist').innerHTML = A.offer.map((p, i) =>
    `<button data-perk="${p.id}" style="--c:${p.color}"><b>${p.name}</b><span>${p.desc}</span><em>${perk(p.id) ? 'Niveau ' + (perk(p.id) + 1) : 'Nouveau'} ${isTouch ? '' : `· touche ${i + 1}`}</em></button>`).join('');
  show('perks', true);
  Sound.fx.clear();
}
function choosePerk(id) {
  const A = G.arena;
  const team = A?.kind === 'coop' && !$('perks').classList.contains('hidden');
  if (!A || (mode !== 'perk' && !team) || performance.now() < A.armed || !A.offer.some(p => p.id === id)) return;
  A.perks[id] = perk(id) + 1;
  G.up.drone = Math.min(3, perk('drone'));
  show('perks', false);
  mode = 'flight';
  coop.perkT = 0;
  refreshShip();
  if (id === 'shield') player.shield = ST.shield;
  if (id === 'hull') player.hull = ST.hull;
  if (id === 'missiles') player.missiles = ST.missiles;
  player.invuln = 2;
  Sound.fx.level();
  if (!team || coop.role === 'host') nextJump();
}
function nextJump() {                        // saut hyperespace vers un autre secteur
  const A = G.arena;
  A.phase = 'jump'; A.warp = 1.4; A.jumped = false;
  Sound.fx.drop();
}
function updateArena(dt) {
  const A = G.arena;
  if (!A || !player.alive) return;
  if ((A.comboT -= dt) <= 0) A.combo = 1;
  for (const k in A.buff) A.buff[k] = Math.max(0, A.buff[k] - dt);
  if (A.phase === 'intro') { if ((A.t -= dt) <= 0) arenaWave(); }
  else if (A.phase === 'fight') {
    if (A.kind === 'rush') A.time += dt;
    if (!boss.active && !enemies.some(e => e.alive)) {
      if (A.kind === 'rush' && A.wave >= RUSH.length) { A.won = true; return arenaOver(); }
      A.phase = 'clear'; A.t = 2.2;
      A.score += 400 * A.wave;
      popup(`Vague nettoyée +${fmt(400 * A.wave)}`, pointAhead(30, 5), '#4dffa6');
    }
  } else if (A.phase === 'clear') { if ((A.t -= dt) <= 0) openPerks(); }
  else if (A.phase === 'jump') {
    A.warp -= dt;
    if (A.warp < .55 && !A.jumped) { A.jumped = true; clearProjectiles(); clearCrates(); arenaSpot(); fx.flash = .8; fx.flashColor.set(.6, .9, 1); fx.aberr = 1; }
    if (A.warp <= 0) { A.phase = 'intro'; A.t = .5; }
  }
}
function saveResult(A) {                     // chaque défi garde son propre record
  if (A.kind === 'rush') {
    const best = readKey(RUSH_KEY, { time: 0, boss: 0 }), record = !!A.won && (!best.time || A.time < best.time);
    store.set(RUSH_KEY, JSON.stringify({ time: record ? A.time : best.time, boss: Math.max(best.boss, A.won ? RUSH.length : A.wave - 1) }));
    return { record, title: A.won ? (record ? 'NOUVEAU RECORD' : 'VICTOIRE') : 'FIN DE PARTIE', score: A.won ? fmtTime(A.time) : `${A.wave - 1} / ${RUSH.length}`,
             text: A.won ? `Les quatre cuirassés sont tombés${best.time && !record ? ` · record : ${fmtTime(best.time)}` : ''}` : 'Cuirassés abattus' };
  }
  if (A.kind === 'coop') {
    const best = readKey(COOP_KEY, { score: 0, wave: 0 }), record = A.wave > best.wave;
    store.set(COOP_KEY, JSON.stringify({ score: Math.max(best.score, A.score), wave: Math.max(best.wave, A.wave) }));
    return { record, title: record ? 'NOUVEAU RECORD' : 'FIN DE PARTIE', score: fmt(A.score), text: `Coopération · vague ${A.wave} · record : vague ${Math.max(best.wave, A.wave)}` };
  }
  const daily = A.kind === 'daily', stored = daily ? readKey(DAILY_KEY, { day: '', score: 0, wave: 0 }) : arenaBest();
  const best = daily && stored.day !== A.day ? { score: 0, wave: 0 } : stored, record = A.score > best.score;
  store.set(daily ? DAILY_KEY : ARENA_KEY, JSON.stringify({ ...(daily ? { day: A.day } : {}), score: Math.max(best.score, A.score), wave: Math.max(best.wave, A.wave) }));
  return { record, title: record ? 'NOUVEAU RECORD' : 'FIN DE PARTIE', score: fmt(A.score),
           text: `${daily ? `Défi du ${A.day.split('-').reverse().join('/')} · ` : ''}Vague ${A.wave} · ${A.kills} ennemis abattus · record : ${fmt(Math.max(best.score, A.score))}` };
}
function arenaOver() {
  const A = G.arena, result = saveResult(A);
  mode = 'arenaover';
  clearComms();
  $('overtitle').innerHTML = neonText(result.title, result.record || A.won ? '#4dffa6' : '#ff3a5e');
  $('overscore').textContent = result.score;
  $('overtext').textContent = result.text;
  runHooks('arenaOver', A);
  $('overperks').textContent = PERKS.filter(p => perk(p.id)).map(p => `${p.name} ${perk(p.id)}`).join(' · ');
  show('arenaover', true);
}

/* ---------- As pirates : un chasseur d'élite, plus gros, plus dur, mieux payé ---------- */
const ACE_NAMES = ['Le Borgne', 'Vipère', 'Cendre-Noire', 'La Faux', 'Mistral', 'Comte Zéro', 'La Murène', 'Sept-Vies'];
function makeAce(e) {
  if (!e) return;
  e.ace = true;
  e.name = 'As ' + ACE_NAMES[Math.floor(Math.random() * ACE_NAMES.length)];
  e.hp = e.max = e.max * (e.type === 'drone' ? 7 : 3.5);
  e.t = { ...e.t, speed: e.t.speed * 1.15, turn: e.t.turn * 1.2, rate: e.t.rate * .72 };
  e.r *= 1.4;
  e.group.scale.multiplyScalar(1.4);
  const halo = new THREE.Mesh(quadGeo, glowMaterial('#ffc040', .55, 1));
  halo.scale.setScalar(6);
  e.group.add(halo);
}
