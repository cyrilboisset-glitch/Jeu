/* ============================================================ À pied : personnage, marche, caméra, rover, tir */
const deck = new THREE.Scene();                          // les intérieurs vivent dans leur propre scène
deck.background = new THREE.Color(0x02040a);
deck.fog = new THREE.FogExp2(0x02040a, .006);
const deckHemi = new THREE.HemisphereLight(0xa8c0ff, 0x241a30, 1), deckSun = new THREE.DirectionalLight(0xfff0e0, .7), torch = new THREE.PointLight(0xcfeaff, 0, 36, 1.3);
deckSun.position.set(.35, 1, .55);
deck.add(deckHemi, deckSun, torch);

/* ---------- Le personnage ---------- */
function astronaut(suit = 0xcfd6e6, trim = 0xff7a2a, visor = [.1, .8, 1.3]) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: suit, roughness: .6, metalness: .2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x252b3a, roughness: .45, metalness: .65 });
  const acc = new THREE.MeshStandardMaterial({ color: trim, roughness: .4, metalness: .35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x081426, roughness: .08, metalness: 1, emissive: new THREE.Color(...visor), emissiveIntensity: .42 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(...visor) });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 12);
  add(capsule(.34, .42), cloth, 0, 1.33, 0).scale.set(1.14, 1, .82);
  add(new THREE.BoxGeometry(.44, .3, .14), acc, 0, 1.45, -.26);
  add(new THREE.BoxGeometry(.18, .05, .02), glow, 0, 1.5, -.34);
  add(new THREE.BoxGeometry(.08, .05, .02), glow, -.09, 1.39, -.34);
  add(new THREE.CylinderGeometry(.34, .32, .13, 18), dark, 0, .96, 0).scale.z = .8;
  add(new THREE.TorusGeometry(.24, .055, 8, 24), acc, 0, 1.79, 0).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(.3, 24, 18), cloth, 0, 2.04, 0);
  add(new THREE.SphereGeometry(.25, 24, 16), glass, 0, 2.05, -.09).scale.set(1.04, .76, .98);
  add(new THREE.BoxGeometry(.07, .13, .2), dark, -.31, 2.05, 0); add(new THREE.BoxGeometry(.07, .13, .2), dark, .31, 2.05, 0);
  add(new THREE.BoxGeometry(.52, .66, .26), dark, 0, 1.37, .36);
  add(new THREE.BoxGeometry(.4, .06, .04), glow, 0, 1.6, .5);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(.09, .12, .28, 10), acc, s * .15, 1.02, .42);
    add(new THREE.CircleGeometry(.075, 12), glow, s * .15, .875, .42).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(.012, .012, .42, 5), dark, s * .2, 1.88, .42);
  }
  const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p; };
  const arms = [-1, 1].map(s => {
    const a = limb(s * .5, 1.62);
    add(new THREE.SphereGeometry(.17, 14, 10), acc, 0, 0, 0, a);
    add(capsule(.12, .26), cloth, s * .03, -.25, 0, a);
    add(capsule(.105, .24), cloth, s * .04, -.59, 0, a);
    add(new THREE.CylinderGeometry(.13, .13, .08, 12), dark, s * .04, -.72, 0, a);
    add(new THREE.SphereGeometry(.11, 12, 10), dark, s * .04, -.83, 0, a);
    return a;
  });
  const legs = [-1, 1].map(s => {
    const l = limb(s * .19, .92);
    add(capsule(.15, .26), cloth, 0, -.22, 0, l);
    add(new THREE.SphereGeometry(.13, 10, 8), acc, 0, -.44, -.05, l);
    add(capsule(.125, .26), cloth, 0, -.62, 0, l);
    add(new THREE.BoxGeometry(.24, .18, .38), dark, 0, -.83, -.05, l);
    return l;
  });
  return { group: g, arms, legs, phase: rand(0, 6) };
}
function walkAnim(a, speed, dt) {
  const k = clamp(speed / 5, 0, 1);
  a.phase += speed * dt * 1.55;
  const s = Math.sin(a.phase) * .75 * k, idle = Math.sin(a.phase * .2 + worldTime * 1.6) * .03;
  a.legs[0].rotation.x = s; a.legs[1].rotation.x = -s;
  a.arms[0].rotation.x = -s * .8; a.arms[1].rotation.x = s * .8;
  a.arms[0].rotation.z = -.08 - idle; a.arms[1].rotation.z = .08 + idle;
}
const dampAngle = (a, b, rate, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-rate * dt));

/* ---------- État ---------- */
const hero = astronaut();
const foot = { on: false, p: new V3(), vy: 0, yaw: 0, pitch: .22, face: 0, hp: 100, hurtT: 0, place: null, rover: false, from: 'station', cool: 0 };
const footStick = { id: null, x: 0, y: 0, sx: 0, sy: 0 }, footLook = { id: null, x: 0, y: 0 };
let footJump = false, footFire = false;

/* un lieu : { scene, group, title, goal(), ground(x,z), walls, passable(x,z), ceil, spawn, yaw, spots, npcs, sentries, armed, dark, gravity, camDist, tick(dt), exit() } */
const makePlace = o => Object.assign({ walls: [], spots: [], npcs: [], sentries: [], gravity: 16, yaw: 0, camDist: 6.4, goal: () => '', ground: () => 0 }, o);

function enterFoot(place) {
  if (foot.on) return;
  Object.assign(foot, { from: mode, place, on: true, vy: 0, yaw: place.yaw, face: place.yaw, pitch: .2, hp: 100, hurtT: 0, rover: false, cool: 0 });
  mode = 'foot';
  foot.p.copy(place.spawn);
  foot.p.y = place.ground(foot.p.x, foot.p.z);
  place.scene.add(hero.group);
  hero.group.visible = true;
  hero.group.position.copy(foot.p); hero.group.rotation.y = foot.face;
  if (place.scene === deck) {
    deck.add(actors); shipRoot.visible = false;
    deck.environment = envRT?.texture || null; deck.environmentIntensity = place.dark ? .22 : .7;
    torch.intensity = place.dark ? 34 : 0;
    deckHemi.intensity = place.dark ? .2 : .65; deckSun.intensity = place.dark ? .08 : .55;
    deck.fog.density = place.dark ? .024 : .005;
    bloom.strength = .4; bloom.threshold = 1.1; renderer.toneMappingExposure = .95;
    renderPass.scene = deck;
  } else { bloom.strength = .24; bloom.threshold = 1.5; renderer.toneMappingExposure *= .84; }   // à hauteur d'homme, le sol ne doit pas éblouir
  camera.near = .3;
  camera.fov = innerHeight > innerWidth ? 72 : 60;
  camera.updateProjectionMatrix();
  input.keys.clear(); input.fire = input.boost = input.mouseFire = false; input.stick = null;
  footCamera(0, true);
  setAction(null);
  Sound.fx.ui();
}
function exitFoot(silent) {
  if (!foot.on) return;
  const place = foot.place;
  foot.on = false; foot.place = null; foot.rover = false;
  hero.group.removeFromParent();
  if (place.scene === deck) { (env === 'surface' ? surf : scene).add(actors); shipRoot.visible = true; renderPass.scene = env === 'surface' ? surf : scene; }
  tuneBloom();
  camera.near = 1; camera.updateProjectionMatrix();
  footStick.id = footLook.id = null; footStick.sx = footStick.sy = 0; footFire = footJump = false;
  clearFootShots();
  mode = foot.from;
  setAction(null);
  place.exit?.(silent);
}

/* ---------- Commandes ---------- */
function footInput() {
  const k = c => input.keys.has(c);
  let mx = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), mz = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
  let turn = (k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0), run = k('ShiftLeft') || k('ShiftRight'), jump = footJump || k('Space'), fire = footFire || k('KeyF');
  if (footStick.id !== null) { mx += footStick.sx; mz -= footStick.sy; run = run || Math.hypot(footStick.sx, footStick.sy) > .93; }
  for (const pad of navigator.getGamepads?.() || []) {
    if (!pad) continue;
    const dead = v => Math.abs(v || 0) > .18 ? v : 0;
    mx += dead(pad.axes[0]); mz -= dead(pad.axes[1]); turn -= dead(pad.axes[2]);
    foot.pitch = clamp(foot.pitch + dead(pad.axes[3]) * .03, -.3, 1.15);
    jump = jump || !!pad.buttons[1]?.pressed; fire = fire || !!pad.buttons[7]?.pressed; run = run || !!pad.buttons[6]?.pressed;
    break;
  }
  return { mx, mz, turn, run, jump, fire };
}
const blocked = (x, z, r) => foot.place.walls.some(w => x > w.x0 - r && x < w.x1 + r && z > w.z0 - r && z < w.z1 + r && (w.h === undefined || foot.p.y < w.h));
function moveWithWalls(p, dx, dz, r) {
  const ok = (x, z) => !blocked(x, z, r) && (foot.place.passable?.(x, z) ?? true);
  if (ok(p.x + dx, p.z)) p.x += dx;
  if (ok(p.x, p.z + dz)) p.z += dz;
}
function footMove(dt) {
  const place = foot.place, inp = footInput();
  foot.yaw += inp.turn * 2.3 * dt;
  if (inp.fire && place.armed && !foot.rover) footShoot();
  foot.cool -= dt;
  if (foot.rover) return driveRover(dt, inp);
  const fwx = -Math.sin(foot.yaw), fwz = -Math.cos(foot.yaw);
  let dx = fwx * inp.mz - fwz * inp.mx, dz = fwz * inp.mz + fwx * inp.mx;
  const l = Math.hypot(dx, dz);
  if (l > 1) { dx /= l; dz /= l; }
  const speed = inp.run ? 9.5 : 5.4;
  moveWithWalls(foot.p, dx * speed * dt, dz * speed * dt, .5);
  const moving = Math.min(1, l) * speed;
  if (moving > .2) foot.face = dampAngle(foot.face, Math.atan2(-dx, -dz), 12, dt);
  const g = place.ground(foot.p.x, foot.p.z), onGround = foot.p.y <= g + .05;
  if (onGround && inp.jump && foot.vy <= 0) { foot.vy = place.gravity < 10 ? 7.5 : 7.8; Sound.fx.dodge(); }
  foot.vy -= place.gravity * dt;
  if (!onGround && inp.jump && foot.vy < 0) {             // les réacteurs du sac freinent la chute
    foot.vy += place.gravity * .62 * dt;
    if (Math.random() < dt * 40) exhaust.spawn(foot.p.x + rand(-.2, .2), foot.p.y + .9, foot.p.z + rand(-.2, .2), 0, -6, 0, .25, .45, .1, .5, 1, 1);
  }
  foot.p.y = Math.max(g, foot.p.y + foot.vy * dt);
  if (foot.p.y <= g) foot.vy = 0;
  if (place.ceil && foot.p.y > place.ceil - 2.4) { foot.p.y = place.ceil - 2.4; foot.vy = 0; }
  hero.group.position.copy(foot.p); hero.group.rotation.y = foot.face;
  walkAnim(hero, onGround ? moving : 1.2, dt);
}

/* ---------- Caméra ---------- */
const camT = new V3(), camP = new V3();
const solid = (x, z, y) => foot.place.walls.some(w => !w.thin && x > w.x0 - .3 && x < w.x1 + .3 && z > w.z0 - .3 && z < w.z1 + .3 && y < (w.h ?? 99));
function footCamera(dt, snap) {
  const place = foot.place, dist = foot.rover ? 15 : place.camDist;
  camT.copy(foot.rover ? rover.p : foot.p); camT.y += foot.rover ? 3 : 2.15;
  const cp = Math.cos(foot.pitch), sp = Math.sin(foot.pitch), sx = Math.sin(foot.yaw) * cp, sz = Math.cos(foot.yaw) * cp;
  let best = 0;
  for (let i = 1; i <= 18; i++) {
    const t = i / 18 * dist;
    if (solid(camT.x + sx * t, camT.z + sz * t, camT.y + sp * t)) break;
    best = t;
  }
  best = Math.max(.6, best);
  camP.set(camT.x + sx * best, camT.y + sp * best + Math.max(0, dist * .75 - best) * .6, camT.z + sz * best);   // contre un mur, on prend de la hauteur
  camP.y = Math.max(camP.y, place.ground(camP.x, camP.z) + .6);
  if (place.ceil) camP.y = Math.min(camP.y, place.ceil - .4);
  if (snap) camera.position.copy(camP); else camera.position.lerp(camP, 1 - Math.exp(-16 * dt));
  camera.lookAt(camT);
  if (place.dark) torch.position.set(foot.p.x - Math.sin(foot.face) * 1.5, foot.p.y + 3.2, foot.p.z - Math.cos(foot.face) * 1.5);
}

/* ---------- Habitants ---------- */
function makeNpc(place, o) {             // { who, name, x, z, suit, trim, visor, wander, lines: () => [[who,texte]], onTalk }
  const a = astronaut(o.suit, o.trim, o.visor);
  a.group.position.set(o.x, place.ground(o.x, o.z), o.z);
  a.group.rotation.y = o.face || 0;
  place.group.add(a.group);
  const npc = { ...o, body: a, p: a.group.position, home: a.group.position.clone(), goal: null, wait: rand(0, 3), talk: 0 };
  place.npcs.push(npc);
  if (o.lines) place.spots.push({ p: npc.p, r: o.r || 3.4, label: 'PARLER · ' + o.name.toUpperCase(), marker: { label: o.name, color: CHARS[o.who]?.color || '#9fd8ff' },
    fn: () => { if (comms.queue.length || comms.cur) return skipLine(); npc.talk = 6; say(o.lines()); o.onTalk?.(); } });
  return npc;
}
function updateNpcs(dt) {
  const place = foot.place;
  for (const n of place.npcs) {
    let speed = 0;
    n.body.group.visible = camera.position.distanceTo(tmp.copy(n.p).setY(n.p.y + 1.6)) > 2.4;   // personne ne bouche la vue
    n.talk -= dt;
    const near = n.p.distanceTo(foot.p) < 4.5;
    if ((n.talk > 0 || near && n.lines) && !foot.rover) n.body.group.rotation.y = dampAngle(n.body.group.rotation.y, Math.atan2(n.p.x - foot.p.x, n.p.z - foot.p.z), 6, dt);
    else if (n.wander) {
      if (!n.goal && (n.wait -= dt) <= 0) {
        const a = rand(0, TAU), d = rand(2, n.wander);
        const x = n.home.x + Math.cos(a) * d, z = n.home.z + Math.sin(a) * d;
        if (!place.walls.some(w => x > w.x0 - .6 && x < w.x1 + .6 && z > w.z0 - .6 && z < w.z1 + .6)) n.goal = { x, z, t: 9 };
      }
      if (n.goal) {
        const dx = n.goal.x - n.p.x, dz = n.goal.z - n.p.z, d = Math.hypot(dx, dz);
        if (d < .4 || (n.goal.t -= dt) <= 0) { n.goal = null; n.wait = rand(1.5, 5); }
        else {
          speed = 1.9;
          const x = n.p.x + dx / d * speed * dt, z = n.p.z + dz / d * speed * dt;
          if (place.walls.some(w => x > w.x0 - .4 && x < w.x1 + .4 && z > w.z0 - .4 && z < w.z1 + .4)) { n.goal = null; n.wait = 1; }
          else { n.p.x = x; n.p.z = z; n.p.y = place.ground(x, z); n.body.group.rotation.y = dampAngle(n.body.group.rotation.y, Math.atan2(-dx, -dz), 8, dt); }
        }
      }
    }
    walkAnim(n.body, speed, dt);
  }
}

/* ---------- Tirs à pied (les vôtres et ceux des sentinelles) ---------- */
const footShotGeo = new THREE.SphereGeometry(.13, 8, 6);
const footShots = Array.from({ length: 36 }, (_, i) => {
  const m = new THREE.Mesh(footShotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  m.scale.z = 4; m.visible = false;
  return { m, v: new V3(), life: 0, foe: false };
});
function clearFootShots() { for (const s of footShots) { s.life = 0; s.m.visible = false; s.m.removeFromParent(); } }
function spawnFootShot(from, dir, foe) {
  const s = footShots.find(x => x.life <= 0);
  if (!s) return;
  s.foe = foe; s.life = 1.6;
  s.v.copy(dir).multiplyScalar(foe ? 17 : 52);
  s.m.material.color.setRGB(...(foe ? [3, .25, .2] : [.3, 2.4, 3.4]));
  s.m.position.copy(from);
  s.m.lookAt(tmp.copy(from).add(dir));
  s.m.visible = true;
  foot.place.scene.add(s.m);
}
function footShoot() {
  if (foot.cool > 0) return;
  foot.cool = .24;
  const from = tmp2.copy(foot.p).add(tmp.set(.45, 1.35, 0).applyAxisAngle(UP, foot.face));
  const dir = tmp3.set(-Math.sin(foot.yaw), 0, -Math.cos(foot.yaw));
  let best = null, bd = 40;
  for (const s of foot.place.sentries) {
    if (!s.alive) continue;
    const to = tmp.subVectors(s.p, from), d = to.length();
    if (d < bd && (to.x * dir.x + to.z * dir.z) / Math.hypot(to.x, to.z) > .8) { bd = d; best = s; }
  }
  if (best) dir.subVectors(best.p, from).normalize();
  foot.face = Math.atan2(-dir.x, -dir.z);
  hero.arms[1].rotation.x = 1.5;
  spawnFootShot(from, dir, false);
  Sound.fx.laser();
}
function hurtHero(d) {
  if (G.flags.god) return;
  foot.hp -= d * (DIFFICULTY[settings.difficulty] || 1); foot.hurtT = 4;
  fx.damage = Math.min(1, fx.damage + .35); fx.trauma = Math.min(1, fx.trauma + .2);
  Sound.fx.shield(); vibrate(30);
  if (foot.hp > 0) return;
  const cost = Math.min(600, Math.floor(G.credits * .05));
  G.credits -= cost;
  foot.hp = 100;
  foot.p.copy(foot.place.spawn); foot.p.y = foot.place.ground(foot.p.x, foot.p.z);
  clearFootShots();
  footCamera(0, true);
  banner('COMBINAISON EN DÉTRESSE', `Retour au sas · soins : ${fmt(cost)} CR`, '#ff3a5e', 2600);
}
function updateFootShots(dt) {
  for (const s of footShots) {
    if (s.life <= 0) continue;
    s.life -= dt;
    const p = s.m.position;
    p.addScaledVector(s.v, dt);
    let dead = s.life <= 0 || p.y < foot.place.ground(p.x, p.z) || foot.place.walls.some(w => !w.thin && p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1 && p.y < (w.h ?? 99));
    if (!dead && s.foe) { if (Math.hypot(p.x - foot.p.x, p.z - foot.p.z) < .65 && p.y > foot.p.y && p.y < foot.p.y + 2.4) { hurtHero(9); dead = true; } }
    else if (!dead) for (const t of foot.place.sentries) if (t.alive && t.p.distanceTo(p) < 1.15) { t.hurt(); dead = true; break; }
    if (dead) { sparkAt(p, s.foe ? 1 : .2, s.foe ? .3 : .8, s.foe ? .2 : 1, 4, 6); s.life = 0; s.m.visible = false; }
  }
}

/* ---------- Rover ---------- */
function roverModel() {
  const g = new THREE.Group(), body = new THREE.Group(), h = [], n = [];
  h.push(paint(box(3.2, .5, 5.2, 0, 1.25, 0), C.H2), paint(box(2.6, .5, 4.4, 0, 1.7, .1), C.H1), paint(box(2.2, .9, 2.1, 0, 2.3, -.5), C.HR));
  h.push(paint(box(2.3, .16, 2.3, 0, 2.83, -.5), C.H3), paint(box(2.9, .2, .5, 0, 1.55, 2.6), C.H3), paint(box(1.8, .5, 1.3, 0, 2.2, 1.5), C.H2));
  h.push(paint(bar([.8, 2.8, .4], [.8, 4.2, .9], .05), C.H3), paint(bar([-.9, 2.0, 2.0], [-.9, 2.9, 2.3], .12), C.H3));
  n.push(paint(box(1.9, .5, .04, 0, 2.38, -1.58), C.CY.map(v => v * .35)), paint(box(.04, .45, 1.5, 1.12, 2.38, -.5), C.CY.map(v => v * .25)), paint(box(.04, .45, 1.5, -1.12, 2.38, -.5), C.CY.map(v => v * .25)));
  for (const s of [-1, 1]) n.push(paint(box(.5, .18, .06, s * 1.0, 1.45, -2.63), C.WH), paint(box(.3, .14, .06, s * 1.1, 1.45, 2.64), C.RD), paint(box(.04, .06, 4.6, s * 1.62, 1.34, 0), C.OR), paint(ball(.11, s * .9, 2.98, -1.3), C.OR));
  n.push(paint(ball(.12, .8, 4.28, .92), C.RD));
  meshPair(body, h, n, [.2, .7, .9], .9, .8);
  g.add(body);
  const wheels = [];
  const tyre = new THREE.CylinderGeometry(.72, .72, .55, 18).rotateZ(Math.PI / 2), hub = new THREE.CylinderGeometry(.3, .3, .58, 8).rotateZ(Math.PI / 2);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171e, roughness: .9, metalness: .2, flatShading: true }), metal = new THREE.MeshStandardMaterial({ color: 0x9aa4ba, roughness: .35, metalness: .9, flatShading: true });
  for (const z of [-1.8, 0, 1.8]) for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tyre, rubber), new THREE.Mesh(hub, metal));
    for (let i = 0; i < 8; i++) { const tread = new THREE.Mesh(new THREE.BoxGeometry(.6, .12, .18), rubber), a = i / 8 * TAU; tread.position.set(0, Math.cos(a) * .73, Math.sin(a) * .73); tread.rotation.x = a; w.add(tread); }
    w.position.set(s * 1.88, .74, z);
    g.add(w); wheels.push(w);
  }
  for (const s of [-1, 1]) {                                // faisceaux des phares
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 14, 16, 1, true).translate(0, -7, 0).rotateX(Math.PI / 2 - .07),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .07, .09), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    cone.position.set(s, 1.45, -2.7); g.add(cone);
  }
  return { group: g, wheels };
}
const rover = { model: null, p: new V3(), heading: 0, speed: 0 };
function placeRover() {
  const place = foot.place, h = rover.heading, g = rover.model.group;
  const at = (dx, dz) => place.ground(rover.p.x + dx * Math.cos(h) + dz * Math.sin(h), rover.p.z - dx * Math.sin(h) + dz * Math.cos(h));
  const pitch = Math.atan2(at(0, -2) - at(0, 2), 4), roll = Math.atan2(at(1.8, 0) - at(-1.8, 0), 3.6);
  g.position.copy(rover.p);
  g.rotation.set(clamp(pitch, -.5, .5), h, clamp(roll, -.45, .45), 'YXZ');
}
function driveRover(dt, inp) {
  const place = foot.place;
  rover.speed = damp(rover.speed, inp.mz * (inp.run ? 42 : 28), inp.mz ? 1.3 : 2, dt);
  rover.heading -= inp.mx * dt * 1.6 * clamp(rover.speed / 12, -1, 1);
  if (footLook.id === null) foot.yaw = dampAngle(foot.yaw, rover.heading, Math.min(1, Math.abs(rover.speed) / 8) * 3, dt);
  const x = rover.p.x - Math.sin(rover.heading) * rover.speed * dt, z = rover.p.z - Math.cos(rover.heading) * rover.speed * dt;
  if (!blocked(x, z, 2.4) && (place.passable?.(x, z) ?? true) && Math.hypot(x, z) < 1500) { rover.p.x = x; rover.p.z = z; }
  else rover.speed *= -.3;
  rover.p.y = damp(rover.p.y, place.ground(rover.p.x, rover.p.z), 14, dt);
  placeRover();
  for (const w of rover.model.wheels) w.rotation.x -= rover.speed * dt / .73;
  foot.p.copy(rover.p);
  if (Math.abs(rover.speed) > 8 && Math.random() < dt * 25) sparks.spawn(rover.p.x + rand(-2, 2), rover.p.y + .3, rover.p.z + rand(-2, 2), rand(-4, 4), rand(1, 5), rand(-4, 4), rand(.3, .8), rand(.3, .8), .5, .38, .26, 2);
  Sound.engine(clamp(Math.abs(rover.speed) / 45, .05, .6), true);
}
function enterRover() {
  foot.rover = true; hero.group.visible = false; rover.speed = 0; foot.yaw = rover.heading; foot.pitch = .28;
  Sound.fx.thrusters(); toast(isTouch ? 'Manche gauche : avancer et tourner' : 'Z / S : avancer · Q / D : tourner · Maj : turbo');
}
function leaveRover() {
  foot.rover = false; hero.group.visible = true; rover.speed = 0;
  foot.p.set(rover.p.x + Math.cos(rover.heading) * 3.4, 0, rover.p.z - Math.sin(rover.heading) * 3.4);
  if (blocked(foot.p.x, foot.p.z, .5) || foot.place.passable?.(foot.p.x, foot.p.z) === false) foot.p.set(rover.p.x - Math.cos(rover.heading) * 3.4, 0, rover.p.z + Math.sin(rover.heading) * 3.4);
  foot.p.y = foot.place.ground(foot.p.x, foot.p.z); foot.vy = 0;
  Sound.fx.clink();
}

/* ---------- Boucle ---------- */
MODES.foot = dt => {
  worldTime += dt;
  const place = foot.place;
  footMove(dt);
  updateNpcs(dt);
  updateFootShots(dt);
  place.tick?.(dt);
  if (!foot.on) return;
  footCamera(dt);
  if ((foot.hurtT -= dt) <= 0) foot.hp = Math.min(100, foot.hp + 12 * dt);
  sparks.update(dt); exhaust.update(dt); updateExplosions(dt);
  if (env === 'surface') updateSurface(dt, worldTime);
  fx.fade = Math.max(0, fx.fade - dt * 1.4);
  fx.damage = Math.max(0, fx.damage - dt * 1.3);
  updateScreenFx(dt);
  runHooks('always', dt, dt);
  let best = null, bd = 1e9;
  for (const s of place.spots) {
    if (s.visible && !s.visible()) continue;
    const d = Math.hypot(s.p.x - foot.p.x, s.p.z - foot.p.z);
    if (d < (s.r || 3) && d < bd) { bd = d; best = s; }
  }
  if (foot.rover) setAction('DESCENDRE DU ROVER', leaveRover);
  else setAction(best?.label, best?.fn);
};
function footMarkers() {
  for (const s of foot.place.spots) {
    if (!s.marker || (s.visible && !s.visible())) continue;
    tmp3.copy(s.p); tmp3.y += s.marker.lift ?? 2.9;
    const d = Math.hypot(s.p.x - foot.p.x, s.p.z - foot.p.z);
    if (d < (s.r || 3)) continue;
    mark(tmp3, 'place', s.marker.label + (d > 25 ? ` · ${Math.round(d)} m` : ''), s.marker.color, !!s.marker.edge, false);
  }
  for (const t of foot.place.sentries) if (t.alive && t.p.distanceTo(foot.p) < 30) mark(t.p, 'enemy', '', '#ff3a5e', false, false, t.hp / t.max);
}

/* ---------- Affichage et pointeurs à pied ---------- */
function footHud() {
  const place = foot.place;
  if (!place) return;
  setText('foottitle', place.title.toUpperCase());
  setText('footgoal', place.goal());
  gauge('foothpfill', foot.hp / 100);
  $('foothp').classList.toggle('hidden', !place.armed && foot.hp >= 100);
  $('fbfire').classList.toggle('hidden', !place.armed);
}
renderer.domElement.addEventListener('pointerdown', e => {
  if (mode !== 'foot') return;
  e.preventDefault(); Sound.init();
  if (e.pointerType !== 'mouse' && (settings.lefty ? e.clientX > innerWidth * .54 : e.clientX < innerWidth * .46) && footStick.id === null) {
    Object.assign(footStick, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: 0, sy: 0 });
    const el = $('footstick');
    el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px';
    el.firstElementChild.style.transform = '';
    el.classList.remove('hidden');
  } else if (footLook.id === null) Object.assign(footLook, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
addEventListener('pointermove', e => {
  if (mode !== 'foot') return;
  if (e.pointerId === footStick.id) {
    const dx = e.clientX - footStick.x, dy = e.clientY - footStick.y, R = 58, l = Math.hypot(dx, dy), s = l > R ? R / l : 1;
    footStick.sx = dx * s / R; footStick.sy = dy * s / R;
    $('footstick').firstElementChild.style.transform = `translate(${dx * s}px, ${dy * s}px)`;
  } else if (e.pointerId === footLook.id) {
    foot.yaw -= (e.clientX - footLook.x) * .006 * settings.sens;
    foot.pitch = clamp(foot.pitch + (e.clientY - footLook.y) * .004, -.3, 1.15);
    footLook.x = e.clientX; footLook.y = e.clientY;
  }
});
const footRelease = e => {
  if (e.pointerId === footStick.id) { footStick.id = null; footStick.sx = footStick.sy = 0; $('footstick').classList.add('hidden'); }
  if (e.pointerId === footLook.id) footLook.id = null;
};
addEventListener('pointerup', footRelease);
addEventListener('pointercancel', footRelease);
{
  const hold = (id, set) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); set(true); try { b.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ } });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => set(false));
  };
  hold('fbjump', v => { footJump = v; });
  hold('fbfire', v => { footFire = v; });
}
$('footexit').addEventListener('click', e => { Sound.init(); exitFoot(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (mode === 'landed' && !e.repeat && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'b') $('btnout').click(); });
hook('always', () => document.body.classList.toggle('onfoot', mode === 'foot'));
