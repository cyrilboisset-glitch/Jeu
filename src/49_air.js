/* ============================================================ Traversée de l'atmosphère : un seul vol continu entre l'espace et le sol
   L'espace et le paysage sont deux scènes d'échelles différentes. Entre les deux, le vaisseau vole déjà dans le repère du sol ;
   on dessine l'espace vu de l'altitude vraie, le paysage vu d'en haut, les nuages entre les deux, et l'on fond le tout selon l'altitude. */
const AIR = { top: 4600, sky: 3600, show: 2900, floor: 940, hold: 3400, cloudHi: 2350, cloudLo: 1150 };
const air = {
  on: false, planet: null, arrived: false,             // en transit ; planète concernée ; déjà passé sous le plafond
  F: new Quat(), Fi: new Quat(),                       // axes du sol → axes de l'espace, et retour
  off: new V3(), way: new V3(0, 0, -1),                // position au sol = position du vaisseau + off ; cap suivi
  aT: 300, aB: 2, k: .001, gT: 2.5,                    // loi d'altitude : a = aB·exp(k(H − plancher))
  auto: 0, inp0: null, autoT: 0, heat: 0, burn: 0, sang: false, skyQ: 0
};
const airUp = new V3(), airV = new V3(), airW = new V3(), airA = new V3(), airB = new V3(), airQ = new Quat(), airM = new THREE.Matrix4(), airM2 = new THREE.Matrix4();
const airH = () => player.pos.y + air.off.y;                                            // altitude vraie du vaisseau, en unités du sol
const airLow = H => 1 - smooth(H, 1500, 4300);                                          // 0 : lumière de l'espace, 1 : lumière du lieu
const spaceCam = new THREE.PerspectiveCamera(62, 1, .1, 200000), groundCam = new THREE.PerspectiveCamera(62, 1, 2, 40000);
let eyeCam = camera;                                                                    // la caméra vue du sol (décalée pendant le transit)

function airLaw(p) {                                                                    // la même pour toutes, à la taille de chacune
  air.aT = clamp(.30 * p.R, 170, 460); air.aB = .0022 * p.R; air.k = Math.log(air.aT / air.aB) / (AIR.top - AIR.floor); air.gT = Math.min(4.5, 1 / (air.k * air.aT));
}
const spaceAlt = H => air.aB * Math.exp(air.k * (H - AIR.floor));
const airGain = H => lerp(1, lerp(3.7, air.gT, smooth(H, 3000, AIR.top)), smooth(H, AIR.floor, 1950));      // une descente dure quelques secondes, sans à-coup aux deux bouts

/* ---------- Changement de repère : tout ce qui bouge avec le joueur le suit ---------- */
function moveActors(Qr, A, B) {
  const P = p => p.sub(A).applyQuaternion(Qr).add(B), D = v => v.applyQuaternion(Qr), R = q => q.premultiply(Qr);
  P(player.pos); D(player.vel); R(player.q); R(camQ); P(camera.position); R(camera.quaternion); D(lastVel); D(accel);
  P(rig.last); for (const t of rig.trails) for (const p of t.pts) P(p);
  for (const e of enemies) { P(e.p); D(e.v); D(e.dir); D(e.away); R(e.group.quaternion); }
  for (const w of wings) { P(w.p); D(w.v); R(w.group.quaternion); }
  P(buddy.position); R(buddy.quaternion);
  for (const L of lasers) if (L.alive) { P(L.p); P(L.prev); D(L.v); R(L.q); }
  for (const b of bolts) if (b.alive) { P(b.p); P(b.prev); D(b.v); }
  for (const m of missiles) if (m.alive) { P(m.p); D(m.v); }
  for (const m of torpedoes) if (m.alive) { P(m.p); D(m.v); }
  sparks.move(P, D); exhaust.move(P, D);
  for (const d of debris) if (d.life > 0) { P(d.p); D(d.v); }
  { const { aP, aV } = streakAttr; for (let i = 0; i < STREAKS; i++) { P(airA.fromBufferAttribute(aP, i)); aP.setXYZ(i, airA.x, airA.y, airA.z); D(airA.fromBufferAttribute(aV, i)); aV.setXYZ(i, airA.x, airA.y, airA.z); } aP.needsUpdate = aV.needsUpdate = true; }
  for (const set of [fireballs, shocks, flashes]) for (const it of set.items) if (it.live) P(it.mesh.position);
  for (const o of chunkPool) if (o.life > 0) { P(o.mesh.position); R(o.mesh.quaternion); D(o.v); }
  for (const f of falls) { P(f.g.position); R(f.g.quaternion); D(f.v); }
  for (const c of crates) if (c.alive) { P(c.p); D(c.v); }
  for (const e of pending) P(e.p);
  P(boomLight.position); for (const l of flashLights) P(l.position);
  shipRoot.position.copy(player.pos); shipRoot.quaternion.copy(player.q);
}
/* les poursuivants proches passent avec vous ; les autres restent derrière */
function shedEnemies() {
  const keep = e => e.alive && !e.passive && !e.guard && !e.home && !e.prey && !e.goal && !e.puppet && !RT.story?.list?.includes(e) && !RT.contract?.list?.includes(e) && e.p.distanceTo(player.pos) < 900;
  for (const e of [...enemies]) if (!keep(e)) removeEnemy(e);
  lockTarget = null;
}

/* lampes éteintes : chaque scène garde toujours le même nombre de lampes, donc les mêmes programmes graphiques */
const lampStubs = [surf, scene].map(s => { const g = new THREE.Group(); g.add(...[boomLight, ...flashLights].map(l => new THREE.PointLight(0xffffff, 0, l.distance, l.decay))); g.visible = false; s.add(g); return g; });
function stubLamps(i, on) { const g = lampStubs[i]; g.visible = on; flashLights.forEach((l, k) => { g.children[k + 1].visible = l.visible; }); }

/* ---------- Le paysage se prépare pendant l'approche, quelques étapes par image ---------- */
const prep = { planet: null, steps: null, ready: false, wait: 0 };
const surfaceReady = () => prep.ready && surfGroup?.userData.planet === prep.planet;
function dropSurface() {                                       // retour complet à l'espace : plus rien du sol en mémoire
  air.on = air.arrived = false; air.auto = 0; air.heat = 0; air.off.set(0, 0, 0); air.planet = null; eyeCam = camera;
  prep.steps = null; prep.planet = null; prep.ready = false;
  if (env !== 'space') setEnv('space');
  disposeSurface();
}
const parallelCompile = renderer.extensions.has('KHR_parallel_shader_compile');
function* prepSteps(p) {
  yield* surfaceSteps(p); surfGroup.visible = true;
  /* matériaux compilés et données envoyées à l'avance : rien ne se fige au moment d'apparaître */
  const before = renderer.getRenderTarget(), small = air.small ||= new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  groundCam.fov = 110; groundCam.aspect = 1; groundCam.position.set(0, 2600, 0); groundCam.quaternion.setFromAxisAngle(AXX, -Math.PI / 2); groundCam.updateProjectionMatrix(); groundCam.updateMatrixWorld();
  let done = 0;
  for (const root of [surfGroup, actors]) { renderer.setRenderTarget(small); stubLamps(0, root === surfGroup); if (parallelCompile) renderer.compileAsync(root, groundCam, surf).then(() => done++, () => done++); else { renderer.compile(root, groundCam, surf); done++; } stubLamps(0, false); renderer.setRenderTarget(before); yield 1; }
  for (let i = 0; i < 200 && done < 2; i++) yield 1;
  const kids = [...surfGroup.children], auto = renderer.shadowMap.autoUpdate, needs = renderer.shadowMap.needsUpdate;
  for (const k of kids) {
    const was = kids.map(o => o.visible); kids.forEach(o => { o.visible = o === k; }); renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(small); stubLamps(0, true); renderer.render(surf, groundCam); stubLamps(0, false); renderer.setRenderTarget(before);
    kids.forEach((o, i) => { o.visible = was[i]; }); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = needs; yield 1;
  }
}
function nearWorld() {                                         // la planète dont on aura sans doute besoin
  let best = null, bd = 1e9;
  const goal = player.auto?.pos;
  for (const p of PLANETS) {
    if (goal && goal.distanceTo(p.pos) < p.R * 1.9) return p;
    const d = p.pos.distanceTo(player.pos) - p.R; if (d < p.R * 2.4 + 1600 && d < bd) { bd = d; best = p; }
  }
  return best;
}
function runPrep(ms) {
  if (!prep.steps) return;
  const t = performance.now();
  do { const r = prep.steps.next(); if (r.done) { prep.steps = null; prep.ready = true; break; } if (r.value) break; } while (performance.now() - t < ms);     // une étape de la carte graphique au plus par image
}
function updatePrep() {
  if (G.arena || jumpBusy()) return;
  const p = nearWorld();
  if (!p) { if (prep.planet && prep.planet.pos.distanceTo(player.pos) > prep.planet.R * 5 + 3000) { prep.planet = prep.steps = null; prep.ready = false; disposeSurface(); } return; }
  if (prep.planet !== p || weather.force === null && dayTime(p, weather.tod) !== weather.tod && (prep.steps || prep.ready) && prep.planet === p && surfGroup) { prep.planet = p; prep.ready = false; prep.steps = prepSteps(p); }      // autre lieu, ou autre heure
  const now = performance.now(), slow = now - (prep.at || 0) > 20 && now - (prep.at || 0) < 200, near = p.pos.distanceTo(player.pos) < p.R * 1.7; prep.at = now;
  runPrep(near ? 9 : enemies.length || slow ? 2.5 : player.cruise === 'on' ? 9 : 5);              // discret tant que rien ne presse : l'image passe d'abord
}
const jumpBusy = () => typeof jumping !== 'undefined' && jumping;

/* ---------- Entrer, sortir, toucher l'air du lieu ---------- */
function airFrame(p, eye) {                                    // le haut est à la verticale ; le soleil garde son azimut d'une scène à l'autre
  airUp.subVectors(eye, p.pos).normalize();
  const sun = airV.copy(sunOf(p.pos).pos).sub(p.pos).normalize(); sun.addScaledVector(airUp, -sun.dot(airUp));
  if (sun.lengthSq() < 1e-4) sun.set(airUp.y, airUp.z, airUp.x).addScaledVector(airUp, -airUp.dot(airA.set(airUp.y, airUp.z, airUp.x)));
  sun.normalize();
  const b = weather.b?.sunDir || [.7, .4, .3], loc = airW.set(b[0], 0, b[2]).normalize();
  airM.makeBasis(sun, airUp, airA.crossVectors(sun, airUp)); airM2.makeBasis(loc, UP, airB.crossVectors(loc, UP)).transpose();
  air.F.setFromRotationMatrix(airM.multiply(airM2)); air.Fi.copy(air.F).invert();
}
function enterAir(p) {
  airLaw(p); air.planet = p; air.off.set(0, 0, 0);
  if (!prep.steps && !surfaceReady()) { prep.planet = p; prep.ready = false; prep.steps = prepSteps(p); }
  if (prep.planet !== p) { prep.planet = p; prep.ready = false; prep.steps = prepSteps(p); }
  if (prep.steps) runPrep(0);                                  // au moins l'ambiance du lieu
  const eye = airA.copy(camera.position).clone(), a = Math.max(eye.distanceTo(p.pos) - p.R, 5);
  airFrame(p, eye); dropCruise(); player.auto = null; shedEnemies();
  const H = AIR.floor + Math.log(a / air.aB) / air.k;
  moveActors(air.Fi, eye, new V3(0, H, 0));
  air.on = true; air.arrived = false; air.sang = false; air.burn = 0;
  setEnv('surface', p, true); airGround(true); visitedPad = false;
}
function leaveAir() {
  const p = air.planet, eye = camera.position.clone(), a = spaceAlt(eye.y + air.off.y);
  shedEnemies();
  moveActors(air.F, eye, airUp.set(0, p.R + a, 0).applyQuaternion(air.F).add(p.pos).clone());
  air.on = air.arrived = false; air.off.set(0, 0, 0); eyeCam = camera; setEnv('space', null, true);
  surf.environment = surfEnv?.texture || null; surf.environmentRotation.set(0, 0, 0);
  syncTasks();
}
function landAir() {                                           // passage sous le plafond : le repère du sol redevient exact
  moveActors(airQ.identity(), ORIGIN, air.off.clone()); air.off.set(0, 0, 0); air.on = false; eyeCam = camera; surfLight(); tuneBloom();
  if (air.arrived) return;
  air.arrived = true; countVisit(air.planet);
  banner(air.planet.site.toUpperCase(), air.planet.name + moodLabel(), '#27f3ff', 3000);
  spawnGuards(air.planet);
}
function airGround(force) {                                    // tant que le sol est invisible, la base reste devant le nez
  const H = airH(); forwardOf(player.q, airV); const flat = Math.hypot(airV.x, airV.z);
  if (flat > .12) air.way.set(airV.x / flat, 0, airV.z / flat);
  if (H < AIR.show && !force) return;
  air.off.x = -air.way.x * 1500 - player.pos.x; air.off.z = -air.way.z * 1500 - player.pos.z;
}
function airRoll(mx, mz) {                                     // avancer fait défiler la planète sous le vaisseau
  const l = Math.hypot(mx, mz); if (l < 1e-6) return;
  airV.set(mx, 0, mz).applyQuaternion(air.F); airUp.set(0, 1, 0).applyQuaternion(air.F);
  airW.copy(airUp).add(airV).normalize(); air.F.premultiply(airQ.setFromUnitVectors(airUp, airW)).normalize(); air.Fi.copy(air.F).invert();
}
function airStep(dt) {                                         // après le vol, pendant le transit
  let H = airH(), dy = player.vel.y * dt, g = airGain(H);
  if (!surfaceReady() && dy < 0) { g *= smooth(H, AIR.hold, AIR.hold + 500); runPrep(16); if (H < AIR.hold + 60 && (air.wait = (air.wait || 0) - dt) < 0) { air.wait = 6; toast('Balayage du relief…'); } }
  air.off.y += dy * (g - 1); H = airH();
  const p = air.planet, a = spaceAlt(H), s = lerp(a / H, 1, smooth(H, 3000, AIR.top)) / (p.R + a);
  airRoll(player.vel.x * dt * s, player.vel.z * dt * s);
  airGround();
  if (H < AIR.show) {                                          // le paysage a un bord : on reste au-dessus
    const x = player.pos.x + air.off.x, z = player.pos.z + air.off.z;
    if (Math.hypot(x, z) > 2100 && H < 2000) { lookQuat(player.pos, apPt.set(-air.off.x, player.pos.y - 200, -air.off.z), tmpQ2); player.q.rotateTowards(tmpQ2, dt * 1.3); }
  }
  /* échauffement : air encore ténu, grande vitesse, pente franche */
  const sp = player.speed, thick = p.atmo === '#000000' ? 0 : smooth(H, 1500, 2700) * (1 - smooth(H, 3900, 4650)), steep = Math.abs(player.vel.y) / Math.max(sp, 1);
  const want = dy < 0 ? thick * clamp((sp / ST.speed - .75) * 1.25, 0, 1) * (.35 + .65 * steep) : 0;
  air.heat = damp(air.heat, want, want > air.heat ? 1.6 : 2.4, dt); fx.heat = air.heat * .55; fx.trauma = Math.max(fx.trauma, .42 * air.heat);
  if (air.heat > .25 && !air.sang) { air.sang = true; Sound.fx.reentry(); vibrate(60); }
  air.burn = air.heat > .82 && player.boosting && dy < 0 ? air.burn + dt : Math.max(0, air.burn - dt * 2);
  if (air.burn > 2.2) { air.burn = 1.5; damagePlayer(7); toast('Échauffement critique : relâchez le boost'); }
  if (camera.position.y + air.off.y > AIR.top + 40 && player.vel.y > 0) leaveAir();
  else if (H < AIR.floor && surfaceReady()) landAir();
}
/* à chaque image de vol : faut-il changer de repère ? */
function airWatch(dt) {
  if (env === 'space') {
    if (G.arena) return;
    updatePrep();
    for (const p of PLANETS) {
      const d = camera.position.distanceTo(p.pos) - p.R, aT = clamp(.30 * p.R, 170, 460);
      if (d < aT && (airV.subVectors(player.pos, p.pos).dot(player.vel) < 0 || d < aT - 40)) { enterAir(p); break; }
    }
  } else if (air.on) airStep(dt);
  else if (player.pos.y > AIR.floor + 15) {                    // on remonte : même passage, dans l'autre sens
    if (!air.planet) { air.planet = planetHere; airFrame(planetHere, airA.copy(planetHere.pos).add(airB.set(0, planetHere.R, planetHere.R * .4))); }
    airLaw(air.planet); air.off.set(0, 0, 0); air.on = true; air.sang = true; prep.planet = air.planet; prep.ready = true; prep.steps = null;
  }
}

/* ---------- Descente et montée automatiques : reprendre le manche suffit à les interrompre ---------- */
function airAuto(dir, p) {
  air.auto = dir; air.autoP = p || planetHere; air.inp0 = null; air.autoT = 0; player.auto = null; dropCruise(); drift.held = false;
  toast(dir < 0 ? 'Descente automatique' : 'Montée automatique'); Sound.fx.ui();
}
function endAuto(msg) { if (!air.auto) return; air.auto = 0; if (msg) toast(msg); }
function enterAtmosphere(planet) { airAuto(-1, planet); }
function leaveAtmosphere() { airAuto(1, planetHere); }
function airPilot(dt, inp) {                                   // appelé par fly() ; rend vrai s'il tient le manche
  if (!air.auto) return false;
  air.autoT += dt; air.inp0 ||= { x: inp.x, y: inp.y };
  if (Math.hypot(inp.x - air.inp0.x, inp.y - air.inp0.y) > .42 || inp.roll) { endAuto('Pilotage manuel'); return false; }
  const p = air.autoP, H = env === 'space' ? 0 : airH();
  if (air.auto < 0) {
    if (env === 'space') { if (player.pos.distanceTo(p.pos) > p.R * 2.2) { endAuto(); return false; } apPt.copy(p.pos); }
    else {
      const x = player.pos.x + air.off.x, z = player.pos.z + air.off.z, far = Math.hypot(x, z), tx = far > 1 ? x / far * 560 : 0, tz = far > 1 ? z / far * 560 : 560;
      const flat = Math.hypot(tx - x, tz - z), drop = (H - 270) / (H > AIR.floor ? 1 + (airGain(H) - 1) * .75 : 1);
      forwardOf(player.q, airA).setY(0).normalize(); const faces = far > 1 ? -(airA.x * x + airA.z * z) / far : 1;
      if (!air.on && (H < 330 || H < 700 && far < 720 && faces > .92)) { player.throttle = .5; endAuto('Pilotage manuel'); return false; }        // on rend la main face à la base
      const pitch = clamp(Math.atan2(drop, Math.max(flat, 1)), .06, 1.05); apPt.set(tx - x, 0, tz - z);
      if (drop > flat * 1.8 && H < 820) apPt.set(-x, 0, -z);
      else if (drop > flat * 1.8) { apPt.set(-z, 0, x); if (apPt.dot(player.vel) < 0) apPt.negate(); if (far < 1) apPt.copy(air.way); apPt.normalize().addScaledVector(airV.set(tx - x, 0, tz - z), 1 / 420); }        // à la verticale de la base : on descend en spirale
      apPt.normalize().multiplyScalar(Math.cos(pitch)).setY(-Math.sin(pitch)).add(player.pos);
    }
  } else {
    if (env === 'space') {
      const d = player.pos.distanceTo(p.pos); if (d > p.R + clamp(.30 * p.R, 170, 460) * 1.45) { player.throttle = .65; endAuto('Orbite de ' + p.name); return false; }
      apPt.subVectors(player.pos, p.pos).normalize(); forwardOf(player.q, airV); apPt.addScaledVector(airV, .9).normalize().add(player.pos);
    } else { forwardOf(player.q, airV).setY(0); if (airV.lengthSq() < .001) airV.copy(air.way); apPt.copy(airV.normalize()).multiplyScalar(.62).setY(.78).add(player.pos); }
  }
  lookQuat(player.pos, apPt, tmpQ2); player.q.rotateTowards(tmpQ2, dt * 1.15 * ST.agility);
  return true;
}
const airDense = () => env === 'space' ? 1 : air.on ? smooth(airH(), 1000, 4200) : 0;       // 1 : on vole comme dans l'espace, 0 : comme près du sol

/* ---------- Images : l'espace, le sol, les nuages, puis leur mélange derrière le vaisseau ---------- */
let airRT = null;
function airTargets(w, h) {
  const gw = settings.quality === 'low' ? .8 : 1, cw = settings.quality === 'ultra' ? .6 : settings.quality === 'low' ? .34 : .46;
  if (airRT && airRT.w === w && airRT.h === h && airRT.q === settings.quality) return airRT;
  freeAir();
  const o = { type: THREE.HalfFloatType, samples: Q.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  airRT = { w, h, q: settings.quality, space: new THREE.WebGLRenderTarget(w, h, o), ground: new THREE.WebGLRenderTarget(Math.round(w * gw), Math.round(h * gw), o), cloud: new THREE.WebGLRenderTarget(Math.round(w * cw), Math.round(h * cw), { ...o, samples: 0, depthBuffer: false }) };
  airRT.ground.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); airRT.ground.setSize(Math.round(w * gw), Math.round(h * gw));
  return airRT;
}
function freeAir() { if (!airRT) return; airRT.space.dispose(); airRT.ground.depthTexture.dispose(); airRT.ground.dispose(); airRT.cloud.dispose(); airRT = null; }

const airShared = { uInv: { value: new THREE.Matrix4() }, uEye: { value: new V3() }, uHor: groundUniforms.uHor, uTop: groundUniforms.uTop, uSunCol: groundUniforms.uSunCol, uSunDir: groundUniforms.uSunDir, uBend: { value: 0 } };
const AIR_VERT = 'varying vec2 vUv; varying vec3 vD; uniform mat4 uInv; void main(){ vUv = uv; vec4 q = uInv*vec4(position.xy, 1., 1.); vD = q.xyz/q.w; gl_Position = vec4(position.xy, 0., 1.); }';
/* les nuages de la carte du ciel, mais vus de l'intérieur : mêmes volumes, même éclairage */
const airCloudMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...airShared, uCover: { value: .5 }, uSeed: { value: 0 }, uSteps: { value: 14 }, uGround: { value: new THREE.Color() }, tWor: worleyTex }, vertexShader: AIR_VERT, fragmentShader: /* glsl */`
  varying vec2 vUv; varying vec3 vD; uniform vec3 uEye, uHor, uTop, uSunCol, uSunDir, uGround; uniform float uBend, uCover, uSeed; uniform int uSteps; uniform highp sampler3D tWor; ${NOISE}
  const float LO = ${AIR.cloudLo.toFixed(1)}, HI = ${AIR.cloudHi.toFixed(1)}, SX = 400.;
  float remap(float v, float a, float b){ return clamp((v - a)/(b - a), 0., 1.); }
  float cover(vec2 p){ return smoothstep(uCover - .06, uCover + .20, fbmN(vec3(p*.36 + uSeed, uSeed*.7), 3)); }
  float dens(vec3 p, float cv, bool fine){
    float h = p.y; if (h <= 0. || h >= 1. || cv <= .01) return 0.; vec3 q = vec3(p.x, 1.15 + h*1.9, p.z);
    vec4 w = textureLod(tWor, q/vec3(6.4,5.2,6.4) + uSeed*.13, 0.); float top = mix(.30, 1., cv), g = smoothstep(0., .07, h)*(1. - smoothstep(top*.45, top, h)), b = remap(mix(w.r, w.g, .45), 1. - g*(.28 + .60*cv), 1.);
    if (b > 0. && fine) { vec4 e = textureLod(tWor, q/1.45 + 3.7, 0.); b = remap(b, mix(1. - e.b, e.b*.8, clamp(h*3., 0., 1.))*.34*(1. - b*.6), 1.); }
    return b; }
  float hg(float c, float g){ return (1. - g*g)/pow(1. + g*g - 2.*g*c, 1.5)*.0796; }
  void main(){
    vec3 d = normalize(vD); float A = uBend*(1. - d.y*d.y), H = uEye.y, t0 = -1., t1 = -1.; gl_FragColor = vec4(0.);
    float dLo = d.y*d.y - 4.*A*(H - LO), hit = dLo > 0. && d.y < 0. ? 2.*(H - LO)/(-d.y + sqrt(dLo)) : 1e5;             // la couche suit la courbure de la planète
    if (H > HI) { float dHi = d.y*d.y - 4.*A*(H - HI); if (d.y >= 0. || dHi <= 0.) return; float r = sqrt(dHi); t0 = 2.*(H - HI)/(-d.y + r); t1 = min(hit, (-d.y + r)/(2.*A + 1e-9)); }
    else if (H > LO) { t0 = 0.; t1 = d.y < 0. ? hit : (HI - H)/max(d.y, .02); }
    else { if (d.y < .02) return; t0 = (LO - H)/d.y; t1 = (HI - H)/d.y; }
    if (t0 > 26000.) return; bool inside = t0 < 1.; t1 = min(t1, t0 + (inside ? 5200. : 6400.));
    float n = float(uSteps), j = dot(mod(floor(gl_FragCoord.xy), 2.), vec2(.5, .25)) + .125, T = 1., fw = 0., mu = dot(d, uSunDir), last = t0; vec3 sum = vec3(0.);
    float ph = mix(hg(mu, .72), hg(mu, -.22), .45)*3.4 + .30;
    for (int i=0;i<30;i++) { if (i >= uSteps || T < .02) break;
      float s = (float(i) + j)/n, t = mix(t0, t1, inside ? pow(s, 1.9) : s), st = mix(t0, t1, inside ? pow((float(i) + 1.)/n, 1.9) : (float(i) + 1.)/n) - last; last += st;
      vec3 w = uEye + d*t; w.y += A*t*t; vec3 p = vec3(w.x/SX, (w.y - LO)/(HI - LO), w.z/SX); float cv = cover(p.xz), de = dens(p, cv, true);
      if (de > .003) {
        float tau = 0., l = .09; for (int k=0;k<4;k++) { vec3 q = p + vec3(uSunDir.x, uSunDir.y*SX/(HI - LO), uSunDir.z)*l; tau += dens(q, cv, k < 1)*l; l *= 2.; }
        float be = exp(-tau*15.)*.86 + exp(-tau*4.)*.28 + exp(-tau*1.1)*.06, pw = 1. - exp(-de*22.)*.5; vec3 amb = mix(uHor*.42 + uGround*.10, uTop*1.3 + uHor*.55, smoothstep(0.,.9,p.y))*(.62 + .38*p.y);
        vec3 S = uSunCol*be*pw*ph*1.25 + amb; float dt = exp(-de*.012*st); sum += T*(1. - dt)*S; fw += T*(1. - dt)*t; T *= dt; } }
    if (T > .999) return; float ds = fw/(1. - T), ae = 1. - exp(-max(ds - 900., 0.)*.00011); vec3 hz = uHor*1.02 + uSunCol*.05*pow(max(mu, 0.), 4.); sum = mix(sum, hz*(1. - T), ae); float fd = smoothstep(26000., 13000., t0);
    gl_FragColor = vec4(sum*fd, (1. - T)*fd); }` });
const airMixMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...airShared, tSpace: { value: null }, tGround: { value: null }, tDepth: { value: null }, tCloud: { value: null }, uZ: { value: new THREE.Vector2() }, uFwd: { value: new V3() },
  uK: { value: 0 }, uLand: { value: 0 }, uReveal: { value: 0 }, uDip: { value: 0 }, uDeck: { value: 0 }, uTexel: { value: new THREE.Vector2() }, uHave: { value: 0 }, uMatch: { value: new V3(1, 1, 1) } }, vertexShader: AIR_VERT, fragmentShader: /* glsl */`
  varying vec2 vUv; varying vec3 vD; uniform sampler2D tSpace, tGround, tCloud; uniform highp sampler2D tDepth; uniform vec2 uZ, uTexel; uniform vec3 uEye, uFwd, uHor, uSunCol, uSunDir, uMatch; uniform float uK, uLand, uReveal, uDip, uDeck, uHave;
  void main(){
    vec3 d = normalize(vD), S = texture2D(tSpace, vUv).rgb; float el = d.y + uDip, s = max(dot(d, uSunDir), 0.), air = mix(1. - exp(-uK/(abs(el) + .10)), 1., uLand);       // épaisseur d'air traversée
    S *= mix(vec3(1.), uMatch, smoothstep(-.004, .012, -el));
    vec3 hz = uHor*(.94 + .12*max(-d.y, 0.)) + uSunCol*(pow(s, 5.)*.09 + pow(s, 40.)*.16), far = hz, c = vec3(0.); float w = 0.;
    if (uHave > .5) {
      vec3 g = texture2D(tGround, vUv).rgb; float z = texture2D(tDepth, vUv).r;
      if (z < .9999999) { float t = uZ.y/(z*2. - 1. + uZ.x)/max(dot(d, uFwd), .05); vec2 p = uEye.xz + d.xz*t; w = uReveal*mix(1. - smoothstep(1500., 2450., length(p)), 1., uLand); c = g; if (uLand > .5) far = mix(far, g, uLand*2. - 1.); }
      else far = d.y > 0. ? g : mix(hz, g, .5 + .5*uLand);
    }
    vec3 col = mix(mix(S, far, air), c, w);
    // la moyenne de 2 × 2 efface exactement le tramage
    if (uDeck > 0.) { vec2 q = uTexel*.5; vec4 k = (texture2D(tCloud, vUv + q) + texture2D(tCloud, vUv - q) + texture2D(tCloud, vUv + vec2(q.x, -q.y)) + texture2D(tCloud, vUv + vec2(-q.x, q.y)))*.25*uDeck; col = col*(1. - k.a) + k.rgb; }
    gl_FragColor = vec4(col, 1.); }` });
const airQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), airMixMat); airQuad.frustumCulled = false; airQuad.renderOrder = -100; airQuad.visible = false; surf.add(airQuad);
const airQuadScene = new THREE.Scene(), airCloudQuad = new THREE.Mesh(airQuad.geometry, airCloudMat); airCloudQuad.frustumCulled = false; airQuadScene.add(airCloudQuad);

/* la lumière du lieu ; pendant le transit, celle du vaisseau glisse de l'espace vers le sol */
function surfLight() {
  const b = weather.b; if (!b) return;
  surfSun.color.setRGB(...b.sun); surfSun.intensity = b.power; surfHemi.color.set(b.amb[0]); surfHemi.groundColor.set(b.amb[1]); surfHemi.intensity = b.hemi * (1 + 2.4 * skyMat.uniforms.uBolt.value.w);
  surf.fog.density = b.fog; surf.environment = surfEnv?.texture || null; surf.environmentRotation.set(0, 0, 0); surf.environmentIntensity = surfType === 'moon' ? 1.1 : .75;
}
const airC = new THREE.Color(), airC2 = new THREE.Color(), airSunV = new V3(), airE = new THREE.Euler();
function shipLight(H) {
  const b = weather.b, L = airLow(H); surfLight();
  surfSun.color.multiplyScalar(surfSun.intensity).lerp(airC.copy(sunLight.color).multiplyScalar(sunLight.intensity), 1 - L); surfSun.intensity = 1;
  surfHemi.color.multiplyScalar(surfHemi.intensity).lerp(airC.copy(spaceAmbient.color).multiplyScalar(spaceAmbient.intensity), 1 - L);
  surfHemi.groundColor.multiplyScalar(surfHemi.intensity).lerp(airC.copy(spaceAmbient.color).multiplyScalar(spaceAmbient.intensity).add(airC2.setRGB(...PLANET_LIGHT[surfType]).multiplyScalar(.9)), 1 - L); surfHemi.intensity = 1;
  airSunV.copy(sunOf(air.planet.pos).pos).sub(air.planet.pos).normalize().applyQuaternion(air.Fi).lerp(groundUniforms.uSunDir.value, L).normalize();
  if (surfSun.castShadow) followShadow(surfSun, airSunV, player.pos, 450); else { surfSun.target.position.set(0, 0, 0); surfSun.position.copy(airSunV).multiplyScalar(500); }
  surf.fog.density = b.fog * L * L; const k = .25 + .75 * smooth(Math.abs(H - 3300), 0, 700);
  if (H > 3300) { surf.environment = scene.environment; surf.environmentRotation.copy(airE.setFromQuaternion(air.Fi)); surf.environmentIntensity = scene.environmentIntensity * k; } else surf.environmentIntensity *= k;
}
const airParts = () => [surfGroup, skyDome, stormBolt];
let airSeen = [];
function airViews(read) {                                      // juste avant l'image du vaisseau
  airQuad.visible = air.on; if (!air.on || !weather.b) { if (airRT && env === 'space' && !prep.planet) freeAir(); return; }
  const rd = renderer, T = airTargets(read.width, read.height), p = air.planet, before = rd.getRenderTarget(), H = camera.position.y + air.off.y, a = spaceAlt(H), ready = surfaceReady();
  const auto = rd.shadowMap.autoUpdate, needs = rd.shadowMap.needsUpdate, clear = rd.autoClear; rd.shadowMap.autoUpdate = rd.shadowMap.needsUpdate = false; rd.autoClear = true;
  const low = clamp((AIR.sky + 300 - H) / (AIR.sky + 300 - AIR.floor), 0, 1), land = 1 - smooth(H, 960, 1450), dip = Math.acos(p.R / (p.R + a)), u = airMixMat.uniforms;
  /* 1. l'espace : planète, limbe, étoiles */
  spaceCam.fov = camera.fov; spaceCam.aspect = camera.aspect; spaceCam.near = clamp(a * .3, .1, 1); spaceCam.updateProjectionMatrix();
  spaceCam.position.set(0, p.R + a, 0).applyQuaternion(air.F).add(p.pos); spaceCam.quaternion.multiplyQuaternions(air.F, camera.quaternion); spaceCam.updateMatrixWorld();
  if (land < 1) { stars.position.copy(spaceCam.position); airPlanets(H); rd.setRenderTarget(T.space); stubLamps(1, true); rd.render(scene, spaceCam); stubLamps(1, false); }
  /* 2. le sol et son ciel */
  airEye(); skyDome.position.copy(groundCam.position);
  const have = ready && H < AIR.sky;
  if (have) {
    surfLight(); surfSun.target.position.set(0, 0, 0); surfSun.position.copy(groundUniforms.uSunDir.value).multiplyScalar(500); surfSun.updateMatrixWorld(); surfSun.target.updateMatrixWorld();
    airQuad.visible = actors.visible = false; skyMat.uniforms.uHigh.value = smooth(H, 1500, 2400); surfGroup.visible = H < AIR.show; rd.setRenderTarget(T.ground); stubLamps(0, true); rd.render(surf, groundCam); stubLamps(0, false); actors.visible = airQuad.visible = true;
  }
  /* 3. la couche de nuages */
  const cover = weather.b.cloud, deck = ready && surfType !== 'moon' && cover < 1 ? (1 - smooth(H, 3700, 4500)) * smooth(H, 955, 1130) : 0;
  airShared.uInv.value.copy(camera.projectionMatrixInverse); airM.makeRotationFromQuaternion(camera.quaternion); airShared.uInv.value.premultiply(airM);
  airShared.uEye.value.copy(camera.position).setY(H); airShared.uBend.value = Math.sin(dip) ** 2 / (4 * Math.max(H, 200));
  if (deck > 0) { const c = airCloudMat.uniforms; c.uCover.value = cover - .09; c.uSeed.value = (surfSeed % 97) * .37; c.uSteps.value = settings.quality === 'ultra' ? 30 : settings.quality === 'low' ? 13 : 20; c.uGround.value.set(weather.b.amb[1]); rd.setRenderTarget(T.cloud); rd.render(airQuadScene, bakeQuadCam); }
  /* 4. mélange, dessiné comme fond de l'image du vaisseau */
  airShared.uEye.value.set(groundCam.position.x, H, groundCam.position.z);
  const ge = groundCam.projectionMatrix.elements; u.uZ.value.set(ge[10], ge[14]); u.uFwd.value.set(0, 0, -1).applyQuaternion(camera.quaternion);
  u.uTexel.value.set(1 / T.cloud.width, 1 / T.cloud.height); u.tSpace.value = T.space.texture; u.tGround.value = T.ground.texture; u.tDepth.value = T.ground.depthTexture; u.tCloud.value = T.cloud.texture;
  if (surfType === 'moon') u.uMatch.value.set(1, 1, 1).lerp(tmp.set(.42, .36, .28), 1 - smooth(H, 2500, 4560)); else u.uMatch.value.set(1, 1, 1);      // sans air pour les fondre, la lune vue de loin glisse vers la teinte de son sol
  u.uK.value = p.atmo === '#000000' ? 0 : 1.7 * low * low + 3 * low ** 6; u.uLand.value = land; u.uReveal.value = have ? 1 - smooth(H, 1900, AIR.show - 100) : 0; u.uDip.value = Math.sin(dip); u.uDeck.value = deck; u.uHave.value = have ? 1 : 0;
  airSeen = airParts().map(o => o?.visible); for (const o of airParts()) if (o) o.visible = false;
  if (weather.b) shipLight(H); const L = airLow(H);
  rd.setRenderTarget(before); rd.shadowMap.autoUpdate = auto; rd.shadowMap.needsUpdate = needs; rd.autoClear = clear;
}
function airDone() { if (!air.on) return; skyMat.uniforms.uHigh.value = 0; airParts().forEach((o, i) => { if (o) o.visible = airSeen[i]; }); surfGroup && (surfGroup.visible = true); }
function airEye() {                                            // la caméra vue du sol, tenue à jour avant tout le décor
  eyeCam = air.on ? groundCam : camera; if (!air.on) return;
  groundCam.fov = camera.fov; groundCam.aspect = camera.aspect; groundCam.position.copy(camera.position).add(air.off); groundCam.quaternion.copy(camera.quaternion); groundCam.updateProjectionMatrix(); groundCam.updateMatrixWorld();
}
function airPlanets(H) {                                       // les nuages peints laissent la place aux vrais
  for (const o of planetObjs) { const amt = o.def.clouds || 0; o.mat.uniforms.uCloudAmt.value = o.def === air.planet ? amt * smooth(H, 3300, 4300) : amt; }
}
function airTone() {                                           // exposition et halo suivent l'altitude
  const L = air.on ? airLow(camera.position.y + air.off.y) : env === 'surface' ? 1 : 0;
  bloom.strength = lerp(.34, .22, L); bloom.threshold = lerp(1.0, 1.3, L); renderer.toneMappingExposure = lerp(1.05, weather.b?.expo || (surfType === 'ice' && !weather.b?.night ? .78 : .92), L);
}
