/* ============================================================ Étoiles à l'infini, poussière d'espace, soleil */
const pointPx = { value: 1 };
function makeStars() {
  const n = MAX.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 2);
  const tints = [[.55, .8, 1], [1, 1, 1], [1, .66, .86], [1, .76, .5], [.5, 1, 1]];
  const r = seeded(42), v = new V3();
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z);
    v.set(Math.cos(a) * s, z, Math.sin(a) * s);
    if (i % 5 < 2) { v.y *= .16; v.x += v.y * .4; v.normalize(); }          // bande galactique
    v.multiplyScalar(90000);
    pos.set([v.x, v.y, v.z], i * 3);
    col.set(tints[Math.floor(r() * tints.length)], i * 3);
    dat.set([Math.pow(r(), 7) * 3.4 + 1.1, .25 + .75 * Math.pow(r(), 2)], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uPx: pointPx, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 aData; uniform float uPx, uTime, uFade; varying vec3 vC;
      void main(){
        float tw = .82 + .18*sin(uTime*2.6 + position.x*.01);
        vC = color * aData.y * tw * uFade * min(aData.x*uPx, 1.4);
        gl_PointSize = max(aData.x*uPx, 1.5);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vC*smoothstep(1.,.15,r)*1.15, 1.); }`
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = -2;
  return pts;
}
const stars = makeStars();
scene.add(stars);

/* Poussière : un cube de particules qui se répète autour de la caméra, étirées par la vitesse */
const DUST_R = 140;
function makeDust() {
  const n = MAX.dust, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1,0,0, 1,0,0, 1,0,1, -1,0,0, 1,0,1, -1,0,1], 3));
  const off = new Float32Array(n * 3), rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) { off.set([rand(0, 2 * DUST_R), rand(0, 2 * DUST_R), rand(0, 2 * DUST_R)], i * 3); rnd[i] = Math.random(); }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCam: { value: new V3() }, uDir: { value: new V3(0, 0, -1) }, uLen: { value: 0 }, uI: { value: .5 } },
    vertexShader: /* glsl */`
      attribute vec3 aOff; attribute float aRnd; uniform vec3 uCam, uDir; uniform float uLen; varying vec2 vQ; varying float vR, vFade;
      const float R = ${DUST_R.toFixed(1)};
      void main(){
        vec3 p = mod(aOff - uCam + R, 2.*R) - R + uCam;
        vec3 side = normalize(cross(uDir, cameraPosition - p) + vec3(1e-4));
        float w = .045 + aRnd*.06;
        float len = uLen*(.5 + aRnd) + w*2.4;
        vec3 wp = p + side*position.x*w - uDir*(position.z - .5)*len;
        float d = length(p - cameraPosition);
        vFade = (1. - smoothstep(R*.5, R*.95, d)) * smoothstep(4., 16., d);
        vQ = vec2(position.x, position.z); vR = aRnd;
        gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uI; varying vec2 vQ; varying float vR, vFade;
      void main(){
        float a = (1.-abs(vQ.x)) * sin(vQ.y*3.14159) * vFade;
        vec3 c = vR < .7 ? vec3(.45,.8,1.) : (vR < .88 ? vec3(1.,.35,.8) : vec3(1.,.65,.25));
        gl_FragColor = vec4(c*a*uI, 1.);
      }`
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
const dust = makeDust();
actors.add(dust);

/* Soleil : surface bouillonnante + couronne */
const SUN_R = 1800;
const sunMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uLo: { value: new V3(1.2, .26, .03) }, uHi: { value: new V3(2.3, 1.25, .45) }, uLimb: { value: new V3(2.2, .5, .08) } },
  vertexShader: /* glsl */`varying vec3 vP, vN, vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform float uT; uniform vec3 uLo, uHi, uLimb; varying vec3 vP, vN, vW; ${NOISE}
    void main(){
      float n = fbm(vP*5. + vec3(0., uT*.12, uT*.05)), n2 = fbm(vP*16. - uT*.2);
      float g = smoothstep(.3,.75, n*.65 + n2*.45);
      vec3 col = mix(uLo, uHi, g);
      float limb = pow(clamp(1. - dot(normalize(vN), normalize(cameraPosition - vW)), 0., 1.), 2.);
      col = mix(col, uLimb, limb);
      gl_FragColor = vec4(col, 1.);
    }`
});
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), sunMat);
sunMesh.scale.setScalar(SUN_R);
const sunCorona = new THREE.Mesh(quadGeo, glowMaterial('#ff7a22', .72, 1));
sunCorona.scale.setScalar(SUN_R * 9);
sunCorona.frustumCulled = false;
scene.add(sunMesh, sunCorona);
