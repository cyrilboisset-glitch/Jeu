/* ============================================================ À pied : personnage, marche, caméra, rover, tir */
const deck = new THREE.Scene();                          // les intérieurs vivent dans leur propre scène
deck.background = new THREE.Color(0x02040a);
deck.fog = new THREE.FogExp2(0x02040a, .006);
const deckHemi = new THREE.HemisphereLight(0xa8c0ff, 0x241a30, 1), deckSun = new THREE.DirectionalLight(0xfff0e0, .7);
const torch = new THREE.SpotLight(0xe4efff, 0, 60, .74, .95, 1.25), torchFill = new THREE.PointLight(0xcfeaff, 0, 14, 1.4);      // lampe frontale et sa lueur
const deckAccent = [new THREE.PointLight(0xffffff, 0, 46, 1.2), new THREE.PointLight(0xffffff, 0, 46, 1.2)];
const DECK_SUN = new V3(.42, 1, .38).normalize();
deck.add(deckHemi, deckSun, deckSun.target, torch, torch.target, torchFill, ...deckAccent);

/* ---------- Le personnage : combinaison souple, plastron, casque à grande visière ---------- */
function astronaut(suit = 0xcfd6e6, trim = 0xff7a2a, visor = [.1, .8, 1.3]) {
  const g = new THREE.Group(), rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
  const CL = rgb(suit, .82), CD = rgb(suit, .52), AC = rgb(trim), DK = [.035, .04, .05], MT = [.30, .31, .33], GL = visor.map(v => v * .8);
  const mat = hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .08, roughness: .72, envMapIntensity: .9 }), { wear: .7 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...visor).multiplyScalar(.05).addScalar(.006), roughness: .06, metalness: .85, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 2.6 });
  const glowM = neonMaterial();
  const mk = (parent, h, n) => { const m = new THREE.Mesh(mergeGeometries(h), mat); parent.add(m); if (n.length) parent.add(new THREE.Mesh(mergeGeometries(n), glowM)); };
  const tv = (prof, x = 0, y = 0, z = 0, sx = 1, sz = 1, seg = 20) => tubeY(prof, 0, 0, 0, seg).scale(sx, 1, sz).translate(x, y, z);
  const bellows = (R, y0, y1, k) => { const q = []; for (let i = 0; i <= k * 2; i++) q.push([R * (i % 2 ? 1.07 : .95), lerp(y0, y1, i / (k * 2))]); return q; };          // soufflets d'articulation
  /* torse */
  let h = [], n = [];
  h.push(paint(tv([[.20, .90], [.305, .96], [.315, 1.04]], 0, 0, 0, 1.06, .80), CD), paint(tv(bellows(.30, 1.04, 1.20, 3), 0, 0, 0, 1.04, .80), CL),
         paint(tv([[.30, 1.20], [.345, 1.27], [.40, 1.42], [.405, 1.54], [.35, 1.66], [.235, 1.735], [.20, 1.75]], 0, 0, 0, 1.08, .76), CL));
  h.push(paint(tv([[.325, .985], [.345, .995], [.345, 1.05], [.325, 1.06]], 0, 0, 0, 1.05, .82), DK));
  h.push(paint(plate([[-.27, -.30], [.27, -.30], [.33, -.02], [.20, .16], [-.20, .16], [-.33, -.02]], .10, 0, .03).rotateX(-Math.PI / 2 - .1).translate(0, 1.46, -.275), AC), paint(box(.25, .16, .07, 0, 1.40, -.345), DK), paint(box(.13, .05, .05, -.0, 1.545, -.345), MT));
  n.push(paint(box(.17, .03, .012, 0, 1.43, -.385), GL), paint(box(.05, .03, .012, -.06, 1.375, -.385), [1.6, .7, .1]), paint(box(.05, .03, .012, .02, 1.375, -.385), GL));
  for (const s of [-1, 1]) h.push(paint(bar([s * .15, 1.40, -.36], [s * .27, 1.16, -.24], .022), DK), paint(box(.1, .17, .12, s * .33, 1.0, -.03), DK), paint(plate([[-.05, -.26], [.05, -.26], [.05, .22], [-.05, .22]], .035, 0, .01).rotateZ(0).translate(s * .235, 1.70, 0), DK));
  /* sac dorsal */
  h.push(paint(box(.56, .74, .24, 0, 1.40, .375), CL), paint(box(.48, .5, .06, 0, 1.40, .50), CD), paint(box(.6, .1, .27, 0, 1.76, .37), AC), paint(box(.22, .34, .05, 0, 1.38, .54), DK));
  for (let i = 0; i < 5; i++) h.push(paint(box(.17, .025, .02, 0, 1.26 + i * .06, .57), MT));
  for (const s of [-1, 1]) {
    h.push(paint(tv([[.05, .93], [.085, .96], [.085, 1.62], [.05, 1.68]], s * .21, 0, .53, 1, 1, 14), MT), paint(tv([[.09, 1.2], [.094, 1.21], [.094, 1.25], [.09, 1.26]], s * .21, 0, .53, 1, 1, 14), AC), paint(tv([[.10, .82], [.07, .90], [.05, .95]], s * .21, 0, .53, 1, 1, 14), DK));
    for (let i = 0; i < 5; i++) { const t = i / 5, u = (i + 1) / 5, q = v => [s * (.24 + Math.sin(v * 3.1) * .08), 1.66 - v * .30, lerp(.36, -.24, v)]; h.push(paint(bar(q(t), q(u), .026), DK)); }
    n.push(paint(new THREE.CircleGeometry(.06, 12).rotateX(Math.PI / 2).translate(s * .21, .835, .53), GL), paint(box(.09, .012, .012, s * .15, 1.77, .512), GL));
  }
  h.push(paint(bar([.24, 1.8, .42], [.26, 2.34, .46], .008), DK)); n.push(paint(ball(.018, .26, 2.35, .46, 6, 5), C.RD));
  /* casque */
  h.push(paint(tv([[.20, 1.71], [.262, 1.73], [.268, 1.79], [.24, 1.81]], 0, 0, -.01, 1, 1, 28), MT), paint(tv([[.262, 1.745], [.275, 1.752], [.275, 1.775], [.262, 1.78]], 0, 0, -.01, 1, 1, 28), AC));
  const shell = new THREE.SphereGeometry(.292, 32, 24).scale(1, 1.05, 1.03); h.push(paint(shell.translate(0, 2.035, .02), CL));
  h.push(paint(box(.07, .22, .40, 0, 2.27, .06), AC), paint(tv([[.262, -.02], [.292, 0], [.262, .02]], 0, 0, 0, 1, 1, 30).scale(1.02, 1, .86).rotateX(Math.PI / 2).translate(0, 2.035, -.085), DK));
  for (const s of [-1, 1]) { h.push(paint(tv([[.085, -.03], [.095, .02], [.06, .05]], 0, 0, 0, 1, 1, 14).rotateZ(-s * Math.PI / 2).translate(s * .285, 2.03, .05), DK)); n.push(paint(box(.035, .025, .02, s * .23, 2.225, -.17), [1.5, 1.6, 1.8]), paint(box(.012, .06, .012, s * .335, 2.03, .05), GL)); }
  mk(g, h, n);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(.262, 32, 20, 0, TAU, 0, Math.PI * .5).rotateX(-Math.PI / 2).scale(1.02, .86, .98), glassM);
  glass.position.set(0, 2.035, -.08); g.add(glass);
  const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p; };
  const arms = [-1, 1].map(s => {
    const a = limb(s * .47, 1.60), x = s * .035; h = []; n = [];
    h.push(paint(ball(.15, 0, -.01, 0, 18, 12), CL), paint(new THREE.SphereGeometry(.178, 18, 10, 0, TAU, 0, 1.45).rotateZ(-s * .35).translate(s * .015, .01, 0), AC));
    h.push(paint(tv([[.115, -.05], [.128, -.12], [.118, -.30]], x * .6, 0, 0), CL), paint(tv(bellows(.108, -.46, -.30, 3), x, 0, 0), CD), paint(tv([[.09, -.70], [.106, -.62], [.115, -.50], [.105, -.45]], x * 1.2, 0, 0), CL),
           paint(tv([[.098, -.75], [.115, -.74], [.115, -.69], [.098, -.68]], x * 1.3, 0, 0), AC), paint(box(.10, .13, .13, x * 1.4, -.82, -.01), DK), paint(box(.085, .09, .11, x * 1.2, -.91, -.03), DK), paint(box(.045, .10, .05, x * 1.2 - s * .06, -.84, -.06), DK), paint(box(.05, .13, .11, s * .15, -.56, 0), MT));
    n.push(paint(box(.012, .07, .06, s * .178, -.56, 0), GL));
    mk(a, h, n); return a;
  });
  const legs = [-1, 1].map(s => {
    const l = limb(s * .165, .92); h = [];
    h.push(paint(tv([[.13, .04], [.158, -.04], [.150, -.18], [.128, -.32]].reverse(), 0, 0, 0, 1, 1.04), CL), paint(tv(bellows(.122, -.50, -.32, 3), 0, 0, 0), CD), paint(tv([[.105, -.76], [.122, -.66], [.128, -.56], [.118, -.49]], 0, 0, 0), CL),
           paint(plate([[-.075, -.10], [.075, -.10], [.09, .02], [.05, .12], [-.05, .12], [-.09, .02]], .05, 0, .015).rotateX(-Math.PI / 2).translate(0, -.42, -.125), AC), paint(tv([[.11, -.77], [.132, -.75], [.132, -.70], [.11, -.68]], 0, 0, 0), DK),
           paint(loft([{ z: -.25, w: .075, h: .05, y: -.87 }, { z: -.18, w: .115, h: .085, y: -.86 }, { z: -.02, w: .115, h: .13, y: -.83 }, { z: .13, w: .10, h: .11, y: -.84 }]), CD), paint(box(.23, .05, .42, 0, -.905, -.05), DK), paint(box(.09, .16, .035, s * .13, -.2, 0, 0), DK));
    mk(l, h, []); return l;
  });
  castAll(g);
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
    deck.environment = envRT?.texture || null; deck.environmentIntensity = place.dark ? .10 : .55;
    torch.intensity = place.dark ? 190 : 0; torchFill.intensity = place.dark ? 16 : 0;
    deckHemi.intensity = place.dark ? .30 : .60; deckSun.intensity = place.dark ? 0 : 2.6;
    deckAccent.forEach((l, i) => { const o = place.accents?.[i]; l.intensity = o ? o.k : 0; if (o) { l.position.set(...o.p); l.color.setRGB(...o.c); } });
    if (Q.shadow) { shadowLight(deckSun, 42, 110, Q.shadow); torch.shadow.mapSize.set(Q.shadow / 2, Q.shadow / 2); torch.shadow.camera.near = .4; torch.shadow.bias = -.0008; torch.shadow.normalBias = .03; }
    deckSun.castShadow = !!Q.shadow && !place.dark; torch.castShadow = !!Q.shadow && !!place.dark;
    followShadow(deckSun, DECK_SUN, tmp.set(0, 0, 0), 55);
    castAll(place.group);
    deck.fog.density = place.dark ? .026 : .004;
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
  if (place.dark) {
    const sx2 = Math.sin(foot.yaw), cz2 = Math.cos(foot.yaw);
    torch.position.set(foot.p.x + cz2 * .5, foot.p.y + 2.5, foot.p.z - sx2 * .5); torch.target.position.set(foot.p.x - sx2 * 12, foot.p.y + 1.1 - foot.pitch * 3, foot.p.z - cz2 * 12); torch.target.updateMatrixWorld();
    torchFill.position.set(foot.p.x + sx2 * .8, foot.p.y + 3.4, foot.p.z + cz2 * .8);
  }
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
  h.push(paint(loft([{ z: -2.75, w: 1.15, h: .22, y: 1.22 }, { z: -2.3, w: 1.5, h: .34, y: 1.25 }, { z: 0, w: 1.55, h: .36, y: 1.28 }, { z: 2.4, w: 1.5, h: .34, y: 1.28 }, { z: 2.7, w: 1.2, h: .24, y: 1.28 }]), SK.D));
  h.push(paint(loft([{ z: -2.35, w: 1.0, h: .30, y: 1.70 }, { z: -1.6, w: 1.22, h: .72, y: 1.95 }, { z: -.3, w: 1.26, h: .92, y: 2.08 }, { z: .75, w: 1.2, h: .84, y: 2.02 }, { z: .95, w: 1.0, h: .62, y: 1.95 }]), SK.W));                       // cabine
  h.push(paint(box(2.5, .10, 1.7, 0, 1.63, 1.75), SK.G), paint(box(1.1, .75, 1.3, -.55, 2.02, 1.8), SK.O), paint(box(.85, .55, 1.3, .62, 1.94, 1.8), SK.W));
  for (let i = 0; i < 4; i++) h.push(paint(box(1.16, .05, .07, -.55, 1.8 + i * .16, 2.47), SK.D));
  for (const s of [-1, 1]) {
    h.push(paint(bar([s * 1.18, 1.65, .95], [s * 1.0, 3.02, .85], .055), SK.G), paint(bar([s * 1.0, 3.02, .85], [s * .95, 3.05, -1.1], .055), SK.G), paint(bar([s * .95, 3.05, -1.1], [s * 1.08, 1.9, -2.1], .055), SK.G), paint(bar([s * 1.2, 1.7, 2.5], [s * 1.2, 2.35, 2.5], .045), SK.G), paint(bar([s * 1.2, 2.35, 2.5], [s * 1.0, 2.6, .9], .045), SK.G));
    h.push(paint(box(.34, .09, 4.9, s * 1.72, 1.64, 0), SK.O), paint(box(.5, .3, .22, s * .95, 1.5, -2.62), SK.D));
    for (const z of [-1.8, 0, 1.8]) h.push(paint(bar([s * .7, 1.15, z], [s * 1.75, .78, z], .10), SK.G), paint(bar([s * 1.2, 1.42, z + .1], [s * 1.6, .86, z], .06), SK.W));
    n.push(paint(box(.36, .16, .05, s * .95, 1.5, -2.74), [1.9, 1.9, 1.8]), paint(box(.32, .09, .05, s * 1.05, 1.42, 2.70), [1.6, .10, .06]), paint(ball(.075, s * .82, 3.14, -1.05, 8, 6), C.OR));
  }
  h.push(paint(box(2.0, .07, .5, 0, 3.08, -.2), SK.G), paint(bar([-.95, 3.05, -1.1], [.95, 3.05, -1.1], .05), SK.G), paint(bar([-1, 3.02, .85], [1, 3.02, .85], .05), SK.G));
  const kit = { h: [], n: [] }; putPart(kit.h, kit.n, mastPart(2.6, 3), mtx(.9, 2.9, .9)); putPart(kit.h, kit.n, dishPart(.42), mtx(-.55, 3.25, .1, .7, .4, 0)); h.push(...kit.h); n.push(...kit.n);
  for (let i = 0; i < 5; i++) n.push(paint(box(.17, .07, .05, -.6 + i * .3, 3.18, -1.12), [1.4, 1.4, 1.35]));
  meshPair(body, h, n, [.03, .04, .05], 1.0, 0);
  const glass = new THREE.Mesh(mergeGeometries([plate([[-.88, .02], [.88, .02], [1.0, .92], [-1.0, .92]], .05, 0, .01).rotateX(-.73).translate(0, 2.03, -2.32), box(.04, .52, 1.25, 1.22, 2.32, -.4), box(.04, .52, 1.25, -1.22, 2.32, -.4)]),
    new THREE.MeshPhysicalMaterial({ color: 0x04080c, metalness: .7, roughness: .06, clearcoat: 1, envMapIntensity: 2.4 }));
  body.add(glass);
  g.add(body);
  const wheels = [], T = [], W = [];
  T.push(paint(tube([[.50, -.26], [.66, -.30], [.735, -.20], [.735, .20], [.66, .30], [.50, .26]], 0, 0, 0, 28).rotateY(Math.PI / 2), [.018, .018, .02]));
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; for (const s of [-1, 1]) T.push(paint(box(.30, .07, .11, s * .15, .745, s * .05).rotateX(a), [.024, .024, .027])); }
  W.push(paint(tube([[.12, -.20], [.40, -.15], [.50, -.22], [.50, .22], [.40, .15], [.12, .20]], 0, 0, 0, 22).rotateY(Math.PI / 2), SK.W), paint(tube([[.02, -.30], [.15, -.28], [.15, .28], [.02, .30]], 0, 0, 0, 12).rotateY(Math.PI / 2), SK.O));
  for (let i = 0; i < 6; i++) W.push(paint(box(.42, .30, .07, 0, .30, 0).rotateX(i / 6 * TAU), SK.G));
  const wheelG = mergeGeometries([...T, ...W]), wheelM = hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .15 }), { wear: 1.2 });
  for (const z of [-1.8, 0, 1.8]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.add(new THREE.Mesh(wheelG, wheelM)); w.position.set(s * 1.88, .74, z); g.add(w); wheels.push(w); }
  const coneM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vZ; varying vec3 vN, vV; void main(){ vZ = -position.z/14.; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying float vZ; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(vec3(.95,.97,1.)*f*pow(max(1.-vZ,0.), 2.2)*.09, 1.); }' });
  for (const s of [-1, 1]) { const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 14, 20, 1, true).translate(0, -7, 0).rotateX(Math.PI / 2 - .07), coneM); cone.position.set(s, 1.5, -2.7); g.add(cone); }
  castAll(g);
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
