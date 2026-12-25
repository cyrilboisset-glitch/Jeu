/* ============================================================ Rencontres aléatoires en vol libre */
const events = { t: 50, wreckSeen: false };
const COMBAT_TASKS = ['kill', 'hunt', 'defend', 'escort', 'boss', 'drones', 'derelict', 'pod', 'beacons', 'collect', 'race'];
function eventAllowed() {
  if (G.arena || G.flags.practice || mode !== 'flight' || env !== 'space' || !player.alive || player.cruise !== 'off') return false;
  if (boss.active || enemies.length || G.story < 2) return false;
  for (const src of ['story', 'contract']) if (RT[src] && COMBAT_TASKS.includes(RT[src].task.type)) return false;
  return !stationObjs.some(s => s.pos.distanceTo(player.pos) < 900) && !PLANETS.some(p => p.pos.distanceTo(player.pos) < p.R * 2) && !SUNS.some(s => s.pos.distanceTo(player.pos) < s.r * 2);
}
function updateEvents(dt) {
  if (!eventAllowed() || (events.t -= dt) > 0) return;
  events.t = rand(75, 140);
  startEvent(['ace', 'wreck', 'ambush'][Math.floor(Math.random() * 3)]);
}
function startEvent(kind) {
  if (kind === 'wreck') {
    const at = pointAhead(260, rand(-20, 20));
    const kinds = Object.keys(MODULES);
    spawnLoot(at, { t: kinds[Math.floor(Math.random() * kinds.length)], r: Math.random() < .25 ? 2 : 1 });
    for (let i = 0; i < 3; i++) explode(tmp.copy(at).add(tmp2.randomDirection().multiplyScalar(14)), .7, false);
    banner('SIGNAL DE DÉTRESSE', 'Une soute éventrée dérive droit devant', '#4dffa6', 2400);
    Sound.fx.radio();
  } else if (kind === 'ace') {
    const list = spawnGroup(['fighter', 'drone', 'drone'], 'pirates', pointAhead(520), 90);
    makeAce(list[0]);
    banner(list[0].name.toUpperCase(), 'Une prime marche sur sa tête', '#ffc040', 2600);
    say([['rook', 'Celui-là n’est plus des miens. Abattez-le, et servez-vous dans sa soute.']]);
    Sound.fx.alarm();
  } else {
    const n = 2 + Math.min(3, Math.floor(G.story / 3));
    const who = G.rep?.pirates > 30 || (G.story > 5 && Math.random() < .5) ? 'consortium' : 'pirates';
    spawnGroup(Array.from({ length: n }, (_, i) => i % 2 ? 'fighter' : 'drone'), who, pointAhead(480), 110);
    banner('EMBUSCADE', 'Contacts hostiles droit devant', '#ff3a5e', 2000);
    Sound.fx.alarm();
  }
}
function eventAceDown(e) {
  if (G.arena) return;
  const reward = Math.round((900 + G.story * 120) * rewardK());
  earn(reward);
  popup(`PRIME +${fmt(reward)} CR`, e.p, '#ffc040');
  Sound.fx.cash();
  saveGame();
}
