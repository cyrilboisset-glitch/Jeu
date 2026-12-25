/* ============================================================ Explosions : éclair, boule de feu volumique qui refroidit en fumée, onde de choc, éclats incandescents */
const fireSteps = { value: 10 };
const fireMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uT: { value: 0 }, uSeed: { value: 0 }, uSteps: fireSteps, uTintF: { value: new V3(1, 1, 1) }, uDay: { value: 0 } },
  vertexShader: billboardVert,
  fragmentShader: /* glsl */`
    uniform float uT, uSeed, uDay; uniform int uSteps; uniform vec3 uTintF; varying vec2 vUv; ${NOISE}
    vec3 burn(float t){ return vec3(3.1,1.35,.42)*smoothstep(.42,1.05,t)*smoothstep(.42,1.05,t) + vec3(1.7,.32,.03)*smoothstep(.10,.55,t); }       // rouge sombre, orangé, blanc
    void main(){
      vec2 p = (vUv*2.-1.)*1.12; float r2 = dot(p,p); if (r2 > 1.) discard;
      float zm = sqrt(1.-r2), n = float(uSteps), st = 2.*zm/n, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5);
      vec3 acc = vec3(0.); float tr = 1.; float swell = 1. - pow(1.-uT, 3.);
      for (int i=0;i<16;i++) {
        if (i >= uSteps || tr < .04) break;
        vec3 q = vec3(p, zm - (float(i) + j)*st); float r = length(q);
        vec3 s = q*(2.1 - .5*swell) + uSeed; s += (noise(s*1.3 - uT*.7) - .5)*1.1;
        float a = noise(s*1.5 + vec3(0.,-uT*.6,0.)), b = noise(s*3.4 + uT*.8), c = noise(s*7.7);
        float puff = 1. - abs(a*2.-1.)*.55 - abs(b*2.-1.)*.3 - c*.14;
        float d = smoothstep(.0, .34, puff - r*(.80 + .2*uT) - uT*uT*.34 - .06);
        if (d <= .001) continue;
        float heat = clamp((1.18 - uT*1.55) + (puff - .52)*1.35 - r*.55 + (b-.5)*.3, 0., 1.1);
        vec3 e = burn(heat)*uTintF;
        vec3 smoke = mix(vec3(.020,.018,.019), vec3(.30,.27,.25), uDay)*(.45 + .75*clamp(q.y*.5 + .5 + (a-.5), 0., 1.));
        float k = 1. - exp(-d*st*(5.2 - 2.*uT));
        acc += tr*k*(e + smoke); tr *= 1. - k;
      }
      float fade = 1. - smoothstep(.62,1.,uT);
      gl_FragColor = vec4(acc*fade, (1.-tr)*fade);
    }`
});
const shockMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color() } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT; uniform vec3 uColor; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p); vec2 d = p/max(r,1e-4);
      float n = noise(vec3(d*5., uT*2.))*.6 + noise(vec3(d*17., uT*3.))*.4;
      float w = .010 + .05*uT, q = (r - .93 + (n-.5)*.05*uT)/w;
      float ring = exp(-q*q)*(.35 + 1.1*n) + exp(-max(.93-r,0.)*9.)*step(r,.93)*.10*n;           // front net, traîne diffuse
      gl_FragColor = vec4(mix(vec3(1.,.95,.9), uColor, smoothstep(0.,.3,uT)) * ring * pow(1.-uT,1.7) * 1.7 * step(r,1.), 1.);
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

function explode(pos, scale = 1, main = true) {
  const f = flashes.get(pos, 13 * scale, .26);
  f.mesh.material.uniforms.uColor.value.setRGB(1, rand(.5, .72), rand(.2, .4));
  f.mesh.material.uniforms.uSeed.value = rand(0, 50);
  const balls = scale < .8 ? 1 : Q.fire;
  for (let i = 0; i < balls; i++) {
    tmp2.randomDirection().multiplyScalar(i ? scale * rand(1.1, 1.9) : 0).add(pos);
    const b = fireballs.get(tmp2, scale * (i ? rand(3.4, 5) : rand(6, 7.4)), rand(.9, 1.5) * (1 + scale * .06), i * rand(.03, .11));
    b.mesh.material.uniforms.uSeed.value = rand(0, 50);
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
  boomLight.intensity = fx.boom;
  fx.boom *= Math.exp(-6 * dt);
}
