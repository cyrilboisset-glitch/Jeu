/* ============================================================ Surfaces planétaires : relief, ciel, eau, bases */
const surf = new THREE.Scene();
const surfSun = new THREE.DirectionalLight(0xffffff, 2.4);
const surfHemi = new THREE.HemisphereLight(0x88bbff, 0x223322, 1.4);
surf.add(surfSun, surfHemi);
surf.fog = new THREE.FogExp2(0x000000, .0004);

const BIOMES = {
  terra: { top: [.015, .07, .24], horizon: [.24, .5, .72], sun: [1.6, 1.25, .9], sunDir: [.5, .42, -.75], fog: .00036, stars: .15, amb: [0x9cc8ff, 0x2a3a20] },
  lava:  { top: [.035, .004, .01], horizon: [.34, .06, .015], sun: [1.8, .55, .2], sunDir: [-.6, .22, -.77], fog: .00052, stars: .35, amb: [0x7a2a20, 0x3a0d05] },
  desert:{ top: [.08, .045, .16], horizon: [.72, .3, .14], sun: [1.9, 1.3, .8], sunDir: [-.35, .3, -.89], fog: .00040, stars: .3, amb: [0xffb088, 0x4a2a18] },
  ice:   { top: [.004, .012, .05], horizon: [.08, .2, .36], sun: [1.0, 1.25, 1.6], sunDir: [.65, .24, -.72], fog: .00038, stars: 1, aurora: 1, amb: [0x7aa8ff, 0x1a2a4a] },
  gas:   { top: [.03, .01, .09], horizon: [.6, .2, .16], sun: [1.9, 1.1, .6], sunDir: [-.5, .18, -.85], fog: .00030, stars: .55, ring: 1, amb: [0xd08aa0, 0x3a1a30] },
  ocean: { top: [.004, .05, .12], horizon: [.12, .44, .46], sun: [1.2, 1.5, 1.6], sunDir: [.3, .35, -.89], fog: .00033, stars: .35, amb: [0x7ad0d8, 0x0a3040] },
  bio:   { top: [.015, .003, .05], horizon: [.13, .05, .24], sun: [.85, .7, 1.5], sunDir: [-.45, .28, -.85], fog: .00050, stars: .9, aurora: 1, amb: [0x8a60d0, 0x0a2a2a] },
  moon:  { top: [0, 0, .003], horizon: [.01, .01, .018], sun: [1.6, 1.6, 1.8], sunDir: [.7, .3, -.65], fog: .00008, stars: 1.4, amb: [0x505870, 0x101014] }
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: new V3() },
              uStars: { value: 0 }, uAurora: { value: 0 }, uRing: { value: 0 }, uT: { value: 0 } },
  vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTop, uHor, uSunCol, uSunDir; uniform float uStars, uAurora, uRing, uT; varying vec3 vD; ${NOISE}
    void main(){
      vec3 d = normalize(vD);
      float h = clamp(d.y, 0., 1.);
      vec3 col = mix(uHor, uTop, pow(h, .45));
      col = mix(col, uHor*.45, smoothstep(0., -.25, d.y));
      float s = max(dot(d, uSunDir), 0.);
      col += uSunCol * (pow(s, 900.)*3. + pow(s, 40.)*.28 + pow(s, 6.)*.1);
      vec3 g = d*240.; float hh = hash(floor(g));
      col += step(.996, hh) * smoothstep(.45,0., length(fract(g)-.5)) * uStars * smoothstep(.02,.35,d.y) * 1.3;
      if (d.y > .0) {                                        // nuages hauts
        vec2 q = d.xz / (d.y + .12);
        float c = smoothstep(.52,.85, fbm(vec3(q*.9 + uT*.006, 1.7)));
        col = mix(col, uHor*1.5 + uSunCol*(.08 + pow(s,4.)*.35), c * smoothstep(.0,.12,d.y) * .55 * (1.-uAurora*.7));
      }
      if (uAurora > .5 && d.y > 0.) {                        // aurores
        float a = atan(d.z, d.x + 1e-5);
        float wave = fbm(vec3(a*2.2, uT*.07, d.y*2.));
        float band = exp(-pow((d.y - .22 - wave*.3)*7., 2.));
        float rays = .45 + .55*noise(vec3(a*40. + wave*8., uT*.4, 0.));
        col += mix(vec3(.05,1.1,.55), vec3(.6,.15,1.), smoothstep(.2,.55,d.y)) * band * rays * .75;
      }
      if (uRing > .5) {                                      // anneaux de Colosse vus d'en dessous
        vec3 n = normalize(vec3(.35,.9,.25));
        float k = dot(d, n);
        float t = (k - .25)*9.;
        float bands = noise(vec3(k*90., 3., 0.))*.6 + noise(vec3(k*330., 7., 0.))*.4;
        col += vec3(1.,.62,.5) * smoothstep(0.,.2,t)*smoothstep(1.,.6,t) * smoothstep(.3,.8,bands) * .42 * smoothstep(.0,.2,d.y);
      }
      gl_FragColor = vec4(col, 1.);
    }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), skyMat);
skyDome.frustumCulled = false;
skyDome.renderOrder = -10;
surf.add(skyDome);

const groundUniforms = { uSunDir: { value: new V3() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() },
                         uFog: { value: new THREE.Color() }, uDensity: { value: .0004 }, uT: { value: 0 }, uSnow: { value: 0 } };
const groundMat = new THREE.ShaderMaterial({
  uniforms: groundUniforms,
  vertexShader: /* glsl */`
    attribute vec3 aColor; attribute float aGlow; varying vec3 vC, vN, vW; varying float vG;
    void main(){ vC = aColor; vG = aGlow; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSunDir, uSunCol, uSky, uBounce, uFog; uniform float uDensity, uT, uSnow; varying vec3 vC, vN, vW; varying float vG; ${NOISE}
    void main(){
      float dist = length(vW - cameraPosition);
      float near = 1. - smoothstep(150., 900., dist);
      float n1 = noise(vec3(vW.xz*.035, 1.)), n2 = noise(vec3(vW.xz*.22, 5.));
      vec3 n = normalize(vN + vec3(noise(vec3(vW.xz*.12, 9.))-.5, 0., noise(vec3(vW.xz*.12, 13.))-.5) * .55 * near);
      vec3 base = vC * (.72 + .42*n1 + .3*(n2-.5)*near);
      float diff = max(dot(n, uSunDir), 0.);
      vec3 amb = mix(uBounce, uSky, n.y*.5+.5);
      vec3 col = base * (uSunCol*diff*.95 + amb*1.05);
      if (vG > 0.01) {
        float flow = noise(vec3(vW.xz*.03 + vec2(uT*.25, -uT*.17), uT*.12))*.65 + noise(vec3(vW.xz*.11 - uT*.2, uT*.2))*.35;
        col = mix(col, mix(vec3(.55,.03,.0), vec3(3.2,1.15,.08), smoothstep(.35,.72,flow)), clamp(vG,0.,1.));
      }
      col += uSnow * step(.985, noise(vec3(vW.xz*1.6, floor(dot(cameraPosition.xz, vec2(.05)))))) * near * .7;
      float f = 1. - exp(-pow(dist*uDensity, 1.6));
      col = mix(col, uFog, f);
      gl_FragColor = vec4(col, 1.);
    }`
});
const waterMat = new THREE.ShaderMaterial({
  uniforms: groundUniforms,
  vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSunDir, uSunCol, uSky, uFog; uniform float uDensity, uT; varying vec3 vW; ${NOISE}
    void main(){
      vec2 p = vW.xz*.045;
      float a = noise(vec3(p + uT*.3, uT*.2)), b = noise(vec3(p*2.7 - uT*.45, uT*.3));
      float c = noise(vec3(p.yx*1.3 - uT*.22, uT*.25)), e = noise(vec3(p.yx*3.1 + uT*.4, uT*.35));
      vec3 n = normalize(vec3((a-.5)*.3 + (b-.5)*.2, 1., (c-.5)*.3 + (e-.5)*.2));
      vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n);
      float fres = .04 + .96*pow(clamp(1. - dot(n,v), 0., 1.), 5.);
      vec3 sky = mix(uFog, uSky*.25, clamp(r.y*1.6, 0., 1.));
      vec3 col = mix(vec3(.004,.05,.075), sky, fres);
      col += uSunCol * pow(max(dot(r, uSunDir), 0.), 260.) * 2.6;
      float dist = length(vW - cameraPosition);
      col = mix(col, uFog, 1. - exp(-pow(dist*uDensity, 1.6)));
      gl_FragColor = vec4(col, 1.);
    }`
});
const cloudSeaMat = new THREE.ShaderMaterial({
  uniforms: groundUniforms,
  vertexShader: waterMat.vertexShader,
  fragmentShader: /* glsl */`
    uniform vec3 uSunDir, uSunCol, uSky, uFog; uniform float uDensity, uT; varying vec3 vW; ${NOISE}
    void main(){
      vec3 p = vec3(vW.xz*.0021 + uT*.006, uT*.012);
      float w = fbm(p*1.3);
      float n = fbm(p*2.4 + w*2.2);
      float hi = smoothstep(.35,.75,n);
      vec3 col = mix(vec3(.05,.015,.07), vec3(.62,.24,.2), hi);
      col = mix(col, vec3(1.1,.66,.42), pow(hi,3.) * (.5 + .5*max(uSunDir.y, 0.)));
      float dist = length(vW - cameraPosition);
      col = mix(col, uFog, 1. - exp(-pow(dist*uDensity, 1.5)));
      gl_FragColor = vec4(col, 1.);
    }`
});

/* bruit 2D en JavaScript pour le relief */
function h2(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi, s), h2(xi + 1, yi, s), u), lerp(h2(xi, yi + 1, s), h2(xi + 1, yi + 1, s), u), v);
}
function fbm2(x, y, s, oct = 5) { let a = .5, t = 0; for (let i = 0; i < oct; i++) { t += a * vnoise(x, y, s + i); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; a *= .5; } return t; }
const ridge = (x, y, s) => 1 - Math.abs(fbm2(x, y, s, 4) * 2 - 1);

const PAD_Y = 16;
let surfType = 'terra', surfSeed = 1, surfGroup = null, surfPad = null, surfCrates = [], surfBeam = null, surfMotes = null;
function rawHeight(x, z) {
  const s = surfSeed;
  if (surfType === 'terra') return fbm2(x / 620, z / 620, s) * 330 - 138 + Math.pow(ridge(x / 420, z / 420, s + 20), 3) * 120 * smooth(Math.hypot(x, z), 300, 900);
  if (surfType === 'lava') return Math.max(0, fbm2(x / 430, z / 430, s) * 260 - 105 + Math.pow(ridge(x / 250, z / 250, s + 7), 4) * 90 - Math.pow(ridge(x / 520, z / 520, s + 31), 6) * 110);
  if (surfType === 'desert') {
    const n = fbm2(x / 260, z / 260, s + 3, 3);
    const dune = Math.pow(1 - Math.abs(Math.sin((x * .8 + z * .35) / 92 + n * 6)), 1.6) * 20;
    const m = fbm2(x / 520, z / 520, s + 11);
    return dune + fbm2(x / 800, z / 800, s) * 50 + smooth(m, .53, .57) * 90 + smooth(m, .62, .66) * 70;
  }
  if (surfType === 'ice') return fbm2(x / 500, z / 500, s) * 200 - 70 + Math.pow(ridge(x / 300, z / 300, s + 5), 5) * 150 - smooth(ridge(x / 210, z / 210, s + 13), .93, .99) * 45;
  if (surfType === 'ocean') return fbm2(x / 340, z / 340, s) * 190 - 112 + Math.pow(ridge(x / 260, z / 260, s + 9), 4) * 46;
  if (surfType === 'bio') return fbm2(x / 420, z / 420, s) * 150 - 52 + Math.pow(ridge(x / 300, z / 300, s + 3), 3) * 40;
  if (surfType === 'moon') {
    let y = fbm2(x / 380, z / 380, s) * 70 - 20;
    for (let o = 0; o < 2; o++) {                          // cratères : une cuvette et son bourrelet par case
      const cell = o ? 210 : 520, cx = Math.floor(x / cell), cz = Math.floor(z / cell), k = h2(cx, cz, s + o * 7);
      if (k < .45) continue;
      const r = cell * (.18 + h2(cz, cx, s + o) * .22), d = Math.hypot(x - (cx + .5) * cell, z - (cz + .5) * cell) / r;
      if (d < 1.35) y += d < 1 ? (d * d - 1) * r * .28 + d * d * r * .08 : r * .08 * (1 - (d - 1) / .35);
    }
    return y;
  }
  return -90;
}
function heightAt(x, z) {
  if (surfType === 'gas') return Math.hypot(x, z) < 46 ? PAD_Y - 3 : -90;
  const w = smooth(Math.hypot(x, z), 90, 330);
  return lerp(PAD_Y - 3, rawHeight(x, z), w);
}
function groundColor(x, z, y, ny, out) {
  const n = vnoise(x / 55, z / 55, surfSeed + 40);
  let glow = 0;
  if (surfType === 'terra') {
    if (y < 3) out.setRGB(.2, .17, .09);
    else if (ny < .72) out.setRGB(.11, .095, .085);
    else if (y > 120 + n * 30) out.setRGB(.6, .66, .74);
    else out.setRGB(.025, .11, .03).lerp(tmpColor.setRGB(.13, .15, .04), smooth(fbm2(x / 180, z / 180, 5, 3), .4, .62));
  } else if (surfType === 'lava') {
    out.setRGB(.045, .032, .032).lerp(tmpColor.setRGB(.13, .06, .04), n);
    if (y < 2.5) glow = 1; else if (y < 7) glow = (7 - y) / 9;
    if (ny < .7) out.multiplyScalar(.65);
  } else if (surfType === 'desert') {
    out.setRGB(.46, .2, .07).lerp(tmpColor.setRGB(.58, .36, .14), n);
    if (ny < .8) out.setRGB(.24, .075, .045).lerp(tmpColor.setRGB(.42, .17, .09), smooth(Math.sin(y * .22), -.4, .4));
  } else if (surfType === 'ocean') {
    if (y < 5) out.setRGB(.5, .42, .24);
    else out.setRGB(.02, .13, .08).lerp(tmpColor.setRGB(.06, .2, .09), n);
    if (ny < .7) out.setRGB(.07, .09, .1);
  } else if (surfType === 'bio') {
    out.setRGB(.035, .012, .07).lerp(tmpColor.setRGB(.015, .09, .085), smooth(fbm2(x / 140, z / 140, 8, 3), .4, .62));
    if (ny < .75) out.setRGB(.07, .03, .09);
  } else if (surfType === 'moon') {
    out.setRGB(.09, .088, .095).lerp(tmpColor.setRGB(.2, .19, .2), n);
    if (ny < .8) out.multiplyScalar(.6);
  } else {
    out.setRGB(.56, .66, .8).lerp(tmpColor.setRGB(.8, .86, .94), n);
    if (ny < .74) out.setRGB(.08, .2, .34);
    if (y < -38) { out.setRGB(.02, .2, .4); glow = 0; }
  }
  return glow;
}
const tmpColor = new THREE.Color();

function terrainMesh() {
  const N = Q.terrain, size = 5200;
  const g = new THREE.PlaneGeometry(size, size, N, N).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), glow = new Float32Array(p.count), c = new THREE.Color(), nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    glow[i] = groundColor(p.getX(i), p.getZ(i), p.getY(i), nr.getY(i), c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  return new THREE.Mesh(g, groundMat);
}
function scatter(geo, mat, count, place, tint) {
  const m = new THREE.InstancedMesh(geo, mat, count), r = seeded(surfSeed * 13 + count), c = new THREE.Color();
  let n = 0;
  for (let tries = 0; tries < count * 5 && n < count; tries++) {
    const x = (r() - .5) * 3600, z = (r() - .5) * 3600;
    if (Math.hypot(x, z) < 130) continue;
    if (!place(dummy, x, z, heightAt(x, z), r)) continue;
    dummy.updateMatrix();
    m.setMatrixAt(n, dummy.matrix);
    if (tint) m.setColorAt(n, c.setRGB(...tint(r)));
    n++;
  }
  m.count = n;
  m.frustumCulled = false;
  return m;
}
function addProps(group) {
  const k = Q.props;
  const std = o => new THREE.MeshStandardMaterial({ roughness: .9, metalness: .05, flatShading: true, ...o });
  if (surfType === 'terra') {
    const tree = mergeGeometries([new THREE.ConeGeometry(3.2, 9, 6).translate(0, 7.5, 0), new THREE.ConeGeometry(2.4, 7, 6).translate(0, 11, 0), new THREE.CylinderGeometry(.5, .7, 4, 5).translate(0, 2, 0).toNonIndexed()].map(g => g.index ? g.toNonIndexed() : g));
    group.add(scatter(tree, std({ color: 0xffffff }), Math.round(2600 * k), (d, x, z, y, r) => {
      if (y < 5 || y > 85 || vnoise(x / 190, z / 190, 9) < .48) return false;
      d.position.set(x, y - .5, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.6 + r() * .9); return true;
    }, r => [.012 + r() * .02, .07 + r() * .06, .03 + r() * .02]));
  } else if (surfType === 'lava' || surfType === 'desert') {
    const lava = surfType === 'lava';
    const spike = new THREE.ConeGeometry(1, 3.4, 5).translate(0, 1.4, 0);
    group.add(scatter(spike, std({ color: lava ? 0x1a1012 : 0x6a3018 }), Math.round(420 * k), (d, x, z, y, r) => {
      if (lava && y < 6) return false;
      d.position.set(x, y - 1, z); d.rotation.set((r() - .5) * .3, r() * 6, (r() - .5) * .3); const s = 2 + Math.pow(r(), 3) * 13; d.scale.set(s, s * (.7 + r()), s); return true;
    }));
    if (!lava) {                                            // arches et ruines très anciennes
      const arch = new THREE.TorusGeometry(1, .13, 6, 24, Math.PI);
      group.add(scatter(arch, std({ color: 0x7a3a22 }), 22, (d, x, z, y, r) => { d.position.set(x, y - 2, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(16 + r() * 34); return true; }));
    }
  } else if (surfType === 'ocean') {                        // coraux lumineux sur les îles et les hauts-fonds
    const coral = mergeGeometries([new THREE.ConeGeometry(1, 5, 5).translate(0, 2.5, 0), new THREE.ConeGeometry(.6, 3.4, 5).rotateZ(.7).translate(-1.3, 2.4, 0), new THREE.ConeGeometry(.6, 3.4, 5).rotateZ(-.7).translate(1.3, 2.4, 0)]);
    group.add(scatter(coral, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x0c2a30, roughness: .6, flatShading: true }), Math.round(700 * k), (d, x, z, y, r) => {
      if (y < -4 || y > 40) return false;
      d.position.set(x, y - .6, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.8 + r() * 2.2); return true;
    }, r => r() < .5 ? [.6, .12, .2] : [.05, .45, .4]));
    const rockG = new THREE.DodecahedronGeometry(1, 0).scale(1, 2.6, 1);
    group.add(scatter(rockG, std({ color: 0x2a3840 }), Math.round(130 * k), (d, x, z, y, r) => {
      if (y > 6 || y < -40) return false;
      d.position.set(x, 1, z); d.rotation.set((r() - .5) * .3, r() * 6, (r() - .5) * .3); d.scale.setScalar(4 + Math.pow(r(), 2) * 16); return true;
    }));
  } else if (surfType === 'bio') {                          // champignons géants aux chapeaux lumineux
    const stem = new THREE.CylinderGeometry(.35, .6, 6, 6).translate(0, 3, 0);
    const cap = new THREE.SphereGeometry(3, 10, 6, 0, TAU, 0, Math.PI / 2).scale(1, .55, 1).translate(0, 6, 0);
    const places = [];
    group.add(scatter(stem, std({ color: 0x4a3a5a }), Math.round(520 * k), (d, x, z, y, r) => {
      if (y < -20) return false;
      const s = 1 + Math.pow(r(), 3) * 7;
      d.position.set(x, y - 1, z); d.rotation.set((r() - .5) * .25, r() * 6, (r() - .5) * .25); d.scale.setScalar(s); d.updateMatrix(); places.push(d.matrix.clone()); return true;
    }));
    const tints = [[.05, .9, .8], [.8, .12, 1.0], [1.1, .35, .1]];
    const caps = new THREE.InstancedMesh(cap, new THREE.MeshBasicMaterial({ color: 0xffffff }), places.length), c = new THREE.Color();
    places.forEach((m, i) => { caps.setMatrixAt(i, m); caps.setColorAt(i, c.setRGB(...tints[i % 3]).multiplyScalar(.55 + (i % 7) * .06)); });
    caps.frustumCulled = false;
    group.add(caps);
  } else if (surfType === 'moon') {                         // blocs rocheux et débris d'anciennes épaves
    group.add(scatter(new THREE.DodecahedronGeometry(1, 0), std({ color: 0x4c4a52 }), Math.round(520 * k), (d, x, z, y, r) => {
      const s = 1 + Math.pow(r(), 4) * 12;
      d.position.set(x, y + s * .25, z); d.rotation.set(r() * 6, r() * 6, r() * 6); d.scale.setScalar(s); return true;
    }));
    const hull = mergeGeometries([new THREE.BoxGeometry(2, .5, 6), new THREE.BoxGeometry(.4, 3, .8).translate(.6, 1.2, -1.6), new THREE.CylinderGeometry(.6, .9, 2, 8).rotateX(Math.PI / 2).translate(-.4, .4, 3)]);
    group.add(scatter(hull, new THREE.MeshStandardMaterial({ color: 0x788094, metalness: .8, roughness: .35, flatShading: true }), 40, (d, x, z, y, r) => {
      d.position.set(x, y, z); d.rotation.set((r() - .5) * .9, r() * 6, (r() - .5) * .9); d.scale.setScalar(3 + r() * 14); return true;
    }));
  } else if (surfType === 'ice') {
    const crystal = new THREE.OctahedronGeometry(1, 0).scale(.55, 2.3, .55).translate(0, 1.6, 0);
    group.add(scatter(crystal, new THREE.MeshStandardMaterial({ color: 0x6ad8ff, emissive: 0x0a4a70, metalness: .5, roughness: .12, flatShading: true }), Math.round(520 * k), (d, x, z, y, r) => {
      d.position.set(x, y - 1, z); d.rotation.set((r() - .5) * .7, r() * 6, (r() - .5) * .7); d.scale.setScalar(1.2 + Math.pow(r(), 4) * 11); return true;
    }));
  } else {                                                  // cité-nuage : tours et plateformes
    const tower = mergeGeometries([new THREE.CylinderGeometry(1, .45, 6, 8).translate(0, -3, 0), new THREE.CylinderGeometry(1.25, 1, .5, 8), new THREE.CylinderGeometry(.16, .3, 1.6, 6).translate(0, 1, 0)]);
    const towers = [];
    group.add(scatter(tower, new THREE.MeshStandardMaterial({ color: 0x5a5470, metalness: .7, roughness: .35, flatShading: true }), 46, (d, x, z, y, r) => {
      if (Math.abs(x) < 120 && z > -100) return false;
      const s = 14 + r() * 38, ty = -30 + r() * 80;
      d.position.set(x * .8, ty, z * .8); d.rotation.set(0, r() * 6, 0); d.scale.set(s, s * (.9 + r()), s);
      towers.push([x * .8, ty, z * .8, s]); return true;
    }));
    const lights = [];
    for (const [x, y, z, s] of towers) lights.push(paint(hoop(s * 1.27, .5, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(x, y, z), Math.abs(x + z) % 2 < 1 ? C.CY : C.MG), paint(ball(1.2, x, y + s * 2.6, z, 6, 5), C.RD));
    if (lights.length) group.add(new THREE.Mesh(mergeGeometries(lights), neonMaterial()));
  }
}
function buildBase(group) {
  const h = [], n = [];
  h.push(paint(new THREE.CylinderGeometry(30, 34, 6, 8).translate(0, PAD_Y - 5, 0), C.H1));
  h.push(paint(new THREE.CylinderGeometry(27, 27, 1, 40).translate(0, PAD_Y - 1.6, 0), C.H3));
  for (const [r, col] of [[24, C.CY], [15, C.OR], [6, C.CY]]) n.push(paint(new THREE.TorusGeometry(r, .22, 4, 64).rotateX(Math.PI / 2).translate(0, PAD_Y - .9, 0), col.map(v => v * .5)));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 33, z = Math.sin(a) * 33;
    h.push(paint(bar([x, PAD_Y - 6, z], [x, PAD_Y + 8, z], 1.1), C.H2));
    n.push(paint(ball(1.5, x, PAD_Y + 9.4, z), C.OR));
  }
  const r = seeded(surfSeed + 3), warm = surfType === 'ice' ? C.CY : [3, 1.8, .5];
  const spots = [[-72, -20], [-64, 34], [68, -36], [78, 18], [-30, -74], [34, -82], [-104, -52], [108, -70]];
  surfBuildings = [];
  spots.forEach(([x, z], i) => {
    const w = 16 + r() * 16, hh = 9 + r() * (i > 5 ? 30 : 14), d = 14 + r() * 12, y = heightAt(x, z);
    if (surfType !== 'gas') surfBuildings.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + hh });
    h.push(paint(box(w, hh, d, x, y + hh / 2, z), i % 3 ? C.H1 : C.HR), paint(box(w * .6, 3, d * .6, x, y + hh + 1.5, z), C.H2));
    for (let k = 0; k < 14; k++) n.push(paint(box(1.4, .9, .3, x - w / 2 + 2 + r() * (w - 4), y + 2 + r() * (hh - 3), z + d / 2 + .1), r() < .7 ? warm : C.CY));
    n.push(paint(bar([x - w / 2, y + hh + .2, z + d / 2], [x + w / 2, y + hh + .2, z + d / 2], .25), i % 2 ? C.MG : C.CY), paint(ball(.6, x, y + hh + 5, z), C.RD));
  });
  meshPair(group, h, n);
  surfBeam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 900, 16, 1, true).translate(0, 450, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying float vY; varying vec3 vN, vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(vec3(1.,.55,.12) * f * max(1. - vY/900., 0.) * .7, 1.); }`
  }));
  surfBeam.position.y = PAD_Y;
  group.add(surfBeam);
  surfCrates = [];
  for (let i = 0; i < 6; i++) {
    const c = crateModel();
    c.scale.setScalar(2.4);
    c.userData.home = new V3(-17 + (i % 3) * 3.4, PAD_Y + .3, 9 + Math.floor(i / 3) * 3.4);
    c.position.copy(c.userData.home);
    group.add(c);
    surfCrates.push(c);
  }
}
function buildMotes() {                 // neige, braises ou pollen autour de la caméra
  const colors = { ice: [1.1, 1.3, 1.6], lava: [3, .8, .1], desert: [.9, .55, .3], terra: [.5, .8, .55], gas: [1.2, .6, .7], ocean: [.5, 1.2, 1.4], bio: [1.3, .5, 2.4], moon: [.35, .35, .42] };
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = rand(0, 300);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCam: { value: new V3() }, uT: { value: 0 }, uFall: { value: surfType === 'ice' ? 16 : surfType === 'lava' ? -9 : 2 }, uColor: { value: new THREE.Color(...colors[surfType]) }, uPx: pointScale },
    vertexShader: /* glsl */`
      uniform vec3 uCam; uniform float uT, uFall, uPx; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(uT*.7 + position.y)*6., -uT*uFall, cos(uT*.6 + position.x)*6.);
        p = mod(p - uCam + 150., 300.) - 150. + uCam;
        vec4 mv = viewMatrix*vec4(p,1.);
        vA = smoothstep(6., 25., -mv.z) * (1. - smoothstep(90., 150., -mv.z));
        gl_PointSize = clamp(.42*uPx / max(-mv.z, 1.), 1.5, 9.);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; varying float vA; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(uColor*smoothstep(1.,.1,r)*vA*.55, 1.); }`
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

function disposeSurface() {
  if (!surfGroup) return;
  surf.remove(surfGroup);
  surfGroup.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== groundMat && o.material !== waterMat && o.material !== cloudSeaMat) o.material.dispose(); });
  surfGroup = null;
}
function buildSurface(planet) {
  disposeSurface();
  surfType = planet.type;
  surfSeed = Math.round(planet.seed * 10);
  const b = BIOMES[surfType], sunDir = new V3(...b.sunDir).normalize();
  const u = skyMat.uniforms;
  u.uTop.value.setRGB(...b.top); u.uHor.value.setRGB(...b.horizon); u.uSunCol.value.setRGB(...b.sun); u.uSunDir.value.copy(sunDir);
  u.uStars.value = b.stars; u.uAurora.value = b.aurora || 0; u.uRing.value = b.ring || 0;
  const g = groundUniforms;
  g.uSunDir.value.copy(sunDir); g.uSunCol.value.setRGB(...b.sun).multiplyScalar(1.05);
  g.uSky.value.setRGB(...b.horizon).multiplyScalar(.6).add(tmpColor.setRGB(...b.top));
  g.uBounce.value.set(b.amb[1]).multiplyScalar(.5);
  g.uFog.value.setRGB(...b.horizon); g.uDensity.value = b.fog; g.uSnow.value = surfType === 'ice' ? 1 : 0;
  surf.fog.color.setRGB(...b.horizon); surf.fog.density = b.fog * 1.25;
  surfSun.position.copy(sunDir); surfSun.color.setRGB(...b.sun); surfSun.intensity = 1.8;
  surfHemi.color.set(b.amb[0]); surfHemi.groundColor.set(b.amb[1]);
  surf.environment = envRT?.texture || null;
  surf.environmentIntensity = 2.5;

  surfGroup = new THREE.Group();
  if (surfType === 'gas') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), cloudSeaMat);
    sea.position.y = -95;
    surfGroup.add(sea);
  } else {
    surfGroup.add(terrainMesh());
    if (surfType === 'terra' || surfType === 'ocean') {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), waterMat);
      water.position.y = 1.2;
      surfGroup.add(water);
    }
  }
  addProps(surfGroup);
  buildBase(surfGroup);
  surfMotes = buildMotes();
  surfGroup.add(surfMotes);
  surf.add(surfGroup);
}
function updateSurface(dt, time) {
  skyMat.uniforms.uT.value = time;
  groundUniforms.uT.value = time;
  skyDome.position.copy(camera.position);
  if (surfBeam) surfBeam.visible = mode !== 'landed' && Math.hypot(camera.position.x, camera.position.z) > 130;
  if (surfMotes) { surfMotes.material.uniforms.uT.value = time; surfMotes.material.uniforms.uCam.value.copy(camera.position); }
}
