/* ============================================================ Explosions : éclair, boule de feu volumique qui refroidit en fumée, onde de choc, éclats incandescents */
/* La boule de feu est lancée en rayons une seule fois, image par image, dans une planche (deux variantes) : volutes de suie refroidie, crevasses incandescentes, ombre propre.
   En jeu, une explosion ne coûte plus que quelques lectures d'image. Canaux : éclat, clarté de la fumée, température, opacité. */
const fireSteps = { value: 10 }, worleyRef = { value: null };
Object.assign(QUALITY.low, { fireN: 5, firePx: 112, fireMarch: 20 }); Object.assign(QUALITY.medium, { fireN: 6, firePx: 160, fireMarch: 28 }); Object.assign(QUALITY.ultra, { fireN: 8, firePx: 256, fireMarch: 40 });
const fireTex = { value: null }, fireGrid = { value: 7 };
let fireRT = null;
const fireBakeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tWor: worleyRef, uN: fireGrid, uVar: { value: 0 }, uSteps: { value: 30 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform highp sampler3D tWor; uniform float uN, uVar; uniform int uSteps; ${NOISE}
    float T; vec3 SD;
    vec2 den(vec3 q, bool fine){                              // densité, relief des volutes (0 crevasse, 1 sommet)
      float r = length(q); if (r > 1.) return vec2(0.);
      float g = 1. - exp(-T*7.), R = .20 + .50*g + .10*T; vec3 s = q/(.55 + .55*g) + SD; if (r > R + .52) return vec2(0.); vec3 w = fine ? vec3(noise(s*2.6), noise(s*2.6 + 11.), noise(s*2.6 + 23.)) - .5 : vec3(noise(s*2.6) - .5); s += w*.42 + normalize(q + 1e-4)*(-T*.35);
      vec4 a = textureLod(tWor, s*.36, 0.), b = textureLod(tWor, s*.86 + .3, 0.); float bil = a.g*.62 + b.g*.38; if (fine) bil = bil*.84 + textureLod(tWor, s*2.1, 0.).b*.16;
      float lobes = (noise(q/(r + .05)*1.9 + SD*3.) - .5)*.34*g, d = (R + lobes - r)/.34 + (bil - .56)*2.3 - T*T*1.5*(1. - bil*.6);
      return vec2(clamp(d*2.6, 0., 1.), bil); }
    void main(){
      vec2 c = vUv*uN, id = floor(c); id.y = uN - 1. - id.y; T = (id.y*uN + id.x)/(uN*uN - 1.); vec2 p = (fract(c)*2. - 1.)*1.04; SD = vec3(uVar*3.71 + .3, uVar*1.93, 1.7);
      float r2 = dot(p,p); if (r2 > .98) { gl_FragColor = vec4(0.); return; }
      vec3 L = normalize(vec3(-.55,.65,.52)); float zm = sqrt(1. - r2), st = 2.*zm/float(uSteps), z = zm - st*fract(hash(vec3(gl_FragCoord.xy*.71, uVar))), tr = 1., E = 0., S = 0., W = 0., TA = 0.;
      for (int i=0;i<64;i++) { if (i >= uSteps || tr < .02) break; vec3 q = vec3(p, z); vec2 d = den(q, true);
        if (d.x > .01) {
          float r = length(q), sh = den(q + L*.08, false).x*.10 + den(q + L*.24, false).x*.22;
          float heat = 1.42 - T*2.15 - r*(.42 + T*.5) - (d.y - .5)*(1.1 + T*1.9); heat = clamp(heat, 0., 1.);     // les sommets refroidissent d'abord, le feu reste au creux
          float k = 1. - exp(-d.x*st*(15. - 7.*T)); float e = heat*heat*(1.25 - .55*T);
          E += tr*k*e; TA += tr*k*e*heat; W += tr*k*e; S += tr*k*(exp(-sh*11.)*.95 + .13 + .10*q.y + .25*max(heat, 0.)); tr *= 1. - k; }
        z -= st; }
      float fade = smoothstep(1., .72, T)*smoothstep(.98, .80, r2); gl_FragColor = vec4(clamp(E*fade, 0., 1.), clamp(S*fade, 0., 1.), W > 0. ? TA/W : 0., (1. - tr)*fade); }`
});
function bakeFire() {
  bakeWorley(); worleyRef.value = worleyTex.value; fireRT?.dispose();
  const n = Q.fireN, S = n * Q.firePx, clear = renderer.getClearAlpha(), before = renderer.getRenderTarget(), auto = renderer.autoClear;
  fireRT = new THREE.WebGLRenderTarget(S, S * 2, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  fireGrid.value = n; fireBakeMat.uniforms.uSteps.value = Q.fireMarch; bakeQuad.material = fireBakeMat;
  renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(fireRT); renderer.clear(); renderer.autoClear = false;
  for (let v = 0; v < 2; v++) { fireBakeMat.uniforms.uVar.value = v; fireRT.viewport.set(0, v * S, S, S); renderer.setRenderTarget(fireRT); renderer.render(bakeQuadScene, bakeQuadCam); }
  renderer.autoClear = auto; renderer.setClearColor(0x000000, clear); renderer.setRenderTarget(before);
  fireTex.value = fireRT.texture;
}
const fireMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uT: { value: 0 }, uSeed: { value: 0 }, uFire: fireTex, uN: fireGrid, uTintF: { value: new V3(1, 1, 1) }, uDay: { value: 0 } },
  vertexShader: billboardVert,
  fragmentShader: /* glsl */`
    uniform float uT, uSeed, uDay, uN; uniform sampler2D uFire; uniform vec3 uTintF; varying vec2 vUv;
    vec4 fr(vec2 p, float i){ float y = floor(i/uN), x = i - y*uN; vec2 q = (vec2(x, uN - 1. - y) + clamp(p, .004, .996))/uN; return textureLod(uFire, vec2(q.x, (q.y + step(.5, fract(uSeed*.37)))*.5), 0.); }
    void main(){
      float a = (fract(uSeed*.731) - .5)*1.5, c = cos(a), s = sin(a); vec2 p = mat2(c,s,-s,c)*(vUv - .5); if (fract(uSeed*1.93) > .5) p.x = -p.x; p += .5;
      if (max(abs(p.x - .5), abs(p.y - .5)) > .5) discard;
      float f = pow(uT, .82)*(uN*uN - 1.), i = min(floor(f), uN*uN - 2.); vec4 q = mix(fr(p, i), fr(p, i + 1.), f - i); if (q.a < .004) discard;
      float h = q.b; vec3 bb = vec3(3.6*h*sqrt(h), 2.1*h*h*h, 1.05*h*h*h*h*h*h);
      vec3 fire = bb*uTintF*q.r*(1.9 + 1.5*exp(-uT*9.)), smoke = q.g*mix(vec3(.062,.055,.056), vec3(.40,.36,.33), uDay) + vec3(.20,.050,.012)*q.g*exp(-uT*2.6)*(1. - uDay*.6);
      gl_FragColor = vec4(fire + smoke, q.a);
    }`
});
const shockMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color() } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT; uniform vec3 uColor; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p); if (r > 1.) discard; vec2 d = p/max(r,1e-4);
      float n = noise(vec3(d*2.2, uT*1.5))*.65 + noise(vec3(d*6.5, uT*2.))*.35, w = .006 + .020*uT, q = (r - .95)/w;
      float front = exp(-q*q)*(.30 + 1.2*n), shell = pow(r/.95, 9.)*step(r, .95)*.11*(.4 + n), hot = exp(-pow((r - .95 + .035*uT)/(w*2.6), 2.))*.22*n;      // front net, puis gaz comprimé juste derrière
      gl_FragColor = vec4((mix(vec3(1.,.96,.92), uColor, smoothstep(0.,.35,uT))*(front + shell) + vec3(1.,.5,.18)*hot)*pow(1.-uT, 1.9)*1.9, 1.);
    }`
});
const burstMat = () => new THREE.ShaderMaterial({                    // éclair initial : cœur saturé, fines aiguilles, trait anamorphique
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: new THREE.Color('#ffb060') }, uI: { value: 1 }, uSeed: { value: 0 } },
  vertexShader: billboardVert,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uI, uSeed; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p), f = max(1.-r,0.); vec2 d = p/max(r,1e-4);
      float needles = pow(noise(vec3(d*7., uSeed)), 5.)*4.*exp(-r*4.5)*f;
      float streak = exp(-abs(p.y)*130.)*pow(max(1.-abs(p.x),0.), 3.);
      vec3 c = uColor*(exp(-r*r*22.)*1.6 + needles + f*f*f*.12) + vec3(1.,.96,.9)*(exp(-r*r*120.)*5. + streak*1.1);
      gl_FragColor = vec4(c*uI*f, 1.);
    }`
});
function pool(n, factory) {
  const items = Array.from({ length: n }, () => {
    const mesh = new THREE.Mesh(quadGeo, factory());
    mesh.visible = false; mesh.frustumCulled = false;
    actors.add(mesh);
    return { mesh, t: 0, dur: 1, size: 1 };
  });
  let h = 0;
  return {
    items,
    get(pos, size, dur, delay = 0) {
      const it = items[h++ % n];
      it.mesh.position.copy(pos); it.mesh.rotation.set(0, 0, 0); it.size = size; it.dur = dur; it.t = -delay;
      it.live = true; it.mesh.visible = false;
      return it;
    },
    update(dt, fn) {
      for (const it of items) {
        if (!it.live) continue;
        it.t += dt;
        if (it.t < 0) continue;
        const k = it.t / it.dur;
        if (k >= 1) { it.live = false; it.mesh.visible = false; continue; }
        it.mesh.visible = true;
        fn(it, k);
      }
    }
  };
}
const fireballs = pool(30, fireMat);
const shocks = pool(16, shockMat);
const flashes = pool(14, burstMat);

/* éclats de tôle : la couleur d'instance au-dessus de 1 les fait rougeoyer (voir hullShader) */
const debrisGeo = mergeGeometries([box(1, .07, .7, 0, 0, 0), box(.5, .16, .12, .2, .08, .18), box(.09, .09, 1.1, -.42, .04, .1), new THREE.TetrahedronGeometry(.42, 0).scale(1, .4, 1).translate(.35, 0, -.42)]);
const debrisMesh = new THREE.InstancedMesh(debrisGeo, hullShader(new THREE.MeshStandardMaterial({ color: 0x565a64, metalness: .75, roughness: .42 }), { flash: true }), MAX.debris);
debrisMesh.frustumCulled = false;
debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
for (let i = 0; i < MAX.debris; i++) debrisMesh.setColorAt(i, new THREE.Color(1, 1, 1));
actors.add(debrisMesh);
const debris = Array.from({ length: MAX.debris }, () => ({ p: new V3(), v: new V3(), r: new V3(), w: new V3(), s: 1, life: 0, max: 1 }));
let debrisHead = 0, debrisLimit = MAX.debris;
const heatCol = new THREE.Color();
function updateDebris(dt) {
  let any = false;
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    if (d.life <= 0) { if (!d.gone) { d.gone = true; any = true; debrisMesh.setMatrixAt(i, ZERO_M); } continue; }
    d.life -= dt; d.gone = false; any = true;
    d.p.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-.55 * dt));
    if (env === 'surface') { d.v.y -= 22 * dt; const g = heightAt(d.p.x, d.p.z) + .2; if (d.p.y < g) { d.p.y = g; d.v.multiplyScalar(.4); d.v.y = Math.abs(d.v.y); d.w.multiplyScalar(.5); } }
    d.r.addScaledVector(d.w, dt);
    const k = d.life / d.max, hot = Math.pow(clamp((k - .25) / .75, 0, 1), 2);
    if (d.s > .28 && hot > .2 && Math.random() < dt * 34) sparks.spawn(d.p.x, d.p.y, d.p.z, d.v.x * .5, d.v.y * .5, d.v.z * .5, rand(.2, .5), d.s * .5, 1, .42, .1, 1);     // sillage enflammé
    dummy.position.copy(d.p); dummy.rotation.set(d.r.x, d.r.y, d.r.z); dummy.scale.setScalar(d.s * clamp(k * 4, 0, 1)); dummy.updateMatrix();
    debrisMesh.setMatrixAt(i, dummy.matrix);
    debrisMesh.setColorAt(i, heatCol.setRGB(1 + hot * 4.2, 1 + hot * 1.1, 1 + hot * .12));
  }
  debrisMesh.visible = any;
  if (any) { debrisMesh.instanceMatrix.needsUpdate = true; debrisMesh.instanceColor.needsUpdate = true; }
}
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);

/* éclats filants : traits étirés dans leur vitesse, animés entièrement par la carte graphique */
const STREAKS = 520, streakAttr = {}, streakClock = { value: 0 };
const streakMesh = (() => {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = STREAKS;
  for (const [n, k] of [['aP', 4], ['aV', 4], ['aC', 4]]) { const a = streakAttr[n] = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: streakClock, uG: { value: 0 } },
    vertexShader: /* glsl */`attribute vec4 aP, aV, aC; uniform float uC, uG; varying vec3 vC; varying vec2 vQ;
      void main(){ float t = uC - aP.w, k = t/max(aV.w, .01); vQ = position.xy; vC = vec3(0.); if (t < 0. || k >= 1.) { gl_Position = vec4(0.,0.,2.,1.); return; }
        float dr = 1.5, e = exp(-dr*t); vec3 p = aP.xyz + aV.xyz*(1. - e)/dr - vec3(0.,.5*uG*t*t,0.), v = aV.xyz*e - vec3(0.,uG*t,0.); float sp = length(v);
        vec3 tail = p - v*min(.045 + .02*k, t); vec4 a = viewMatrix*vec4(tail,1.), b = viewMatrix*vec4(p,1.); vec2 d = b.xy/max(-b.z,.1) - a.xy/max(-a.z,.1); d = length(d) > 1e-6 ? normalize(d) : vec2(1.,0.);
        vec4 m = mix(a, b, position.x); float w = max(aC.w*(1. - k*.7), -m.z*.0008); m.xy += vec2(-d.y, d.x)*position.y*w; gl_Position = projectionMatrix*m;
        float h = 1. - k; vC = aC.rgb*vec3(1., .25 + .75*h, .06 + .94*h*h*h)*h*(.5 + 1.8*h); }`,
    fragmentShader: 'varying vec3 vC; varying vec2 vQ; void main(){ float a = 1. - abs(vQ.y); gl_FragColor = vec4(vC*a*a*(.12 + .88*vQ.x*vQ.x), 1.); }' }));
  m.frustumCulled = false; actors.add(m); return m;
})();
let streakHead = 0, streakEnd = 0;
function streak(p, vx, vy, vz, life, w, cr, cg, cb) {
  const i = streakHead++ % STREAKS, { aP, aV, aC } = streakAttr;
  aP.setXYZW(i, p.x, p.y, p.z, streakClock.value); aV.setXYZW(i, vx, vy, vz, life); aC.setXYZW(i, cr, cg, cb, w);
  aP.needsUpdate = aV.needsUpdate = aC.needsUpdate = true; streakEnd = Math.max(streakEnd, streakClock.value + life);
}
function explode(pos, scale = 1, main = true) {
  if (scale > 1.4) comic(scale > 5 ? 'geant' : 'boum', pos);
  const f = flashes.get(pos, 13 * scale, .26);
  f.mesh.material.uniforms.uColor.value.setRGB(1, rand(.5, .72), rand(.2, .4));
  f.mesh.material.uniforms.uSeed.value = rand(0, 50);
  const balls = scale < .8 ? 1 : Q.fire;
  for (let i = 0; i < balls; i++) {
    tmp2.randomDirection().multiplyScalar(i ? scale * rand(1.1, 1.9) : 0).add(pos);
    const b = fireballs.get(tmp2, scale * (i ? rand(3.8, 5.6) : rand(7, 8.6)), rand(1.1, 1.8) * (1 + scale * .06), i * rand(.03, .11));
    b.mesh.material.uniforms.uSeed.value = rand(1, 50);
    b.mesh.material.uniforms.uDay.value = env === 'surface' ? 1 : 0;
  }
  const s = shocks.get(pos, 17 * scale, .8);
  s.mesh.material.uniforms.uColor.value.set(Math.random() < .5 ? '#46c8ff' : '#ff7a3a');
  s.mesh.rotation.set(rand(-.9, .9), rand(-.9, .9), 0);
  const count = Math.floor(sparks.limit * .05 * Math.min(scale, 2));
  for (let i = 0; i < count; i++) {                      // gerbes : la plupart lentes, quelques-unes filent très loin
    const fast = Math.pow(Math.random(), 2.6);
    tmp2.randomDirection().multiplyScalar(lerp(7, 85, fast) * Math.sqrt(scale));
    sparks.spawn(pos.x, pos.y, pos.z, tmp2.x, tmp2.y, tmp2.z, rand(.35, 1.5), rand(.05, .15) * Math.sqrt(scale), 1.5, rand(.55, .95), rand(.16, .4), 1.7);
  }
  for (let i = 0, n = Math.round((Q.shadow ? 46 : 22) * Math.min(scale, 2.2)); i < n; i++) {
    const q = Math.pow(Math.random(), 1.7), v = lerp(24, 170, q) * Math.sqrt(scale); tmp2.randomDirection().multiplyScalar(v);
    streak(pos, tmp2.x, tmp2.y, tmp2.z, rand(.45, 1.5) * (1 - q * .4), rand(.035, .10) * Math.sqrt(scale), 3.4, 1.9, .9);
  }
  const nd = Math.floor(debrisLimit * .07 * Math.min(scale, 2));
  for (let i = 0; i < nd; i++) {
    const d = debris[debrisHead++ % debrisLimit];
    d.p.copy(pos); d.v.randomDirection().multiplyScalar(rand(4, 26) * Math.sqrt(scale));
    d.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    d.s = Math.pow(Math.random(), 1.6) * .62 * Math.sqrt(scale) + .08; d.life = d.max = rand(1.2, 3);
  }
  const near = clamp(1.35 - pos.distanceTo(camera.position) / 260, 0, 1);
  fx.trauma = Math.min(1, fx.trauma + (main ? .42 : .13) * scale * near);
  if (main) {
    fx.flash = Math.min(.45, fx.flash + .09 * scale * near);
    fx.flashColor.set(1, .55, .3);
    fx.aberr = Math.min(1, fx.aberr + .3 * scale);
    if (fx.boom > 120) lightFlash(1, boomLight.position, 1, .5, .2, fx.boom, 6);
    boomLight.position.copy(pos); fx.boom = 340 * scale;
  } else if (fx.boom < 170 * scale) { boomLight.position.copy(pos); fx.boom = 170 * scale; }
}
const pending = [];   // explosions différées, en temps de jeu (donc ralenties elles aussi)
function updateExplosions(dt) {
  for (let i = pending.length - 1; i >= 0; i--) {
    const e = pending[i];
    if ((e.t -= dt) <= 0) { explode(e.p, e.s, e.main); pending.splice(i, 1); }
  }
  fireballs.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.3 + 1.05 * (1 - Math.pow(1 - k, 4)) + k * .25));
    it.mesh.material.uniforms.uT.value = k;
  });
  shocks.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.08 + (1 - Math.pow(1 - k, 2.4))));
    it.mesh.material.uniforms.uT.value = k;
  });
  flashes.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.7 + k * .5));
    it.mesh.material.uniforms.uI.value = .8 * Math.pow(1 - k, 1.8);
  });
  updateDebris(dt);
  streakClock.value += dt; streakMesh.visible = streakClock.value < streakEnd; streakMesh.material.uniforms.uG.value = env === 'surface' ? 22 : 0;
  boomLight.intensity = fx.boom; updateFlashLights(dt);
  fx.boom *= Math.exp(-6 * dt);
}
