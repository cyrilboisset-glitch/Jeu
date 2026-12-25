/* ============================================================ Réacteurs */
const pointScale = { value: 500 };
const exhaust = makeParticles(MAX.exhaust);
const sparks = makeParticles(MAX.sparks);
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uBoost: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; varying vec3 vN, vV;
    void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: /* glsl */`
    uniform float uT, uBoost; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
    void main(){
      float along = vUv.y;              // 0 à la tuyère, 1 à la pointe
      float n = noise(vec3(vUv.x*14., along*5. - uT*16., uT*3.));
      float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
      float a = pow(max(1.-along, 0.), 1.7) * (.55 + .8*n) * core;
      vec3 hot = mix(vec3(.55,.95,1.), vec3(1.,.85,.6), uBoost);
      vec3 cool = mix(vec3(.05,.3,1.), vec3(1.,.12,.45), uBoost);
      gl_FragColor = vec4(mix(hot, cool, smoothstep(0.,.55,along)) * a * 1.9, 1.);
    }`
});

/* le vaisseau du joueur : reconstruit à chaque achat */
const shipRoot = new THREE.Group();          // position et orientation réelles
const shipBody = new THREE.Group();          // inclinaisons visuelles
shipRoot.add(shipBody);
actors.add(shipRoot);
let shipDef = SHIP_MODELS.pie, flames = [], shipParts = [];
function disposeGroup(g) {
  g.traverse(o => { if (o.geometry && o.geometry !== quadGeo) o.geometry.dispose(); if (o.material) o.material.dispose?.(); });
}
function buildPlayerShip(id, up, paintId = 'origine') {
  for (const p of shipParts) { shipBody.remove(p); if (p !== flames) disposeGroup(p); }
  shipParts = []; flames = [];
  shipDef = SHIP_MODELS[id];
  const paintDef = PAINTS.find(x => x.id === paintId) || PAINTS[0];
  const hull = assembleShip(shipDef.build(), paintDef), extra = assembleShip(shipAttachments(shipDef, up), paintDef);
  const moving = buildRig(shipDef, paintDef, hull.userData.mats);
  const engines = new THREE.Group();
  shipDef.engines.forEach((e, i) => {
    const r = shipDef.engineR[i];
    const g = new THREE.CylinderGeometry(.02, r * .92, 1, 20, 8, true).translate(0, .5, 0).rotateX(Math.PI / 2);
    const f = new THREE.Mesh(g, flameMat.clone());
    f.material.uniforms = flameMat.uniforms;
    f.position.copy(e);
    const glow = new THREE.Mesh(quadGeo, glowMaterial('#1aa8ff', .5));
    glow.position.copy(e).z += .03;
    glow.scale.setScalar(r * 2.7);
    engines.add(f, glow);
    flames.push({ mesh: f, glow, r });
  });
  shipParts = [hull, extra, engines, ...moving];
  shipBody.add(...shipParts);
  shipBody.scale.setScalar(shipDef.scale);
}
let exhaustAcc = 0;
function emitExhaust(dt, boost, velocity) {
  if (!shipRoot.visible) return;
  exhaustAcc = Math.min(exhaustAcc + dt * exhaust.limit * 1.7 * (1 + boost), 40);
  shipRoot.updateMatrixWorld(true);
  tmp3.set(0, 0, 1).applyQuaternion(shipRoot.quaternion);      // vers l'arrière
  while (exhaustAcc >= 1) {
    exhaustAcc--;
    const e = Math.floor(rand(0, shipDef.engines.length)), r = shipDef.engineR[e] * .5;
    tmp.copy(shipDef.engines[e]); tmp.x += rand(-r, r); tmp.y += rand(-r, r); tmp.z += rand(0, .35);
    shipBody.localToWorld(tmp);
    const hot = boost > .3, sp = rand(6, 11) * (1 + boost);
    exhaust.spawn(tmp.x, tmp.y, tmp.z,
      velocity.x * .9 + tmp3.x * sp + rand(-.35, .35), velocity.y * .9 + tmp3.y * sp + rand(-.35, .35), velocity.z * .9 + tmp3.z * sp + rand(-.35, .35),
      rand(.14, .38), rand(.05, .11) * (1 + boost * .5), hot ? .7 : .04, hot ? .22 : .3, hot ? .3 : .75);
  }
}
function updateFlames(time, thrust, boost) {
  flameMat.uniforms.uT.value = time;
  flameMat.uniforms.uBoost.value = boost;
  const flicker = .92 + .08 * Math.sin(time * 47) * Math.sin(time * 31);
  for (const f of flames) {
    const k = f.r / .21;
    f.mesh.scale.set(1 + boost * .25, 1 + boost * .25, (.25 + thrust * 1.3 + boost * 2.4) * k * flicker);
    f.glow.material.uniforms.uI.value = (.22 + thrust * .35 + boost * .6) * flicker;
    f.glow.material.uniforms.uColor.value.setRGB(.03 + boost * .9, .4 - boost * .25, 1 - boost * .6);
  }
}

/* ============================================================ Lasers du joueur */
const LASER_N = 200;
const laserGeo = mergeGeometries([          // ruban (traînée) + pastille (tête, visible de dos)
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.PlaneGeometry(1, 1).translate(0, 0, -.45)
].map((g, i) => g.setAttribute('aHead', new THREE.Float32BufferAttribute([i, i, i, i], 1))));
const laserMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    attribute float aHead; varying vec2 vUv; varying vec3 vC; varying float vHead;
    void main(){
      vUv = uv; vC = instanceColor; vHead = aHead;
      mat4 M = modelMatrix*instanceMatrix;
      float sx = length(M[0].xyz), sz = length(M[2].xyz);
      vec3 axis = M[2].xyz / max(sz, 1e-4);
      vec3 w = M[3].xyz + axis*position.z*sz;
      vec4 mv;
      if (aHead > .5) { mv = viewMatrix*vec4(w,1.); mv.xy += position.xy*sx*1.5; }
      else { vec3 side = normalize(cross(axis, cameraPosition - w)); mv = viewMatrix*vec4(w + side*position.x*sx, 1.); }
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    varying vec2 vUv; varying vec3 vC; varying float vHead;
    void main(){
      if (vHead > .5) {
        float r = length(vUv*2.-1.), f = max(1.-r,0.);
        gl_FragColor = vec4(vC*f*f*2.2 + vec3(exp(-r*r*14.))*1.2, 1.);
        return;
      }
      float x = abs(vUv.x-.5)*2., y = vUv.y;                 // y = 1 à la pointe
      float head = smoothstep(1.,.92,y);
      float glow = exp(-x*x*7.) * pow(max(y, 0.), 1.8) * head;
      float core = exp(-x*x*60.) * smoothstep(.3,.8,y) * head;
      gl_FragColor = vec4(vC*glow*3.0 + vec3(core*2.0), 1.);
    }`
});
const laserMesh = instanced(laserGeo, laserMat, LASER_N);
const LASER_COLORS = [new THREE.Color(.08, .85, 1), new THREE.Color(1, .08, .66), new THREE.Color(1, .45, .04), new THREE.Color(.2, 1, .45)];
const lasers = Array.from({ length: LASER_N }, () => ({ alive: false, p: new V3(), v: new V3(), q: new Quat(), prev: new V3() }));
/* direction : vecteur unitaire ; extra : vitesse héritée du vaisseau */
function spawnLaser(origin, direction, extra, color, dmg, o = {}) {
  const L = freeSlot(lasers);
  if (!L) return;
  L.alive = true; L.life = o.life || .95; L.color = color; L.dmg = dmg; L.age = 0; L.w = o.w || 1; L.len = o.len || 1; L.pierce = !!o.pierce; L.hit = o.pierce ? new Set() : null; L.seek = o.seek || null;
  L.p.copy(origin); L.prev.copy(origin);
  L.v.copy(direction).multiplyScalar(o.speed || 560).add(extra);
  L.q.setFromUnitVectors(FWD, tmp4.copy(L.v).normalize());
}
function drawLasers() {
  let n = 0;
  for (const L of lasers) {
    if (!L.alive) continue;
    dummy.position.copy(L.p); dummy.quaternion.copy(L.q);
    const grow = Math.min(1, .25 + L.age * 14);
    dummy.scale.set(.5 * L.w, .5 * L.w, 9 * grow * L.len);
    dummy.updateMatrix();
    laserMesh.setMatrixAt(n, dummy.matrix);
    laserMesh.setColorAt(n, LASER_COLORS[L.color]);
    n++;
  }
  laserMesh.count = n;
  commit(laserMesh);
}

/* ============================================================ Projectiles ennemis */
const BOLT_N = 420;
const boltMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`varying vec2 vUv; varying vec3 vC;
    void main(){ vUv = uv; vC = instanceColor; mat4 M = modelMatrix*instanceMatrix;
      vec4 mv = viewMatrix*vec4(M[3].xyz,1.);
      float s = length(M[0].xyz), d = max(-mv.z, .1);
      s = clamp(s, d*.009, d*.11);                 // visible de loin, jamais envahissant de près
      mv.xy += position.xy*s; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vC;
    void main(){ float r = length(vUv*2.-1.); if (r > 1.) discard;
      float q = (r-.45)*6.; float rim = exp(-q*q), halo = pow(1.-r,2.), core = exp(-r*r*20.);
      gl_FragColor = vec4(vC*(rim*1.6 + halo*.6) + vec3(core*1.7), 1.); }`
});
const boltMesh = instanced(quadGeo, boltMat, BOLT_N);
const BOLT_COLORS = [new THREE.Color(1, .42, .02), new THREE.Color(1, .04, .55), new THREE.Color(1, .05, .06), new THREE.Color(.1, .7, 1)];
const bolts = Array.from({ length: BOLT_N }, () => ({ alive: false, p: new V3(), v: new V3(), prev: new V3() }));
function spawnBolt(origin, velocity, color, size, dmg, life = 4) {
  const b = freeSlot(bolts);
  if (!b) return;
  b.alive = true; b.p.copy(origin); b.prev.copy(origin); b.v.copy(velocity); b.c = color; b.size = size; b.dmg = dmg; b.life = life; b.t = 0;
}
function drawBolts() {
  let n = 0;
  for (const b of bolts) {
    if (!b.alive) continue;
    dummy.position.copy(b.p); dummy.quaternion.identity();
    dummy.scale.setScalar(2.1 * b.size * (1 + .1 * Math.sin(b.t * 30)));
    dummy.updateMatrix();
    boltMesh.setMatrixAt(n, dummy.matrix);
    boltMesh.setColorAt(n, BOLT_COLORS[b.c]);
    n++;
  }
  boltMesh.count = n;
  commit(boltMesh);
}

/* ============================================================ Missiles (modèle instancié) */
const MISSILE_N = 24;
const missileParts = missileModel();
const missileHull = instanced(missileParts.hull, hullMaterial([.6, .3, .05]), MISSILE_N);
const missileNeon = instanced(missileParts.neon, neonMaterial(), MISSILE_N);
const missiles = Array.from({ length: MISSILE_N }, () => ({ alive: false, p: new V3(), v: new V3() }));
function drawMissiles() {
  let n = 0;
  for (const m of missiles) {
    if (!m.alive) continue;
    dummy.position.copy(m.p); dummy.quaternion.setFromUnitVectors(FWD, tmp4.copy(m.v).normalize()); dummy.scale.setScalar(1.5); dummy.updateMatrix();
    missileHull.setMatrixAt(n, dummy.matrix); missileNeon.setMatrixAt(n, dummy.matrix);
    n++;
  }
  missileHull.count = missileNeon.count = n;
  commit(missileHull); commit(missileNeon);
}

/* ============================================================ Rayons (boss et rayon tracteur) */
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0).rotateX(Math.PI / 2);
function beamMaterial(color, intensity) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color(color) }, uI: { value: intensity } },
    vertexShader: /* glsl */`varying vec3 vP, vN, vV;
      void main(){ vP = position; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      uniform float uT, uI; uniform vec3 uColor; varying vec3 vP, vN, vV; ${NOISE}
      void main(){
        float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float n = noise(vec3(atan(vP.y, vP.x + 1e-5)*3., vP.z*38. - uT*22., uT*4.));
        float rings = smoothstep(.55,1., sin(vP.z*150. - uT*60.));
        vec3 col = uColor * (.3 + f*1.1 + n*n*1.5 + rings*.55) + vec3(pow(f,4.)*1.4 + pow(n,6.)*1.5);
        gl_FragColor = vec4(col*uI, 1.);
      }`
  });
}
function makeBeam(color, intensity) {
  const m = new THREE.Mesh(beamGeo, beamMaterial(color, intensity));
  m.visible = false; m.frustumCulled = false;
  actors.add(m);
  return m;
}
function stretchBeam(beam, from, to, radius, t) {
  beam.visible = true;
  beam.position.copy(from);
  tmp4.subVectors(to, from);
  const len = tmp4.length();
  beam.quaternion.setFromUnitVectors(ZP, tmp4.normalize());
  beam.scale.set(radius, radius, len);
  beam.material.uniforms.uT.value = t % 100;
}
const tractorBeams = [0, 1, 2, 3].map(() => makeBeam('#2affd0', .22));

/* ============================================================ Tunnel du moteur de croisière */
const tunnelMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uI: { value: 0 }, uA: { value: new THREE.Color('#1aa8ff') }, uB: { value: new THREE.Color('#c030ff') } },
  vertexShader: /* glsl */`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT, uI; uniform vec3 uA, uB; varying vec3 vP; ${NOISE}
    void main(){
      vec2 dir = normalize(vP.xy);
      float z = vP.z*.035 - uT*9.;
      vec3 q = vec3(dir*7., z*.35);
      float s = pow(noise(q*2.0), 7.)*6.;
      float s2 = pow(noise(q*4.5+13.), 10.)*9.;
      float fade = smoothstep(-300.,-90.,vP.z) * smoothstep(20.,-60.,vP.z);
      gl_FragColor = vec4((uA*s + uB*s2) * fade * uI, 1.);
    }`
});
const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 340, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, -150), tunnelMat);
tunnel.visible = false; tunnel.frustumCulled = false; tunnel.renderOrder = 5;
actors.add(tunnel);
