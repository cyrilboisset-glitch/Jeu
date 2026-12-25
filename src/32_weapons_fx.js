/* ============================================================ Réacteurs */
const pointScale = { value: 500 };
const exhaust = makeParticles(MAX.exhaust, .012);
const sparks = makeParticles(MAX.sparks, .032);
/* jet d'un réacteur : gaz lumineux parcouru en volume le long du regard ; cœur blanc pincé en losanges de choc, gaine colorée, bord turbulent */
const PLUME_R = 1.9;
const plumeGeo = new THREE.CylinderGeometry(PLUME_R, PLUME_R, 1, 18, 1).rotateX(Math.PI / 2).translate(0, 0, .5);
const plumeSteps = { value: 12 };
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
  uniforms: { uT: { value: 0 }, uBoost: { value: 0 }, uTint: { value: new THREE.Color(.1, .7, 1) }, uSt: plumeSteps },
  vertexShader: /* glsl */`varying vec3 vP; varying vec3 vO; varying float vA; void main(){ vP = position; vO = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vA = length(modelMatrix[2].xyz)/length(modelMatrix[0].xyz); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT, uBoost; uniform int uSt; uniform vec3 uTint; varying vec3 vP, vO; varying float vA; ${NOISE}
    void main(){
      vec3 d = vP - vO; float a = dot(d.xy,d.xy), b = dot(vO.xy,d.xy), c = dot(vO.xy,vO.xy) - ${(PLUME_R * PLUME_R).toFixed(3)}, q = b*b - a*c;      // t = 1 : sortie du cylindre
      float t0 = a > 1e-7 && q > 0. ? (-b - sqrt(q))/a : 0.; vec2 zz = (vec2(0.,1.) - vO.z)/(abs(d.z) < 1e-5 ? 1e-5 : d.z); t0 = clamp(max(t0, min(zz.x, zz.y)), 0., 1.);
      float n = float(uSt), dt = (1. - t0)/n, ds = length(vec3(d.xy, d.z*vA))*dt, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5);
      vec3 cool = mix(uTint*vec3(.75,.62,1.), vec3(1.,.22,.42), uBoost*.7), hot = mix(vec3(.60,.86,1.), vec3(1.,.82,.60), uBoost), acc = vec3(0.); float cells = 3.2 + uBoost*3.2;
      for (int i=0;i<20;i++) { if (i >= uSt) break; vec3 p = vO + d*(t0 + (float(i) + j)*dt); float u = clamp(p.z, 0., 1.), r = length(p.xy), fall = 1. - u;
        float w = noise(vec3(p.xy*1.7, u*vA*.8 - uT*11.)), f = fract(u*cells), pin = abs(f - .5)*2.;                                    // pin : 1 au nœud, 0 au ventre
        float neck = mix(.20, .56, 1. - pin)*(1. - u*.55), core = exp(-r*r/(neck*neck))*pow(fall, 1.3), node = exp(-pow((1. - pin)*3.2, 2.))*exp(-r*r*26.)*pow(fall, 1.5)*step(.06, u);
        float R = (.86 + .34*sqrt(u))*(1. - .55*u*u), sh = exp(-pow(max(r - R*.45, 0.)/(R*.34), 2.))*pow(fall, 2.2)*(.35 + 1.1*w*w), start = smoothstep(0., .03, u);
        acc += start*(hot*(core*(1.15 - .5*uBoost) + node*(5.5 + 2.*uBoost)) + cool*sh*(.52 + .30*uBoost)); }
      acc *= min(ds, .8); gl_FragColor = vec4(acc/(1. + .10*max(acc.r, max(acc.g, acc.b))), 1.);
    }`
});
/* fond de tuyère : chambre incandescente */
const throatMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: flameMat.uniforms.uT, uBoost: flameMat.uniforms.uBoost, uTint: flameMat.uniforms.uTint },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT, uBoost; uniform vec3 uTint; varying vec2 vUv;
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p), a = atan(p.y, p.x);
      float vanes = .72 + .28*smoothstep(-.2,.6, cos(a*18.))*smoothstep(.2,.5,r);
      vec3 c = mix(vec3(1.5,1.9,2.2), uTint*1.7, smoothstep(.05,.55,r)); c = mix(c, uTint*uTint*.35, smoothstep(.55,1.,r));
      c = mix(c, c.brg*vec3(1.5,.8,.7) + vec3(.7,.2,0.)*(1.-r), uBoost*.7);
      gl_FragColor = vec4(c*vanes*(.8 + .2*uBoost), 1.);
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
  const hull = assembleShip(shipDef.build(), paintDef, playerHurt), extra = assembleShip(shipAttachments(shipDef, up), paintDef, playerHurt);
  const moving = buildRig(shipDef, paintDef, hull.userData.mats);
  const engines = new THREE.Group();
  shipDef.engines.forEach((e, i) => {
    const r = shipDef.engineR[i];
    const f = new THREE.Mesh(plumeGeo.clone(), flameMat);
    f.position.copy(e).z -= .1;
    f.renderOrder = 3;
    const glow = new THREE.Mesh(quadGeo, glowMaterial('#1aa8ff', .5));
    glow.position.copy(e).z += .06;
    glow.scale.setScalar(r * 4.2);
    engines.add(f, glow);
    flames.push({ mesh: f, glow, r });
  });
  shipParts = [hull, extra, engines, ...moving];
  shipBody.add(...shipParts);
  castAll(shipBody);
  shipBody.scale.setScalar(shipDef.scale);
  flameMat.uniforms.uTint.value.setRGB(...(paintDef.trail || [.1, .7, 1]));
}
let exhaustAcc = 0;
function emitExhaust(dt, boost, velocity) {
  if (!shipRoot.visible) return;
  exhaustAcc = Math.min(exhaustAcc + dt * exhaust.limit * (.12 + boost * 1.1), 40);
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
      rand(.18, .5), rand(.018, .04) * (1 + boost * .5), hot ? 1 : .12, hot ? .42 : .45, hot ? .22 : 1);
  }
}
function updateFlames(time, thrust, boost) {
  flameMat.uniforms.uT.value = time;
  flameMat.uniforms.uBoost.value = boost;
  const flicker = .92 + .08 * Math.sin(time * 47) * Math.sin(time * 31);
  for (const f of flames) {
    const k = f.r / .21;
    f.mesh.scale.set(f.r * (1 + boost * .3), f.r * (1 + boost * .3), (.45 + thrust * 1.9 + boost * 3.4) * k * flicker);
    f.glow.material.uniforms.uI.value = (.07 + thrust * .16 + boost * .42) * flicker;
    const t = flameMat.uniforms.uTint.value;
    f.glow.material.uniforms.uColor.value.setRGB(lerp(t.r, 1, boost * .8), lerp(t.g, .35, boost * .8), lerp(t.b, .25, boost * .8));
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
      if (aHead > .5) { mv = viewMatrix*vec4(w,1.); float hs = min(sx*1.7, -mv.z*.05); mv.xy += position.xy*hs; }
      else { vec3 side = normalize(cross(axis, cameraPosition - w)); mv = viewMatrix*vec4(w + side*position.x*sx, 1.); }
      gl_Position = projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    varying vec2 vUv; varying vec3 vC; varying float vHead;
    void main(){
      if (vHead > .5) {
        float r = length(vUv*2.-1.), f = max(1.-r,0.);
        gl_FragColor = vec4(vC*f*f*f*1.7 + (vC*.35 + .65)*exp(-r*r*26.)*2.2, 1.);
        return;
      }
      float x = abs(vUv.x-.5)*2., y = vUv.y;                 // y = 1 à la pointe
      float head = smoothstep(1.,.92,y);
      float w = mix(.35, 1., y);                             // la traînée s'affine derrière la pointe
      float glow = exp(-x*x*9./(w*w)) * pow(max(y, 0.), 2.4) * head * (1.-x*x);
      float core = exp(-x*x*150./(w*w)) * smoothstep(.15,.9,y) * head;
      gl_FragColor = vec4(vC*glow*1.9 + (vC*.45 + .55)*core*4.2, 1.);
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
    dummy.scale.set(.46 * L.w, .46 * L.w, 11 * grow * L.len);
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
const boltMat = new THREE.ShaderMaterial({                // plasma : tête incandescente et queue de comète
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    attribute float aHead; varying vec2 vUv; varying vec3 vC; varying float vHead;
    void main(){
      vUv = uv; vC = instanceColor; vHead = aHead;
      mat4 M = modelMatrix*instanceMatrix; float s = length(M[0].xyz); vec3 axis = M[2].xyz/max(length(M[2].xyz),1e-4), c = M[3].xyz;
      float d = max(-(viewMatrix*vec4(c,1.)).z, .1); s = clamp(s, d*.009, d*.10);           // visible de loin, jamais envahissant de près
      vec4 mv;
      if (aHead > .5) { mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*s*1.5; }
      else { vec3 w = c + axis*(position.z + .5)*s*3.4; vec3 side = normalize(cross(axis, cameraPosition - w)); mv = viewMatrix*vec4(w + side*position.x*s*.85, 1.); }
      gl_Position = projectionMatrix*mv; }`,
  fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vC; varying float vHead;
    void main(){
      if (vHead > .5) { float r = length(vUv*2.-1.), f = max(1.-r,0.); gl_FragColor = vec4(vC*(f*f*1.9 + exp(-r*r*16.)*1.6) + vec3(exp(-r*r*60.)*2.4), 1.); return; }
      float x = abs(vUv.x-.5)*2., y = vUv.y, w = mix(.12, 1., y*y);
      gl_FragColor = vec4(vC*exp(-x*x*8./(w*w))*y*y*1.6*(1.-x*x)*smoothstep(1.,.9,y), 1.); }`
});
const boltMesh = instanced(laserGeo.clone(), boltMat, BOLT_N);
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
    dummy.position.copy(b.p); dummy.quaternion.setFromUnitVectors(FWD, tmp4.copy(b.v).normalize());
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
        float a = atan(vP.y, vP.x + 1e-5), arcs = pow(1. - abs(noise(vec3(cos(a)*2.4, sin(a)*2.4, vP.z*22. - uT*14.))*2.-1.), 9.);
        vec3 col = uColor * (.10 + f*f*1.0 + n*n*.9 + arcs*1.3) + (uColor*.3 + .7)*(pow(f,9.)*3.4 + arcs*arcs*.8);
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
      vec2 dir = normalize(vP.xy); float an = atan(dir.y, dir.x), z = vP.z*.011;
      float tw = an + z*.55;                                                       // filaments de lumière étirés, légèrement vrillés
      vec3 a = vec3(cos(tw)*24., sin(tw)*24., z*1.1 - uT*3.4), b = vec3(cos(tw+1.)*61., sin(tw+1.)*61., z*1.7 - uT*6.), c = vec3(cos(an)*3., sin(an)*3., z*2. - uT*1.6);
      float s1 = pow(noise(a), 9.)*9., s2 = pow(noise(b), 11.)*16., veil = pow(fbmN(c, 4), 3.)*1.6;
      float fade = smoothstep(-318.,-120.,vP.z) * smoothstep(20.,-46.,vP.z), far = smoothstep(-90.,-300.,vP.z);
      vec3 col = mix(uA, vec3(.8,.92,1.), .55)*s2 + uA*s1 + mix(uA, uB, noise(c*.7 + 9.))*veil*(.25 + .9*far);
      gl_FragColor = vec4(col * fade * uI, 1.);
    }`
});
const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 340, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, -150), tunnelMat);
tunnel.visible = false; tunnel.frustumCulled = false; tunnel.renderOrder = 5;
actors.add(tunnel);
