/* ============================================================ Le système Orphée en place */
const planetObjs = PLANETS.map(makePlanet);
const moonObjs = MOONS.map(m => makePlanet({ ...m, pos: planetById(m.parent).pos.clone().add(new V3(...m.off)) }));
const stationObjs = STATIONS.map(def => {
  const model = STATION_MODELS[def.model]();
  model.group.position.copy(def.pos);
  const away = sunOf(def.pos).pos.clone().sub(def.pos).setY(0).normalize();  // l'entrée regarde vers le soleil
  model.group.rotation.y = Math.atan2(away.x, away.z);
  model.group.updateMatrixWorld(true);
  const dock = model.group.localToWorld(model.dock.clone());
  const out = new V3(0, 0, 1).applyQuaternion(model.group.quaternion);
  scene.add(model.group);
  return { id: def.id, def, model, pos: def.pos, radius: model.radius, dock, out };
});
const stationObj = id => stationObjs.find(s => s.id === id);
const activeStations = () => stationObjs.filter(s => !s.def.hidden?.());   // votre base n'existe qu'une fois acquise

const derelict = derelictModel();
derelict.position.copy(SITES.derelict.pos);
derelict.rotation.set(.3, .8, .25);
derelict.scale.setScalar(2.2);
scene.add(derelict);

/* ---------- Astéroïdes : générés autour du joueur, stables d'un passage à l'autre ---------- */
function rockGeometry(detail, seed) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + .28 * Math.sin(v.x * 3.1 + v.y * 2.3 + seed) * Math.cos(v.z * 3.7 - seed) + .16 * Math.sin(v.y * 7 + v.z * 5 + seed) + .08 * Math.sin(v.x * 13);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function veinMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color: 0x3a2d28, roughness: .85, metalness: .25, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uVein = { value: new THREE.Color(...color) }; sh.uniforms.tNoise = noiseTex;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uVein; varying vec3 vObj; ${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uVein * pow(max(1.-abs(noise(vObj*2.3)*2.-1.), 0.), 9.);`);
  };
  m.customProgramCacheKey = () => 'nd-vein';
  return m;
}
const ROCK_N = MAX.rocks;
const rockMeshes = {
  plain: instanced(rockGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x4a4048, roughness: .92, metalness: .15, flatShading: true }), ROCK_N, scene),
  ferrite: instanced(rockGeometry(1, 2), veinMaterial([3.2, 1.1, .08]), ROCK_N, scene),
  cristal: instanced(rockGeometry(1, 4), veinMaterial([.25, 2.4, 3.2]), 120, scene)
};
const CELL = 260, ROCK_VIEW = 1150;
let rocks = [];
const deadRocks = new Set(), rockDamage = new Map(), lastRockBuild = new V3(1e9, 0, 0);
const cellHash = (x, y, z) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
function buildRocks(center) {
  lastRockBuild.copy(center);
  const list = [];
  const rhoP = Math.hypot(center.x, center.z);
  if (Math.abs(rhoP - BELT.r) < BELT.width / 2 + ROCK_VIEW && Math.abs(center.y) < BELT.height + ROCK_VIEW) {
    const x0 = Math.floor((center.x - ROCK_VIEW) / CELL), x1 = Math.floor((center.x + ROCK_VIEW) / CELL);
    const z0 = Math.floor((center.z - ROCK_VIEW) / CELL), z1 = Math.floor((center.z + ROCK_VIEW) / CELL);
    const y0 = Math.max(Math.floor((center.y - ROCK_VIEW) / CELL), Math.floor(-BELT.height / CELL));
    const y1 = Math.min(Math.floor((center.y + ROCK_VIEW) / CELL), Math.floor(BELT.height / CELL));
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) for (let cz = z0; cz <= z1; cz++) {
      const mx = (cx + .5) * CELL, mz = (cz + .5) * CELL;
      if (Math.abs(Math.hypot(mx, mz) - BELT.r) > BELT.width / 2) continue;
      if (tmp.set(mx, (cy + .5) * CELL, mz).distanceToSquared(center) > ROCK_VIEW * ROCK_VIEW) continue;
      const r = seeded(cellHash(cx, cy, cz)), count = Math.floor(r() * 2.7);
      for (let i = 0; i < count; i++) {
        const p = new V3((cx + r()) * CELL, (cy + r()) * CELL, (cz + r()) * CELL);
        const radius = 3 + Math.pow(r(), 3) * 26, roll = r();
        const ore = roll < .26 ? (roll < .045 ? 'cristal' : 'ferrite') : 'plain';
        const rot = new THREE.Euler(r() * 6, r() * 6, r() * 6), w = new V3((r() - .5) * .3, (r() - .5) * .3, (r() - .5) * .3);
        const id = cx + ',' + cy + ',' + cz + ',' + i;
        if (deadRocks.has(id)) continue;
        if (stationObjs.some(s => s.pos.distanceTo(p) < s.radius + 160) || p.distanceTo(SITES.derelict.pos) < 130) continue;
        list.push({ id, p, r: radius, ore, rot, w, hp: rockDamage.get(id) ?? radius * 5 });
      }
    }
    list.sort((a, b) => a.p.distanceToSquared(center) - b.p.distanceToSquared(center));
    list.length = Math.min(list.length, Q.rocks);
  }
  rocks = list;
}
function updateRocks(dt, center) {
  if (center.distanceToSquared(lastRockBuild) > 90 * 90) buildRocks(center);
  const counts = { plain: 0, ferrite: 0, cristal: 0 };
  for (const r of rocks) {
    r.rot.x += r.w.x * dt; r.rot.y += r.w.y * dt; r.rot.z += r.w.z * dt;
    const mesh = rockMeshes[r.ore], i = counts[r.ore];
    if (i >= mesh.instanceMatrix.count) continue;
    counts[r.ore]++;
    const appear = 1 - smooth(r.p.distanceTo(center), ROCK_VIEW * .82, ROCK_VIEW);
    dummy.position.copy(r.p); dummy.rotation.copy(r.rot); dummy.scale.setScalar(r.r * appear); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  for (const k in rockMeshes) { rockMeshes[k].count = counts[k]; rockMeshes[k].instanceMatrix.needsUpdate = true; }
}

/* ---------- Minerai flottant ---------- */
const CHUNK_N = 80;
const chunkMesh = instanced(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), CHUNK_N, scene);
const chunks = Array.from({ length: CHUNK_N }, () => ({ alive: false, p: new V3(), v: new V3() }));
const CHUNK_COLORS = { ferrite: new THREE.Color(3, 1.1, .1), cristal: new THREE.Color(.2, 2.4, 3) };
function spawnChunk(pos, good) {
  const c = freeSlot(chunks);
  if (!c) return;
  c.alive = true; c.good = good; c.life = 60; c.spin = rand(0, 6);
  c.p.copy(pos).add(tmp2.randomDirection().multiplyScalar(rand(1, 5)));
  c.v.randomDirection().multiplyScalar(rand(3, 11));
}
function destroyRock(r) {
  deadRocks.add(r.id);
  rocks.splice(rocks.indexOf(r), 1);
  note('rock');
  if (r.ore !== 'plain') { const n = clamp(Math.round(r.r / 5), 2, 5); for (let i = 0; i < n; i++) spawnChunk(r.p, r.ore); }
  explode(r.p, clamp(r.r / 11, .5, 2), false);
  Sound.fx.boom(clamp(r.r / 14, .5, 1.6));
}

/* ---------- Objets à récupérer (capsules, boîte noire) ---------- */
const items = [];
function spawnItem(kind, pos, label, model) {
  const mesh = model || (kind === 'pod' ? podModel() : crateModel());
  mesh.position.copy(pos);
  scene.add(mesh);
  const it = { kind, label, mesh, p: mesh.position, v: new V3(), alive: true };
  items.push(it);
  return it;
}
function removeItem(it) { it.alive = false; scene.remove(it.mesh); disposeGroup(it.mesh); items.splice(items.indexOf(it), 1); }
function clearItems() { for (const it of [...items]) removeItem(it); }

/* ---------- Mines ---------- */
const MINE_N = 40;
const mineParts = mineModel();
const mineHull = instanced(mineParts.hull, hullMaterial([.9, .05, .02]), MINE_N, scene);
const mineNeon = instanced(mineParts.neon, neonMaterial(), MINE_N, scene);
let mines = [];
function spawnMinefield(center, n, radius) {
  const r = seeded(n * 97 + 5);
  for (let i = 0; i < n; i++) {
    const p = new V3(r() - .5, (r() - .5) * .6, r() - .5).normalize().multiplyScalar(radius * (.45 + r() * .55)).add(center);
    mines.push({ kind: 'mine', alive: true, p, hp: 18, r: 4.2, spin: r() * 6, name: 'Mine' });
  }
}
function updateMines(dt) {
  let n = 0;
  for (let i = mines.length - 1; i >= 0; i--) if (!mines[i].alive) mines.splice(i, 1);
  for (const m of mines) {
    if (n >= MINE_N) break;
    m.spin += dt * .7;
    dummy.position.copy(m.p); dummy.rotation.set(m.spin * .6, m.spin, 0); dummy.scale.setScalar(3); dummy.updateMatrix();
    mineHull.setMatrixAt(n, dummy.matrix); mineNeon.setMatrixAt(n, dummy.matrix);
    n++;
  }
  mineHull.count = mineNeon.count = n;
  mineHull.instanceMatrix.needsUpdate = mineNeon.instanceMatrix.needsUpdate = true;
}

/* ---------- Trafic civil : des cargos vont et viennent ---------- */
const TRAFFIC_N = 24;
const trafficHull = instanced(mergeGeometries([
  paint(loft([{ z: -3, w: .3, h: .3, y: 0 }, { z: -1.8, w: .9, h: .7, y: 0 }, { z: 2, w: .8, h: .6, y: 0 }, { z: 3, w: .4, h: .3, y: 0 }]), C.H2),
  paint(box(2.6, 1, 2.6, 0, 0, .2), C.HR)]), hullMaterial([.2, .4, .5]), TRAFFIC_N, scene);
const trafficNeon = instanced(mergeGeometries([paint(ball(.4, -.5, 0, -3.1), C.OR), paint(ball(.4, .5, 0, -3.1), C.OR),
  paint(box(2.7, .08, .2, 0, .5, 1.4), C.CY), paint(ball(.14, 1.4, 0, 0), C.RD), paint(ball(.14, -1.4, 0, 0), C.CY)]), neonMaterial(), TRAFFIC_N, scene);
const traffic = [];
for (const s of STATIONS) {
  if (s.faction === 'pirates') continue;
  const r = seeded(s.id.length * 131 + s.pos.x | 0);
  const planet = PLANETS.reduce((a, b) => a.pos.distanceTo(s.pos) < b.pos.distanceTo(s.pos) ? a : b);
  for (let i = 0; i < 4 && traffic.length < TRAFFIC_N; i++) {
    const a = s.pos.clone().add(new V3((r() - .5) * 300, (r() - .5) * 120, (r() - .5) * 300));
    const b = planet.pos.clone().addScaledVector(s.pos.clone().sub(planet.pos).normalize(), planet.R * 1.12)
      .add(new V3((r() - .5) * planet.R, (r() - .5) * planet.R * .5, (r() - .5) * planet.R));
    const lane = new V3((r() - .5) * 140, (r() - .5) * 70, (r() - .5) * 140);
    traffic.push({ a, b, lane, t: r() * 2, speed: (28 + r() * 30) / Math.max(200, a.distanceTo(b)), s: 1.5 + r() * 1.3 });
  }
}
function updateTraffic(dt) {
  let n = 0;
  for (const c of traffic) {
    c.t = (c.t + dt * c.speed) % 2;
    const back = c.t > 1, k = back ? 2 - c.t : c.t;
    dummy.position.lerpVectors(c.a, c.b, k).addScaledVector(c.lane, Math.sin(k * Math.PI));
    tmp.lerpVectors(c.a, c.b, clamp(k + (back ? -.01 : .01), 0, 1)).addScaledVector(c.lane, Math.sin(clamp(k + (back ? -.01 : .01), 0, 1) * Math.PI));
    dummy.lookAt(tmp);                                     // le nez du modèle est vers -Z
    dummy.rotateY(Math.PI);
    dummy.scale.setScalar(c.s * smooth(k, 0, .03) * (1 - smooth(k, .97, 1)));
    dummy.updateMatrix();
    trafficHull.setMatrixAt(n, dummy.matrix); trafficNeon.setMatrixAt(n, dummy.matrix);
    n++;
  }
  trafficHull.count = trafficNeon.count = n;
  trafficHull.instanceMatrix.needsUpdate = trafficNeon.instanceMatrix.needsUpdate = true;
}

/* ---------- Animation du décor ---------- */
function updateWorld(dt, time, center) {
  sunMat.uniforms.uT.value = time;
  updateHero(planetObjs, camera.position);
  for (const p of planetObjs) { p.mat.uniforms.uTime.value = time; p.mat.uniforms.uRot.value = (time * (p.def.type === 'gas' ? .0016 : .0007)) % 1; }
  for (const s of stationObjs) { if (s.model.spinAxis === 'x') s.model.spin.rotation.x = time * .25; else s.model.spin.rotation.y = time * .07; }
  updateRocks(dt, center);
  updateTraffic(dt);
  updateMines(dt);
  let n = 0;
  for (const c of chunks) {
    if (!c.alive) continue;
    c.p.addScaledVector(c.v, dt); c.v.multiplyScalar(Math.exp(-.5 * dt)); c.spin += dt * 3;
    if ((c.life -= dt) <= 0) { c.alive = false; continue; }
    dummy.position.copy(c.p); dummy.rotation.set(c.spin, c.spin * .7, 0); dummy.scale.setScalar(.85); dummy.updateMatrix();
    chunkMesh.setMatrixAt(n, dummy.matrix); chunkMesh.setColorAt(n, CHUNK_COLORS[c.good]);
    n++;
  }
  chunkMesh.count = n;
  commit(chunkMesh);
  for (const it of items) { it.p.addScaledVector(it.v, dt); it.mesh.rotation.x += dt * .4; it.mesh.rotation.y += dt * .7; }
  derelict.rotation.y = .8 + time * .02;
}
