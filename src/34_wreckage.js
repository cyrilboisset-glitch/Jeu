/* ============================================================ Destruction : les vaisseaux abattus vrillent, puis se brisent en morceaux incandescents */
const chunkCache = new Map();
function chunksOf(geo, n = 4) {              // découpe une coque en n morceaux (une seule fois par modèle)
  if (chunkCache.has(geo)) return chunkCache.get(geo);
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, T = P.count / 3;
  const cx = new Float32Array(T), cy = new Float32Array(T), cz = new Float32Array(T), r = seeded(T + n);
  for (let t = 0; t < T; t++) { const i = t * 3; cx[t] = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3; cy[t] = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3; cz[t] = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3; }
  const seeds = [Math.floor(r() * T)], far = new Float32Array(T).fill(1e9);
  while (seeds.length < n) {                 // graines les plus éloignées les unes des autres
    const s = seeds[seeds.length - 1]; let best = 0, bd = -1;
    for (let t = 0; t < T; t++) { far[t] = Math.min(far[t], (cx[t] - cx[s]) ** 2 + (cy[t] - cy[s]) ** 2 + (cz[t] - cz[s]) ** 2); if (far[t] > bd) { bd = far[t]; best = t; } }
    seeds.push(best);
  }
  const bins = seeds.map(() => []);
  for (let t = 0; t < T; t++) {
    let k = 0, bd = 1e9; const j = Math.sin(cx[t] * 9.1 + cy[t] * 13.7) * Math.sin(cz[t] * 11.3 + cy[t] * 7.9) * .16;          // cassure irrégulière
    seeds.forEach((s, i) => { const d = Math.sqrt((cx[t] - cx[s]) ** 2 + (cy[t] - cy[s]) ** 2 + (cz[t] - cz[s]) ** 2) + j * (i % 2 ? 1 : -1); if (d < bd) { bd = d; k = i; } });
    bins[k].push(t);
  }
  const out = bins.filter(b => b.length > 2).map(b => {
    const pos = new Float32Array(b.length * 9), nor = new Float32Array(b.length * 9), col = new Float32Array(b.length * 9), c = new V3();
    for (const t of b) { c.x += cx[t]; c.y += cy[t]; c.z += cz[t]; }
    c.divideScalar(b.length);
    b.forEach((t, q) => { for (let v = 0; v < 3; v++) { const s = t * 3 + v, d = q * 9 + v * 3;
      pos[d] = P.getX(s) - c.x; pos[d + 1] = P.getY(s) - c.y; pos[d + 2] = P.getZ(s) - c.z;
      nor[d] = N.getX(s); nor[d + 1] = N.getY(s); nor[d + 2] = N.getZ(s);
      if (K) { col[d] = K.getX(s); col[d + 1] = K.getY(s); col[d + 2] = K.getZ(s); } else col[d] = col[d + 1] = col[d + 2] = .4; } });
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 3));
    o.computeBoundingSphere();
    return { geo: o, c };
  });
  chunkCache.set(geo, out);
  return out;
}
/* tôle déchirée : l'intérieur et les bords rougeoient, puis le morceau se consume */
function wreckMaterial() {
  const u = { uHot: { value: 1 }, uEat: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .6, side: THREE.DoubleSide, envMapIntensity: .8 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { tNoise: noiseTex });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWk = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWk; uniform float uHot, uEat; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wn = noise(vWk*5.)*.6 + noise(vWk*17.)*.4, eat = wn - uEat;
        if (eat < 0.) discard;
        diffuseColor.rgb *= mix(.12, .75, smoothstep(.25, .75, noise(vWk*3. + 7.)));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hot = (gl_FrontFacing ? smoothstep(.60, .92, wn)*.5 : .07 + 1.5*pow(noise(vWk*2.6 + 3.), 3.)*(.5 + wn))*uHot + smoothstep(.10, 0., eat)*1.6*step(.001, uEat);
        totalEmissiveRadiance += mix(vec3(1.1,.10,.012), vec3(2.6,.85,.17), clamp(hot, 0., 1.))*hot;`);
  };
  m.customProgramCacheKey = () => 'nd-wreck-1';
  m.userData.u = u;
  return m;
}
const WRECK_N = 26;
const chunkPool = Array.from({ length: WRECK_N }, () => {
  const mesh = new THREE.Mesh(quadGeo, wreckMaterial());
  mesh.visible = false; actors.add(mesh);
  return { mesh, v: new V3(), w: new V3(), life: 0, max: 1, smoke: 0 };
});
let chunkHead = 0;
const chunkV = new V3(), chunkQ = new Quat();
/* disperse les morceaux d'un modèle dont on connaît la pose */
function shatter(geo, position, quaternion, scale, velocity, force = 16, n = 4, life = 4.5) {
  const list = chunksOf(geo, n);
  for (const c of list) {
    const o = chunkPool[chunkHead++ % WRECK_N], m = o.mesh;
    m.geometry = c.geo; m.visible = true; m.scale.setScalar(scale);
    m.quaternion.copy(quaternion);
    chunkV.copy(c.c).multiplyScalar(scale).applyQuaternion(quaternion);
    m.position.copy(position).add(chunkV);
    o.v.copy(chunkV).normalize().multiplyScalar(force * rand(.6, 1.4)).add(velocity).add(tmp4.randomDirection().multiplyScalar(force * .3));
    o.w.set(rand(-3, 3), rand(-3, 3), rand(-3, 3)); o.life = o.max = life * rand(.7, 1.15); o.smoke = 0; o.s = scale;
  }
}
function updateChunks(dt) {
  for (const o of chunkPool) {
    if (o.life <= 0) continue;
    o.life -= dt;
    const m = o.mesh, k = 1 - Math.max(o.life, 0) / o.max, u = m.material.userData.u;
    if (o.life <= 0) { m.visible = false; continue; }
    if (env === 'surface') { o.v.y -= 16 * dt; if (m.position.y < heightAt(m.position.x, m.position.z) + .4) { m.position.y = heightAt(m.position.x, m.position.z) + .4; o.v.multiplyScalar(.3); o.v.y = Math.abs(o.v.y) * .3; o.w.multiplyScalar(.4); } }
    else o.v.multiplyScalar(Math.exp(-.25 * dt));
    m.position.addScaledVector(o.v, dt);
    const w = o.w.length(); if (w > .01) m.quaternion.premultiply(chunkQ.setFromAxisAngle(tmp4.copy(o.w).divideScalar(w), w * dt));
    u.uHot.value = Math.exp(-k * 2.6); u.uEat.value = smooth(k, .55, 1) * .95;
    if (k < .62 && Math.random() < dt * 34 * (1 - k)) {             // panache de feu et d'étincelles
      const p = m.position, s = o.s;
      exhaust.spawn(p.x + rand(-.3, .3) * s, p.y + rand(-.3, .3) * s, p.z + rand(-.3, .3) * s, o.v.x * .4 + rand(-3, 3), o.v.y * .4 + rand(-3, 3), o.v.z * .4 + rand(-3, 3), rand(.3, .7), s * rand(.22, .5), .9 * (1 - k), .26 * (1 - k), .05, 1.4);
    }
  }
}
function clearChunks() { for (const o of chunkPool) { o.life = 0; o.mesh.visible = false; } for (const f of falls) endFall(f, true); falls.length = 0; }

/* ---------- Appareil touché à mort : il part en vrille, en feu, et finit par exploser ---------- */
const falls = [];
function startFall(e, time) {
  falls.push({ g: e.group, v: e.v.clone(), t: time, max: time, scale: e.t.scale, geo: e.group.children[0].geometry, mat: e.mat, spin: rand(5, 10) * (Math.random() < .5 ? -1 : 1), pitch: rand(-1.4, 1.4), big: e.r > 7, r: e.r, tick: 0 });
}
function endFall(f, quiet) {
  if (!quiet) {
    const big = f.big;
    explode(f.g.position, big ? 2.6 : 1.45, big || f.r > 4);
    shatter(f.geo, f.g.position, f.g.quaternion, f.scale, f.v.multiplyScalar(.5), big ? 15 : 19, big ? 6 : 4, big ? 6 : 4.4);
    Sound.fx.boom(big ? 2.2 : 1.2);
    for (let i = enemies.length - 1; i >= 0; i--) { const o = enemies[i]; if (o && !o.passive && o.p.distanceTo(f.g.position) < f.r * 2 + 16) hurtEnemy(o, big ? 70 : 32, o.p); }     // souffle : les voisins trinquent
  }
  actors.remove(f.g); f.mat.dispose();
}
function updateFalls(dt) {
  for (let i = falls.length - 1; i >= 0; i--) {
    const f = falls[i], p = f.g.position;
    f.t -= dt;
    f.g.rotateZ(f.spin * dt * (f.big ? .12 : 1)); f.g.rotateX(f.pitch * dt * (f.big ? .3 : 1));
    if (env === 'surface') f.v.y -= 20 * dt;
    p.addScaledVector(f.v, dt);
    f.mat.emissive.setRGB(.9, .22, .04).multiplyScalar(.04 + .13 * Math.abs(Math.sin(f.t * 31)));
    if (Math.random() < dt * 70) exhaust.spawn(p.x + rand(-.4, .4) * f.scale, p.y + rand(-.4, .4) * f.scale, p.z + rand(-.4, .4) * f.scale, f.v.x * .3 + rand(-5, 5), f.v.y * .3 + rand(-5, 5), f.v.z * .3 + rand(-5, 5), rand(.4, .9), f.scale * rand(.4, .8), 1, .34, .05, 1.2);
    if (Math.random() < dt * 40) sparks.spawn(p.x, p.y, p.z, rand(-24, 24), rand(-24, 24), rand(-24, 24), rand(.3, .8), .3, 1.6, .8, .3, 1.5);
    if (f.big && (f.tick -= dt) <= 0) { f.tick = rand(.16, .34); explode(tmp.set(rand(-1, 1), rand(-.4, .4), rand(-1.4, 1.4)).multiplyScalar(f.scale).applyQuaternion(f.g.quaternion).add(p), .8, false); Sound.fx.boom(.7); }
    if (f.t <= 0 || env === 'surface' && p.y < heightAt(p.x, p.z) + 1) { endFall(f); falls.splice(i, 1); }
  }
}
