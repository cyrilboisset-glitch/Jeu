/* ============================================================ Pilotage : dérive, aide à la visée, vitesse assistée, caméra vivante, fluidité */
Object.assign(settings, {
  aim: +(store.get('nd9.aim') ?? (isTouch ? 2 : 1)),                 // aide à la visée : 0 aucune, 1 légère, 2 forte
  autoSpeed: (store.get('nd9.autospeed') ?? (isTouch ? '1' : '0')) === '1',
  camera: store.get('nd9.camera') || 'live'                          // caméra vivante ou calme
});

/* ---------- Dérive : garder l'esquive enfoncée. Le vaisseau pivote librement, la course continue ; au relâcher, relance ---------- */
const drift = { held: false, on: false, t: 0, kick: 0, side: new V3() };
const driftKey = () => drift.held || isDown('KeyR') || pad.drift;
function updateDrift(dt) {
  const can = driftKey() && player.alive && player.cruise === 'off' && !player.auto && player.boost > 1 && player.speed > 25 && dodge.t <= 0;
  if (can && !drift.on) { drift.on = true; drift.t = 0; Sound.fx.drift(); note('drift'); }
  if (drift.on && !can) {
    drift.on = false;
    if (drift.t > .3) {                                              // relance dans l'axe du nez
      const k = clamp(drift.t / 1.3, .35, 1);
      forwardOf(player.q, fwdV); drift.kick = .55 * k;
      player.vel.multiplyScalar(.35).addScaledVector(fwdV, ST.speed * (1.1 + 1.1 * k));
      fx.trauma = Math.min(1, fx.trauma + .16 * k); fx.aberr = Math.max(fx.aberr, .5 * k);
      Sound.fx.missile(); vibrate(20);
    }
  }
  drift.kick = Math.max(0, drift.kick - dt);
  if (!drift.on) return;
  drift.t += dt; player.boost = Math.max(0, player.boost - 13 * dt);
  player.vel.multiplyScalar(Math.exp(-.22 * dt));
}
const driftAngle = () => { const s = player.vel.length(); return s < 5 ? 0 : Math.acos(clamp(forwardOf(player.q, fwdV).dot(player.vel) / s, -1, 1)); };

/* ---------- Aide à la visée : le nez glisse vers le point à viser, d'autant plus que la main est légère ---------- */
const magnetV = new V3(), magnetAxis = new V3();
function aimMagnet(dt, inp) {
  const t = lockTarget;
  if (!settings.aim || !t || t.ore || player.auto || player.cruise !== 'off' || t.alive === false) return;
  leadPoint(t, magnetV, weaponDef().speed || 600).sub(player.pos);
  const d = magnetV.length(); if (d > 620 || d < 4) return;
  forwardOf(player.q, fwdV); magnetV.divideScalar(d);
  const err = Math.acos(clamp(magnetV.dot(fwdV), -1, 1)); if (err > .34 || err < .002) return;
  magnetAxis.crossVectors(fwdV, magnetV).normalize();
  tmp.copy(magnetV).applyQuaternion(tmpQ.copy(player.q).invert());                     // de quel côté est-elle, vue du cockpit ?
  const push = Math.hypot(inp.x, inp.y), side = push > .05 ? (inp.x * tmp.x - inp.y * tmp.y) / (push * Math.hypot(tmp.x, tmp.y) || 1) : 1;
  const k = (settings.aim > 1 ? 1 : .45) * (side < -.2 ? .12 : 1 - .45 * Math.min(1, push));
  player.q.premultiply(tmpQ.setFromAxisAngle(magnetAxis, Math.min(err, Math.min(err * 5, .85) * k * dt)));
}

/* ---------- Vitesse assistée : reste dans les six heures de la cible au lieu de la dépasser ---------- */
const pace = { hold: 0, saved: null };
const manualThrottle = () => { pace.hold = 5; pace.saved = null; };
function updatePace(dt) {
  pace.hold -= dt;
  const t = lockTarget;
  if (!settings.autoSpeed || pace.hold > 0 || player.cruise !== 'off' || player.auto) return;
  if (!t || t.ore || !t.v) { if (pace.saved !== null && !hostilesNear(700)) { player.throttle = damp(player.throttle, pace.saved, 1.5, dt); if (Math.abs(player.throttle - pace.saved) < .02) pace.saved = null; } return; }
  if (pace.saved === null) pace.saved = player.throttle;
  const d = t.p.distanceTo(player.pos), along = Math.max(0, t.v.dot(forwardOf(player.q, fwdV))) / ST.speed;
  player.throttle = damp(player.throttle, clamp(along + (d - 150 - t.r) / 210, .22, 1), 2.4, dt);
}

/* ---------- Caméra vivante : elle anticipe, traîne, se penche ---------- */
const camFeel = { x: 0, y: 0, lag: 0, roll: 0, look: new Quat(), v: 0, n: 0 };
function resetCamFeel() { camFeel.x = camFeel.y = camFeel.lag = camFeel.roll = 0; camFeel.v = player.speed; }
function feelCamera(dt) {                                            // après la pose de base de la caméra de poursuite
  const calm = settings.camera === 'calm' ? .35 : 1, c = camFeel;
  const portrait = innerHeight > innerWidth ? .62 : 1;
  c.x = damp(c.x, (player.yr * 1.15 + (drift.on ? 0 : 0)) * calm * portrait, 4.5, dt);
  c.y = damp(c.y, -player.pr * .75 * calm, 4.5, dt);
  const gain = dt > 0 ? (player.speed - c.v) / dt : 0; c.v = player.speed;
  c.lag = damp(c.lag, clamp(gain * .022, -1.7, 2.6) * calm, 3.2, dt);
  c.roll = damp(c.roll, clamp(player.yr * .085 + player.rr * .03, -.2, .2) * calm, 4, dt);
  c.n += dt * (1 + player.speed * .012);
  const hum = clamp((player.speed - 90) / 260, 0, 1) * .028 * calm;
  camera.position.addScaledVector(rightV.set(1, 0, 0).applyQuaternion(camQ), c.x + Math.sin(c.n * 5.1) * hum)
    .addScaledVector(upV.set(0, 1, 0).applyQuaternion(camQ), c.y + Math.sin(c.n * 6.7 + 2) * hum)
    .addScaledVector(tmp.set(0, 0, 1).applyQuaternion(camQ), c.lag);
  camera.rotateY(clamp(player.yr * .055 * calm, -.09, .09)); camera.rotateX(clamp(player.pr * .045 * calm, -.07, .07));       // regarde où l'on va
  camera.rotateZ(c.roll);
  const t = lockTarget;                                              // garde la cible dans le cadre
  if (t && !t.ore && t.p && player.cruise === 'off') {
    tmp.copy(t.p).sub(camera.position).normalize().applyQuaternion(tmpQ.copy(camera.quaternion).invert());
    if (tmp.z < -.6) { camera.rotateY(clamp(-tmp.x * .16, -.07, .07) * calm); camera.rotateX(clamp(tmp.y * .16, -.06, .06) * calm); }
  }
  if (surf && env === 'surface') camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.6);
}

/* ---------- Fluidité : si la résolution est déjà au plus bas et que ça rame, on retire d'abord ce qui se voit le moins ---------- */
const lite = { level: 0, slow: 0, frame: 0 };
const LITE_MSG = 'Effets allégés pour garder la fluidité';
function applyLite() {
  const ao = composer?.passes.find(p => p instanceof AOPass);
  if (ao) { ao.enabled = lite.level < 1; if (lite.level >= 1) finalPass.uniforms.uAO.value = 0; }
  renderer.shadowMap.autoUpdate = lite.level < 2;
}
function resetLite() { lite.level = lite.slow = 0; applyLite(); }
function watchFluidity(fps) {                                        // appelé toutes les 1,2 s
  if (mode !== 'flight' && mode !== 'foot') return;
  lite.slow = fps < 38 && resScale <= .61 ? lite.slow + 1 : 0;
  if (lite.slow < 3 || lite.level >= 3) return;
  lite.slow = 0; lite.level++; applyLite(); if (lite.level === 1) toast(LITE_MSG);
}
const minScale = () => lite.level >= 3 ? .45 : .6;
function tickLite() { if (lite.level >= 2) renderer.shadowMap.needsUpdate = ++lite.frame % 3 === 0; }

/* ---------- Coque touchée : fumée, flammèches et arcs électriques suivent l'état réel du vaisseau ---------- */
const woundSpots = [new V3(-1.5, .35, .4), new V3(1.2, .3, 1.6), new V3(.3, .6, -.6)], woundP = new V3();
function updateWounds(dt) {
  const h = player.alive ? player.hull / ST.hull : 0, want = clamp((.8 - h) / .62, 0, 1);
  playerHurt.value = damp(playerHurt.value, want, want > playerHurt.value ? 5 : 1.4, dt);
  if (!player.alive || h > .6 || mode !== 'flight' || settings.view === 'cockpit') return;
  const n = h < .25 ? 3 : h < .42 ? 2 : 1, back = tmp.set(0, 0, 1).applyQuaternion(player.q);
  for (let i = 0; i < n; i++) {
    woundP.copy(woundSpots[i]).applyQuaternion(shipBody.quaternion).applyQuaternion(player.q).add(player.pos);
    const vx = player.vel.x * .72 + back.x * 5, vy = player.vel.y * .72 + back.y * 5, vz = player.vel.z * .72 + back.z * 5, w = 1 - h;
    if (Math.random() < dt * 34) { const g = rand(.012, .03); exhaust.spawn(woundP.x, woundP.y, woundP.z, vx + rand(-2, 2), vy + rand(-1, 3), vz + rand(-2, 2), rand(.5, 1.1), rand(.5, 1.15), g * 1.15, g, g * .95, .6); }
    if (h < .42 && Math.random() < dt * 26) exhaust.spawn(woundP.x, woundP.y, woundP.z, vx + rand(-1, 1), vy + rand(-1, 1), vz + rand(-1, 1), rand(.14, .35), rand(.3, .6), 1.1, .42, .08, 1);
    if (Math.random() < dt * w * 2.2) { for (let k = 0; k < 7; k++) sparks.spawn(woundP.x, woundP.y, woundP.z, player.vel.x + rand(-9, 9), player.vel.y + rand(-4, 11), player.vel.z + rand(-9, 9), rand(.2, .55), rand(.03, .07), .7, 1.3, 2.4, 1); lightFlash(0, woundP, .5, .8, 1, 26, 14); }
  }
}
