/* ============================================================ Pièces animées du vaisseau : volets, feux, train, flammes de bouche, traînées */
const TRAIL_N = 24;
function makeTrail(color) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(TRAIL_N * 6), col = new Float32Array(TRAIL_N * 6), idx = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  geo.setAttribute('aSide', new THREE.BufferAttribute(Float32Array.from({ length: TRAIL_N * 2 }, (_, i) => i % 2 ? 1 : -1), 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float aSide; varying vec3 vC; varying float vS; void main(){ vC = color; vS = aSide; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vC; varying float vS; void main(){ float a = max(1. - vS*vS, 0.); gl_FragColor = vec4(vC*(a*a*.9 + pow(a, 10.)*1.3), 1.); }' }));
  mesh.frustumCulled = false;
  actors.add(mesh);
  return { mesh, geo, color: new THREE.Color(...color), pts: Array.from({ length: TRAIL_N }, () => new V3()), power: 0, width: .06 };
}
const rig = {
  flaps: [], flashes: [], lights: [], gear: null, gearT: 0, strobe: null,
  trails: [makeTrail([.1, .7, 1]), makeTrail([.1, .7, 1]), makeTrail([.2, .5, 1]), makeTrail([.2, .5, 1])], last: new V3(1e9, 0, 0)
};
const trailShift = new V3(), trailSide = new V3(), trailDir = new V3(), trailEye = new V3(), trailTip = new V3();

function buildRig(def, paintDef, mats) {
  const parts = [];
  rig.flaps = []; rig.flashes = []; rig.lights = [];
  const flapMat = mats.accent || mats.armor;
  for (const f of def.flaps) for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(0, f.y, f.hinge);
    const pts = f.pts.map(([x, z]) => [s * x, z - f.hinge]);
    g.add(new THREE.Mesh(plate(pts, .045, 0), flapMat.clone()));
    const a = pts[2], b = pts[3];
    g.add(new THREE.Mesh(bar([a[0], .012, a[1]], [b[0], .012, b[1]], .012), new THREE.MeshBasicMaterial({ color: mats.cyan.color.clone() })));
    g.children[0].material.onBeforeCompile = flapMat.onBeforeCompile;
    rig.flaps.push({ g, s });
    parts.push(g);
  }
  const lamp = (color, x, y, z, size, i = 1.1) => {
    const m = new THREE.Mesh(quadGeo, glowMaterial(color, i));
    m.position.set(x, y, z); m.scale.setScalar(size);
    parts.push(m);
    return m;
  };
  rig.lights = [lamp('#ff2035', -def.tips.x, def.tips.y, def.tips.z, .26), lamp('#20ff80', def.tips.x, def.tips.y, def.tips.z, .26)];
  rig.strobe = lamp('#ffffff', def.strobe.x, def.strobe.y, def.strobe.z, .5, 1.4);
  for (const g of [...def.guns, ...def.guns2]) {
    const m = lamp('#8fe8ff', g.x, g.y, g.z - .12, .9, 1.5);
    m.visible = false;
    rig.flashes.push({ m, t: 0 });
  }
  const gear = new THREE.Group(), struts = [], pads = [];
  for (const p of def.gear) {
    struts.push(bar([p.x, 0, p.z], [p.x * 1.08, -.34, p.z + .05], .026), bar([p.x, -.02, p.z + .22], [p.x * 1.05, -.24, p.z + .06], .016));
    pads.push(box(.17, .035, .3, p.x * 1.08, -.36, p.z + .05), box(.09, .05, .18, p.x * 1.07, -.325, p.z + .05));
  }
  gear.position.y = def.gear[0].y;
  gear.add(new THREE.Mesh(mergeGeometries(struts), new THREE.MeshStandardMaterial({ color: 0x8892a8, metalness: .9, roughness: .3 })),
           new THREE.Mesh(mergeGeometries(pads), new THREE.MeshStandardMaterial({ color: 0x20232e, metalness: .8, roughness: .5 })));
  rig.gear = gear;
  parts.push(gear);
  const colors = paintDef.trail || [.1, .7, 1];
  rig.trails.forEach((t, i) => t.color.setRGB(...(i < 2 ? colors : [colors[0] * 1.6, colors[1] * .75, colors[2]])));
  return parts;
}
function muzzleFlash(index, color) {
  const f = rig.flashes[index];
  if (!f) return;
  f.t = .07;
  const c = f.m.material.uniforms.uColor.value.set(color);
  lightFlash(0, muzzlePos.set(0, 1.1, -4.6).applyQuaternion(shipBody.quaternion).applyQuaternion(player.q).add(player.pos), c.r, c.g, c.b, 60, 20);
}
const muzzlePos = new V3();
function resetTrails() { rig.last.set(1e9, 0, 0); }

function updateRig(dt, time) {
  const pitch = clamp(player.pr * .3, -.4, .4), turn = player.yr * .22 + player.rr * .16;
  for (const f of rig.flaps) f.g.rotation.x = damp(f.g.rotation.x, clamp(pitch + f.s * turn, -.55, .55) + (player.boosting ? -.1 : 0), 9, dt);
  const pulse = .85 + .15 * Math.sin(time * 3);
  for (const l of rig.lights) l.material.uniforms.uI.value = pulse;
  const s = time % 1.35;
  rig.strobe.visible = s < .05 || (s > .14 && s < .19);
  for (const f of rig.flashes) {
    f.t -= dt;
    f.m.visible = f.t > 0;
    if (f.t > 0) f.m.scale.setScalar(.35 + f.t * 11);
  }
  const low = env === 'surface' && (mode === 'landed' || player.pos.y - heightAt(player.pos.x, player.pos.z) < 26 || player.pos.distanceTo(tmp2.set(0, PAD_Y, 0)) < 45);
  rig.gearT = clamp(rig.gearT + (low ? 1 : -1) * dt * 1.6, 0, 1);
  rig.gear.visible = rig.gearT > .02;
  rig.gear.scale.y = Math.max(.02, rig.gearT);

  if (player.alive && mode === 'flight' && ST && player.hull < ST.hull * .35 && Math.random() < dt * 26) {   // avaries : étincelles et flammèches
    tmp.set(rand(-.6, .6), rand(.05, .35), rand(-.4, 1.2));
    shipBody.localToWorld(tmp);
    sparks.spawn(tmp.x, tmp.y, tmp.z, player.vel.x * .9 + rand(-3, 3), player.vel.y * .9 + rand(-1, 5), player.vel.z * .9 + rand(-3, 3), rand(.2, .6), rand(.06, .16), 1, rand(.2, .55), .05, 1.5);
  }
  updateTrails(dt);
}
let vapour = 0;                                               // dans l'air, le bout des ailes condense l'humidité
function updateTrails(dt) {
  const flying = shipRoot.visible && player.alive && (mode === 'flight' || mode === 'cine' || mode === 'title') && settings.view !== 'cockpit';
  if (player.pos.distanceTo(rig.last) > 250) {                 // saut de position : traînées remises à zéro
    shipRoot.updateMatrixWorld(true);
    rig.trails.forEach((t, i) => { trailPoint(i, trailTip); for (const p of t.pts) p.copy(trailTip); t.power = 0; });
  }
  rig.last.copy(player.pos);
  shipRoot.updateMatrixWorld(true);
  const sp = player.vel.length();
  trailShift.copy(player.vel);
  if (sp > 1e-3) trailShift.multiplyScalar(Math.max(0, sp - Math.min(sp * .045, 8)) / sp);
  trailShift.multiplyScalar(dt);
  if (player.dodgeT > 0) trailShift.addScaledVector(tmp.set(1, 0, 0).applyQuaternion(player.q), dodge.dir * 66 * Math.sin(Math.PI * clamp(1 - player.dodgeT / DODGE_T, 0, 1)) * dt);
  const hard = Math.abs(player.yr) + Math.abs(player.pr) + Math.abs(player.rr) * .5;
  const boost = player.boosting || player.cruise === 'on' || player.dodgeT > 0; vapour = airDensity();
  camera.getWorldPosition(trailEye);
  rig.trails.forEach((t, i) => {
    const engine = i >= 2;
    const vap = vapour, want = !flying ? 0 : engine ? (boost && player.dodgeT <= 0 ? .38 : player.throttle * .2) : Math.max(boost ? .7 : hard > .75 ? Math.min(.7, (hard - .75) * .8) : 0, vap * clamp((hard - .28) * 2.2, 0, 1) * smooth(sp, 60, 120));
    t.power = damp(t.power, want, 5, dt);
    for (let k = TRAIL_N - 1; k > 0; k--) t.pts[k].copy(t.pts[k - 1]).add(trailShift);
    trailPoint(i, t.pts[0]);
    t.mesh.visible = t.power > .015;
    if (t.mesh.visible) shapeTrail(t, engine);
  });
}
function faceTrails() { camera.getWorldPosition(trailEye); rig.trails.forEach((t, i) => { if (t.mesh.visible) shapeTrail(t, i >= 2); }); }      // photo : la caméra tourne, le temps non
function shapeTrail(t, engine) {
    const pos = t.geo.attributes.position.array, col = t.geo.attributes.color.array, mist = engine ? 0 : vapour * .8, w0 = engine ? .17 : .06 + .15 * vapour;
    for (let k = 0; k < TRAIL_N; k++) {
      const p = t.pts[k], q = t.pts[Math.min(TRAIL_N - 1, k + 1)], r = t.pts[Math.max(0, k - 1)];
      trailDir.subVectors(r, q);
      trailSide.subVectors(p, trailEye).cross(trailDir);
      if (trailSide.lengthSq() > 1e-10) trailSide.normalize();
      const u = k / (TRAIL_N - 1), w = w0 * (1 - u * .7);
      const a = t.power * (1 - u) * (1 - u) * (k < 2 ? k * .5 : 1) * smooth(p.distanceTo(trailEye), 3, 9);   // rien devant l'objectif
      pos.set([p.x + trailSide.x * w, p.y + trailSide.y * w, p.z + trailSide.z * w, p.x - trailSide.x * w, p.y - trailSide.y * w, p.z - trailSide.z * w], k * 6);
      for (let v = 0; v < 2; v++) col.set([lerp(t.color.r, .62, mist) * a, lerp(t.color.g, .68, mist) * a, lerp(t.color.b, .74, mist) * a], k * 6 + v * 3);
    }
    t.geo.attributes.position.needsUpdate = t.geo.attributes.color.needsUpdate = true;
}
function trailPoint(i, out) {
  if (i < 2) out.set((i ? 1 : -1) * shipDef.tips.x, shipDef.tips.y, shipDef.tips.z);
  else out.copy(shipDef.engines[i - 2]).z += .35;
  return shipBody.localToWorld(out);
}
