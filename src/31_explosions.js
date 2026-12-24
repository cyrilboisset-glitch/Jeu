/* ============================================================ Explosions : flash, boule de feu, onde de choc, débris */
const fireMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uT: { value: 0 }, uSeed: { value: 0 } },
  vertexShader: billboardVert,
  fragmentShader: /* glsl */`
    uniform float uT, uSeed; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p);
      if (r > 1.) discard;
      float n = noise(vec3(p*3.2, uSeed + uT*2.5))*.65 + noise(vec3(p*7.5, uSeed - uT*3.))*.35;
      float body = smoothstep(.0,.55, (1.-r) + (n-.5)*1.3 - uT*.75);
      float heat = clamp((1.-uT*1.35) + (n-.55)*1.2 - r*.45, 0., 1.);
      vec3 col = mix(vec3(.45,.02,.20), vec3(1.,.30,.02), smoothstep(.05,.45,heat));
      col = mix(col, vec3(1.,.85,.5), smoothstep(.5,.9,heat));
      gl_FragColor = vec4(col * body * (1.-uT*uT) * (.26 + .72*heat), 1.);
    }`
});
const shockMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uColor: { value: new THREE.Color() } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uT; uniform vec3 uColor; varying vec2 vUv; ${NOISE}
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p);
      float w = .025 + .13*uT;
      float q = (r-.86)/w; float ring = exp(-q*q) + .09*smoothstep(.3,.86,r)*step(r,.86);
      ring *= .7 + .6*noise(vec3(normalize(p+1e-5)*9., uT*4.));
      gl_FragColor = vec4(mix(vec3(1.), uColor, smoothstep(0.,.4,uT)) * ring * pow(1.-uT,2.0) * 1.5 * step(r,1.), 1.);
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
const flashes = pool(14, () => glowMaterial('#ffb060', 3, 1));

const debrisMesh = new THREE.InstancedMesh(
  new THREE.TetrahedronGeometry(1, 0).scale(1, .35, .6),
  new THREE.MeshStandardMaterial({ color: 0x8a90a0, metalness: .8, roughness: .35, flatShading: true }),
  MAX.debris);
const emberMesh = new THREE.InstancedMesh(debrisMesh.geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .9, .15), wireframe: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX.debris);
debrisMesh.frustumCulled = emberMesh.frustumCulled = false;
actors.add(debrisMesh, emberMesh);
const debris = Array.from({ length: MAX.debris }, () => ({ p: new V3(), v: new V3(), r: new V3(), w: new V3(), s: 1, life: 0, max: 1 }));
let debrisHead = 0, debrisLimit = MAX.debris;
function updateDebris(dt) {
  for (let i = 0; i < debris.length; i++) {
    const d = debris[i];
    let s = 0, hot = 0;
    if (d.life > 0) {
      d.life -= dt;
      d.p.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-.7 * dt));
      d.r.addScaledVector(d.w, dt);
      s = d.s * clamp(d.life / d.max * 2.5, 0, 1);
      hot = d.life / d.max > .55 ? 1 : 0;
    }
    dummy.position.copy(d.p); dummy.rotation.set(d.r.x, d.r.y, d.r.z); dummy.scale.setScalar(s); dummy.updateMatrix();
    debrisMesh.setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(s * hot * 1.08); dummy.updateMatrix();
    emberMesh.setMatrixAt(i, dummy.matrix);
  }
  debrisMesh.instanceMatrix.needsUpdate = emberMesh.instanceMatrix.needsUpdate = true;
}

function explode(pos, scale = 1, main = true) {
  const f = flashes.get(pos, 8 * scale, .28);
  f.mesh.material.uniforms.uColor.value.set(Math.random() < .5 ? '#ff9040' : '#ff50b0');
  const balls = scale < .8 ? 2 : Q.fire;
  for (let i = 0; i < balls; i++) {
    tmp2.set(rand(-1, 1), rand(-1, 1), rand(-.5, 1)).multiplyScalar(scale * (i ? 1.1 : 0)).add(pos);
    const b = fireballs.get(tmp2, scale * rand(3.6, 5.6), rand(.6, 1.1), i * .05);
    b.mesh.material.uniforms.uSeed.value = rand(0, 50);
  }
  const s = shocks.get(pos, 15 * scale, .7);
  s.mesh.material.uniforms.uColor.value.set(Math.random() < .5 ? '#20e8ff' : '#ff30c0');
  s.mesh.rotation.set(rand(-.6, .6), rand(-.6, .6), 0);
  const count = Math.floor(sparks.limit * .055 * Math.min(scale, 2));
  for (let i = 0; i < count; i++) {
    tmp2.randomDirection().multiplyScalar(rand(4, 30) * Math.sqrt(scale));
    const c = Math.random();
    sparks.spawn(pos.x, pos.y, pos.z, tmp2.x, tmp2.y, tmp2.z, rand(.3, 1.4), rand(.08, .34) * scale,
      c < .72 ? 1.0 : .15, c < .72 ? rand(.35, .8) : .8, c < .72 ? .12 : 1.0, 2.2);
  }
  const nd = Math.floor(debrisLimit * .065 * Math.min(scale, 2));
  for (let i = 0; i < nd; i++) {
    const d = debris[debrisHead++ % debrisLimit];
    d.p.copy(pos); d.v.randomDirection().multiplyScalar(rand(3, 17) * Math.sqrt(scale));
    d.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    d.s = rand(.1, .4) * scale; d.life = d.max = rand(.9, 2.2);
  }
  const near = clamp(1.35 - pos.distanceTo(camera.position) / 260, 0, 1);
  fx.trauma = Math.min(1, fx.trauma + (main ? .42 : .13) * scale * near);
  if (main) {
    fx.flash = Math.min(.45, fx.flash + .13 * scale * near);
    fx.flashColor.set(1, .55, .3);
    fx.aberr = Math.min(1, fx.aberr + .4 * scale);
    boomLight.position.copy(pos); fx.boom = 500 * scale;
  } else if (fx.boom < 170 * scale) { boomLight.position.copy(pos); fx.boom = 170 * scale; }
}
const pending = [];   // explosions différées, en temps de jeu (donc ralenties elles aussi)
function updateExplosions(dt) {
  for (let i = pending.length - 1; i >= 0; i--) {
    const e = pending[i];
    if ((e.t -= dt) <= 0) { explode(e.p, e.s, e.main); pending.splice(i, 1); }
  }
  fireballs.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.35 + 1.05 * (1 - Math.pow(1 - k, 3))));
    it.mesh.material.uniforms.uT.value = k;
  });
  shocks.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.08 + (1 - Math.pow(1 - k, 2.4))));
    it.mesh.material.uniforms.uT.value = k;
  });
  flashes.update(dt, (it, k) => {
    it.mesh.scale.setScalar(it.size * (.6 + k * .6));
    it.mesh.material.uniforms.uI.value = 1.05 * Math.pow(1 - k, 2);
  });
  updateDebris(dt);
  boomLight.intensity = fx.boom;
  fx.boom *= Math.exp(-6 * dt);
}
