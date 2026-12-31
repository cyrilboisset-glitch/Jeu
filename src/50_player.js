/* ============================================================ Partie en cours */
const UP_ZERO = () => ({ canons: 0, bouclier: 0, coque: 0, moteurs: 0, soute: 0, missiles: 0, tracteur: 0, drone: 0 });
const newGameData = () => ({
  v: 2, credits: 600, ship: 'pie', paint: 'origine', paints: ['origine'], weapon: 'laser', weapons: ['laser'], level: 1, xp: 0, points: 0, skills: {}, inv: [], ach: {}, logs: [], owned: ['pie'], up: UP_ZERO(), cargo: {},
  story: 0, active: true, step: 0, data: {}, contract: null, contractSeq: 0,
  station: 'port', hull: null, track: 'story',
  stats: { kills: 0, earned: 0, deaths: 0, time: 0, contracts: 0, bosses: 0, perfect: 0, rocks: 0, aces: 0, legend: 0, landed: {} }, flags: {}
});
const newGame = () => { const g = newGameData(); runHooks('newGame', g); return g; };   // chaque module ajoute ses données
let G = newGame();
let ST = shipStats(G.ship, G.up);
let mode = 'title';            // title, flight, cine, landed, station, map, pause, dead, choice, ending
let env = 'space';             // space ou surface
let planetHere = null;         // planète dont on survole la surface
let worldTime = 0;

const SAVE_KEY = 'nd2.save';
function saveGame() {
  if (G.flags.practice || mode === 'title') return;
  G.hull = Math.max(1, Math.round(player.hull));
  store.set(SAVE_KEY, JSON.stringify(G));
}
function loadSave() {
  try {
    const s = JSON.parse(store.get(SAVE_KEY));
    if (!s || s.v !== 2 || !SHIPS[s.ship]) return null;
    const base = newGame();
    const stats = Object.assign(base.stats, s.stats);
    stats.landed = stats.landed || {};
    return Object.assign(base, s, { up: Object.assign(UP_ZERO(), s.up), stats, flags: s.flags || {} });
  } catch { return null; }
}

const cargoUsed = () => Object.values(G.cargo).reduce((a, b) => a + b, 0) + (G.contract?.hold?.n || 0);
const cargoFree = () => Math.max(0, ST.cargo - cargoUsed());
function addCargo(good, n) {
  const k = Math.min(n, cargoFree());
  if (k > 0) G.cargo[good] = (G.cargo[good] || 0) + k;
  return k;
}
function removeCargo(good, n) {
  const k = Math.min(n, G.cargo[good] || 0);
  G.cargo[good] -= k;
  if (!G.cargo[good]) delete G.cargo[good];
  return k;
}
function earn(n) { G.credits += n; G.stats.earned += n; }

/* ============================================================ Le vaisseau */
const player = {
  pos: new V3(), vel: new V3(), q: new Quat(), throttle: .6, speed: 0, alive: true,
  hull: 100, shield: 80, boost: 100, missiles: 0, boosting: false,
  pr: 0, yr: 0, rr: 0, shieldDelay: 0, invuln: 0, fireT: 0, missileT: 0,
  cruise: 'off', cruiseT: 0, cruiseV: 0, auto: null
};
const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(2.6, 40, 26), shieldMaterial('#27f3ff'));
shieldBubble.visible = false;
shipRoot.add(shieldBubble);
let shieldPulse = 0;

function applyShip() {
  ST = shipStats(G.ship, G.up);
  applyProgress();
  if (G.arena) applyArena();
  buildPlayerShip(G.ship, G.up, G.paint);
  shieldBubble.scale.setScalar(SHIPS[G.ship].size > 1.1 ? 1.35 : 1);
  player.hull = Math.min(player.hull, ST.hull);
  player.shield = Math.min(player.shield, ST.shield);
  player.boost = Math.min(player.boost, ST.boost);
}
function restoreShip() {                 // plein complet (amarrage, réapparition)
  player.shield = ST.shield; player.boost = ST.boost; player.missiles = ST.missiles;
}

/* ============================================================ Commandes */
const input = { keys: new Set(), mx: 0, my: 0, holdX: -999, holdY: -999, useMouse: false, mouseFire: false, stick: null, sx: 0, sy: 0, slide: 0, fire: false, boost: false };
const isDown = (...codes) => codes.some(c => input.keys.has(c));
function steering() {
  let x = (isDown('ArrowRight') ? 1 : 0) - (isDown('ArrowLeft') ? 1 : 0);
  let y = (isDown('ArrowDown') ? 1 : 0) - (isDown('ArrowUp') ? 1 : 0);
  if (input.stick) { x = input.sx; y = input.sy; }
  else if (!x && !y && input.useMouse) {
    const R = Math.min(innerWidth, innerHeight) * .4;
    const mx = (input.mx - innerWidth / 2) / R, my = (input.my - innerHeight / 2) / R;
    const l = Math.hypot(mx, my), dead = .07;
    if (l > dead) { const k = Math.pow(Math.min(1, (l - dead) / (1 - dead)), 1.3) / l; x = mx * k; y = my * k; }
  }
  if (tilt.on && tilt.got && !input.stick) { x = tilt.x; y = tilt.y; }
  if (pad.x || pad.y) { x = pad.x; y = pad.y; }
  if (input.slide) y = clamp(y - input.slide * (settings.invertY ? -1 : 1), -1, 1);         // deux doigts vers le haut : le nez monte
  return {
    x, y,
    roll: (isDown('KeyD') ? 1 : 0) - (isDown('KeyA') ? 1 : 0) + pad.roll,
    boost: input.boost || pad.boost || isDown('ShiftLeft', 'ShiftRight'),
    fire: input.fire || input.mouseFire || pad.fire || isDown('Space')
  };
}

/* ============================================================ Vol */
const AXX = new V3(1, 0, 0), AXY = new V3(0, 1, 0), AXZ = new V3(0, 0, 1), ORIGIN = new V3();
const fwdV = new V3(), rightV = new V3(), upV = new V3(), apDir = new V3(), apRel = new V3(), apPt = new V3();
const forwardOf = (q, out) => out.copy(FWD).applyQuaternion(q);

function lookQuat(from, to, out) {       // oriente le nez (-Z) vers la cible
  tmpM.lookAt(from, to, UP);
  return out.setFromRotationMatrix(tmpM);
}
function bodiesList() {
  const list = planetObjs.map(p => ({ c: p.def.pos, r: p.def.R * 1.3 }));
  for (const s of SUNS) list.push({ c: s.pos, r: s.r * 1.7 });
  for (const s of activeStations()) list.push({ c: s.pos, r: s.radius + 70 });
  return list;
}
const BODIES = bodiesList();

function hostilesNear(range) {
  if (boss.active && boss.pos.distanceTo(player.pos) < Math.max(range, 1400)) return true;
  return enemies.some(e => e.alive && !e.dormant && !e.passive && e.p.distanceToSquared(player.pos) < range * range);
}
function toggleCruise() {
  if (env !== 'space' || mode !== 'flight') return;
  if (G.arena) { toast('Pas de croisière dans l’arène'); Sound.fx.deny(); return; }
  if (player.cruise !== 'off') { player.auto = null; dropCruise('Croisière coupée'); return; }
  if (hostilesNear(800)) { toast('Croisière impossible : hostiles à proximité'); Sound.fx.deny(); return; }
  player.cruise = 'spool'; player.cruiseT = 0;
  Sound.fx.spool();
  toast('Moteur de croisière en charge…');
}
function dropCruise(msg) {
  if (player.cruise === 'on') {
    Sound.fx.drop();
    fx.flash = .28; fx.flashColor.set(.45, .75, 1); fx.aberr = .8; fx.trauma = Math.min(1, fx.trauma + .35);
    forwardOf(player.q, fwdV);
    player.vel.copy(fwdV).multiplyScalar(ST.speed * .9);
  }
  player.cruise = 'off';
  if (msg) toast(msg);
}
function engageAutopilot(dest) {         // dest : { pos, stop, name }
  player.auto = dest;
  if (player.cruise === 'off') toggleCruise();
  if (player.cruise === 'off') { player.auto = null; return false; }
  toast('Pilote automatique : ' + dest.name);
  return true;
}
function bodyGap() {                     // distance libre devant le nez
  let gap = 1e9;
  for (const b of BODIES) {
    apRel.subVectors(b.c, player.pos);
    const d = apRel.length();
    if (apRel.dot(fwdV) > d * .6) gap = Math.min(gap, d - b.r);
  }
  return gap;
}
function steerAutopilot(dt) {
  const a = player.auto;
  apDir.subVectors(a.pos, player.pos);
  const dist = apDir.length();
  if (dist < 1) return;
  apDir.divideScalar(dist);
  for (const b of BODIES) {                             // contourne planètes, soleil et stations
    apRel.subVectors(b.c, player.pos);
    const along = apRel.dot(apDir);
    if (along < 0 || along > dist) continue;
    const safe = b.r * 1.15 + 60;
    apPt.copy(apRel).addScaledVector(apDir, -along);
    const off = apPt.length();
    if (off >= safe || (b.c.distanceTo(a.pos) < safe && along > dist - safe)) continue;
    if (off < 1) apPt.set(0, 1, 0); else apPt.divideScalar(-off);
    apDir.copy(apPt).multiplyScalar(safe * 1.25).add(b.c).sub(player.pos).normalize();
    break;
  }
  lookQuat(player.pos, apPt.copy(player.pos).add(apDir), tmpQ2);
  player.q.rotateTowards(tmpQ2, dt * 1.7 * ST.agility);
}
function updateCruise(dt) {
  if (player.cruise === 'spool') {
    player.cruiseT += dt;
    fx.trauma = Math.max(fx.trauma, .12 + player.cruiseT * .1);
    if (hostilesNear(700)) { player.auto = null; return dropCruise('Croisière interrompue : hostiles'); }
    if (player.cruiseT > 1.7) {
      player.cruise = 'on'; player.cruiseV = player.speed;
      fx.flash = .25; fx.flashColor.set(.45, .75, 1); fx.aberr = 1;
    }
  }
  if (player.cruise !== 'on') return;
  if (hostilesNear(650)) return dropCruise('Interception ! Croisière coupée');
  forwardOf(player.q, fwdV);
  const gap = bodyGap();
  let lim = Math.min(ST.cruise, Math.max(0, gap) * 1.2 + 150);
  if (player.auto) {
    const remain = player.pos.distanceTo(player.auto.pos) - player.auto.stop;
    if (remain <= 10) { player.throttle = player.auto.hold ?? .25; player.auto = null; return dropCruise('Arrivée à destination'); }
    lim = Math.min(ST.cruise, remain * 1.3 + 100, Math.max(lim, 260));
  } else if (gap < 30) return dropCruise('Croisière coupée : obstacle');
  player.cruiseV = damp(player.cruiseV, lim, lim > player.cruiseV ? .9 : 4.5, dt);
}

function levelShip(dt, rate) {
  forwardOf(player.q, fwdV);
  rightV.set(1, 0, 0).applyQuaternion(player.q);
  upV.set(0, 1, 0).applyQuaternion(player.q);
  const err = Math.atan2(rightV.y, upV.y);
  player.q.multiply(tmpQ.setFromAxisAngle(AXZ, -err * (1 - Math.abs(fwdV.y)) * Math.min(1, dt * rate)));
}
function fly(dt, inp) {
  const surface = env === 'surface', sky = airDense();
  updateDrift(dt);
  const slow = player.cruise === 'on' ? 0 : clamp(1 - player.speed / ST.speed, 0, 1) * .22;             // plus lent, il vire plus serré
  const turn = ST.agility * (player.cruise === 'on' ? .45 : drift.on ? 1.75 : 1 + slow) * settings.sens;
  if (isDown('KeyW')) { player.throttle = Math.min(1, player.throttle + dt * .8); manualThrottle(); }
  if (isDown('KeyS')) { player.throttle = Math.max(0, player.throttle - dt * .8); manualThrottle(); }
  updatePace(dt);
  const auto = airPilot(dt, inp);
  if (player.auto || auto) { inp.x = inp.y = 0; }
  player.pr = damp(player.pr, -inp.y * 1.55 * turn * (settings.invertY ? -1 : 1), 8, dt);
  player.yr = damp(player.yr, -inp.x * 1.4 * turn, 8, dt);
  player.rr = damp(player.rr, -inp.roll * 2.5 * ST.agility, 8, dt);
  player.q.multiply(tmpQ.setFromAxisAngle(AXY, player.yr * dt));
  player.q.multiply(tmpQ.setFromAxisAngle(AXX, player.pr * dt));
  player.q.multiply(tmpQ.setFromAxisAngle(AXZ, player.rr * dt));
  if (!inp.roll && !drift.on) levelShip(dt, lerp(3, 1.6, sky));
  if (!auto) aimMagnet(dt, inp);
  if (surface && !auto && Math.abs(inp.y) < .05 && !drift.on && !(settings.aim && lockTarget)) {      // près du sol, le nez revient à l'horizon, sauf si l'on grimpe franchement
    const nose = Math.asin(clamp(forwardOf(player.q, fwdV).y, -1, 1));
    player.q.multiply(tmpQ.setFromAxisAngle(AXX, -nose * Math.min(1, dt * .8) * (1 - smooth(sky, 0, .15)) * (1 - smooth(nose, .42, .75))));
  }
  if (player.auto) steerAutopilot(dt);
  player.q.normalize();

  updateCruise(dt);
  updateDodge(dt);
  const turbo = buffed('turbo');
  const boostOn = !drift.on && (inp.boost || turbo) && player.boost > 1 && player.cruise === 'off' && impair.speed === 1;
  if (boostOn && !player.boosting) Sound.fx.missile();
  player.boosting = boostOn;
  player.boost = clamp(player.boost + (turbo || drift.on || style.over > 0 ? 0 : boostOn ? -30 : 16) * dt, 0, ST.boost);
  forwardOf(player.q, fwdV);
  if (player.cruise === 'on') player.vel.copy(fwdV).multiplyScalar(player.cruiseV);
  else if (!drift.on) {
    const max = ST.speed * lerp(.8, 1, sky) * impair.speed;
    tmp.copy(fwdV).multiplyScalar(boostOn ? max * 2.3 : max * (auto ? 1.55 : player.throttle));
    player.vel.lerp(tmp, 1 - Math.exp(-(drift.kick > 0 ? .7 : 2.6) * dt));
  }
  player.pos.addScaledVector(player.vel, dt);
  player.speed = player.vel.length();
}

/* ---------- Habillage du vaisseau ---------- */
function drawShip(dt, time) {
  shipRoot.position.copy(player.pos);
  shipRoot.quaternion.copy(player.q);
  bank = damp(bank, player.yr * .42, 6, dt);
  shipBody.rotation.z = bank + (mode === 'flight' ? dodge.roll : 0);
  shipBody.visible = !(settings.view === 'cockpit' && mode === 'flight');
  shipBody.rotation.x = damp(shipBody.rotation.x, player.pr * .09, 6, dt);
  const thrust = mode === 'flight' ? (player.boosting ? 1 : player.cruise === 'on' ? 1 : player.throttle) : mode === 'landed' ? .03 : .45;
  const boost = player.cruise === 'on' || player.boosting || drift.kick > 0 ? 1 : 0;
  updateFlames(time, thrust, damp(flameMat.uniforms.uBoost.value, boost, 5, dt));
  updateRig(dt, time); updateWounds(dt);
  if (mode !== 'landed' && shipBody.visible) emitExhaust(dt, boost, player.cruise === 'on' ? tmp4.set(0, 0, 0).copy(player.vel) : player.vel);
}
const camQ = new Quat();
let bank = 0;
function chaseCamera(dt, snap) {
  const cockpitView = settings.view === 'cockpit';
  if (snap) camQ.copy(player.q); else camQ.slerp(player.q, 1 - Math.exp(-(cockpitView ? 20 : drift.on ? 3.6 : 7) * dt));
  if (snap) resetCamFeel();
  const portrait = innerHeight > innerWidth;
  const far = player.cruise === 'on' ? 1.4 : player.boosting ? 1.1 : 0;
  if (cockpitView) {
    camera.position.copy(shipDef.cockpit).multiplyScalar(shipDef.scale).applyQuaternion(player.q).add(player.pos);
    camera.quaternion.copy(camQ);
    if (dodge.t > 0) camera.rotateZ(-dodge.dir * .5 * Math.sin(Math.PI * clamp(1 - dodge.t / DODGE_T, 0, 1)));
  } else {
    const wide = settings.view === 'far' ? 1.75 : 1;
    const d = ((portrait ? 11 : 8.4) * (SHIPS[G.ship].size || 1) + far) * wide;
    camera.position.set(0, (portrait ? 2.6 : 2.0) * wide, d).applyQuaternion(camQ).add(player.pos);
    camera.quaternion.copy(camQ);
    feelCamera(dt);
  }
  const fov = (portrait ? 74 : 62) + (cockpitView ? 6 : 0) + (player.boosting ? 9 : 0) + (drift.on ? 7 : 0) + (drift.kick > 0 ? 10 : 0) + (player.cruise === 'on' ? 17 : player.cruise === 'spool' ? -4 : 0);
  camera.fov = snap ? fov : damp(camera.fov, fov, 3.5, dt);
  camera.updateProjectionMatrix();
}
function orbitCamera(center, radius, height, angle, lookUp = 0) {
  camera.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius).add(center);
  if (mode === 'landed') camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 2.5);
  camera.lookAt(tmp.copy(center).setY(center.y + lookUp));
  const fov = innerHeight > innerWidth ? 70 : 55;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

/* ---------- Dégâts ---------- */
const DIFFICULTY = { easy: .5, normal: 1, hard: 1.7 };
function damagePlayer(dmg, from) {
  if (!player.alive || player.invuln > 0 || mode !== 'flight' || G.flags.god) return;
  if (from) damageFrom(from);
  dmg *= DIFFICULTY[settings.difficulty] || 1;
  player.shieldDelay = 4.4 - G.up.bouclier * .4;
  let rest = dmg; if (dmg > 13) comic('choc', player.pos);
  if (player.shield > 0) {
    const a = Math.min(player.shield, rest);
    player.shield -= a; rest -= a; shieldPulse = 1;
    Sound.fx.shield();
  }
  if (rest > 0) {
    player.hull -= rest;
    fx.damage = Math.min(1, fx.damage + .45 + rest / 60);
    Sound.fx.boom(.6);
    vibrate(45);
  }
  fx.trauma = Math.min(1, fx.trauma + .12 + dmg / 90);
  runHooks('damage', dmg, rest);
  if (player.hull <= 0) { player.hull = 0; if (!coopDown()) killPlayer(); }
}
function updateVitals(dt) {
  player.invuln -= dt;
  if ((player.shieldDelay -= dt) <= 0) player.shield = Math.min(ST.shield, player.shield + ST.regen * impair.regen * dt);
  shieldPulse = Math.max(0, shieldPulse - dt * 2.6);
  shieldBubble.visible = shieldPulse > .01;
  shieldBubble.material.uniforms.uT.value = worldTime;
  shieldBubble.material.uniforms.uI.value = shieldPulse * .42;
  fx.damage = damp(fx.damage, player.alive && player.hull < ST.hull * .25 ? .28 : 0, 3, dt);
}
