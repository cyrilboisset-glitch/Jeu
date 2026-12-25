/* ============================================================ Scènes et cinématiques */
function setEnv(next, planet = null) {
  env = next; planetHere = planet;
  const target = next === 'space' ? scene : surf;
  target.add(actors);
  renderPass.scene = target;
  dust.visible = next === 'space';
  tuneBloom();
  clearCombat();
}
function tuneBloom() {                      // la neige et les sols clairs ne doivent pas s'embraser
  const ground = env === 'surface';
  bloom.strength = ground ? .22 : .34;
  bloom.threshold = ground ? 1.3 : 1.0;
  renderer.toneMappingExposure = ground ? (surfType === 'ice' ? .78 : .92) : 1.05;
}
let cine = null, entryOut = new V3(0, 0, 1), loadingCargo = null, visitedPad = false, deadT = 0, stationAngle = 0;
function startCine(duration, update, done) {
  mode = 'cine';
  cine = { t: 0, dur: duration, update, done };
  input.stick = null; input.fire = input.boost = input.mouseFire = false;
  setAction(null);
}
function updateCine(dt) {
  const c = cine;
  c.t += dt;
  const k = Math.min(1, c.t / c.dur);
  c.update?.(k, dt);
  if (k >= 1 && cine === c) { cine = null; c.done?.(); }
}
const cineQ = new Quat();
function blendCamera(from, weight) {          // 0 : plan fixe sur le vaisseau, 1 : caméra de poursuite
  chaseCamera(0, true);
  lookQuat(from, player.pos, cineQ);
  camera.position.lerp(from, 1 - weight);
  camera.quaternion.slerp(cineQ, 1 - weight);
}

function dockAt(s) {
  player.cruise = 'off'; player.auto = null;
  clearProjectiles();
  const from = player.pos.clone(), fromQ = player.q.clone(), toQ = lookQuat(s.dock, s.dock.clone().sub(s.out), new Quat());
  const entry = s.dock.clone().addScaledVector(s.out, 34), inside = s.dock.clone().addScaledVector(s.out, -3);
  const spot = s.dock.clone().addScaledVector(s.out, 62).add(new V3(-s.out.z * 30, 12, s.out.x * 30));
  Sound.fx.thrusters();
  startCine(3, k => {
    const a = smooth(k, 0, .65), b = smooth(k, .6, 1);
    player.pos.lerpVectors(from, entry, a).lerp(inside, b);
    player.q.slerpQuaternions(fromQ, toQ, smooth(k, 0, .55));
    player.vel.set(0, 0, 0);
    blendCamera(spot, 1 - smooth(k, 0, .3));
    fx.fade = smooth(k, .82, 1);
  }, () => { fx.fade = 0; Sound.fx.dock(); arrive(s.id); });
}
function arrive(id) {
  const s = stationObj(id);
  if (env !== 'space') { setEnv('space'); disposeSurface(); }
  clearCombat(); clearComms();
  player.pos.copy(s.dock);
  lookQuat(s.dock, s.dock.clone().add(s.out), player.q);
  player.vel.set(0, 0, 0); player.cruise = 'off'; player.auto = null; player.throttle = .6;
  restoreShip();
  stationAngle = Math.atan2(s.out.x, s.out.z) + .7;
  openStation(id);
  syncTasks();
  emit('dock', id);
  renderStation();
  saveGame();
}
function undock() {
  closeStation();
  saveGame();
  const s = stationObj(dockedAt);
  player.pos.copy(s.dock);
  lookQuat(s.dock, s.dock.clone().add(s.out), player.q);
  restoreShip();
  camQ.copy(player.q);
  const spot = s.dock.clone().addScaledVector(s.out, 75).add(new V3(-s.out.z * 26, 10, s.out.x * 26));
  Sound.fx.thrusters();
  startCine(2.4, k => {
    player.pos.copy(s.dock).addScaledVector(s.out, k * k * 170);
    player.vel.copy(s.out).multiplyScalar(k * 140);
    blendCamera(spot, smooth(k, .45, 1));
    fx.fade = 1 - smooth(k, 0, .3);
  }, () => {
    mode = 'flight';
    fx.fade = 0;
    player.vel.copy(s.out).multiplyScalar(ST.speed * player.throttle);
    player.invuln = 2;
    syncTasks();
    if (pendingDest) { engageAutopilot(toDestination(pendingDest)); pendingDest = null; }
  });
}

/* descente courbe : au-dessus des nuages, puis au travers, et l'on se redresse sous le plafond */
const entryEnd = new V3(0, 270, 720), entryA = new V3();
function entryPose(u) {
  const at = (t, o) => { const q = Math.pow(1 - t, 1.7); return o.copy(entryEnd).add(tmp4.set(0, 400 * q * (.55 + .45 * q), 760 * q + 90 * (1 - t))); };
  at(u, player.pos); at(Math.min(1, u + .01), entryA).sub(player.pos); if (u >= .99) entryA.set(0, -.17, -.98); entryA.normalize();
  player.q.setFromUnitVectors(FWD, entryA); player.vel.copy(entryA).multiplyScalar(lerp(260, 85, smooth(u, 0, .9)));
}
function enterAtmosphere(planet) {
  dropCruise(); player.auto = null;
  clearCombat();
  entryOut.subVectors(player.pos, planet.pos).normalize();
  const fromQ = player.q.clone(), toQ = lookQuat(player.pos, planet.pos, new Quat());
  let switched = false;
  Sound.fx.reentry();
  startCine(6.4, (k, dt) => {
    if (k < .44) {
      player.q.slerpQuaternions(fromQ, toQ, smooth(k, 0, .25));
      forwardOf(player.q, fwdV);
      const gap = Math.max(0, player.pos.distanceTo(planet.pos) - planet.R * 1.015);
      player.pos.addScaledVector(fwdV, gap * Math.min(1, dt * .8));
      player.vel.copy(fwdV).multiplyScalar(130);
      chaseCamera(dt);
      fx.heat = smooth(k, .05, .27);
      fx.trauma = Math.max(fx.trauma, .48 * fx.heat);
      fx.fade = smooth(k, .37, .44);
      return;
    }
    if (!switched) {
      switched = true;
      buildSurface(planet);
      setEnv('surface', planet);
      entryPose(0); camQ.copy(player.q);
      player.throttle = .55;
      visitedPad = false;
    }
    const u = (k - .44) / .56;
    entryPose(u);
    chaseCamera(dt);
    fx.heat = 1 - smooth(u, .05, .5);
    fx.trauma = Math.max(fx.trauma, .34 * fx.heat);
    fx.fade = 1 - smooth(u, 0, .16);
  }, () => {
    entryPose(1); mode = 'flight';
    fx.heat = fx.fade = 0;
    player.invuln = 1.5;
    banner(planet.site.toUpperCase(), planet.name + moodLabel(), '#27f3ff', 3000);
    spawnGuards(planet);
  });
}
function spawnGuards(planet) {
  const task = taskOf('story');
  if (!task || task.type !== 'land' || task.planet !== planet.id || !task.defenders || G.data.cleared) return;
  for (let i = 0; i < task.defenders; i++) {
    const a = i / task.defenders * TAU;
    const p = new V3(Math.cos(a) * 170, PAD_Y + 75 + (i % 2) * 30, Math.sin(a) * 170);
    spawnEnemy(i === 0 ? 'fighter' : 'drone', p, task.faction || 'consortium', { guard: true, dmgK: .6 });
  }
  say([['echo', task.faction === 'choir' ? 'Des drones du Chœur tournent au-dessus du site. Impossible de se poser tant qu’ils volent.' : 'Des drones du Consortium gardent le site. Impossible de se poser tant qu’ils volent.']]);
  Sound.fx.alarm();
}
function leaveAtmosphere() {
  const planet = planetHere;
  clearCombat();
  const fromQ = player.q.clone();
  forwardOf(player.q, fwdV).setY(0).normalize();
  const toQ = lookQuat(player.pos, player.pos.clone().add(fwdV).add(new V3(0, 1.7, 0)), new Quat());
  let switched = false;
  Sound.fx.reentry();
  startCine(4, (k, dt) => {
    if (k < .55) {
      player.q.slerpQuaternions(fromQ, toQ, smooth(k, 0, .22));
      forwardOf(player.q, fwdV);
      player.pos.addScaledVector(fwdV, dt * (60 + k * 900));
      player.vel.copy(fwdV).multiplyScalar(200);
      chaseCamera(dt);
      fx.heat = smooth(k, .2, .5) * .75;
      fx.trauma = Math.max(fx.trauma, .4 * smooth(k, .1, .4));
      fx.fade = smooth(k, .42, .55);
      return;
    }
    if (!switched) {
      switched = true;
      setEnv('space');
      disposeSurface();
      player.pos.copy(planet.pos).addScaledVector(entryOut, planet.R * 1.45);
      lookQuat(player.pos, player.pos.clone().add(entryOut), player.q);
      camQ.copy(player.q);
    }
    const u = (k - .55) / .45;
    player.pos.addScaledVector(entryOut, dt * 180);
    player.vel.copy(entryOut).multiplyScalar(180);
    chaseCamera(dt);
    fx.heat = (1 - smooth(u, 0, .6)) * .5;
    fx.fade = 1 - smooth(u, 0, .4);
  }, () => {
    mode = 'flight';
    fx.heat = fx.fade = 0;
    player.throttle = .65; player.invuln = 1.5;
    player.vel.copy(entryOut).multiplyScalar(ST.speed * .65);
    syncTasks();
  });
}

function startLanding() {
  const from = player.pos.clone(), fromQ = player.q.clone();
  forwardOf(player.q, fwdV);
  const yaw = Math.atan2(-fwdV.x, -fwdV.z), toQ = new Quat().setFromAxisAngle(UP, yaw);
  const ground = PAD_Y + 1.1;
  const spot = new V3(17, 9, 23).applyQuaternion(toQ).add(new V3(0, ground, 0));
  clearProjectiles();
  Sound.fx.thrusters();
  startCine(4, k => {
    const a = smooth(k, 0, .7), b = smooth(k, .5, 1);
    player.pos.set(lerp(from.x, 0, a), lerp(lerp(from.y, ground + 14, a), ground, b), lerp(from.z, 0, a));
    player.q.slerpQuaternions(fromQ, toQ, smooth(k, 0, .45));
    player.vel.set(0, 0, 0);
    blendCamera(spot, 1 - smooth(k, 0, .35));
    if (k > .5 && k < .97) for (let i = 0; i < 4; i++) {
      const an = rand(0, TAU);
      sparks.spawn(Math.cos(an) * 3, PAD_Y - .4, Math.sin(an) * 3, Math.cos(an) * rand(8, 26), rand(0, 5), Math.sin(an) * rand(8, 26), rand(.3, .8), rand(.4, 1), .5, .4, .32, 2.5);
    }
  }, landed);
}
function landed() {
  mode = 'landed';
  visitedPad = true;
  player.throttle = 0; player.boosting = false; player.speed = 0; player.vel.set(0, 0, 0);
  Sound.fx.dock();
  vibrate(30);
  stationAngle = Math.atan2(camera.position.x, camera.position.z);
  syncTasks();
  note('landed', planetHere.id);
  const story = taskOf('story'), contract = taskOf('contract');
  const wanted = [story, contract].some(t => t && t.type === 'land' && t.planet === planetHere.id);
  const contractFull = contract?.type === 'land' && contract.planet === planetHere.id && contract.load && cargoFree() < contract.load[1];
  if (wanted && !(contractFull && !(story?.type === 'land' && story.planet === planetHere.id))) { loadingCargo = { t: 0 }; toast('Chargement en cours…'); }
  else if (wanted) emit('land', planetHere.id);
  else toast(planetHere.site + ' : rien à charger ici pour le moment');
}
function updateLoading(dt) {
  loadingCargo.t += dt;
  const t = loadingCargo.t;
  surfCrates.forEach((c, i) => {
    const k = smooth(t - i * .3, 0, 1.1);
    c.position.lerpVectors(c.userData.home, player.pos, k);
    c.position.y += Math.sin(k * Math.PI) * 7;
    const visible = k < .98;
    if (c.visible && !visible) Sound.fx.grab();
    c.visible = visible;
  });
  if (t > 3) { loadingCargo = null; emit('land', planetHere.id); saveGame(); }
}
function takeOff() {
  const from = player.pos.clone(), spot = camera.position.clone();
  Sound.fx.thrusters();
  startCine(2.6, k => {
    player.pos.y = from.y + smooth(k, 0, 1) * 55;
    player.vel.set(0, smooth(k, 0, 1) * 8, 0);
    blendCamera(spot, smooth(k, .3, 1));
  }, () => {
    mode = 'flight';
    player.throttle = .5; player.invuln = 1.5;
    for (const c of surfCrates) { c.position.copy(c.userData.home); c.visible = true; }
    syncTasks();
  });
}

/* ============================================================ Mort et retour */
function killPlayer() {
  if (!player.alive) return;
  player.alive = false; player.cruise = 'off'; player.auto = null;
  player.vel.multiplyScalar(.15);
  explode(player.pos, 3.4, true);
  Sound.fx.boom(2.6); Sound.fx.over();
  vibrate([80, 60, 220]);
  shipRoot.visible = false;
  fx.slow = 2.2;
  G.stats.deaths++;
  mode = 'dead'; deadT = 0; cine = null;
  setAction(null);
}
let deathCost = 0;
function showDead() {
  deathCost = Math.floor(G.credits * .1);
  $('deadtitle').innerHTML = neonText('VAISSEAU PERDU', '#ff3a5e');
  $('deadtext').textContent = `La capsule de survie vous ramène à ${stationById(G.station).name}. L’assurance prélève ${fmt(deathCost)} CR et remet le vaisseau à neuf.`;
  show('dead', true);
}
function showDeadScreen() { if (G.arena) arenaOver(); else showDead(); }
function respawn() {
  show('dead', false);
  G.credits -= deathCost;
  resetTasks(); clearCombat(); clearComms();
  player.alive = true; shipRoot.visible = true;
  player.hull = ST.hull;
  fx.slow = 0; fx.damage = 0;
  arrive(G.station);
}

/* ============================================================ Parties */
function resetWorld() {
  resetTasks(); clearCombat(); clearComms();
  if (env !== 'space') { setEnv('space'); disposeSurface(); }
  deadRocks.clear(); rockDamage.clear(); lastRockBuild.set(1e9, 0, 0);
  for (const c of chunks) c.alive = false;
  clearCrates();
  events.t = 50; dodge.t = dodge.cd = dodge.roll = 0;
  Object.assign(fx, { trauma: 0, flash: 0, aberr: 0, slow: 0, damage: 0, heat: 0, fade: 0, warp: 0 });
  Object.assign(player, { alive: true, boosting: false, pr: 0, yr: 0, rr: 0, invuln: 1, shieldDelay: 0, fireT: 0, missileT: 0, cruise: 'off', auto: null, throttle: .6 });
  player.vel.set(0, 0, 0);
  shipRoot.visible = true;
  cine = null; loadingCargo = null; pendingDest = null;
  bannerDur = 0; toastT = 0;
  $('banner').style.opacity = 0; $('toast').classList.remove('show');
  for (const id of ['title', 'pause', 'help', 'dead', 'choice', 'ending', 'map', 'pilot', 'perks', 'arenaover']) show(id, false);
  closeStation();
  setAction(null);
  runHooks('reset');
}
function startNewGame() {
  resetWorld();
  G = newGame();
  applyShip(); player.hull = ST.hull; restoreShip();
  const port = stationObj('port');
  player.pos.copy(port.dock).addScaledVector(port.out, 1100);
  lookQuat(player.pos, port.dock, player.q);
  camQ.copy(player.q);
  player.throttle = .4;
  player.vel.copy(forwardOf(player.q, fwdV)).multiplyScalar(ST.speed * .4);
  mode = 'flight';
  fx.fade = 1;
  syncTasks();
  banner('CHAPITRE 1', 'Réveil', '#ffb23e', 3600);
  saveGame();
}
function continueGame() {
  const save = loadSave();
  if (!save) return startNewGame();
  resetWorld();
  G = save;
  applyShip();
  player.hull = G.hull ?? ST.hull;
  arrive(G.station);
}
function startPractice() {             // lien terminant par #boss : entraînement contre le premier boss, sans sauvegarde
  resetWorld();
  G = newGame();
  Object.assign(G, { story: 10, step: 0, active: true, credits: 20000 });
  G.flags.practice = true;
  Object.assign(G.up, { canons: 3, bouclier: 3, coque: 3, moteurs: 2, missiles: 2, drone: 1 });
  applyShip(); player.hull = ST.hull; restoreShip();
  player.pos.copy(SITES.leviathan.pos).add(new V3(0, 40, 1350));
  lookQuat(player.pos, SITES.leviathan.pos, player.q);
  camQ.copy(player.q);
  mode = 'flight';
  syncTasks();
  toast('Entraînement : rien ne sera enregistré');
}
function showTitle() {
  resetWorld();
  G = loadSave() || newGame();
  applyShip(); player.hull = ST.hull; restoreShip();
  const port = stationObj('port');
  player.pos.copy(port.dock).addScaledVector(port.out, 300).add(new V3(0, 6, 0));
  lookQuat(player.pos, player.pos.clone().add(new V3(-port.out.z, 0, port.out.x)).addScaledVector(port.out, -.6), player.q);
  mode = 'title';
  renderTitle();
  show('title', true);
  Sound.setDuck(1);
}
function titleCamera() {
  const port = stationObj('port'), t = worldTime * .09;
  const side = tmp2.set(-port.out.z, 0, port.out.x), portrait = innerHeight > innerWidth;
  camera.position.copy(player.pos).addScaledVector(port.out, portrait ? 19 : 13).addScaledVector(side, Math.sin(t) * 7).add(tmp3.set(0, 3.2 + Math.cos(t * .7), 0));
  camera.lookAt(player.pos);
  if (portrait) camera.rotateX(.045);
  else { camera.rotateY(.4); camera.rotateX(.075); }
  const fov = portrait ? 66 : 52;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

/* ============================================================ Rayon tracteur */
function updateTractor(dt) {
  let used = 0;
  const reach = ST.tractor, pull = 1 - Math.exp(-3.6 * dt);
  const active = mode === 'flight' && env === 'space' && player.cruise === 'off' && player.alive;
  const drag = obj => {
    obj.addScaledVector(player.vel, dt).lerp(player.pos, pull);
    if (used < tractorBeams.length) stretchBeam(tractorBeams[used], player.pos, obj, .45, worldTime);
    used++;
  };
  if (active) {
    let count = 0;
    for (const c of chunks) {
      if (!c.alive || count >= ST.tractorCount) continue;
      const d = c.p.distanceTo(player.pos);
      if (d > reach || c.cool > worldTime) continue;
      count++;
      if (d > 6) { drag(c.p); continue; }
      if (emit('ore', c.good)) popup('+1 ' + GOODS[c.good].name.split(' ')[0] + ' (objectif)', c.p, '#4dffa6');
      else if (addCargo(c.good, 1)) popup('+1 ' + GOODS[c.good].name.split(' ')[0], c.p, c.good === 'cristal' ? '#40d8ff' : '#ff9a2e');
      else { toast('Soute pleine : vendez à une station'); c.cool = worldTime + 6; continue; }
      c.alive = false;
      Sound.fx.grab();
    }
    for (const it of [...items]) {
      const d = it.p.distanceTo(player.pos);
      if (d > reach * 1.4) continue;
      if (d > 7) { drag(it.p); continue; }
      Sound.fx.pickup();
      emit('item', it);
      if (it.alive) removeItem(it);
    }
  }
  for (let i = used; i < tractorBeams.length; i++) tractorBeams[i].visible = false;
}

/* ============================================================ Action contextuelle */
function contextAction() {
  if (mode === 'landed') return loadingCargo ? null : ['Décoller', takeOff];
  if (mode !== 'flight' || !player.alive || G.arena) return null;
  if (env === 'surface') {
    const dist = Math.hypot(player.pos.x, player.pos.z);
    if (dist < 140 && player.pos.y < 240) return enemies.some(e => e.guard) ? null : ['Se poser', startLanding];
    return (player.pos.y > 420 || dist > 650 || visitedPad) && !raidList.length ? ['Regagner l’espace', leaveAtmosphere] : null;
  }
  if (player.cruise === 'on') return null;
  for (const f of ACTIONS) { const a = f(); if (a) return a; }
  for (const s of activeStations()) if (player.pos.distanceTo(s.dock) < 240 && !enemies.some(e => !e.passive && e.p.distanceTo(player.pos) < 350))
    return dockingRefused(s.def) ? ['Amarrage refusé', () => toast('Payez votre amende au Consortium depuis une autre station')] : [`S’amarrer · ${s.def.name}`, () => dockAt(s)];
  for (const p of PLANETS) if (player.pos.distanceTo(p.pos) < p.R * 1.58) return [`Atmosphère · ${p.name}`, () => enterAtmosphere(p)];
  return null;
}

/* ============================================================ Simulation */
function step(dt) {
  if (PAUSING.has(mode)) { updateMessages(0); return; }
  if (MODES[mode]) { MODES[mode](dt); updateComms(dt); updateMessages(dt); return; }
  let k = 1;
  if (fx.slow > 0) { fx.slow -= dt; k = .3; }
  if (fx.hit > 0) { fx.hit -= dt; k = Math.min(k, .12); }              // l'instant se fige sur les beaux coups
  const gdt = dt * k;
  worldTime += gdt;

  if (mode === 'flight') {
    const inp = steering();
    fly(gdt, inp);
    if (env === 'space') {
      for (const p of PLANETS) if (player.pos.distanceTo(p.pos) < p.R * 1.17) { enterAtmosphere(p); break; }
      if (mode === 'flight') { collideSpace(gdt); collideBoss(); updateMineAI(gdt); updateAmbient(gdt); }
    } else {
      collideSurface(gdt);
      const t = taskOf('story');
      if (t?.type === 'land' && t.defenders && t.planet === planetHere.id && !enemies.some(e => e.guard)) G.data.cleared = true;
    }
  }
  if (mode === 'flight') {
    updateVitals(gdt);
    lockTarget = findLock();
    fireGuns(gdt, steering().fire);
    updateEnemies(gdt * hostileK);
    updateSquad(gdt * hostileK);
    updateBoss(gdt * hostileK, dt * hostileK);
    updateTasks(gdt);
    updateArena(gdt);
    updateEvents(gdt);
    runHooks('flight', gdt, dt);
    if (mode === 'flight') chaseCamera(gdt);
    G.stats.time += dt;
  } else if (mode === 'cine') {
    updateVitals(gdt);
    updateCine(gdt);
  } else if (mode === 'landed') {
    updateVitals(gdt);
    stationAngle += dt * .12;
    orbitCamera(player.pos, innerHeight > innerWidth ? 19 : 15, 6.5, stationAngle, .4);
    if (loadingCargo) updateLoading(dt);
  } else if (mode === 'station') {
    stationAngle += dt * .035;
    const s = stationObj(dockedAt);
    if (admire) admireCamera(dt);
    else orbitCamera(s.pos, s.radius * 3.2 + 95, s.radius * .9 + 26, stationAngle);
    fx.lookShift = 1;
  } else if (mode === 'title') titleCamera();
  else if (mode === 'dead') {
    deadT += dt;
    updateEnemies(gdt); updateBoss(gdt, dt); updateSquad(gdt);
    camera.position.addScaledVector(tmp.set(0, 0, 1).applyQuaternion(camera.quaternion), dt * 3);
    if (deadT > 2.6 && $('dead').classList.contains('hidden')) showDeadScreen();
  } else if (mode === 'choice' || mode === 'ending' || mode === 'arenaover') {
    stationAngle += dt * .2;
    const s = mode === 'choice' && choiceDocked && stationObj(dockedAt);
    if (s) orbitCamera(s.pos, s.radius * 3.2 + 95, s.radius * .9 + 26, stationAngle * .25);
    else orbitCamera(player.pos, 18, 5, Math.atan2(-player.pos.x, -player.pos.z) + Math.sin(stationAngle) * .7);
  }

  if (fx.fade > 0 && mode === 'flight') fx.fade = Math.max(0, fx.fade - dt * .7);
  if (mode === 'flight' && env === 'space' && fx.heat > 0) fx.heat = Math.max(0, fx.heat - dt * .9);
  updateTractor(gdt);
  updateLasers(gdt);
  updateBolts(gdt * hostileK);
  updateMissiles(gdt);
  updateBuddy(gdt);
  drawShip(gdt, worldTime);
  updateProgress(gdt);
  updateExplosions(gdt);
  sparks.update(gdt);
  exhaust.update(gdt);
  if (env === 'space') updateWorld(gdt, worldTime, mode === 'station' || mode === 'title' ? camera.position : player.pos);
  else updateSurface(gdt, worldTime);
  updateScreenFx(dt);

  runHooks('always', gdt, dt);
  updateComms(dt);
  updateMessages(dt);
  const action = contextAction();
  setAction(action?.[0], action?.[1]);
}
function updateScreenFx(dt) {
  const shake = fx.trauma * fx.trauma;
  if (shake > .0005) {
    camera.position.add(tmp.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(shake * .45));
    camera.rotateZ(rand(-1, 1) * shake * .022);
    camera.rotateX(rand(-1, 1) * shake * .01);
  }
  fx.trauma = Math.max(0, fx.trauma - dt * 1.25);
  fx.flash *= Math.exp(-4.5 * dt);
  fx.aberr *= Math.exp(-3 * dt);
  const jumping = G.arena && G.arena.phase === 'jump';
  const warp = warpForce || jumping ? 1 : mode === 'flight' && player.cruise === 'on' ? clamp(player.cruiseV / ST.cruise, 0, 1) : mode === 'flight' && player.boosting ? .22 : 0;
  fx.warp = damp(fx.warp, warp, 3, dt);
  camera.updateMatrixWorld();

  stars.position.copy(camera.position);
  stars.material.uniforms.uTime.value = worldTime;
  stars.material.uniforms.uFade.value = 1 - fx.warp * .3;
  const speed = player.speed;
  const d = dust.material.uniforms;
  d.uCam.value.copy(camera.position); camVel.value.copy(player.vel);
  if (speed > 1 && mode !== 'title') d.uDir.value.copy(player.vel).normalize();
  d.uLen.value = mode === 'flight' || mode === 'cine' ? clamp(speed * .028, 0, 34) : 0;
  d.uI.value = clamp(.3 + speed / 500, .3, .85);
  tunnel.visible = env === 'space' && fx.warp > .25;
  if (tunnel.visible) {
    tunnel.position.copy(camera.position);
    tunnel.quaternion.copy(camera.quaternion);
    tunnelMat.uniforms.uT.value += dt;
    tunnelMat.uniforms.uI.value = smooth(fx.warp, .25, .9) * .85;
  }
  updateSunAndSky();

  const fighting = enemies.some(e => !e.passive && e.p.distanceToSquared(player.pos) < 810000);
  const wreck = mode === 'foot' && foot.place?.armed;
  Sound.setLevel(wreck ? 4 : mode === 'station' || mode === 'landed' || mode === 'foot' ? 3 : boss.active ? 2 : fighting && mode === 'flight' ? 1 : 0,
                 { nadir: env === 'space' && here() === 1, surface: env === 'surface', crowd: fighting && enemies.length >= 4, danger: mode === 'flight' && player.alive && player.hull < ST.hull * .3 });
  Sound.engine(clamp(player.throttle * .35 + (player.boosting ? .45 : 0) + fx.warp * .7, 0, 1), (mode === 'flight' || mode === 'cine') && player.alive);
}

/* lumière du lieu : soleil franc, plus la clarté renvoyée par la planète la plus présente dans le ciel */
const PLANET_LIGHT = { lava: [1, .34, .12], terra: [.38, .62, 1], desert: [1, .62, .34], ice: [.66, .86, 1], gas: [1, .74, .5], moon: [.8, .8, .85], ocean: [.3, .8, .85], bio: [.6, .36, 1] };
const sunScreen = new V3(), planetDir = new V3();
function updateSunAndSky() {
  const sun = sunOf(player.pos);
  sunLight.position.copy(sun.pos).sub(player.pos).normalize();
  if (env === 'space') sunDirW.value.copy(sunLight.position);
  let best = null, bk = 0;
  for (const p of planetObjs) { const d = p.def.pos.distanceTo(player.pos), k = (p.def.R / d) ** 2; if (k > bk) { bk = k; best = p; } }
  if (best) {
    planetDir.subVectors(best.def.pos, player.pos).normalize();
    const phase = .5 - .5 * planetDir.dot(best.sunDir);
    fillLight.position.copy(planetDir);
    fillLight.color.setRGB(...PLANET_LIGHT[best.def.type]);
    fillLight.intensity = Math.min(1.5, bk * 9) * (best.def.type === 'lava' ? .35 + .65 * phase : phase * phase) + .04;
  }
  const u = finalPass.uniforms;
  u.uSunI.value = 0;
  if (mode === 'foot' && foot.place?.indoor !== false && env === 'space') return;
  if (env === 'space') sunScreen.copy(sun.pos); else sunScreen.copy(skyMat.uniforms.uSunDir.value).multiplyScalar(1e5).add(camera.position);
  sunScreen.project(camera);
  if (sunScreen.z > 1) return;
  const off = Math.max(Math.abs(sunScreen.x), Math.abs(sunScreen.y));
  u.uSunPos.value.set(sunScreen.x * .5 + .5, sunScreen.y * .5 + .5);
  u.uSunCol.value.copy(sunLight.color);
  u.uSunI.value = 1 - smooth(off, 1, 1.25);
}

/* ============================================================ Affichage */
function resize() {
  if (!renderer || !composer) return;          // écran tourné pendant le chargement
  const pr = Math.min(devicePixelRatio || 1, Q.dpr) * resScale;
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(pr);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / Math.max(1, innerHeight);
  camera.updateProjectionMatrix();
  pointScale.value = innerHeight * pr / (2 * Math.tan(THREE.MathUtils.degToRad(62) / 2));
  pointPx.value = pr;
  finalShader.uniforms.uPx.value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr));
  if (mode === 'map') drawMap();
}
function applyQuality() {
  flashLights[0].visible = settings.quality !== 'low'; flashLights[1].visible = settings.quality === 'ultra';
  shadeSteps.value = Q.shade; plumeSteps.value = Q.shadow ? Q.shadow > 1024 ? 18 : 12 : 8;
  exhaust.limit = Q.exhaust; sparks.limit = Q.sparks; debrisLimit = Q.debris;
  debrisMesh.count = Q.debris; fireSteps.value = Q.fireSteps;
  stars.geometry.setDrawRange(0, Q.stars);
  dust.geometry.instanceCount = Q.dust;
  buildComposer();
  resize();
  bakeFire();
  bakeNebula();
  bakePlanets([...planetObjs, ...moonObjs]);
  lastRockBuild.set(1e9, 0, 0);
  if (env === 'surface') { buildSurface(planetHere); renderPass.scene = surf; }
  tuneBloom();
}
function setQuality(name) {
  if (name === settings.quality) return;
  settings.quality = name;
  store.set('nd.quality', name);
  Q = QUALITY[name];
  resScale = 1;
  applyQuality();
  resetLite();
}
function render() {
  tickLite();
  if (env === 'surface') { updateFlora(); if (surfGrass?.visible) updateGrass(); }
  const u = finalPass.uniforms;
  u.uTime.value = worldTime % 1000;
  u.uFlash.value = fx.flash; u.uFlashColor.value.copy(fx.flashColor);
  u.uAberr.value = fx.aberr; u.uWarp.value = fx.warp; u.uSlow.value = clamp(fx.slow, 0, 1);
  u.uDamage.value = fx.damage; u.uHeat.value = fx.heat; u.uFade.value = fx.fade;
  u.uPx.value.copy(finalShader.uniforms.uPx.value); u.uAspect.value = camera.aspect; u.uRays.value = Q.rays; u.uTone.value.set(1.05, 1.04, 1.01);
  u.uGrade.value = photo ? photo.filter : 0; u.uCB.value = settings.cb;
  const at = performance.now(); updateLens(clamp((at - lens.at) / 1000, .001, .1)); lens.at = at;
  composer.render(); lensDone();
  takeSnapshot();
}
let camHook = null;
let last = performance.now(), fpsAcc = 0, fpsN = 0, warm = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(.25, Math.max(0, (now - last) / 1000));
  last = now;
  fpsAcc += real; fpsN++; warm += real;
  if (fpsAcc >= 1.2) {                       // résolution adaptative
    const fps = fpsN / fpsAcc;
    fpsAcc = fpsN = 0;
    watchFluidity(fps);
    if (warm > 5 && fps < 45 && resScale > minScale()) { resScale = Math.max(minScale(), resScale - .1); resize(); }
    else if (fps > 57 && resScale < 1) { resScale = Math.min(1, resScale + .05); resize(); }
    $('fps').textContent = `${Math.round(fps)} i/s · ${Math.round(resScale * 100)} %`;
  }
  const dt = Math.min(.05, real);
  pollGamepad(dt);
  step(dt);
  updateCockpit(dt);
  if (camHook) camHook(camera);
  render();
  updateHud(dt);
  drawMarkers();
  if (mode === 'flight' || mode === 'landed') drawRadar();
  updatePopups(dt);
  updateFeedback(PAUSING.has(mode) ? 0 : dt);
}

/* ============================================================ Entrées */
addEventListener('keydown', e => {
  Sound.init();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
  input.keys.add(e.code);
  if (e.code.startsWith('Arrow')) input.useMouse = false;
  if (e.repeat) return;
  if (key === 'escape' || key === 'p') {
    if (!$('help').classList.contains('hidden')) closeHelp();
    else if (mode === 'map') closeMap();
    else if (mode === 'pause') closePause();
    else openPause();
  } else if (key === 'n') { const on = !(Sound.sfxOn || Sound.musicOn); Sound.setSfx(on); Sound.setMusic(on); toast(on ? 'Son activé' : 'Son coupé'); renderOptions(); }
  else if (key === 'm') { if (mode === 'map') closeMap(); else openMap(); }
  else if (key === 'e') doAction();
  else if (key === 'f') fireMissile();
  else if (key === 'c') toggleCruise();
  else if (key === 'x' && mode === 'flight') { manualThrottle(); player.throttle = 0; player.auto = null; dropCruise(); }
  else if (key === 'tab') G.track = G.track === 'story' ? 'contract' : 'story';
  else if (key === 'enter' && e.target === document.body) skipLine();
});
addEventListener('keyup', e => input.keys.delete(e.code));
addEventListener('blur', () => { input.keys.clear(); input.mouseFire = input.fire = input.boost = drift.held = false; input.stick = null; });

const canvas = renderer.domElement;
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    input.mx = e.clientX; input.my = e.clientY;
    if (!input.useMouse && Math.hypot(e.clientX - input.holdX, e.clientY - input.holdY) > 40) input.useMouse = true;
  }
  else if (input.stick && e.pointerId === input.stick.id) {
    const dx = e.clientX - input.stick.x, dy = e.clientY - input.stick.y, R = 62;
    const l = Math.hypot(dx, dy), k = Math.min(1, l / R);
    const curve = l > 3 ? Math.pow(k, 1.35) / l : 0;
    input.sx = dx * curve; input.sy = dy * curve;
    const knob = $('stick').firstElementChild, s = l > R ? R / l : 1;
    knob.style.transform = `translate(${dx * s}px, ${dy * s}px)`;
  }
});
canvas.addEventListener('pointerdown', e => {
  Sound.init();
  if (mode !== 'flight') return;
  if (e.pointerType === 'mouse') {
    if (e.button === 0) input.mouseFire = true;
    else if (e.button === 2) fireMissile();
    return;
  }
  e.preventDefault();
  if (input.stick) return;
  input.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
  input.sx = input.sy = 0; input.useMouse = false;
  $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px';
  $('stick').firstElementChild.style.transform = '';
  $('stick').classList.remove('hidden');
});
const release = e => {
  if (e.pointerType === 'mouse') input.mouseFire = false;
  if (input.stick && e.pointerId === input.stick.id) { input.stick = null; input.sx = input.sy = 0; $('stick').classList.add('hidden'); }
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (mode === 'flight') { player.throttle = clamp(player.throttle - e.deltaY * .0009, 0, 1); manualThrottle(); } }, { passive: true });

function holdButton(id, set) {
  const b = $(id);
  const on = e => { e.preventDefault(); Sound.init(); b.setPointerCapture?.(e.pointerId); b.classList.add('held'); set(true); };
  const off = () => { b.classList.remove('held'); set(false); };
  b.addEventListener('pointerdown', on);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, off);
}
holdButton('btnfire', v => { input.fire = v; });
holdButton('btnboost', v => { input.boost = v; });
$('btnmissile').addEventListener('pointerdown', e => { e.preventDefault(); fireMissile(); });
$('btncruise').addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); toggleCruise(); });
const throttle = $('throttle');
const slide = e => { const r = throttle.getBoundingClientRect(); player.throttle = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); manualThrottle(); };
throttle.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); throttle.setPointerCapture(e.pointerId); slide(e); });
throttle.addEventListener('pointermove', e => { if (throttle.hasPointerCapture(e.pointerId)) slide(e); });

addEventListener('click', e => {               // après un bouton, le vaisseau reste droit tant que la souris ne bouge pas
  if (!e.target.closest?.('button, #mapcanvas, #comms')) return;
  input.useMouse = false; input.holdX = e.clientX; input.holdY = e.clientY;
}, true);
const click = (id, fn) => $(id).addEventListener('click', e => { Sound.init(); fn(e); e.currentTarget.blur?.(); });
click('continue', () => { Sound.fx.ui(); continueGame(); });
click('newgame', () => {
  Sound.fx.ui();
  if (loadSave() && !newArmed) { newArmed = true; $('newgame').textContent = 'Effacer la sauvegarde ?'; return; }
  store.del(SAVE_KEY);
  startNewGame();
  playFilm(FILMS.intro(), () => { if (tutoAuto()) startTuto(); });
});
click('helpbtn', () => openHelp('title'));
click('pausehelp', () => openHelp('pause'));
click('helpclose', closeHelp);
click('titleopts', optionClick);
click('pauseopts', optionClick);
click('resume', closePause);
click('quit', () => { document.body.classList.remove('paused'); mode = pauseFrom; if (mode === 'station') saveGame(); showTitle(); });
click('pausebtn', openPause);
click('mapbtn', openMap);
click('action', doAction);
click('objective', () => { if (G.contract && G.active) G.track = G.track === 'story' ? 'contract' : 'story'; Sound.fx.ui(); });
click('comms', skipLine);
click('smenu', openPause);
click('smap', openMap);
click('undock', () => { Sound.fx.ui(); undock(); });
click('respawn', () => { Sound.fx.ui(); respawn(); });
click('endcontinue', () => { Sound.fx.ui(); closeEnding(); });
click('mapclose', closeMap);
click('mapgo', () => { Sound.fx.ui(); goToSelection(); });
$('stabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Sound.fx.ui(); stationTab = b.dataset.tab; renderStation(); $('sbody').scrollTop = 0; });
$('sbody').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) stationAction(b.dataset.act, b.dataset.arg); });
mapCanvas.addEventListener('pointerup', e => mapClick(e.clientX, e.clientY));
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { openPause(); Sound.suspend(); }
  else { Sound.init(); last = performance.now(); }
});

/* ============================================================ Démarrage */
/* prépare en arrière-plan les programmes de tout ce qui n'est pas encore à l'image (second système, boss, épaves…) : pas de gel à leur première apparition */
function warmPrograms() {
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1);
  renderer.compile(scene, camera); renderer.setRenderTarget(rt);
}
function boot() {
  G = newGame();                          // tous les modules sont chargés : la partie vierge est complète
  setSector(0);
  applyQuality();
  applyShip();
  showTitle();
  if (location.hash.includes('boss')) startPractice();
  else if (location.hash.includes('acte2')) startAct2();
  window.__started = true;
  $('loading').style.opacity = 0;
  setTimeout(() => $('loading').remove(), 700);
  last = performance.now();
  requestAnimationFrame(frame);
  setTimeout(warmPrograms, 900);
}
if (location.hash.includes('debug')) window.__game = { get ST0() { return ST; }, belt, BELT, clearLine, blocked, footShoot, footNade, footDash, crawler, guardian, keyHold: (c, on) => on ? input.keys.add(c) : input.keys.delete(c), raidList, makeContract, withBonus, acceptContract, squad, style, overdrive, drift, camFeel, pace, lite, torpedoes, launchTorpedo, falls, chunkPool, shatter, spawnGroup, settings, watchFluidity, net, coop, netCfg, hurtEnemy, openMulti, closeMulti, get tuto() { return tuto; }, get photo() { return photo; }, tilt, startTuto, openPhoto, closePhoto, dodge, steering, dailyMods, exportData, hurtBoss, killEnemy, SITES, GATES, film, FILMS, playFilm, STORY, startAct2, startNewGamePlus, showEnding, foot, hero, rover, WRECKS, DECKS, ZONES, GATES, WHALES, jellies, patrol, spawnPatrol, repAdd, useAbility, breakSystem, wings,
  get G() { return G; }, get mode() { return mode; }, get env() { return env; }, get planet() { return planetHere; },
  player, input, RT, enemies, boss, comms, items, chunks, fx, settings, stations: stationObjs, planets: PLANETS,
  spawnEnemy, spawnBoss, renderer, Sound, get rocks() { return rocks; }, get mines() { return mines; }, get lock() { return lockTarget; }, get ally() { return ally; }, get st() { return ST; },
  camera, shipRoot, shipBody, rig, set camHook(f) { camHook = f; }, applyShip, damagePlayer, startArena, openPilot, closePilot, pilotAction, setAdmire, tryDodge, startEvent, gainXP, spawnLoot, crates, choosePerk, logPos, spawnEnemy, makeAce, step, taskMarks, taskOf, doAction, contextAction, engageAutopilot, toDestination, destinations, stationAction, renderStation, contractOffers,
  undock, closeEnding, respawn, startNewGame, continueGame, showTitle, fireMissile, toggleCruise, syncTasks,
  get skyRT() { return cubeRT; }, models: { crateModel, podModel, beaconModel, freighterModel, derelictModel, siteModel }, WRECKS, scene, bakeNebula, NURSERIES, leaveShip, enterWreck, goDeck(id) { dockedAt = id; enterFoot(buildStationDeck(id)); }, land() { player.pos.set(0, PAD_Y + 1.1, 0); player.q.identity(); landed(); loadingCargo = null; }, weather, flora, surfInfo: () => { let n = 0, d = []; surfGroup.traverse(o => { const a = o.geometry?.attributes.aP; if (a) d.push([a.count, a.getW(0), o.visible, o.parent.visible]); n++; }); return [n, d]; }, strike: stormStrike, enterAtmosphere, goSurface(id) { const p = planetById(id); clearCombat(); buildSurface(p); setEnv('surface', p); mode = 'flight'; visitedPad = false; },
  sim(seconds, fn, dt = 1 / 30) { for (let t = 0; t < seconds; t += dt) { if (fn && fn(dt) === false) return false; step(dt); } return true; }
};
setTimeout(boot, 30);
