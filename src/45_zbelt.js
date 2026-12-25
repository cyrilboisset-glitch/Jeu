/* ============================================================ La Ceinture : bande visible de loin, rochers géants, bancs de poussière */
const BELT_N = { low: 9000, medium: 16000, ultra: 26000 }, DUST_N = { low: 7, medium: 14, ultra: 24 };
const belt = { in: 0, giants: [], last: new V3(1e9, 0, 0) };
const beltSun = { value: new V3() };

/* ---------- La bande : un point par rocher, éclairé et découpé comme un caillou ---------- */
const beltPoints = (() => {
  const N = BELT_N.ultra, r = seeded(4711), P = new Float32Array(N * 3), S = new Float32Array(N * 3), g = new THREE.BufferGeometry();
  const clump = Array.from({ length: 26 }, () => [r() * TAU, .02 + r() * .07, .5 + r()]);
  for (let i = 0; i < N; i++) {
    let a = r() * TAU; if (r() < .45) { const c = clump[Math.floor(r() * clump.length)]; a = c[0] + (r() + r() + r() - 1.5) * c[1] * 2; }
    const d = BELT.r + (r() + r() + r() - 1.5) * BELT.width * .95, y = (r() + r() + r() - 1.5) * BELT.height * 1.5;
    P.set([Math.cos(a) * d, y, Math.sin(a) * d], i * 3); S.set([4 + Math.pow(r(), 4.5) * 62, r() * 50, r()], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uScale: pointScale, uSunP: beltSun, uHaze: beltHaze },
    vertexShader: /* glsl */`
      attribute vec3 aS; uniform float uScale; uniform vec3 uSunP; varying vec3 vSun; varying vec3 vK; varying float vD, vSeed, vPhase;
      void main(){
        vec4 mv = viewMatrix*vec4(position, 1.); float z = -mv.z, vD0 = length(mv.xyz), px = 2.*aS.x*uScale/max(z, 1.)*smoothstep(${(1150 * .8).toFixed(1)}, ${(1150 * 1.05).toFixed(1)}, vD0); vD = vD0;
        vSun = normalize((viewMatrix*vec4(uSunP - position, 0.)).xyz); vPhase = max(dot(normalize(mv.xyz), vSun), 0.); vSeed = aS.y;
        vK = mix(vec3(.085,.064,.052), vec3(.135,.076,.048), aS.z)*min(1., px*px/2.6);
        gl_PointSize = clamp(px, 1.6, 90.); gl_Position = z > 1. && vD > ${(1150 * .8).toFixed(1)} ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vSun; varying vec3 vK; varying float vD, vSeed, vPhase; uniform vec4 uHaze; ${NOISE}
      void main(){
        vec2 p = vec2(gl_PointCoord.x*2. - 1., 1. - gl_PointCoord.y*2.); float r = length(p);
        float edge = .62 + .38*noise(vec3(p/max(r,.05)*1.25 + vSeed, vSeed)); if (r > edge) discard;
        vec3 n = vec3(p/edge, 0.); n.z = sqrt(max(1. - dot(n.xy,n.xy), 0.)); float b = noise(n*2.6 + vSeed), b2 = noise(n*6.5 + vSeed);
        n = normalize(n + (vec3(noise(n*3.4 + vSeed + 9.), noise(n*3.4 + vSeed + 17.), .5) - .5)*1.5);
        float l = max(dot(n, vSun), 0.); vec3 c = vK*(l*3.3*vec3(1.,.90,.78) + vec3(.050,.055,.075))*(.30 + .75*b + .55*b2);
        c = mix(c, uHaze.rgb*(.22 + .8*pow(vPhase, 9.)), (1. - exp(-vD*.00016))*uHaze.a*.8);
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); return pts;
})();

/* ---------- Géants : on les contourne, on s'y cache, on ne les détruit pas ---------- */
const GIANT_VIEW = 6200, GIANT_CELL = 900, GIANT_N = 40;
const giantMat = rockMaterial({ color: 0x5a4c44, dust: 0x9a8068, freq: 1.5, big: true });
const giantMesh = [instanced(rockGeometry(26, 21, { craters: 26, shape: .7 }), giantMat, 6, scene), instanced(rockGeometry(9, 21, { craters: 26, shape: .7 }), giantMat, GIANT_N, scene)];
for (const m of giantMesh) m.count = 0;
function buildGiants(c) {
  belt.last.copy(c); belt.giants.length = 0; lastRockBuild.set(1e9, 0, 0);
  if (Math.abs(Math.hypot(c.x, c.z) - BELT.r) > BELT.width / 2 + GIANT_VIEW || Math.abs(c.y) > GIANT_VIEW) return;
  const f = v => Math.floor(v / GIANT_CELL), n = Math.ceil(GIANT_VIEW / GIANT_CELL), keep = Object.values(SITES).map(s => s.pos).concat(stationObjs.map(s => s.pos));
  for (let i = f(c.x) - n; i <= f(c.x) + n; i++) for (let j = f(c.z) - n; j <= f(c.z) + n; j++) {
    const r = seeded(cellHash(i, 77, j)); if (r() > .62) continue;
    const p = new V3((i + r()) * GIANT_CELL, (r() - .5) * BELT.height * 1.7, (j + r()) * GIANT_CELL), R = 48 + Math.pow(r(), 1.7) * 105;
    if (Math.abs(Math.hypot(p.x, p.z) - BELT.r) > BELT.width * .62 || p.distanceTo(c) > GIANT_VIEW || keep.some(k => k && k.distanceTo(p) < R + 620)) continue;
    belt.giants.push({ id: 'G' + i + ',' + j, giant: true, p, r: R, ore: 'plain', hp: 1e9, rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), w: new V3(), spin: (r() - .5) * .012 });
  }
  belt.giants.sort((a, b) => a.p.distanceToSquared(c) - b.p.distanceToSquared(c)); belt.giants.length = Math.min(belt.giants.length, GIANT_N);
}

/* ---------- Bancs de poussière éclairés par le soleil ---------- */
const beltDust = (() => {
  const g = new THREE.InstancedBufferGeometry(), N = DUST_N.ultra;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uSunP: beltSun, uHaze: beltHaze, uT: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aP; uniform vec3 uSunP; varying vec2 vQ; varying float vF, vPh, vSd;
      void main(){ vec3 tv = cameraPosition - aP.xyz; float d = length(tv); tv /= d; vec3 rt = normalize(cross(vec3(0.,1.,0.), tv)), up = cross(tv, rt);
        float a = fract(aP.x*.0173)*6.28, c = cos(a), s = sin(a); vec2 q = position.xy; vQ = q; vSd = fract(aP.z*.0131)*40.; vec2 k = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
        vec3 w = aP.xyz + (rt*k.x*1.5 + up*k.y*.8)*aP.w; vF = smoothstep(aP.w*.25, aP.w*1.1, d)*(1. - smoothstep(2600., 3600., d));
        vPh = max(dot(-tv, normalize(uSunP - aP.xyz)), 0.); gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`,
    fragmentShader: /* glsl */`
      uniform vec4 uHaze; uniform float uT; varying vec2 vQ; varying float vF, vPh, vSd; ${NOISE}
      void main(){ float r = length(vQ); if (r > 1.) discard; vec3 q = vec3(vQ*1.7 + vSd, vSd + uT*.01);
        float n = noise(q)*.5 + noise(q*2.3)*.28 + noise(q*5.1)*.15 + noise(q*11.)*.07, a = smoothstep(1., .15, r)*smoothstep(.36,.74,n)*vF*uHaze.a*.30;
        vec3 c = uHaze.rgb*(.42 + 4.2*pow(vPh, 9.) + .9*vPh*vPh); gl_FragColor = vec4(c*a, a*.8); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  return mesh;
})();
const dustSpots = Array.from({ length: DUST_N.ultra }, () => ({ p: new V3(1e9, 0, 0), s: 0 }));
function updateBeltDust(c, dt) {
  const n = belt.in > .02 ? DUST_N[settings.quality] : 0, g = beltDust.geometry, A = g.attributes.aP; g.instanceCount = n; beltDust.visible = n > 0; if (!n) return;
  beltDust.material.uniforms.uT.value += dt;
  for (let i = 0; i < n; i++) {
    const d = dustSpots[i];
    if (d.p.distanceToSquared(c) > 3500 * 3500) {                       // réapparaît au loin, déjà effacé par la distance
      const a = Math.random() * TAU, q = d.p.x > 1e8 ? 300 + Math.random() * 3000 : 3300, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q, k = (BELT.r + (Math.random() - .5) * BELT.width * 1.1) / Math.hypot(x, z);
      const near = Math.abs(1 - k) * Math.hypot(x, z) < 2200; d.p.set(near ? x * k : x, (Math.random() - .5) * BELT.height * 1.5, near ? z * k : z); d.s = 330 + Math.random() * 520;
      if (d.p.distanceToSquared(c) > 3500 * 3500) { d.p.set(1e9, 0, 0); }
    }
    A.setXYZW(i, d.p.x, d.p.y, d.p.z, d.s);
  }
  A.needsUpdate = true;
}
function updateBelt(dt, c) {
  beltPoints.visible = !systemAt(c);
  beltPoints.geometry.setDrawRange(0, BELT_N[settings.quality]);
  const off = Math.max(Math.abs(Math.hypot(c.x, c.z) - BELT.r) - BELT.width * .5, Math.abs(c.y) - BELT.height, 0);
  belt.in = beltPoints.visible ? 1 - smooth(off, 100, 1900) : 0; beltHaze.value.w = belt.in; beltSun.value.copy(sunOf(c).pos);
  updateBeltDust(c, dt);
  if (c.distanceToSquared(belt.last) > 200 * 200) buildGiants(c);
  giantMesh[0].count = giantMesh[1].count = 0;
  for (const r of belt.giants) {
    r.rot.y += r.spin * dt; const d = r.p.distanceTo(c), m = giantMesh[d < r.r * 11 && giantMesh[0].count < 6 ? 0 : 1];
    dummy.position.copy(r.p); dummy.rotation.copy(r.rot); dummy.scale.setScalar(r.r * (1 - smooth(d, GIANT_VIEW * .86, GIANT_VIEW))); dummy.updateMatrix(); m.setMatrixAt(m.count++, dummy.matrix);
    if (d < 1600) for (const e of enemies) { const q = e.p.distanceTo(r.p), k = r.r * 1.12 + e.r; if (q < k && q > 1) e.p.addScaledVector(tmp.subVectors(e.p, r.p), (k - q) / q); }
  }
  for (const m of giantMesh) m.instanceMatrix.needsUpdate = true;
}
