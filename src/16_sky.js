/* ============================================================ Étoiles à l'infini, poussière d'espace, soleil */
const pointPx = { value: 1 };
function makeStars() {
  const n = MAX.stars, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 2);
  const tints = [[.62, .76, 1], [.78, .87, 1], [1, .98, .95], [1, .9, .76], [1, .76, .52], [1, .6, .36]];      // de l'étoile bleue à la naine rouge
  const r = seeded(42), v = new V3();
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z);
    v.set(Math.cos(a) * s, z, Math.sin(a) * s);
    if (i % 5 < 3) { const g = v.y * .2 * (.3 + r()); v.y = g - v.x * .28 - v.z * .08; v.normalize(); }     // serrées dans la voie lactée
    v.multiplyScalar(90000);
    pos.set([v.x, v.y, v.z], i * 3);
    col.set(tints[Math.floor(r() * tints.length)], i * 3);
    const m = Math.pow(r(), 9); dat.set([m * 3.6 + 1.1, .08 + .42 * Math.pow(r(), 3) + m * 1.7], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uPx: pointPx, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 aData; uniform float uPx, uTime, uFade; varying vec3 vC; varying float vS;
      void main(){
        vC = color * aData.y * uFade * min(aData.x*uPx, 1.6) * (.93 + .07*sin(uTime*2. + position.x*.01));
        vS = smoothstep(3.3, 4.7, aData.x);
        gl_PointSize = max(aData.x*uPx*(1. + vS*2.6), 1.5);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vS;
      void main(){
        vec2 p = gl_PointCoord*2. - 1.; float r = length(p);
        float dotI = smoothstep(1.,.15, r*(1. + vS*3.));
        float spike = vS * (exp(-abs(p.x)*26.)*max(1.-abs(p.y),0.) + exp(-abs(p.y)*26.)*max(1.-abs(p.x),0.) + exp(-r*r*14.)*.7) * .3;   // aigrettes des plus brillantes
        gl_FragColor = vec4(vC*(dotI*1.2 + spike), 1.);
      }`
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = -5;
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
        vec3 c = vR < .8 ? vec3(.55,.72,.9) : vec3(1.,.72,.45);
        gl_FragColor = vec4(c*a*uI, 1.);
      }`
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
const dust = makeDust();
actors.add(dust);

/* Soleil : granulation, taches, assombrissement au bord ; couronne en filaments */
const SUN_R = 1800;
const sunMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uLo: { value: new V3(1.1, .24, .03) }, uHi: { value: new V3(3.1, 1.55, .5) }, uLimb: { value: new V3(1.9, .5, .08) } },
  vertexShader: /* glsl */`varying vec3 vP, vN, vW; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform float uT; uniform vec3 uLo, uHi, uLimb; varying vec3 vP, vN, vW; ${NOISE}
    void main(){
      vec3 w = vec3(noise(vP*3. + uT*.02), noise(vP*3. + 7.), noise(vP*3. - uT*.02 + 13.)) - .5;
      float n = fbm(vP*6. + w*2.4 + vec3(0., uT*.05, uT*.03));
      float gran = 1. - abs(noise(vP*46. + w*9. + uT*.25)*2.-1.), gr2 = noise(vP*120. - uT*.4);
      float fil = ridge(vP*4. + w*3. - uT*.02, 5);
      float spot = smoothstep(.27,.2, fbmN(vP*2.3 + 40. + uT*.004, 4));
      float g = smoothstep(.25,.72, n*.55 + gran*.24 + gr2*.14 + fil*.2);
      vec3 col = mix(uLo, uHi, g) * (1. - .8*spot);
      float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0., 1.);
      col *= .34 + .66*pow(mu, .55);
      col = mix(uLimb*(.7 + .9*fil), col, smoothstep(0., .34, mu));
      gl_FragColor = vec4(col, 1.);
    }`
});
function coronaMaterial(color, k) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: k }, uT: sunMat.uniforms.uT },
    vertexShader: billboardVert,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uK, uT; varying vec2 vUv; ${NOISE}
      void main(){
        vec2 p = (vUv*2. - 1.)*5.2; float r = length(p); vec2 d = p/max(r,1e-4);
        float h = max(r - 1., 0.);
        float rays = fbmN(vec3(d*3.1, uT*.02 + h*.12), 4), fine = noise(vec3(d*19., h*.7 - uT*.09));
        float loops = pow(max(1. - abs(noise(vec3(d*7., h*5. - uT*.12))*2.-1.), 0.), 5.) * exp(-h*9.);
        float c = exp(-h*(2.6 - 2.*rays)) * (.32 + .9*rays + .25*fine) + loops*1.1 + exp(-h*14.)*1.4;
        float edge = 1. - smoothstep(3.2, 5.1, r);
        vec3 col = mix(uColor, uColor*uColor + .15*uColor, clamp(h*.6, 0., 1.));
        gl_FragColor = vec4(col * c * edge * uK * smoothstep(.9, 1., r), 1.);
      }`
  });
}
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), sunMat);
sunMesh.scale.setScalar(SUN_R);
const sunCorona = new THREE.Mesh(quadGeo, coronaMaterial('#ff8a3a', .42));
sunCorona.scale.setScalar(SUN_R * 10.4);
sunCorona.frustumCulled = false;
scene.add(sunMesh, sunCorona);
sunCorona.renderOrder = -4;
