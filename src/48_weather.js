/* ============================================================ Le temps qu'il fait : heure du jour, pluie, orage, neige, sable, cendres, nuages traversés */
/* chaque visite d'une planète change d'ambiance ; la première est toujours claire. Les valeurs remplacent celles de BIOMES. */
const MOODS = {
  terra: {
    soir:  { label: 'Crépuscule', sunDir: [.88, .17, .30], sun: [1.0, .55, .27], power: 4.0, top: [.050, .075, .22], horizon: [.78, .36, .20], fog: .00040, amb: [0xd8a088, 0x4a3a34], hemi: .95, cloud: .47, stars: .25, mist: [.95, .62, .42] },
    orage: { label: 'Orage', sunDir: [.52, .62, .34], sun: [.72, .82, 1.0], power: 1.35, top: [.040, .055, .078], horizon: [.150, .182, .215], fog: .00078, amb: [0x8c9cb4, 0x3c4038], hemi: 1.35, cloud: .27, moon: null, rain: 1, bolt: 1, mist: [.42, .48, .55] }
  },
  lava: { cendres: { label: 'Pluie de cendres', horizon: [.17, .052, .026], top: [.030, .017, .015], fog: .00098, power: 3.4, cloud: .30, stars: 0, ash: 1, bolt: .8, mist: [.34, .12, .06] } },
  desert: {
    soir:  { label: 'Crépuscule', sunDir: [-.90, .15, .18], sun: [1.0, .50, .24], power: 4.4, top: [.075, .070, .19], horizon: [.80, .30, .14], fog: .00042, amb: [0xe09a80, 0x5a3226], hemi: .75, cloud: .52, stars: .4 },
    sable: { label: 'Tempête de sable', sunDir: [-.62, .58, .20], sun: [1.0, .70, .42], power: 2.0, top: [.27, .150, .080], horizon: [.56, .30, .145], fog: .00165, amb: [0xe0a070, 0x7a4a2c], hemi: 1.35, cloud: 1.2, moon: null, sand: 1, mist: [.80, .44, .22] }
  },
  ice: { blizzard: { label: 'Blizzard', sunDir: [.60, .50, -.40], sun: [.86, .93, 1.0], power: 1.5, top: [.120, .165, .235], horizon: [.31, .385, .47], fog: .00160, stars: 0, aurora: 0, moon: null, cloud: .30, amb: [0xb8ccea, 0x8a98b0], hemi: 1.25, snow: 1, mist: [.75, .84, .95] } },
  ocean: {
    orage: { label: 'Orage', sunDir: [-.50, .60, .34], sun: [.70, .86, .95], power: 1.4, top: [.026, .058, .078], horizon: [.115, .185, .205], fog: .00072, amb: [0x80a4b0, 0x2a4440], hemi: 1.3, cloud: .27, moon: null, rain: 1, bolt: 1, mist: [.36, .48, .52] },
    soir:  { label: 'Crépuscule', sunDir: [-.88, .16, .26], sun: [1.0, .52, .32], power: 4.0, top: [.040, .070, .23], horizon: [.82, .36, .26], fog: .00034, amb: [0xe0a0a0, 0x2c4a50], hemi: .85, cloud: .48, stars: .25 }
  },
  bio: { spores: { label: 'Nuée de spores', horizon: [.12, .20, .30], top: [.022, .022, .090], fog: .00092, power: 2.6, cloud: .46, spores: 1, mist: [.30, .55, .75] } },
  gas: { orage: { label: 'Orage', horizon: [.40, .24, .22], top: [.050, .034, .110], power: 2.2, cloud: .40, fog: .00040, bolt: 1.4 } }
};
/* crépuscule et nuit : tirés de l'ambiance de jour, pour les mondes qui n'en ont pas de propres */
function duskOf(b) { return { label: 'Crépuscule', sunDir: [-.88, .16, .26], sun: [1.0, .52, .28], power: b.power * .92, top: b.top.map((v, i) => v * .55 + [.018, .022, .075][i]), horizon: b.horizon.map((v, i) => v * .42 + [.42, .17, .085][i]), hemi: b.hemi * .8, stars: Math.max(b.stars, .35), ...(b.moon ? { moon: b.moon } : {}) }; }
function nightOf(b, type) {
  const m = b.moon || [.42, .46, .22, [.75, .80, .92]], d = new V3(m[0], m[1], -.62).normalize(), hot = type === 'lava';
  return { label: 'Nuit', night: 1, sunDir: [d.x, d.y, d.z], moon: m, sun: [.56, .70, 1.0], power: type === 'moon' ? .5 : 1.25, top: hot ? [.010, .006, .010] : [.0035, .0065, .020], horizon: hot ? [.075, .024, .014] : b.horizon.map((v, i) => v * .035 + [.010, .021, .046][i]),
           amb: [hot ? 0x8a5a60 : 0x6a88c8, hot ? 0x5a2414 : 0x222c44], hemi: hot ? .9 : .72, stars: 1.5, aurora: b.aurora ? 1.6 : 0, fog: b.fog * .9, expo: hot ? 1 : 1.12, mist: null };
}
/* l'heure locale dépend de l'endroit survolé : le soleil est-il levé au-dessus de ce point de la planète ? */
const dayE = p => tmp4.subVectors(player.pos, p.pos).normalize().dot(tmp3.copy(sunOf(p.pos).pos).sub(p.pos).normalize());
function dayTime(p, was) { const e = dayE(p), k = was === undefined ? 0 : .05; return e < -.12 + (was === 'nuit' ? k : -k) ? 'nuit' : e < .20 + (was === '' ? -k : k) ? 'soir' : ''; }
const weather = { tod: '', mood: '', b: null, bolt: 0, next: 6, flash: 0, wet: 0, force: null, fade: 1 };
function pickMood(planet) {
  weather.tod = weather.force !== null ? (['soir', 'nuit'].includes(weather.force) ? weather.force : '') : dayTime(planet);
  const keys = ['', ...Object.keys(MOODS[planet.type] || {}).filter(k => k !== 'soir')], v = (G.visits ||= {}), n = v[planet.id] || 0;
  weather.mood = weather.force !== null ? weather.force : keys[n ? 1 + (n - 1) % keys.length : 0] || '';
  if (weather.tod) weather.mood = weather.tod;
  if (!weather.tod && !MOODS[planet.type]?.[weather.mood]) weather.mood = '';
}
const countVisit = p => { (G.visits ||= {})[p.id] = (G.visits[p.id] || 0) + 1; };       // une visite ne compte qu'une fois arrivé
function biomeNow() {
  const b = BIOMES[surfType], own = MOODS[surfType]?.[weather.mood];
  return weather.b = { ...b, ...(own || (weather.mood === 'soir' ? duskOf(b) : weather.mood === 'nuit' ? nightOf(b, surfType) : {})) };
}
const moodLabel = () => weather.b?.label ? ' · ' + weather.b.label : '';

/* ---------- Précipitations : traits étirés par la vitesse relative, enroulés autour de la caméra ---------- */
const RAIN_N = { low: 380, medium: 950, ultra: 1900 };
const PRECIP = {                                             // boîte, vent, largeur, obturateur, teinte, opacité, nombre
  rain:   { box: 32, wind: [5, -34, 3], wid: .0075, shut: .026, col: [.50, .60, .74], op: .05, a: .34, n: 1.8 },
  snow:   { box: 52, wind: [19, -5.5, 8], wid: .042, shut: .020, col: [.95, 1.02, 1.12], op: .5, a: .75, n: 1 },
  sand:   { box: 60, wind: [38, -1.5, 14], wid: .024, shut: .036, col: [.86, .48, .24], op: .5, a: .50, n: .9 },
  ash:    { box: 64, wind: [3.5, -4.2, 2], wid: .060, shut: .012, col: [.17, .145, .135], op: .9, a: .85, n: .8, ember: 1 },
  spores: { box: 64, wind: [1.2, .5, .8], wid: .055, shut: .010, col: [.25, 1.25, 1.35], op: 0, a: .65, n: .6, ember: .5 }
};
let precip = null, puffs = [];
function buildPrecip(kind) {
  const o = PRECIP[kind], n = Math.round(RAIN_N[settings.quality] * o.n), g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4);
  for (let i = 0; i < A.length; i++) A[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uCam: { value: new V3() }, uWind: { value: new V3(...o.wind) }, uCamV: { value: new V3() }, uT: { value: 0 }, uBox: { value: o.box }, uP: { value: new THREE.Vector4(o.wid, o.shut, o.op, o.a) }, uCol: { value: new THREE.Color(...o.col) }, uEmber: { value: o.ember || 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aO; uniform vec3 uCam, uWind, uCamV; uniform float uT, uBox; uniform vec4 uP; varying vec2 vQ; varying float vA, vR, vK;
      void main(){
        vec3 v = uWind*(.7 + .6*aO.w), p = aO.xyz*uBox + v*uT + vec3(sin(uT*1.3 + aO.w*40.), sin(uT*.9 + aO.x*40.)*.4, cos(uT*1.1 + aO.y*40.))*.05*uBox*step(.02, uP.x);
        p = mod(p - uCam + uBox*.5, uBox) - uBox*.5 + uCam;
        vec3 to = p - cameraPosition; float d = length(to); vec3 rel = (v - uCamV)*uP.y; float w = max(uP.x*(.6 + .8*aO.x), d*.00075), L = clamp(length(rel)*.5, w, uBox*.09);
        vec3 ax = length(rel) > 1e-4 ? normalize(rel) : vec3(0.,1.,0.), sd = normalize(cross(ax, to/d) + vec3(1e-5));
        vK = L/w; if (L <= w*1.6) { sd = normalize(cross(vec3(0.,1.,0.), to)); ax = normalize(cross(to, sd)); }
        vQ = position.xy; vR = aO.w; vA = smoothstep(1.6, 6., d)*(1. - smoothstep(uBox*.34, uBox*.5, d))*min(1., uP.x*(.6 + .8*aO.x)/(d*.00075) + .25);
        gl_Position = projectionMatrix*viewMatrix*vec4(p + ax*position.y*L + sd*position.x*w, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform vec4 uP; uniform float uEmber, uT; varying vec2 vQ; varying float vA, vR, vK;
      void main(){ float y = max(abs(vQ.y)*vK - vK + 1., 0.), a = smoothstep(0., .8, 1. - vQ.x*vQ.x - y*y)*mix(1., 1. - vQ.y*vQ.y, step(2., vK))*vA*uP.w; vec3 c = uCol;
        if (uEmber > 0. && fract(vR*37.) < .22*uEmber) c = mix(c, vec3(3.2,.85,.12), step(.9, uEmber)*(.5 + .5*sin(uT*7. + vR*90.)));
        gl_FragColor = vec4(c*a, a*uP.z); }`
  });
  precip = new THREE.Mesh(g, m); precip.frustumCulled = false; precip.renderOrder = 6;
  return precip;
}

/* ---------- Masses de vapeur : nuages bas à traverser, brume du soir, rafales ---------- */
const puffShader = {
  vertexShader: /* glsl */`
    attribute vec4 aP; uniform vec3 uCam, uWind, uRange, uSunDir; uniform float uT; varying vec2 vQ; varying float vF, vSd, vS, vUp;
    void main(){ vec3 p = aP.xyz; p.xz += uWind.xz*uT; p.xz = mod(p.xz - uCam.xz + uRange.x, uRange.x*2.) - uRange.x + uCam.xz; float s = aP.w;
      vec3 tv = cameraPosition - p; float d = length(tv); tv /= d; vec3 rt = normalize(cross(vec3(0.,1.,0.), tv)), up = cross(tv, rt);
      vQ = position.xy; vSd = fract(aP.x*.0173 + aP.z*.0091)*40.; vS = max(dot(-tv, uSunDir), 0.); vUp = dot(rt*position.x + up*position.y, uSunDir);
      vF = smoothstep(s*.10, s*.75, d)*(1. - smoothstep(uRange.x*.62, uRange.x*.96, d))*(1. - smoothstep(.30, .72, abs(tv.y)));
      gl_Position = projectionMatrix*viewMatrix*vec4(p + (rt*position.x*uRange.y + up*position.y*uRange.z)*s, 1.); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uCol, uSunCol; uniform float uA, uT, uFlash; varying vec2 vQ; varying float vF, vSd, vS, vUp; ${NOISE}
    void main(){ float r = length(vQ); if (r > 1.) discard; vec3 q = vec3(vQ*1.9 + vSd, vSd + uT*.03);
      float n = noise(q)*.46 + noise(q*2.2)*.27 + noise(q*4.9)*.17 + noise(q*10.5)*.10, body = smoothstep(1., .25, r) + (n - .5)*1.5, a = smoothstep(.18, .78, body)*smoothstep(1., .72, r)*vF*uA;
      if (a < .004) discard; vec3 c = uCol*(.72 + .55*n) + uSunCol*(.10 + .20*smoothstep(-.6, .8, vUp + (n - .5)*1.4) + .55*pow(vS, 7.)*(1.2 - a)); c += vec3(.55,.65,1.)*uFlash;
      gl_FragColor = vec4(c*a, a); }`
};
const PUFF_N = { low: 5, medium: 11, ultra: 20 };
function buildPuffs(o) {                                     // o : { y, s, range, flat, a, col, wind, n, ground }
  const n = Math.round(PUFF_N[settings.quality] * (o.n || 1)), g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) A.set([rand(-o.range, o.range), rand(...o.y), rand(-o.range, o.range), rand(...o.s)], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ ...puffShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uCam: { value: new V3() }, uWind: { value: new V3(...o.wind) }, uRange: { value: new V3(o.range, 1.5, o.flat) }, uSunDir: groundUniforms.uSunDir, uSunCol: groundUniforms.uSunCol, uCol: { value: new THREE.Color(...o.col) }, uA: { value: o.a }, uT: { value: 0 }, uFlash: { value: 0 } } });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; puffs.push(mesh); surfGroup.add(mesh);
}

/* ---------- Éclairs : un tracé brisé et ses branches, reconstruit à chaque coup ---------- */
const BOLT_SEG = 90, stormGeo = new THREE.BufferGeometry(), stormPos = new Float32Array(BOLT_SEG * 12), stormUv = new Float32Array(BOLT_SEG * 12);
{ const idx = []; for (let i = 0; i < BOLT_SEG; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); stormGeo.setIndex(idx);
  stormGeo.setAttribute('position', new THREE.BufferAttribute(stormPos, 3).setUsage(THREE.DynamicDrawUsage)); stormGeo.setAttribute('aQ', new THREE.BufferAttribute(stormUv, 3).setUsage(THREE.DynamicDrawUsage)); }
const stormBolt = new THREE.Mesh(stormGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uI: { value: 0 } },
  vertexShader: 'attribute vec3 aQ; varying vec3 vQ; void main(){ vQ = aQ; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform float uI; varying vec3 vQ; void main(){ float x = abs(vQ.x), k = exp(-x*x*220.)*9. + exp(-x*7.)*.55*(1.-x); gl_FragColor = vec4(vec3(.62,.72,1.)*k*vQ.y*uI, 1.); }' }));
stormBolt.frustumCulled = false; stormBolt.visible = false; stormBolt.renderOrder = 4; surf.add(stormBolt);
function stormStrike() {
  const yaw = Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]) + rand(-.75, .75) + (Math.random() < .25 ? Math.PI : 0), dist = rand(650, 1900), below = surfType === 'gas';
  const x = eyeCam.position.x + Math.sin(yaw) * dist, z = eyeCam.position.z + Math.cos(yaw) * dist, y1 = below ? -80 : heightAt(x, z), y0 = below ? 300 : 620;
  let n = 0; const side = new V3(Math.cos(yaw), 0, -Math.sin(yaw));
  const seg = (a, b, w, k) => { if (n >= BOLT_SEG) return; [[a, -1], [a, 1], [b, -1], [b, 1]].forEach(([p, s], i) => { const o = (n * 4 + i) * 3; stormPos.set([p.x + side.x * s * w, p.y, p.z + side.z * s * w], o); stormUv.set([s, k, 0], o); }); n++; };
  const path = (p, end, steps, w, k, split) => { let a = p.clone(); for (let i = 1; i <= steps && n < BOLT_SEG; i++) { const t = i / steps, b = p.clone().lerp(end, t), j = (1 - t) * dist * .035 + 5; if (i < steps) b.addScaledVector(side, rand(-j, j)).y += rand(-j, j) * .4; seg(a, b, w * (1 - t * .4), k);
    if (split && Math.random() < .28) path(b, b.clone().addScaledVector(side, rand(-1, 1) * dist * .16).add(tmp.set(0, -rand(60, 200), 0)), 7, w * .6, k * .4, false); a = b; } };
  path(new V3(x + rand(-160, 160), y0, z), new V3(x, y1, z), 24, dist * .012, 1, true);
  stormGeo.setDrawRange(0, n * 6); stormGeo.attributes.position.needsUpdate = stormGeo.attributes.aQ.needsUpdate = true;
  weather.bolt = .55; weather.flash = clamp(1.25 - dist / 2400, .35, 1); skyMat.uniforms.uBolt.value.set(x - eyeCam.position.x, 220, z - eyeCam.position.z, 0).normalize();
  Sound.fx.thunder(dist / 420, clamp(1.2 - dist / 2200, .25, 1));
}

/* ---------- Gaine de plasma de l'entrée en atmosphère ---------- */
const sheathMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
  vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: /* glsl */`uniform float uT, uK; varying vec3 vP, vN, vV; ${NOISE}
    void main(){ float u = clamp((vP.z + 6.4)/18., 0., 1.), a = atan(vP.y, vP.x); vec3 q = vec3(cos(a)*3.2, sin(a)*3.2, vP.z*.20 - uT*15.);
      float n = noise(q)*.55 + noise(q*vec3(2.6,2.6,1.4) + 9.)*.30 + noise(q*vec3(6.,6.,2.) + 3.)*.15, st = smoothstep(.42 + u*.22, .80, n), f = pow(1. - abs(dot(normalize(vN), vV)), 1.4), nose = exp(-u*16.);
      vec3 c = mix(vec3(1.5,1.05,.70), vec3(1.6,.36,.06), smoothstep(0.,.22,u)); c = mix(c, vec3(.85,.07,.10), smoothstep(.2,.9,u));
      gl_FragColor = vec4(c*uK*(st*(.18 + .8*f)*pow(1.-u, 1.4)*.62 + nose*(.35 + .5*n) + f*.10*exp(-u*3.)), 1.); }` });
const sheath = new THREE.Mesh(new THREE.LatheGeometry([[.02, -6.4], [.9, -6.0], [1.9, -5.1], [2.9, -3.2], [3.7, -.4], [4.3, 3.5], [4.7, 7.5], [4.8, 11.5]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2), sheathMat);
sheath.scale.set(1.35, .8, 1); sheath.visible = false; sheath.frustumCulled = false; sheath.renderOrder = 7; shipRoot.add(sheath);

function buildWeather() {                                    // appelé une fois le paysage posé
  const b = weather.b; precip = null; puffs = []; weather.next = rand(3, 7); weather.flash = weather.bolt = 0; stormBolt.visible = false;
  const kind = ['rain', 'snow', 'sand', 'ash', 'spores'].find(k => b[k]); weather.kind = kind || '';
  if (kind) surfGroup.add(buildPrecip(kind));
  groundUniforms.uWet.value = b.rain ? 1 : 0;
  const sky = tmpColor.setRGB(...b.horizon), dark = b.rain ? .55 : b.ash ? .5 : .8, col = [sky.r * dark + b.top[0] * .4, sky.g * dark + b.top[1] * .4, sky.b * dark + b.top[2] * .4];
  if (surfType !== 'moon' && b.cloud < 1) buildPuffs({ y: [330, 470], s: [150, 330], range: 1900, flat: .42, a: b.rain || b.snow ? .85 : .62, col, wind: [9, 0, 4], n: b.cloud < .4 ? 1.5 : 1 });
  if (b.mist && surfType !== 'gas') { const fast = b.sand || b.snow; buildPuffs({ y: fast ? [6, 60] : [8, 26], s: fast ? [40, 90] : [70, 150], range: fast ? 260 : 620, flat: fast ? .55 : .22, a: fast ? .38 : b.rain ? .30 : .26, col: b.mist.map((v, i) => v * .55 + b.horizon[i] * .3), wind: b.sand ? [36, 0, 13] : b.snow ? [22, 0, 9] : [2.4, 0, 1], n: .8 }); }
}
function updateWeather(dt, time) {
  const b = weather.b; if (!b) return;
  if (precip) { const u = precip.material.uniforms; u.uT.value += dt; u.uCam.value.copy(eyeCam.position); u.uCamV.value.copy(foot.on ? tmp.set(0, 0, 0) : player.vel); precip.visible = eyeCam.position.y < 430; }
  if (b.bolt && (weather.next -= dt * b.bolt) <= 0) { weather.next = Math.random() < .3 ? rand(.3, .8) : rand(4, 11); stormStrike(); }
  weather.bolt = Math.max(0, weather.bolt - dt); const age = .55 - weather.bolt, on = weather.bolt > 0 ? (age < .09 || (age > .15 && age < .24) ? 1 : .35 * Math.exp(-(age - .2) * 6)) : 0, f = on * weather.flash;
  stormBolt.visible = weather.bolt > 0; stormBolt.material.uniforms.uI.value = on; skyMat.uniforms.uBolt.value.w = f; surfHemi.intensity = b.hemi * (1 + 2.4 * f);
  for (const p of puffs) { const u = p.material.uniforms; u.uT.value += dt; u.uCam.value.copy(eyeCam.position); u.uFlash.value = f * .5; }
  if (b.rain && foot.on && Math.random() < dt * 40) { const x = camera.position.x + rand(-9, 9), z = camera.position.z + rand(-9, 9), y = foot.place.ground(x, z); sparks.spawn(x, y + .05, z, rand(-.6, .6), rand(1, 2.2), rand(-.6, .6), .16, .018, .5, .6, .75, 1); }
}
let sheathT = 0;
hook('always', (g, dt) => {
  const k = air.heat; sheath.visible = k > .03 && shipBody.visible;
  if (sheath.visible) { sheathMat.uniforms.uK.value = k * .7; sheathMat.uniforms.uT.value = sheathT += dt; lightFlash(0, tmp.set(0, 1.2, -6).applyQuaternion(player.q).add(player.pos), 1, .42, .12, 90 * k, 3);
    if (Math.random() < dt * 60 * k) { tmp.set(rand(-3, 3), rand(-1.5, 1.5), -4).applyQuaternion(player.q).add(player.pos); sparks.spawn(tmp.x, tmp.y, tmp.z, player.vel.x * .45 + rand(-9, 9), player.vel.y * .45 + rand(-9, 9), player.vel.z * .1 + rand(-12, 12), rand(.2, .6), rand(.05, .14), 3, 1.1, .25, .4); } }
  const w = env === 'surface' && weather.b && (mode === 'flight' || mode === 'foot' || mode === 'landed') ? weather.kind : ''; Sound.weather(w, foot.on ? 1 : .6);
});
