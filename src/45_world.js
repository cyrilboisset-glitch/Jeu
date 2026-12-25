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
/* chaque minerai existe en deux finesses : détaillé près du vaisseau, léger au loin */
const ROCK_N = MAX.rocks;
function crystalRock(detail, seed, shards) {               // cristaux hexagonaux plantés dans la roche, par bouquets
  const g = rockGeometry(detail, seed, { craters: 5 }), r = seeded(seed + 5), list = [];
  const tag = (geo, v) => geo.setAttribute('aCry', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(v), 1));
  list.push(tag(g, 0));
  for (let k = 0; k < Math.ceil(shards / 5); k++) {
    const c = new V3(r() - .5, r() - .5, r() - .5).normalize();
    for (let i = 0; i < 5; i++) {
      const d = c.clone().add(new V3(r() - .5, r() - .5, r() - .5).multiplyScalar(.55)).normalize(), l = .28 + r() * .5, w = .05 + r() * .055;
      const s = mergeRaw([new THREE.CylinderGeometry(w, w * .8, l, 6).toNonIndexed(), new THREE.CylinderGeometry(.002, w, w * 1.7, 6).translate(0, l / 2 + w * .85, 0).toNonIndexed()]);
      s.deleteAttribute('uv'); s.computeVertexNormals();
      s.applyQuaternion(new Quat().setFromUnitVectors(new V3(0, 1, 0), d)).translate(d.x * (.85 + l * .3), d.y * (.85 + l * .3), d.z * (.85 + l * .3));
      list.push(tag(s, 1));
    }
  }
  return mergeGeometries(list);
}
const rockMats = { plain: rockMaterial({}), ferrite: rockMaterial({ color: 0x5e463c, dust: 0x9a6248, vein: [2.6, .85, .10] }), cristal: rockMaterial({ color: 0x4a5058, dust: 0x7d8890, vein: [.22, 1.7, 2.3], crystal: true }) };
const rockMeshes = {
  plain:   [instanced(rockGeometry(13, 1), rockMats.plain, 40, scene), instanced(rockGeometry(4, 1, { craters: 5 }), rockMats.plain, ROCK_N, scene)],
  ferrite: [instanced(rockGeometry(13, 2), rockMats.ferrite, 24, scene), instanced(rockGeometry(4, 2, { craters: 5 }), rockMats.ferrite, ROCK_N, scene)],
  cristal: [instanced(crystalRock(11, 4, 30), rockMats.cristal, 16, scene), instanced(crystalRock(3, 4, 20), rockMats.cristal, 120, scene)]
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
      const r = seeded(cellHash(cx, cy, cz)), count = Math.floor(r() * 4.6);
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
  for (const g of belt.giants) if (g.p.distanceTo(center) < ROCK_VIEW + g.r) list.push(g);
  for (const g of belt.giants) for (let i = list.length - 1; i >= 0; i--) if (list[i] !== g && list[i].p.distanceTo(g.p) < g.r + list[i].r * .6) list.splice(i, 1);
  rocks = list;
}
function updateRocks(dt, center) {
  if (center.distanceToSquared(lastRockBuild) > 90 * 90) buildRocks(center);
  for (const k in rockMeshes) for (const m of rockMeshes[k]) m.count = 0;
  for (const r of rocks) {
    if (r.giant) continue;
    r.rot.x += r.w.x * dt; r.rot.y += r.w.y * dt; r.rot.z += r.w.z * dt;
    const dist = r.p.distanceTo(center), pair = rockMeshes[r.ore];
    const mesh = dist < r.r * 26 && pair[0].count < pair[0].instanceMatrix.count ? pair[0] : pair[1], i = mesh.count;
    if (i >= mesh.instanceMatrix.count) continue;
    mesh.count++;
    const appear = 1 - smooth(dist, ROCK_VIEW * .82, ROCK_VIEW);
    dummy.position.copy(r.p); dummy.rotation.copy(r.rot); dummy.scale.setScalar(r.r * appear); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  for (const k in rockMeshes) for (const m of rockMeshes[k]) if (m.count) m.instanceMatrix.needsUpdate = true;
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
  updateBelt(dt, center); updateRocks(dt, center);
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
