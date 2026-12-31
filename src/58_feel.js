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
  dodge.dir = dir; dodge.t = DODGE_T; dodge.perfect = false; comic('file', player.pos);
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
  gainXP(8); addStyle(STYLE_GAIN.parfaite);
  player.boost = Math.min(ST.boost, player.boost + 35);
  Sound.fx.perfect();
  note('perfect');
}
function tapDodge(code, dir, now) {        // double pression sur une direction, à l'heure de la touche : une image lente ne la fait pas rater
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
function hitFeedback(target, dmg, killed, crit) {
  hitT = killed ? .3 : .14;
  hitMark.classList.toggle('kill', !!killed);
  if (!settings.damageNumbers) return;
  if (!target.acc) { target.acc = 0; target.accT = .2; dmgList.push(target); }
  target.acc += dmg; if (crit) target.accC = true;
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
    it.el.classList.toggle('big', e.acc >= 60 || !!e.accC); it.el.classList.toggle('crit', !!e.accC); e.accC = false;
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
  const satin = hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .25, roughness: .62, envMapIntensity: .7 }), { wear: .5 });
  satin.emissive.set(0x05080c);
  const glowM = new THREE.MeshBasicMaterial({ vertexColors: true });
  const h = [], n = [], BODY = [.040, .046, .054], PAD = [.012, .0135, .016], TRIM = [.20, .22, .25], KEY = [.022, .025, .030];
  const slab = (pts, z, depth, color, bevel = .014) => {                 // pièce extrudée vers la verrière : on en voit le dessus
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
    h.push(paint(g.translate(0, 0, z), color));
  };
  const add = (g, color, list = h) => list.push(paint(g.index ? g.toNonIndexed() : g, color));
  const top = [[-1.16, -.73], [-.76, -.70], [-.50, -.55], [.50, -.55], [.76, -.70], [1.16, -.73]];
  slab([[-1.3, -1.3], [-1.3, -.75], ...top, [1.3, -.75], [1.3, -1.3]], -.42, .36, PAD, .03);                    // casquette rembourrée
  slab([[-1.3, -1.3], [-1.3, -.80], [-.78, -.775], [-.52, -.62], [.52, -.62], [.78, -.775], [1.3, -.80], [1.3, -1.3]], -.05, .06, BODY);
  slab([[-.46, -1.2], [-.46, -.665], [.46, -.665], [.46, -1.2]], .02, .03, PAD);                                    // cadre de l'écran central
  for (const s of [-1, 1]) {
    slab([[s * 1.3, -.80], [s * 1.04, -.76], [s * .815, 1.0], [s * .92, 1.3], [s * 1.3, 1.3]], -.30, .34, BODY, .022);         // montant
    slab([[s * 1.05, -.76], [s * 1.028, -.76], [s * .803, 1.0], [s * .825, 1.0]], .05, .012, PAD, .004);                       // joint
    for (let i = 0; i < 9; i++) { const t = i / 8, x = lerp(1.105, .885, t), y = lerp(-.70, .95, t); add(new THREE.CylinderGeometry(.0085, .0095, .012, 10).rotateX(Math.PI / 2).translate(s * x, y, .066), TRIM); }
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.035, .20, .02).rotateZ(s * .125).translate(s * (1.05 - i * .061), -.36 + i * .46, .07), KEY);
    slab([[s * .53, -1.2], [s * .53, -.75], [s * .80, -.845], [s * 1.02, -.86], [s * 1.02, -1.2]], .012, .03, PAD);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {                // clavier rétroéclairé
      if (s < 0) continue;
      const x = s * (.575 + i * .072), y = -.885 - r * .055 - i * .004, on = (r * 7 + i * 5) % 4;
      add(new THREE.BoxGeometry(.054, .038, .02).translate(x, y, .062), KEY);
      add(new THREE.PlaneGeometry(.026, .0045).translate(x, y - .008, .0735), on === 0 ? [1.5, .62, .10] : on === 1 ? [.10, .75, .95] : [.13, .18, .22], n);
    }
    add(new THREE.BoxGeometry(.0035, .60, .004).rotateZ(s * .127).translate(s * .955, .30, .062), s < 0 ? [.75, .06, .5] : [.06, .55, .75], n);                 // filet d'ambiance
  }
  slab([[-.93, 1.3], [-.82, 1.0], [-.42, .955], [.42, .955], [.82, 1.0], [.93, 1.3]], -.28, .30, BODY, .02);
  slab([[-.16, 1.2], [-.13, .915], [.13, .915], [.16, 1.2]], .03, .05, PAD);
  for (let i = 0; i < 4; i++) add(new THREE.CircleGeometry(.008, 12).translate(-.066 + i * .044, .955, .096), i === 1 ? [1.5, .55, .08] : [.08, .8, .5], n);
  for (let i = 0; i < 11; i++) add(new THREE.BoxGeometry(.045, .012, .02).translate(-.35 + i * .07, -.572, .012), [.012, .014, .017]);                    // ouïes de dégivrage
  frame.add(new THREE.Mesh(mergeGeometries(h), satin), new THREE.Mesh(mergeGeometries(n), glowM));
  const sheet = (w2, h2) => {
    const canvas = document.createElement('canvas'); canvas.width = w2; canvas.height = h2;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, tex };
  };
  const main = sheet(1100, 200), side = sheet(256, 256);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.86, .34), new THREE.MeshBasicMaterial({ map: main.tex }));
  screen.position.set(0, -.79, .085);
  const radarM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: side.tex, transparent: true }));
  radarM.position.set(-.775, -.915, .09);
  frame.add(screen, radarM);
  root.visible = false;
  actors.add(root);
  cockpit = { root, frame, canvas: main.canvas, tex: main.tex, screen, side, radarM, t: 0 };
}
function drawCockpitScreen() {
  const c = cockpit.canvas.getContext('2d'), F = (px, w = 500) => `${w} ${px}px ${canvasFont()}`;
  const f = c.createLinearGradient(0, 0, 0, 200); f.addColorStop(0, '#07131b'); f.addColorStop(1, '#03080d');
  c.fillStyle = f; c.fillRect(0, 0, 1100, 200);
  c.textBaseline = 'middle'; c.textAlign = 'left';
  const pill = (x, y, w, h, k, fill, back) => { c.fillStyle = back; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); if (w * k > h) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w * k, h, h / 2); c.fill(); } };
  const line = (label, v, y, a, b) => {
    c.fillStyle = '#8fb0bf'; c.font = F(24); c.fillText(T(label), 28, y);
    const q = c.createLinearGradient(146, 0, 396, 0); q.addColorStop(0, a); q.addColorStop(1, b);
    pill(146, y - 6, 250, 13, clamp(v, 0, 1), q, 'rgba(170,210,230,.16)');
  };
  line('Bouclier', player.shield / ST.shield, 48, '#128aa8', '#7ff3ff');
  const low = player.hull < ST.hull * .3, t = lockTarget;
  line('Coque', player.hull / ST.hull, 100, low ? '#a01020' : '#d8641a', low ? '#ff5a70' : '#ffc46a');
  line('Boost', player.boost / ST.boost, 152, '#8a1670', '#ff6ad6');
  c.fillStyle = 'rgba(170,210,230,.18)'; c.fillRect(436, 28, 2, 144); c.fillRect(836, 28, 2, 144);
  c.fillStyle = '#c9f7de'; c.font = F(28, 600); c.fillText(T(weaponDef().name), 470, 54);
  c.fillStyle = '#8fb0bf'; c.font = F(24); if (ST.missiles) { c.textAlign = 'right'; c.fillText(`${T('Missiles')} ${player.missiles}`, 806, 54); c.textAlign = 'left'; }
  c.fillStyle = t ? '#ff8aa8' : '#6a8492'; c.font = F(26);
  c.fillText(t ? T(t.name || (t.ore ? 'Minerai' : t.core !== undefined ? 'Boss' : 'Mine')) : T('Aucune cible'), 470, 116);
  if (t && t.max) pill(470, 144, 336, 12, clamp(t.hp / t.max, 0, 1), '#ff5a80', 'rgba(255,120,150,.2)');
  c.textAlign = 'right'; c.fillStyle = '#f2fbff'; c.font = F(104, 300); c.fillText(Math.round(player.speed), 1072, 84);
  c.font = F(24); c.fillStyle = '#8fb0bf'; c.fillText('m/s', 1070, 156); c.textAlign = 'left';
  cockpit.tex.needsUpdate = true;
  const r = cockpit.side.canvas.getContext('2d'); r.clearRect(0, 0, 256, 256); r.drawImage($('radar'), 0, 0); cockpit.side.tex.needsUpdate = true;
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
  cockpit.screen.scale.set(1, .82, 1);
  cockpit.screen.position.y = -.822;
  cockpit.radarM.visible = !portrait && !document.body.classList.contains('touch');
  cockpit.radarM.scale.set(.30 * hh / hw * 1.02, .30, 1);
  if ((cockpit.t -= dt) <= 0) { cockpit.t = .15; drawCockpitScreen(); }
}
