/* ============================================================ Commandes ajoutées : esquive, armes, vues, pilote, contemplation, manette */
let admire = null;
function setAdmire(on) {
  if (on === !!admire || (on && mode !== 'station')) return;
  if (on) {
    const s = stationObj(dockedAt);
    admire = { pos: player.pos.clone(), q: player.q.clone(), a: 0, h: .32, drag: null };
    player.pos.copy(s.dock).addScaledVector(s.out, 430).add(new V3(0, 90, 0));
    admire.a = Math.atan2(-player.pos.x, -player.pos.z) - .5;            // le soleil dans le dos de l'observateur
    lookQuat(player.pos, player.pos.clone().add(new V3(s.out.z, 0, -s.out.x)), player.q);
    document.body.classList.add('admire');
    clearComms();
  } else {
    player.pos.copy(admire.pos); player.q.copy(admire.q);
    admire = null;
    document.body.classList.remove('admire');
    renderStation();
  }
  resetTrails();
}
function admireCamera(dt) {
  if (!admire.drag) admire.a += dt * .16;
  const r = (SHIPS[G.ship].size > 1.1 ? 9 : 6.6) * (innerHeight > innerWidth ? 1.2 : 1);
  orbitCamera(player.pos, r * Math.cos(admire.h), r * Math.sin(admire.h), admire.a);
}
renderer.domElement.addEventListener('pointerdown', e => { if (admire) admire.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => {
  if (!admire?.drag || e.pointerId !== admire.drag.id) return;
  admire.a -= (e.clientX - admire.drag.x) * .008;
  admire.h = clamp(admire.h + (e.clientY - admire.drag.y) * .006, -1.1, 1.3);
  admire.drag.x = e.clientX; admire.drag.y = e.clientY;
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (admire) admire.drag = null; });
$('admireclose').addEventListener('click', () => { Sound.fx.ui(); setAdmire(false); });

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const key = e.key.toLowerCase(), digit = /^(Digit|Numpad)([1-6])$/.exec(e.code);
  if (mode === 'perk' || (digit && G.arena?.kind === 'coop' && !$('perks').classList.contains('hidden'))) { if (digit) choosePerk(G.arena.offer[+digit[2] - 1]?.id); return; }
  if (digit && mode === 'flight' && !WEAPONS[+digit[2] - 1]) return;
  if (digit && mode === 'flight') cycleWeapon(WEAPONS[+digit[2] - 1].id);
  else if (key === 'r') tryDodge(0);
  else if (key === 'b') overdrive();
  else if (key === 't' && mode === 'flight') cycleWeapon();
  else if (key === 'v' && mode === 'flight') cycleView();
  else if (key === 'i') { if (mode === 'pilot') closePilot(); else openPilot(); }
  else if (key === 'escape') { if (mode === 'pilot') closePilot(); else if (admire) setAdmire(false); }
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') tapDodge(e.code, -1, e.timeStamp);
  if (e.code === 'KeyD' || e.code === 'ArrowRight') tapDodge(e.code, 1, e.timeStamp);
});
holdButton('btndodge', v => { drift.held = v; if (v) tryDodge(0); });
$('btnweapon').addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); cycleWeapon(); });
click('btnview', cycleView);
click('btnpilot', () => openPilot());

/* ---------- Manette ---------- */
const pad = { x: 0, y: 0, roll: 0, fire: false, boost: false, drift: false, prev: [], pick: 0 };
function pollGamepad(dt) {
  const gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected);
  if (!gp) { pad.x = pad.y = pad.roll = 0; pad.fire = pad.boost = pad.drift = false; return; }
  const dead = v => Math.abs(v || 0) < .15 ? 0 : Math.sign(v) * (Math.abs(v) - .15) / .85;
  const down = i => !!gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .4);
  const hit = i => down(i) && !pad.prev[i];
  pad.x = dead(gp.axes[0]); pad.y = dead(gp.axes[1]); pad.roll = dead(gp.axes[2]);
  pad.fire = down(7); pad.boost = down(6); pad.drift = down(1);
  if (pad.x || pad.y || pad.fire) input.useMouse = false;
  if (mode === 'flight' && dead(gp.axes[3])) { player.throttle = clamp(player.throttle - dead(gp.axes[3]) * dt * .8, 0, 1); manualThrottle(); }
  if (mode === 'perk') {
    const n = G.arena.offer.length, buttons = $('perklist').children;
    if (hit(14) || hit(15)) pad.pick = (pad.pick + (hit(15) ? 1 : n - 1)) % n;
    buttons[pad.pick % n]?.focus();
    if (hit(0)) choosePerk(G.arena.offer[pad.pick % n].id);
  } else {
    if (hit(0)) { Sound.init(); if (mode === 'title') (loadSave() ? continueGame : startNewGame)(); else if (mode === 'pause') closePause(); else doAction(); }
    if (hit(1)) { if (mode === 'pilot') closePilot(); else tryDodge(pad.x > .2 ? 1 : pad.x < -.2 ? -1 : 0); }
    if (hit(2)) fireMissile();
    if (hit(3)) toggleCruise();
    if (hit(11) || hit(10)) overdrive();
    if (hit(4) && mode === 'flight') cycleView();
    if (hit(5) && mode === 'flight') cycleWeapon();
    if (hit(8)) { if (mode === 'map') closeMap(); else openMap(); }
    if (hit(9)) { if (mode === 'pause') closePause(); else openPause(); }
  }
  pad.prev = gp.buttons.map((_, i) => down(i));
}
