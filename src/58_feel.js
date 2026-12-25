/* ============================================================ Ressenti de combat : esquive, armes, impacts, vues et cockpit */
const DODGE_T = .55;
const dodge = { t: 0, cd: 0, max: 2.4, dir: 1, roll: 0, perfect: false, tap: {} };

/* ---------- Tonneau d'esquive ---------- */
function tryDodge(dir) {
  if (mode !== 'flight' || !player.alive || dodge.cd > 0 || player.cruise !== 'off') return false;
  if (!dir) {
    const turn = input.stick ? input.sx : player.yr < -.2 ? 1 : player.yr > .2 ? -1 : 0;
    dir = turn > .1 ? 1 : turn < -.1 ? -1 : (Math.random() < .5 ? -1 : 1);
  }
  dodge.dir = dir; dodge.t = DODGE_T; dodge.perfect = false;
  dodge.cd = dodge.max = 2.4 * (1 - .09 * skill('pilotage')) * (1 - modBonus('dodge'));
  player.invuln = Math.max(player.invuln, DODGE_T + .12);
  Sound.fx.dodge(); vibrate(15);
  note('dodge');
  return true;
}
function updateDodge(dt) {
  dodge.cd = Math.max(0, dodge.cd - dt);
  if (dodge.t <= 0) { dodge.roll = 0; player.dodgeT = 0; return; }
  dodge.t -= dt;
  const k = clamp(1 - dodge.t / DODGE_T, 0, 1);
  tmp.set(1, 0, 0).applyQuaternion(player.q);
  player.pos.addScaledVector(tmp, dodge.dir * 72 * Math.sin(Math.PI * k) * dt);
  dodge.roll = -dodge.dir * TAU * smooth(k, 0, 1);
  player.dodgeT = Math.max(0, dodge.t);
}
function grazeBolt(b) {                    // tir évité de justesse pendant une esquive
  if (dodge.perfect || !segHit(b.prev, b.p, player.pos, 12)) return;
  dodge.perfect = true;
  forwardOf(player.q, fwdV);
  popup('ESQUIVE PARFAITE', tmp2.copy(player.pos).addScaledVector(fwdV, 24), '#4dffa6');
  gainXP(8);
  player.boost = Math.min(ST.boost, player.boost + 35);
  Sound.fx.perfect();
  note('perfect');
}
function tapDodge(code, dir) {             // double pression sur une direction
  const now = performance.now();
  if (now - (dodge.tap[code] || 0) < 260) { tryDodge(dir); dodge.tap[code] = 0; }
  else dodge.tap[code] = now;
}

/* ---------- Armes principales ---------- */
const weaponDef = () => WEAPONS.find(w => w.id === G.weapon) || WEAPONS[0];
function cycleWeapon(to) {
  const owned = WEAPONS.filter(w => G.weapons.includes(w.id));
  if (owned.length < 2) { toast('Achetez d’autres armes à l’atelier d’une station'); return; }
  const i = owned.findIndex(w => w.id === G.weapon);
  if (to && !G.weapons.includes(to)) return;
  G.weapon = to || owned[(i + 1) % owned.length].id;
  toast(weaponDef().name);
  Sound.fx.ui();
}
const coneV = new V3();
const SPECIAL_WEAPONS = {};                       // armes ajoutées : id -> tir(arme, viseur)
const WEAPON_REACH = { eclateur: 230, rayon: 430, essaim: 520, mines: 0 };
function shootWeapon() {
  const w = weaponDef();
  player.fireT = Math.max(.075, ST.fireInterval * w.rate) * impair.fire;
  shipRoot.updateMatrixWorld(true);
  forwardOf(player.q, fwdV);
  if (lockTarget) leadPoint(lockTarget, aimPt, w.speed); else aimPt.copy(player.pos).addScaledVector(fwdV, 320);
  const aimFrom = i => {
    gunPt.copy(i < 2 ? shipDef.guns[i] : shipDef.guns2[i - 2]);
    shipBody.localToWorld(gunPt);
    return shotDir.subVectors(aimPt, gunPt).normalize();
  };
  if (SPECIAL_WEAPONS[w.id]) SPECIAL_WEAPONS[w.id](w, aimFrom);
  else if (w.id === 'eclateur') {
    const n = ST.fourGuns ? 13 : 9;
    for (let i = 0; i < n; i++) {
      aimFrom(i % 2).add(coneV.randomDirection().multiplyScalar(w.cone * Math.sqrt(Math.random()))).normalize();
      spawnLaser(gunPt, shotDir, player.vel, 2, ST.dmg * w.dmg, { speed: w.speed, life: w.life, w: .8, len: .5 });
    }
    muzzleFlash(0, '#ffb040'); muzzleFlash(1, '#ffb040');
    fx.trauma = Math.min(1, fx.trauma + .05);
    Sound.fx.spread();
  } else if (w.id === 'ions') {
    for (let i = 0; i < 2; i++) {
      aimFrom(i);
      spawnLaser(gunPt, shotDir, player.vel, 3, ST.dmg * w.dmg * (ST.fourGuns ? 1.35 : 1), { speed: w.speed, life: 1.3, w: 3.4, len: 1.15, pierce: true });
      muzzleFlash(i, '#50ffa0');
    }
    fx.trauma = Math.min(1, fx.trauma + .08);
    Sound.fx.ion();
  } else {
    const color = G.up.canons >= 3 ? 1 : 0, count = ST.fourGuns ? 4 : 2;
    for (let i = 0; i < count; i++) {
      aimFrom(i);
      spawnLaser(gunPt, shotDir, player.vel, color, ST.dmg);
      muzzleFlash(i, color ? '#ff70d0' : '#70e0ff');
    }
    Sound.fx.laser();
  }
}

/* ---------- Retours visuels : marque d'impact, chiffres de dégâts, direction des tirs reçus ---------- */
const hitMark = document.createElement('div');
hitMark.id = 'hitmark';
$('markers').append(hitMark);
let hitT = 0;
const dmgPool = Array.from({ length: 16 }, () => {
  const el = document.createElement('span');
  el.className = 'dmg';
  $('popups').append(el);
  return { el, p: new V3(), t: 9, x: 0 };
});
let dmgHead = 0;
const dmgList = [];
const dmgArcs = Array.from({ length: 4 }, () => {
  const el = document.createElement('i');
  $('dmgdir').append(el);
  return { el, t: 0 };
});
let arcHead = 0;
function hitFeedback(target, dmg, killed) {
  hitT = killed ? .3 : .14;
  hitMark.classList.toggle('kill', !!killed);
  if (!settings.damageNumbers) return;
  if (!target.acc) { target.acc = 0; target.accT = .2; dmgList.push(target); }
  target.acc += dmg;
  if (killed) target.accT = 0;
}
function damageFrom(from) {
  tmp.copy(from).sub(camera.position).applyQuaternion(tmpQ.copy(camera.quaternion).invert());
  const flat = Math.hypot(tmp.x, tmp.y);
  const a = flat < Math.abs(tmp.z) * .12 ? (tmp.z > 0 ? Math.PI : 0) : Math.atan2(tmp.x, tmp.y);
  const arc = dmgArcs[arcHead++ % dmgArcs.length];
  arc.t = 1;
  arc.el.style.transform = `rotate(${a}rad)`;
}
function updateFeedback(dt) {
  for (let i = dmgList.length - 1; i >= 0; i--) {
    const e = dmgList[i];
    if ((e.accT -= dt) > 0) continue;
    const it = dmgPool[dmgHead++ % dmgPool.length];
    it.el.textContent = Math.max(1, Math.round(e.acc));
    it.el.classList.toggle('big', e.acc >= 60);
    it.p.copy(e.p); it.t = 0; it.x = rand(-22, 22);
    e.acc = 0;
    dmgList.splice(i, 1);
  }
  for (const it of dmgPool) {
    if (it.t > .8) { it.el.style.opacity = 0; continue; }
    it.t += dt;
    const s = project(it.p);
    it.el.style.opacity = s.on ? clamp((.8 - it.t) * 3, 0, 1) : 0;
    it.el.style.transform = `translate(${s.x + it.x}px, ${s.y - 8 - it.t * 46}px) translate(-50%, -50%)`;
  }
  hitT -= dt;
  hitMark.style.opacity = hitT > 0 && mode === 'flight' ? 1 : 0;
  if (hitT > 0) hitMark.style.transform = $('crosshair').style.transform;
  for (const a of dmgArcs) { a.t = Math.max(0, a.t - dt * 1.3); a.el.style.opacity = mode === 'flight' ? a.t : 0; }
  const db = $('btndodge'), ready = 1 - dodge.cd / dodge.max;
  db.style.setProperty('--cd', Math.round(ready * 100) + '%');
  db.classList.toggle('cooling', dodge.cd > 0);
}

/* ---------- Vues : poursuite, large, cockpit ---------- */
const VIEWS = [['chase', 'Vue poursuite'], ['far', 'Vue large'], ['cockpit', 'Vue cockpit']];
function cycleView() {
  const i = (VIEWS.findIndex(v => v[0] === settings.view) + 1) % VIEWS.length;
  settings.view = VIEWS[i][0];
  store.set('nd3.view', settings.view);
  toast(VIEWS[i][1]);
  Sound.fx.ui();
  resetTrails();
  if (mode === 'flight') chaseCamera(0, true);
}
let cockpit = null;
function buildCockpit() {
  const root = new THREE.Group(), frame = new THREE.Group();
  frame.position.z = -3;
  root.add(frame);
  const dark = addPanelLines(new THREE.MeshStandardMaterial({ color: 0x3b4664, metalness: .45, roughness: .55 }), 9);
  dark.emissive.set(0x0c1122);
  const neon = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
  const cyan = neon([.05, .8, 1.1]), magenta = neon([1.1, .08, .7]), amber = neon([1.3, .6, .08]);
  const slab = (pts, z, mat = dark, depth = .05) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false });
    frame.add(new THREE.Mesh(g.translate(0, 0, z), mat));
  };
  const line = (pts, mat, r = .0045, z = .07) => { for (let i = 1; i < pts.length; i++) frame.add(new THREE.Mesh(bar([pts[i - 1][0], pts[i - 1][1], z], [pts[i][0], pts[i][1], z], r), mat)); };
  const edge = [[-1.16, -.74], [-.72, -.72], [-.46, -.56], [.46, -.56], [.72, -.72], [1.16, -.74]];
  slab([[-1.16, -1.2], ...edge, [1.16, -1.2]], 0);
  line(edge, cyan);
  for (const s of [-1, 1]) {
    slab([[s * 1.2, -.78], [s * 1.02, -.74], [s * .8, 1.02], [s * .9, 1.2], [s * 1.2, 1.2]], .001);
    line([[s * 1.02, -.74], [s * .8, 1.02]], s < 0 ? magenta : cyan);
    line([[s * .52, -.66], [s * .7, -.8], [s * 1.1, -.84]], magenta, .003);
    for (let i = 0; i < 6; i++) {                                    // boutons lumineux
      const b = new THREE.Mesh(new THREE.PlaneGeometry(.022, .018), [cyan, amber, magenta][i % 3]);
      b.position.set(s * (.52 + i * .075), -.94 - (i % 2) * .05, .06);
      frame.add(b);
    }
    slab([[s * .5, -.78], [s * .96, -.86], [s * .96, -.9], [s * .5, -.82]], .03);
    line([[s * 1.16, -.86], [s * .74, -.84], [s * .56, -.72]], cyan, .0022, .08);
    line([[s * 1.12, -.8], [s * .92, 1.08]], cyan, .0016, .06);
    for (let i = 0; i < 5; i++) line([[s * (.5 + i * .11), -1.04], [s * (.56 + i * .11), -1.12]], i % 2 ? magenta : amber, .0035, .07);
  }
  slab([[-.9, 1.2], [-.8, 1.02], [-.42, .95], [.42, .95], [.8, 1.02], [.9, 1.2]], .002);
  line([[-.8, 1.02], [-.42, .95], [.42, .95], [.8, 1.02]], cyan, .003);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 200;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.82, .34), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, -.79, .085);
  frame.add(screen);
  root.visible = false;
  actors.add(root);
  cockpit = { root, frame, canvas, tex, screen, t: 0 };
}
function drawCockpitScreen() {
  const c = cockpit.canvas.getContext('2d');
  c.fillStyle = '#021119'; c.fillRect(0, 0, 512, 200);
  c.strokeStyle = '#1fb9d0'; c.lineWidth = 3; c.strokeRect(3, 3, 506, 194);
  c.font = '700 18px ui-monospace, monospace'; c.textBaseline = 'middle';
  const gauge = (label, v, y, color) => {
    c.fillStyle = '#8fd8e8'; c.fillText(label, 16, y);
    for (let i = 0; i < 16; i++) { c.fillStyle = i < Math.ceil(v * 16) ? color : '#0c2c38'; c.fillRect(112 + i * 11, y - 8, 8, 16); }
  };
  gauge('BOUCL.', player.shield / ST.shield, 30, '#27f3ff');
  gauge('COQUE', player.hull / ST.hull, 60, player.hull < ST.hull * .3 ? '#ff3a5e' : '#ff9a2e');
  gauge('BOOST', player.boost / ST.boost, 90, '#ff2fc4');
  c.textAlign = 'right';
  c.fillStyle = '#fff'; c.font = '800 46px ui-monospace, monospace'; c.fillText(Math.round(player.speed), 496, 44);
  c.font = '700 14px ui-monospace, monospace'; c.fillStyle = '#8fd8e8'; c.fillText('M/S', 496, 80);
  c.textAlign = 'left';
  c.fillStyle = '#4dffa6'; c.font = '700 18px ui-monospace, monospace';
  c.fillText(weaponDef().name.toUpperCase() + (ST.missiles ? `  ·  MISSILES ${player.missiles}` : ''), 16, 130);
  const t = lockTarget;
  c.fillStyle = t ? '#ff5a9a' : '#3d6a78';
  c.fillText(t ? `CIBLE : ${(t.name || (t.ore ? 'Minerai' : t.core !== undefined ? 'Boss' : 'Mine')).toUpperCase()}` : 'AUCUNE CIBLE', 16, 164);
  if (t && t.max) { c.fillRect(16, 180, 480 * clamp(t.hp / t.max, 0, 1), 7); }
  cockpit.tex.needsUpdate = true;
}
function updateCockpit(dt) {
  const on = settings.view === 'cockpit' && mode === 'flight' && player.alive;
  if (!on) { if (cockpit) cockpit.root.visible = false; return; }
  if (!cockpit) buildCockpit();
  cockpit.root.visible = true;
  cockpit.root.position.copy(camera.position);
  cockpit.root.quaternion.copy(camera.quaternion);
  const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * 3, hw = hh * camera.aspect;
  cockpit.frame.scale.set(hw, hh, 1);
  const portrait = camera.aspect < 1;
  cockpit.screen.visible = !portrait;             // en portrait, les jauges restent celles de l'écran
  const sx = Math.min(1, 1.08 / (.942 * hw / hh)), sy = .942 * sx * hw / hh;
  cockpit.screen.scale.set(sx, sy, 1);
  cockpit.screen.position.y = -.97 + .17 * sy;
  if ((cockpit.t -= dt) <= 0) { cockpit.t = .15; drawCockpitScreen(); }
}
