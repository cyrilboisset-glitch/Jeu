/* ============================================================ Surfaces planétaires : relief, ciel, eau, végétation, bases */
/* brume : même loi partout, du sol aux bâtiments */
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1. - exp(-pow(vFogDepth*fogDensity, 1.6));
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  #ifdef ND_FOGSUN
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ndFogCol(fogColor), fogFactor);
  #else
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif
#endif`;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const surf = new THREE.Scene();
const surfSun = new THREE.DirectionalLight(0xffffff, 2.4);
const surfHemi = new THREE.HemisphereLight(0x88bbff, 0x223322, 1.4);
surf.add(surfSun, surfSun.target, surfHemi);
surf.fog = new THREE.FogExp2(0x000000, .0004);
function shadowLight(light, half, far, res) {
  const c = light.shadow.camera;
  light.castShadow = true;
  c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = far;
  light.shadow.mapSize.set(res, res); light.shadow.bias = -.0006; light.shadow.normalBias = half / res * 3.2; light.shadow.radius = 2.2;
  c.updateProjectionMatrix();
}
/* la zone d'ombre suit le centre d'intérêt, calée sur la grille de la carte d'ombre pour ne pas scintiller */
const shX = new V3(), shY = new V3(), shC = new V3();
function followShadow(light, dir, center, dist) {
  const texel = light.shadow.camera.right * 2 / light.shadow.mapSize.x;
  shX.set(0, 1, 0).cross(dir).normalize(); shY.crossVectors(dir, shX);
  const a = Math.round(center.dot(shX) / texel) * texel, b = Math.round(center.dot(shY) / texel) * texel;
  shC.copy(dir).multiplyScalar(center.dot(dir)).addScaledVector(shX, a).addScaledVector(shY, b);
  light.target.position.copy(shC); light.position.copy(shC).addScaledVector(dir, dist);
  light.target.updateMatrixWorld(); light.updateMatrixWorld();
}
function castAll(group, cast = true) {                    // tout ce qui est éclairé porte et reçoit une ombre
  group.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.castShadow = cast && !o.material.transparent && !o.userData.noCast; o.receiveShadow = true; } });
}

/* top/horizon : ciel ; sun : lumière ; amb : [ciel, sol] ; cloud : seuil de couverture ; moon : [azimut, hauteur, rayon, teinte] */
const BIOMES = {
  terra: { top: [.030, .115, .36], horizon: [.36, .54, .70], sun: [1.0, .87, .68], power: 4.4, sunDir: [.72, .46, .34], fog: .00030, stars: 0, amb: [0xa8c8f0, 0x5a5a3c], hemi: 1.15, cloud: .49, moon: [-.55, .50, .16, [.62, .60, .58]],
           flat: [[.048, .088, .018], [.150, .145, .040]], rock: [.17, .150, .125], high: [.74, .79, .86], low: [.36, .29, .17], band: [2.2, 5.5, 112, 146] },
  lava:  { top: [.030, .012, .012], horizon: [.30, .085, .030], sun: [1.0, .56, .32], power: 3.0, sunDir: [-.6, .26, -.75], fog: .00046, stars: .12, amb: [0x9a5040, 0x6a2a14], hemi: 1.0, cloud: .42,
           flat: [[.030, .027, .027], [.075, .058, .052]], rock: [.050, .042, .040], high: [.15, .135, .13], low: [.020, .015, .014], band: [2, 7, 55, 120] },
  desert:{ top: [.075, .125, .26], horizon: [.72, .42, .24], sun: [1.0, .82, .60], power: 4.2, sunDir: [-.82, .36, .20], fog: .00034, stars: 0, amb: [0xf0b890, 0x7a4a2c], hemi: .8, cloud: .60, moon: [.5, .42, .24, [.85, .55, .38]],
           flat: [[.52, .275, .125], [.62, .40, .215]], rock: [.36, .150, .075], high: [.50, .29, .16], low: [.45, .23, .10], band: [-90, -80, 150, 220] },
  ice:   { top: [.006, .022, .085], horizon: [.13, .27, .42], sun: [1.0, .93, .84], power: 3.6, sunDir: [.76, .30, -.50], fog: .00032, stars: .9, aurora: 1, amb: [0x9ab8e8, 0x8a9cb8], hemi: .85, cloud: .60, moon: [-.35, .55, .10, [.7, .8, .95]],
           flat: [[.70, .78, .87], [.54, .68, .82]], rock: [.090, .235, .37], high: [.84, .89, .95], low: [.05, .20, .36], band: [-44, -34, 60, 110] },
  gas:   { top: [.085, .055, .18], horizon: [.76, .47, .33], sun: [1.0, .76, .52], power: 3.4, sunDir: [-.6, .22, -.77], fog: .00022, stars: .25, ring: 1, amb: [0xe0a0a0, 0x7a4038], hemi: .9, cloud: .56 },
  ocean: { top: [.018, .120, .28], horizon: [.36, .62, .66], sun: [1.0, .94, .82], power: 4.4, sunDir: [-.66, .46, .30], fog: .00027, stars: 0, amb: [0x9ae0e8, 0x2a5a54], hemi: .95, cloud: .50, moon: [-.4, .38, .30, [.45, .62, .75]],
           flat: [[.036, .100, .022], [.095, .155, .036]], rock: [.115, .115, .110], high: [.05, .11, .035], low: [.56, .48, .33], band: [3, 7.5, 200, 260] },
  bio:   { top: [.026, .010, .085], horizon: [.20, .095, .33], sun: [.78, .62, 1.0], power: 1.8, sunDir: [-.5, .30, -.81], fog: .00042, stars: .7, aurora: 1, amb: [0x8a6ad8, 0x1a4a4a], hemi: .7, cloud: .52, moon: [.45, .48, .20, [.55, .35, .8]],
           flat: [[.034, .020, .052], [.020, .068, .058]], rock: [.062, .044, .080], high: [.085, .055, .12], low: [.014, .040, .048], band: [-30, -12, 70, 120] },
  moon:  { top: [0, 0, .002], horizon: [.006, .006, .009], sun: [1.0, .98, .94], power: 4.2, sunDir: [.72, .27, -.64], fog: .00006, stars: 1.5, amb: [0x40485a, 0x2a2826], hemi: .62, cloud: 2, moon: [-.42, .40, .26, [.95, .62, .42]],
           flat: [[.155, .150, .145], [.25, .24, .225]], rock: [.115, .110, .105], high: [.27, .26, .25], low: [.11, .105, .10], band: [-40, -10, 60, 110] }
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: new V3() }, uAmb: { value: new THREE.Color() },
              uStars: { value: 0 }, uAurora: { value: 0 }, uRing: { value: 0 }, uT: { value: 0 }, uCloud: { value: .5 }, uMoonD: { value: new V3(0, -1, 0) }, uMoonR: { value: 0 }, uMoonC: { value: new THREE.Color() }, uSoft: { value: 0 } },
  vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTop, uHor, uSunCol, uSunDir, uAmb, uMoonD, uMoonC; uniform float uStars, uAurora, uRing, uT, uCloud, uMoonR, uSoft; varying vec3 vD; ${NOISE}
    void main(){
      vec3 d = normalize(vD);
      float h = max(d.y, 0.), s = max(dot(d, uSunDir), 0.);
      vec3 col = mix(uTop, uHor, exp(-h*3.6));
      vec3 mie = uSunCol*(pow(s, 7.)*.16 + pow(s, 48.)*.38 + pow(s, 420.)*1.1)*(.35 + .65*exp(-h*1.2));
      float veil = 0.;
      if (uStars > .01 && d.y > 0.) {                        // étoiles : deux tailles, scintillement léger
        vec3 g = d*170., c = floor(g); float hh = hash(c); vec3 o = vec3(hash(c+3.), hash(c+7.), hash(c+13.))*.6 + .2;
        col += step(.988, hh)*smoothstep(.16, 0., length(fract(g) - o))*uStars*(.4 + 1.6*fract(hh*913.))*smoothstep(.0,.3,d.y)*mix(vec3(.7,.8,1.), vec3(1.,.85,.7), fract(hh*377.));
      }
      if (uMoonR > 0.) {                                     // la voisine : un vrai globe éclairé
        float c = dot(d, uMoonD);
        if (c > cos(uMoonR*1.02)) {
          vec3 a = normalize(cross(vec3(0.,1.,0.), uMoonD)), b = cross(uMoonD, a); vec2 q = vec2(dot(d,a), dot(d,b))/sin(uMoonR); float r2 = min(dot(q,q), 1.);
          vec3 n = normalize(a*q.x + b*q.y - uMoonD*sqrt(1.-r2)); float lit = smoothstep(-.12, .55, dot(n, normalize(uSunDir + uMoonD*-.25)));
          float t = fbmN(n*2.6 + 4., 5), cr = ridge(n*7. + 2., 3);
          vec3 m = uMoonC*(.42 + .9*t)*(.82 + .25*cr)*lit*1.0;
          float edge = smoothstep(1., .965, r2);
          col = mix(col, col*.45 + m*(.55 + .45*(1. - exp(-h*5.))), edge*(.35 + .65*lit)*smoothstep(.0,.12,d.y));
        }
      }
      if (uRing > .5) {                                      // anneaux de Colosse vus d'en dessous
        float k = dot(d, normalize(vec3(.35,.9,.25))), t = (k - .22)*6.;
        float bands = noise(vec3(k*70., 3., 0.))*.55 + noise(vec3(k*260., 7., 0.))*.45;
        col += vec3(1.,.80,.64)*smoothstep(0.,.12,t)*smoothstep(1.,.8,t)*smoothstep(.25,.75,bands)*.5*smoothstep(.0,.2,d.y);
      }
      if (uAurora > .5 && d.y > .02 && uSoft < .5) {         // aurores : rideaux plissés
        vec2 q = d.xz/(d.y + .25); float a = 0.;
        for (int i=0;i<7;i++) { float f = float(i)/7.; vec2 p = q*(1. + f*.42); float w = noise(vec3(p*1.5 + uT*.02, uT*.05))*2.2; float l = 1. - abs(noise(vec3(p*1.2 + w*.35, 3. + uT*.03))*2. - 1.); a += pow(l, 9.)*(1. - f)*(.6 + .8*noise(vec3(p*13., uT*.25))); }
        col += mix(vec3(.05,.95,.50), vec3(.55,.18,.95), smoothstep(.25,.75,d.y))*a*.17*smoothstep(.04,.25,d.y);
      }
      if (uCloud < 1.5 && d.y > .0) {                        // nuages éclairés : l'écart de densité vers le soleil fait le modelé
        vec2 q = d.xz/(d.y + .10); vec3 p = vec3(q*.62 + vec2(uT*.0035, uT*.002), uT*.0045 + 2.);
        float w = noise(p*.7 + 5.)*.8, n = fbmN(p + w, 5), n2 = fbmN(p + w + vec3(normalize(uSunDir.xz)*.10, 0.), 4);
        float den = smoothstep(uCloud, uCloud + .20, n), lt = clamp(.50 + (n - n2)*4.6, .0, 1.15);
        vec3 shade = uHor*.42 + uAmb*.16, lum = uHor*.38 + uSunCol*.82;
        vec3 cc = mix(shade, lum, lt) + uSunCol*pow(s, 14.)*(1. - den)*1.6;
        den *= smoothstep(.015, .20, d.y); veil = den;
        col = mix(col, cc, den*.94);
        float ci = smoothstep(.50,.80, fbmN(vec3(q.x*.25 + uT*.002, q.y*1.3, 8.), 4)); col = mix(col, uHor*.8 + uSunCol*.35, ci*.30*(1.-den)*smoothstep(.05,.3,d.y)*(1.-uAurora*.7));
      }
      col += mie*(1. - veil*.55);
      if (uSoft < .5) col += uSunCol*smoothstep(.99962,.99982, s)*(1.-veil*.96)*16.;
      col = mix(col, uHor + mie*.6, smoothstep(.006, -.03, d.y));
      if (uSoft > .5) col = mix(col, uAmb*.35, smoothstep(.0, -.25, d.y));
      gl_FragColor = vec4(col, 1.);
    }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), skyMat);
skyDome.frustumCulled = false;
skyDome.renderOrder = -10;
surf.add(skyDome);
const skyEnvScene = new THREE.Scene();
let surfEnv = null;
function bakeSurfaceEnv() {                                 // les coques posées reflètent ce ciel-là
  skyMat.uniforms.uSoft.value = 1;
  const dome = new THREE.Mesh(skyDome.geometry, skyMat);
  skyEnvScene.add(dome);
  const rt = pmrem.fromScene(skyEnvScene, 0, 1, 300);
  skyEnvScene.remove(dome);
  skyMat.uniforms.uSoft.value = 0;
  surfEnv?.dispose(); surfEnv = rt;
  return rt.texture;
}

/* ---------- Sol : matières mêlées selon la pente, l'altitude et le bruit, calculées au pixel ---------- */
const groundUniforms = { uSunDir: { value: new V3() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uDensity: { value: .0004 }, uT: { value: 0 },
  uFlatA: { value: new THREE.Color() }, uFlatB: { value: new THREE.Color() }, uRock: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uBand: { value: new THREE.Vector4() },
  uKind: { value: 0 }, uHt: { value: null }, tNoise: noiseTex };
const FOGSUN = /* glsl */`vec3 ndFogCol(vec3 f){ float s = max(dot(normalize(vW - cameraPosition), uSunDir), 0.); return f + uSunCol*(pow(s, 7.)*.10 + pow(s, 48.)*.16); }`;
const GROUND_KIND = { terra: 0, lava: 1, desert: 2, ice: 3, ocean: 4, bio: 5, moon: 6 };
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0 });
groundMat.defines = { ...groundMat.defines, ND_FOGSUN: '' };
groundMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, groundUniforms);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOcc; varying vec2 vOcc; varying vec3 vW, vWN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOcc = aOcc; vW = (modelMatrix*vec4(position,1.)).xyz; vWN = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSunDir, uSunCol, uFlatA, uFlatB, uRock, uHigh, uLow; uniform vec4 uBand; uniform float uT; uniform int uKind; uniform highp sampler3D tNoise;
      varying vec2 vOcc; varying vec3 vW, vWN; ${FOGSUN}
      float gN(vec3 p){ return texture(tNoise, p/64.).r; }
      float gH(vec3 p, float a, float b){                                             // micro-relief en mètres
        float h = gN(p*.13)*1.5 + gN(p*.41)*.55*a;
        if (b > .01) h += (gN(p*1.35)*.17 + gN(p*4.7)*.05)*b;
        if (uKind == 2) { float w = gN(p*.05)*9.; h += (1. - abs(sin(p.x*1.1 + p.z*.45 + w)))*.10*b*smoothstep(.80,.94,vWN.y); }
        if (uKind == 3) h -= smoothstep(.95,1.,1. - abs(gN(p*.055 + 9.)*2.-1.))*.9*(1.-smoothstep(.8,.95,vWN.y)) - (1. - abs(sin(p.x*.28 - p.z*.5 + gN(p*.06)*11.)))*.16*b*smoothstep(.8,.95,vWN.y);
        if (uKind == 1) h += (1. - abs(gN(p*.33 + 4.)*2.-1.))*.9*a;
        return h; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float gD = length(vW - cameraPosition), gA = 1. - smoothstep(180., 900., gD), gB = 1. - smoothstep(18., 150., gD), gE = max(.06, gD*.0022);
      float g0 = gH(vW, gA, gB);
      vec3 gG = vec3(gH(vW + vec3(gE,0.,0.), gA, gB), gH(vW + vec3(0.,gE,0.), gA, gB), gH(vW + vec3(0.,0.,gE), gA, gB)) - g0; gG /= gE;
      vec3 gn0 = normalize(vWN), gNn = normalize(gn0 - (gG - gn0*dot(gG, gn0))*mix(.30, .62, smoothstep(.86,.6,gn0.y))*(.25 + .75*gA));
      float gL = gN(vW*vec3(.011,.02,.011))*.6 + gN(vW*.047)*.4, gS = gN(vW*.52), gF = gN(vW*3.1);
      vec3 gFlat = mix(uFlatA, uFlatB, smoothstep(.40,.62, gL + (gS-.5)*.16))*(.74 + .30*gS + .26*gF*(.3 + .7*gB));
      float gStr = gN(vec3(vW.xz*.013, vW.y*.55))*.55 + gN(vec3(vW.xz*.03, vW.y*1.9))*.45;
      vec3 gRock = uRock*(.52 + .95*gStr)*(.8 + .4*gF);
      float gHi = smoothstep(uBand.z, uBand.w, vW.y + (gL-.5)*70. + (gS-.5)*14.)*smoothstep(.55,.78, gNn.y);
      float gLo = 1. - smoothstep(uBand.x, uBand.y, vW.y + (gL-.5)*5. + (gS-.5)*2.);
      vec3 gC = mix(gFlat, uHigh*(.86 + .22*gS), gHi);
      gC = mix(gC, uLow*(.78 + .34*gS + .12*gF), gLo);
      float gSl = smoothstep(.80,.66, gn0.y*.62 + gNn.y*.38 + (gS-.5)*.10); gC = mix(gC, gRock, gSl);
      float gRough = .96; vec3 gGlow = vec3(0.);
      if (uKind == 0 || uKind == 4) { float wet = 1. - smoothstep(1.2, 3.1, vW.y); gC *= 1. - wet*.55; gRough -= wet*.62; }          // sable mouillé
      if (uKind == 3) { gRough = mix(.52 + .25*gS, .16, gSl); float sp = step(.80, gN(vW*13.))*gB; gGlow += sp*.10*(1.-gSl); }
      if (uKind == 1) {                                                                // lave : croûte sombre fendue de lumière
        float sh = vW.y + (gN(vW*.10)-.5)*3.2; float lk = 1. - smoothstep(2.3, 3.4, sh);
        vec3 fp = vec3(vW.x*.028 + uT*.010, uT*.035, vW.z*.028 - uT*.006); vec2 wp = vec2(gN(fp*2.), gN(fp*2. + 20.))*1.3; fp.xz += wp;
        float cr = 1. - abs(gN(fp*2.4)*2.-1.), cr2 = 1. - abs(gN(fp*6.5 + 3.)*2.-1.), pool = smoothstep(.56,.74, gN(fp*1.1 + 40.));
        float ht = clamp(pow(cr, 11.)*1.1 + pow(cr2, 9.)*.35 + pool*.75, 0., 1.);
        gC = mix(gC, vec3(.018,.012,.011)*(1. + gS), lk);
        gGlow += (vec3(1.5,.13,.008)*ht + vec3(2.7,1.15,.22)*ht*ht*ht)*lk*1.1;
        float ck = pow(1. - abs(gN(vW*.17 + 11.)*2.-1.), 24.)*smoothstep(12.5, 4., vW.y)*(1.-lk); gGlow += vec3(1.5,.24,.02)*ck*.8*(1.-gSl*.6);
        gGlow += vec3(.55,.09,.012)*exp(-max(sh - 2.8, 0.)*.30)*(1.-lk)*(.4 + .6*gS)*.5;
      }
      if (uKind == 5) { float my = pow(1. - abs(gN(vW*.21 + 3.)*2.-1.), 18.)*smoothstep(.50,.66,gL); gGlow += mix(vec3(.01,.30,.27), vec3(.24,.045,.40), smoothstep(.4,.6,gN(vW*.02+7.)))*my*(.25 + .5*gS)*(.35 + .65*gA); }
      diffuseColor.rgb = gC;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gNn, 0.)).xyz);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= vOcc.x;'))
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vOcc.y*(.62 + .5*smoothstep(.2,1.5,g0)); reflectedLight.indirectSpecular *= vOcc.y;');
};
groundMat.customProgramCacheKey = () => 'nd-ground-1';

const WATER_HEAD = /* glsl */`uniform vec3 uSunDir, uSunCol, uSky, uFog; uniform float uDensity, uT; varying vec3 vW; ${NOISE} ${FOGSUN}
  vec3 ndHaze(vec3 c, float dist){ return mix(c, ndFogCol(uFog), 1. - exp(-pow(dist*uDensity, 1.6))); }`;
const waterMat = new THREE.ShaderMaterial({
  uniforms: groundUniforms,
  vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    ${WATER_HEAD} uniform sampler2D uHt;
    float wv(vec2 p){ return noise(vec3(p*.030 + uT*.055, uT*.07))*2.4 + noise(vec3(p.yx*.085 - uT*.10, uT*.12))*1.05 + noise(vec3(p*.24 + uT*.26, uT*.2))*.36 + noise(vec3(p.yx*.73 - uT*.4, uT*.5))*.10; }
    void main(){
      float dist = length(vW - cameraPosition); vec3 v = (cameraPosition - vW)/dist;
      float e = max(.15, dist*.004), k = 1./(1. + dist*.0016), w0 = wv(vW.xz);
      vec3 n = normalize(vec3((w0 - wv(vW.xz + vec2(e,0.)))/e*k, 1., (w0 - wv(vW.xz + vec2(0.,e)))/e*k)*vec3(.55,1.,.55));
      float depth = 60.; vec2 uv = vW.xz/5200. + .5;
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) depth = max(1.2 - texture2D(uHt, uv).r, 0.);
      vec3 r = reflect(-v, n); r.y = abs(r.y);
      float fres = .02 + .98*pow(clamp(1. - max(dot(n,v), 0.), 0., 1.), 5.);
      vec3 sky = mix(ndFogCol(uFog)*.95, uSky, 1. - exp(-r.y*3.4));
      vec3 deep = uSky*.10 + vec3(.0015,.013,.021), shal = vec3(.035,.24,.23)*(uSunCol*.8 + uSky*.4), sand = vec3(.34,.30,.19)*(uSunCol*.7 + uSky*.4);
      vec3 body = mix(shal, deep, 1. - exp(-depth*.085)); body = mix(sand, body, 1. - exp(-depth*.55));
      body += uSunCol*vec3(.01,.10,.085)*pow(max(dot(v, -uSunDir)*.5 + .5, 0.), 3.)*smoothstep(1.6, 2.8, w0);   // lumière au travers des crêtes
      vec3 col = mix(body, sky, fres);
      vec3 hv = normalize(v + uSunDir); float gl = pow(max(dot(n, hv), 0.), mix(900., 180., min(dist*.001, 1.)));
      col += uSunCol*gl*2.6;
      float fo = smoothstep(3.4, .2, depth + sin(uT*.8 + noise(vec3(vW.xz*.02, 3.))*12.)*.7), fn = noise(vec3(vW.xz*.55, uT*.35))*.6 + noise(vec3(vW.xz*1.9, uT*.5))*.4;
      col = mix(col, (uSunCol*.75 + uSky*.7), fo*smoothstep(.42,.66,fn)*.9);
      gl_FragColor = vec4(ndHaze(col, dist), 1.);
    }`
});
const cloudSeaMat = new THREE.ShaderMaterial({                    // mer de nuages : relief lancé en profondeur, ombré vers le soleil
  uniforms: groundUniforms,
  vertexShader: waterMat.vertexShader,
  fragmentShader: /* glsl */`
    ${WATER_HEAD}
    float ch(vec2 p){ vec3 q = vec3(p*.0021 + uT*.0012, uT*.0035); float w = noise(q*.8 + 7.)*1.2, a = .5, s = 0.; q = q*1.2 + w;
      for (int i=0;i<5;i++) { float n = abs(noise(q)*2.-1.); s += a*n; q = q*2.05 + 3.1; a *= .52; } return s; }                       // billots arrondis, comme des cumulus
    void main(){
      vec3 rd = normalize(vW - cameraPosition), p = vW; float dist = length(vW - cameraPosition), dep = 60., h = 0.;
      vec3 stp = rd*dep/8./max(-rd.y, .16); p += stp*fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5)*.9;
      for (int i=0;i<8;i++) { h = ch(p.xz); if ((vW.y - p.y)/dep > 1. - smoothstep(.10,.62,h)) break; p += stp; }
      vec2 sd = normalize(uSunDir.xz); float h1 = ch(p.xz + sd*38.), h2 = ch(p.xz + sd*110.), H = smoothstep(.08,.55,h);
      float lt = clamp(.50 + (h - h1)*2.6 + (h - h2)*1.1, 0., 1.15);
      vec3 col = mix(vec3(.20,.085,.10), uFog*.62, H)*(.45 + .6*H) + uSunCol*vec3(1.,.86,.74)*lt*(.25 + .75*H)*.78;
      col += uSunCol*vec3(.5,.30,.22)*pow(max(dot(rd, uSunDir), 0.), 5.)*H*.5;
      gl_FragColor = vec4(ndHaze(col, dist*1.15), 1.);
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
const tmpColor = new THREE.Color();

/* carte d'altitude 256 × 256 : ombres du relief, rivage, éclairage du décor */
const HT_N = 256, HT_SIZE = 5200;
let htData = null, htTex = null;
function bakeHeights() {
  htData = new Float32Array(HT_N * HT_N);
  const half = new Uint16Array(HT_N * HT_N);
  for (let j = 0; j < HT_N; j++) for (let i = 0; i < HT_N; i++) { const y = heightAt(((i + .5) / HT_N - .5) * HT_SIZE, ((j + .5) / HT_N - .5) * HT_SIZE); htData[i + j * HT_N] = y; half[i + j * HT_N] = THREE.DataUtils.toHalfFloat(y); }
  htTex?.dispose();
  htTex = new THREE.DataTexture(half, HT_N, HT_N, THREE.RedFormat, THREE.HalfFloatType);
  htTex.minFilter = htTex.magFilter = THREE.LinearFilter; htTex.needsUpdate = true;
  groundUniforms.uHt.value = htTex;
}
function htAt(x, z) {
  const u = clamp((x / HT_SIZE + .5) * HT_N - .5, 0, HT_N - 1.001), v = clamp((z / HT_SIZE + .5) * HT_N - .5, 0, HT_N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * HT_N;
  return lerp(lerp(htData[k], htData[k + 1], a), lerp(htData[k + HT_N], htData[k + HT_N + 1], a), b);
}
function terrainSun(x, y, z) {                              // pénombre : le relief masque-t-il le soleil ?
  const d = groundUniforms.uSunDir.value;
  let k = 1;
  for (let t = 22; t < 1300; t *= 1.32) k = Math.min(k, (y + 2 + d.y * t - htAt(x + d.x * t, z + d.z * t)) / t * 9 + .5);
  return smooth(k, 0, 1);
}
function terrainAO(x, y, z) {
  let o = 0;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a); let m = 0; for (const t of [30, 85, 220]) m = Math.max(m, (htAt(x + c * t, z + s * t) - y) / t); o += m / Math.sqrt(1 + m * m); }
  return clamp(1 - o / 6 * 1.15, .25, 1);
}
function terrainMesh() {
  const N = Q.terrain, g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, occ = new Float32Array(p.count * 2);
  const w = u => (.42 * u + .58 * u * u * u) * HT_SIZE / 2;         // maille serrée près de la base, large au loin
  for (let i = 0; i < p.count; i++) { const x = w(p.getX(i)), z = w(p.getZ(i)); p.setXYZ(i, x, heightAt(x, z), z); }
  g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); occ[i * 2] = terrainSun(x, y, z); occ[i * 2 + 1] = terrainAO(x, y, z); }
  g.setAttribute('aOcc', new THREE.BufferAttribute(occ, 2));
  g.deleteAttribute('uv');
  const m = new THREE.Mesh(g, groundMat);
  m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
/* Tri du décor : seules les instances dans le champ sont envoyées à la carte graphique, en version légère au loin.
   Refait dès que la caméra a tourné de quelques degrés ou avancé ; la marge du cône couvre l'écart, rien n'apparaît à l'écran. */
const flora = [], floraView = { dir: new V3(0, 0, 0), pos: new V3(1e9, 0, 0), half: 0, d: new V3() };
function floraSet(mesh, lo, near = lo?.userData.near || .042) {
  const e = { mesh, low: null, near, src: null };
  if (lo) { e.low = new THREE.InstancedMesh(lo, mesh.material, mesh.instanceMatrix.count); e.low.frustumCulled = false; e.low.receiveShadow = true; e.low.count = 0; mesh.add(e.low); }
  flora.push(e);
  return mesh;
}
function floraTake(e) {                                                 // copie de référence, prise une fois le décor en place
  const n = e.n = e.mesh.count, g = e.mesh.geometry, q = new V3();
  if (!g.boundingSphere) g.computeBoundingSphere();
  e.src = e.mesh.instanceMatrix.array.slice(0, n * 16); e.col = e.mesh.instanceColor?.array.slice(0, n * 3); e.ball = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = e.src, o = i * 16, k = Math.sqrt(Math.max(a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2, a[o + 4] ** 2 + a[o + 5] ** 2 + a[o + 6] ** 2, a[o + 8] ** 2 + a[o + 9] ** 2 + a[o + 10] ** 2));
    dummy.matrix.fromArray(a, o); q.copy(g.boundingSphere.center).applyMatrix4(dummy.matrix); e.ball.set([q.x, q.y, q.z, g.boundingSphere.radius * k], i * 4);
  }
  for (const m of [e.mesh, e.low]) if (m) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (e.col) { m.instanceColor ||= new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } }
}
function updateFlora() {
  if (!surfGroup || !flora.length) return;
  const v = floraView, t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), half = Math.atan(t * Math.hypot(1, camera.aspect)) + .20;
  camera.getWorldDirection(v.d);
  if (v.d.dot(v.dir) > .9945 && camera.position.distanceToSquared(v.pos) < 144 && Math.abs(half - v.half) < .03) return;
  v.dir.copy(v.d); v.pos.copy(camera.position); v.half = half;
  const c = Math.cos(Math.min(half, 3)), sn = Math.sin(Math.min(half, 3)), { x: px, y: py, z: pz } = v.pos, { x: dx, y: dy, z: dz } = v.d;
  for (const e of flora) {
    if (!e.src) floraTake(e);
    const { n, src, col, ball: b, mesh, low } = e, A = mesh.instanceMatrix.array, B = low?.instanceMatrix.array, CA = mesh.instanceColor?.array, CB = low?.instanceColor?.array;
    let na = 0, nb = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4, x = b[o] - px, y = b[o + 1] - py, z = b[o + 2] - pz, R = b[o + 3], d = Math.sqrt(x * x + y * y + z * z), k = x * dx + y * dy + z * dz;
      if (d > 60 + R && (Math.sqrt(Math.max(d * d - k * k, 0)) * c - k * sn > R || R < d * .0011)) continue;   // hors du cône, ou plus petit qu'un point
      const far = low && R < d * e.near, to = (far ? nb++ : na++), M = far ? B : A, C = far ? CB : CA, p = to * 16, s = i * 16;
      for (let q = 0; q < 16; q++) M[p + q] = src[s + q];
      if (C) { C[to * 3] = col[i * 3]; C[to * 3 + 1] = col[i * 3 + 1]; C[to * 3 + 2] = col[i * 3 + 2]; }
    }
    for (const [m, k] of [[mesh, na], [low, nb]]) if (m) {
      m.count = k; if (!k) continue;
      for (const [at, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (at) { at.clearUpdateRanges(); at.addUpdateRange(0, k * w); at.needsUpdate = true; }
    }
  }
}
function scatter(geo, mat, count, place, tint, spread = 3600, inner = 130, lo = null) {
  const m = new THREE.InstancedMesh(geo, mat, count), r = seeded(surfSeed * 13 + count), c = new THREE.Color();
  let n = 0;
  for (let tries = 0; tries < count * 5 && n < count; tries++) {
    let x = (r() - .5) * spread, z = (r() - .5) * spread;
    if (spread < 1000) { const a = r() * TAU, d = inner + Math.pow(r(), 1.5) * (spread / 2 - inner); x = Math.cos(a) * d; z = Math.sin(a) * d; }
    if (Math.hypot(x, z) < inner) continue;
    if (surfBuildings.some(w => x > w.x0 - 3 && x < w.x1 + 3 && z > w.z0 - 3 && z < w.z1 + 3)) continue;
    const y = heightAt(x, z);
    if (!place(dummy, x, z, y, r)) continue;
    dummy.updateMatrix();
    m.setMatrixAt(n, dummy.matrix);
    const sun = .34 + .66 * terrainSun(x, y + 3, z);
    m.setColorAt(n, (tint ? c.setRGB(...tint(r)) : c.setRGB(1, 1, 1)).multiplyScalar(sun));
    n++;
  }
  m.count = n;
  m.frustumCulled = false;
  m.receiveShadow = true;
  return floraSet(m, lo || geo.userData.lo);
}
/* ---------- Végétation et reliefs isolés ---------- */
const tintGeo = (g, fn) => {                                // couleurs de sommets : fn(x, y, z) → nuance
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c.set(Array.isArray(k) ? k : [k, k, k], i * 3); }
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
};
function coniferGeometry() {                                  // de près : palmes dentelées en verticilles autour d'un cœur sombre
  const pos = [], nrm = [], col = [], r = seeded(12), A = new V3(), B = new V3(), N = new V3(), T = 15;
  const tri = (a, b, c, wa, wb, wc, ca, sa) => {
    N.crossVectors(A.subVectors(b, a), B.subVectors(c, a)); if (N.y < 0) { [b, c] = [c, b]; [wb, wc] = [wc, wb]; N.negate(); }
    N.normalize().multiplyScalar(.7).add(A.set(ca * .5, .45, sa * .5)).normalize();
    for (const [p, w] of [[a, wa], [b, wb], [c, wc]]) { pos.push(p.x, p.y, p.z); nrm.push(N.x, N.y, N.z); col.push(w, w, w); }
  };
  for (let k = 0; k < T; k++) {
    const y = 2.1 + k * .84, R = 3.4 * Math.pow(1 - k / (T + .6), .9) + .34, n = k < 5 ? 11 : k < 10 ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i + k * .38 + (r() - .5) * .5) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), L = R * (.74 + r() * .42), W = L * (.20 + r() * .06) + .10, dr = .20 + r() * .16;
      const at = (t, side, low) => new V3(ca * L * t - sa * side, y + R * .22 * (1 - t) - L * dr * t * t - low, sa * L * t + ca * side);
      const ts = [.12, .42, .70, 1];
      for (let q = 0; q < 3; q++) for (const sd of [-1, 1]) {
        const w = W * (1.05 - q * .30), t = ts[q + 1] - .02;
        tri(at(ts[q], 0, 0), at(ts[q + 1], 0, 0), at(t, sd * w, w * .35), .30 + ts[q] * .7, .34 + ts[q + 1] * .85, .55 + t * .85, ca, sa);
      }
    }
  }
  const core = (r0, r1, h, y, w) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 7).toNonIndexed().translate(0, y, 0), p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(...w); }
  };
  core(.05, .95, 10.6, 7.6, [.26, .26, .26]); core(.22, .5, 5, 2, [2.2, .9, .5]); core(.01, .14, 2.6, 14, [.8, .8, .8]);
  const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nrm], ['color', col]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  g.userData.lo = coniferFar(); g.userData.lo.userData.near = Q.shadow > 1024 ? .040 : .066;
  return g;
}
function coniferFar(tiers = 5, n = 7) {
  const r = seeded(12), gap = 11.7 / tiers, pos = [], col = [];
  for (let k = 0; k < tiers; k++) {                         // de loin : étages de branches retombantes, bords déchiquetés
    const y = 3 + k * gap, R = 3.5 * Math.pow(1 - k / tiers / 1.1, .85);
    for (let i = 0; i < n; i++) {
      const a = (i + k * .5) / n * TAU, b = a + TAU / n, m = (a + b) / 2, R1 = R * (.72 + r() * .5), R2 = R * .5;
      const tip = [Math.cos(m) * R1, y - R * .32, Math.sin(m) * R1], A = [Math.cos(a) * R2, y + R * .12, Math.sin(a) * R2], B = [Math.cos(b) * R2, y + R * .12, Math.sin(b) * R2], T = [0, y + Math.max(3.1, gap * 1.5), 0];
      for (const [q, w] of [[A, .45], [T, .85], [B, .45], [A, .45], [B, .45], [tip, 1.15]]) { pos.push(...q); col.push(w, w, w); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
function broadleafGeometry(fine = 1) {
  const list = [], r = seeded(31);
  for (let k = 0; k < 6; k++) {
    const a = k / 5 * TAU, R = k === 5 ? 2.6 : 1.7 + r() * .6, g = new THREE.IcosahedronGeometry(R * (fine ? 1 : 1.12), fine), p = g.attributes.position, c = [k === 5 ? 0 : Math.cos(a) * 1.9, k === 5 ? 8.2 : 6 + r() * 1.4, k === 5 ? 0 : Math.sin(a) * 1.9];
    for (let i = 0; i < p.count; i++) { const e = .8 + rockN3(p.getX(i) * 1.3 + k * 5, p.getY(i) * 1.3, p.getZ(i) * 1.3) * .5; p.setXYZ(i, p.getX(i) * e + c[0], p.getY(i) * e * .85 + c[1], p.getZ(i) * e + c[2]); }
    g.computeVertexNormals(); list.push(tintGeo(g, (x, y) => .45 + smooth(y, 4, 10) * .8));
  }
  list.push(tintGeo(new THREE.CylinderGeometry(.28, .55, 6, fine ? 6 : 3).toNonIndexed().translate(0, 2.6, 0), () => [2, .95, .6]));
  const g = mergeGeometries(list); if (fine) g.userData.lo = broadleafGeometry(0);
  return g;
}
function tuftGeometry(blades, hgt, width) {
  const pos = [], nrm = [], col = [], r = seeded(7);
  for (let i = 0; i < blades; i++) {
    const a = r() * TAU, d = r() * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = hgt * (.55 + r() * .6), b = r() * TAU, lx = Math.cos(b) * h * .45, lz = Math.sin(b) * h * .45, wx = Math.sin(b) * width, wz = -Math.cos(b) * width;
    pos.push(x - wx, -.05, z - wz, x + wx, -.05, z + wz, x + lx, h, z + lz);
    for (let k = 0; k < 3; k++) nrm.push(lx * .3, 1, lz * .3); col.push(.5, .5, .5, .5, .5, .5, 1.35, 1.35, 1.35);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const light = (g, lo) => { g.userData.lo = lo; return g; };                // géométrie accompagnée de sa version lointaine
function addProps(group) {
  const k = Q.props, biome = BIOMES[surfType];
  const std = o => new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, envMapIntensity: .6, vertexColors: true, ...o });
  const leafy = o => {
    const m = std({ side: THREE.DoubleSide, ...o });
    m.onBeforeCompile = sh => {
      sh.uniforms.tNoise = noiseTex;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLf; varying float vLt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLf = position + instanceMatrix[3].xyz*.31; vLt = color.r;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler3D tNoise; varying vec3 vLf; varying float vLt;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float lfD = max(length(fwidth(vLf)), 1e-4), lfK = 1. - smoothstep(.10, .45, lfD);
          float lfN = texture(tNoise, vLf*vec3(4.2,2.1,4.2)/64.).r*.6 + texture(tNoise, vLf*vec3(9.,5.,9.)/64.).r*.4;
          if (vLt < 1.6 && lfK > .05 && lfN < .26 + .30*smoothstep(.45, 1.25, vLt)*lfK) discard;
          diffuseColor.rgb *= mix(1., .35 + 1.3*lfN, lfK);`);
    };
    m.customProgramCacheKey = () => 'nd-leaf-1';
    return m;
  };
  const stones = (color, dust, count, big, keep, stretch = 1) => {
    const mat = rockMaterial({ color, dust });
    for (const [seed, share] of [[3, .55], [8, .45]]) group.add(scatter(light(rockGeometry(4, seed, { craters: 3, shape: .7 }), rockGeometry(1, seed, { craters: 3, shape: .7 })), mat, Math.round(count * share * k), (d, x, z, y, r) => {
      if (!keep(y, x, z)) return false;
      const s = .7 + Math.pow(r(), 5) * big;
      d.position.set(x, y + s * .12, z); d.rotation.set(r() * .6, r() * 6, r() * .6); d.scale.set(s, s * (.7 + r() * .5) * stretch, s); return true;
    }));
    group.add(scatter(rockGeometry(1, 5, { craters: 0 }), mat, Math.round(420 * k), (d, x, z, y, r) => { if (!keep(y, x, z)) return false; const s = .10 + Math.pow(r(), 3) * .55; d.position.set(x, y + s * .2, z); d.rotation.set(r() * 6, r() * 6, 0); d.scale.set(s, s * .7, s); return true; }, null, 420, 33));    // cailloux à hauteur d'homme
  };
  const tufts = (count, hgt, width, tint, keep, o = {}) => group.add(scatter(tuftGeometry(11, hgt, width), std({ side: THREE.DoubleSide, ...o }), Math.round(count * k), (d, x, z, y, r) => { if (!keep(y, x, z)) return false; d.position.set(x, y, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.6 + r() * .9); return true; }, tint, 330, 32));
  if (surfType === 'terra') {
    const forest = (x, z, y, t) => y > 5.5 && y < 100 && vnoise(x / 190, z / 190, 9) + vnoise(x / 40, z / 40, 3) * .25 > t;
    group.add(scatter(coniferGeometry(), leafy({}), Math.round(5200 * k), (d, x, z, y, r) => {
      if (!forest(x, z, y, .58)) return false;
      d.position.set(x, y - .6, z); d.rotation.set((r() - .5) * .08, r() * 6, (r() - .5) * .08); const s = .5 + r() * .75; d.scale.set(s * 1.25, s * (.9 + r() * .5), s * 1.25); return true;
    }, r => [.034 + r() * .030, .078 + r() * .045, .026 + r() * .016]));
    group.add(scatter(broadleafGeometry(), leafy({}), Math.round(900 * k), (d, x, z, y, r) => {
      if (y > 60 || !forest(x, z, y, .47) || forest(x, z, y, .60)) return false;
      d.position.set(x, y - .4, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.7 + r() * .8); return true;
    }, r => [.055 + r() * .05, .095 + r() * .04, .020 + r() * .015]));
    tufts(6500, .62, .028, r => [.13 + r() * .10, .20 + r() * .09, .045 + r() * .03], y => y > 4.6);
    stones(0x6e6a62, 0x8d897c, 360, 9, y => y > .5);
  } else if (surfType === 'lava') {
    const r0 = seeded(9), cols = [];
    for (let i = 0; i < 19; i++) { const a = i * 2.4, d = Math.sqrt(i) * .92, hh = 1.4 + r0() * 3.4 * (1 - d / 6); cols.push(new THREE.CylinderGeometry(.95, .98, hh, 6).toNonIndexed().rotateY(.5).translate(Math.cos(a) * d, hh / 2, Math.sin(a) * d)); }
    const basalt = mergeGeometries(cols); basalt.deleteAttribute('uv'); basalt.computeVertexNormals();
    group.add(scatter(basalt, rockMaterial({ color: 0x35302f, dust: 0x57504e }), Math.round(170 * k), (d, x, z, y, r) => { if (y < 7) return false; const s = 1 + Math.pow(r(), 3) * 7; d.position.set(x, y - s * .8, z); d.rotation.set((r() - .5) * .35, r() * 6, (r() - .5) * .35); d.scale.set(s, s * (.8 + r()), s); return true; }));
    stones(0x3a3331, 0x5e5450, 520, 13, y => y > 4.5);
  } else if (surfType === 'desert') {
    const warp = (g, a, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = 1 + (rockN3(x * f, y * f * 2.2, z * f) - .5) * a; p.setXYZ(i, x * e, y, z * e); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
    const sand = rockMaterial({ color: 0x9a5a38, dust: 0xc98a58, freq: .9 });
    const pillar = warp(new THREE.LatheGeometry([[1.25, 0], [.95, .5], [.78, 1.2], [.92, 1.5], [.70, 1.9], [.62, 2.7], [.86, 3.0], [.95, 3.4], [.72, 3.8], [.02, 4.0]].map(([a, b]) => new THREE.Vector2(a, b)), 16), .55, 1.4);
    group.add(scatter(pillar, sand, Math.round(230 * k), (d, x, z, y, r) => { const s = 1.6 + Math.pow(r(), 3) * 12; d.position.set(x, y - s * .3, z); d.rotation.set((r() - .5) * .12, r() * 6, (r() - .5) * .12); d.scale.set(s, s * (.8 + r() * .8), s); return true; }));
    const arch = warp(new THREE.TorusGeometry(1, .17, 12, 40, Math.PI), .5, 3);
    group.add(scatter(arch, sand, 22, (d, x, z, y, r) => { const s = 16 + r() * 34; d.position.set(x, y - 3, z); d.rotation.set(0, r() * 6, 0); d.scale.set(s, s * (.7 + r() * .5), s * 1.3); return true; }));
    stones(0x9a5c3a, 0xc08a5c, 420, 7, () => true);
    tufts(700, .6, .03, r => [.24 + r() * .08, .17 + r() * .05, .07], () => true);
  } else if (surfType === 'ocean') {
    const twig = (list, A, d, l, w, n, r) => { const B = [A[0] + d.x * l, A[1] + d.y * l, A[2] + d.z * l]; list.push(new THREE.CylinderGeometry(w * .62, w, l, 6).toNonIndexed().applyQuaternion(new Quat().setFromUnitVectors(new V3(0, 1, 0), d)).translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2)); if (!n) return list.push(new THREE.IcosahedronGeometry(w * 1.1, 1).translate(...B)); for (let i = 0; i < 3; i++) twig(list, B, d.clone().add(new V3(r() - .5, r() * .4, r() - .5).multiplyScalar(1.5)).normalize(), l * .72, w * .66, n - 1, r); };
    const list = []; twig(list, [0, 0, 0], new V3(0, 1, 0), 1.5, .26, 2, seeded(3));
    const coral = tintGeo(mergeGeometries(list), (x, y) => .3 + smooth(y, .6, 3.6) * 1.1);
    group.add(scatter(coral, std({ roughness: .55, emissive: 0x08161a }), Math.round(560 * k), (d, x, z, y, r) => { if (y < -4 || y > 7) return false; d.position.set(x, y - .3, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.8 + r() * 1.9); return true; }, r => { const q = r(); return q < .4 ? [.62, .15, .20] : q < .7 ? [.70, .36, .10] : [.10, .42, .42]; }));
    group.add(scatter(broadleafGeometry(), leafy({}), Math.round(1500 * k), (d, x, z, y, r) => { if (y < 9 || y > 70 || vnoise(x / 90, z / 90, 4) < .50) return false; d.position.set(x, y - .4, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.6 + r() * .7); return true; }, r => [.035 + r() * .04, .10 + r() * .05, .030 + r() * .02]));
    tufts(5600, .6, .03, r => [.10 + r() * .08, .22 + r() * .09, .05], y => y > 7.5);
    const stack = light(rockGeometry(9, 6, { craters: 2, shape: .4 }).scale(1, 2.5, 1), rockGeometry(3, 6, { craters: 2, shape: .4 }).scale(1, 2.5, 1));
    group.add(scatter(stack, rockMaterial({ color: 0x5a5c56, dust: 0x74806a }), Math.round(90 * k), (d, x, z, y, r) => { if (y > 4 || y < -40) return false; d.position.set(x, 1, z); d.rotation.set((r() - .5) * .2, r() * 6, (r() - .5) * .2); d.scale.setScalar(4 + Math.pow(r(), 2) * 16); return true; }));
    stones(0x66675f, 0x8a8c7c, 300, 6, y => y > -2);
  } else if (surfType === 'bio') {                          // champignons géants : pied strié, chapeau tacheté, lamelles lumineuses
    const V2 = a => a.map(([x, y]) => new THREE.Vector2(x, y));
    const stemG = (q, seg) => tintGeo(new THREE.LatheGeometry(V2(q), seg).toNonIndexed(), (x, y) => .6 + y * .08), stem = stemG([[.75, 0], [.5, .8], [.36, 2.4], [.32, 4.4], [.44, 5.6]], 12);
    const capG = (q, seg) => tintGeo(new THREE.LatheGeometry(V2(q), seg).toNonIndexed(), (x, y, z) => rockN3(x * 1.7, y * 1.7, z * 1.7) > .62 ? [2.6, 2.2, 2.4] : [.7, .5, .9]), capTop = capG([[3.15, 5.0], [3.2, 5.3], [2.95, 5.95], [2.3, 6.6], [1.3, 7.05], [.01, 7.2]], 24);
    const ring = tintGeo(new THREE.LatheGeometry(V2([[.45, 4.5], [.95, 4.25], [.45, 4.6]]), 14).toNonIndexed(), () => 1);
    const body = light(mergeGeometries([stem, capTop, ring]), mergeGeometries([stemG([[.7, 0], [.36, 2.4], [.44, 5.6]], 5), capG([[3.18, 5.05], [2.6, 6.35], [.01, 7.2]], 10)]));
    const gills = new THREE.LatheGeometry(V2([[.4, 5.55], [1.2, 5.45], [2.2, 5.2], [3.12, 5.0]]), 40), gillsLo = new THREE.LatheGeometry(V2([[.4, 5.55], [3.12, 5.0]]), 10);
    const places = [];
    group.add(scatter(body, std({ side: THREE.DoubleSide, roughness: .6 }), Math.round(820 * k), (d, x, z, y, r) => {
      if (y < -20) return false;
      const s = .5 + Math.pow(r(), 3) * 7;
      d.position.set(x, y - .3 * s, z); d.rotation.set((r() - .5) * .22, r() * 6, (r() - .5) * .22); d.scale.set(s * (.8 + r() * .4), s, s * (.8 + r() * .4)); d.updateMatrix(); places.push(d.matrix.clone()); return true;
    }, r => { const q = r(); return q < .5 ? [.22, .10, .30] : q < .8 ? [.07, .20, .22] : [.34, .12, .10]; }));
    const tints = [[.05, .9, .8], [.75, .14, 1.0], [1.1, .38, .12]], c = new THREE.Color();
    const glow = new THREE.InstancedMesh(gills, new THREE.ShaderMaterial({ side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP, vC; void main(){ vP = position; vC = instanceColor; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 vP, vC; void main(){ float a = atan(vP.z, vP.x), r = length(vP.xz)/3.12, g = .35 + .65*pow(abs(sin(a*30.)), 1.6); gl_FragColor = vec4(vC*g*(.22 + .95*r*r), 1.); }' }), places.length);
    places.forEach((m, i) => { glow.setMatrixAt(i, m); glow.setColorAt(i, c.setRGB(...tints[i % 3]).multiplyScalar(.65 + (i % 7) * .07)); });
    glow.frustumCulled = false; group.add(floraSet(glow, gillsLo));
    tufts(2600, 1.0, .03, r => r() < .5 ? [.05, .32, .30] : [.24, .07, .36], y => y > -12, { emissive: 0x062a2a });
    stones(0x4a4058, 0x6a5c80, 260, 6, y => y > -20);
  } else if (surfType === 'moon') {                         // blocs rocheux et débris d'anciennes épaves
    stones(0x6c6964, 0x98948c, 760, 12, () => true);
    const hull = [], put = (g, c) => hull.push(paint(g, c));
    put(tubeY([[1.1, -3], [1.3, -2.4], [1.3, 1.6], [.9, 2.6]], 0, 0, 0, 18).rotateX(Math.PI / 2), SK.W); put(box(2.6, .14, 1.8, 1.9, .1, .3, .2), SK.G); put(box(.16, 1.7, 1.2, -.3, 1.7, -1.2, .15), SK.O);
    for (let i = 0; i < 7; i++) put(hoop(1.32, .06, 0, 0, 0, 20).translate(0, 0, -2 + i * .6), SK.D);
    for (let i = 0; i < 8; i++) put(bar([Math.cos(i) * .9, Math.sin(i) * .9, 2.4], [Math.cos(i) * 1.1, Math.sin(i) * 1.1, 3.4 + (i % 3) * .4], .05), SK.D);
    group.add(scatter(mergeGeometries(hull), hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .55 }), { dens: 1.1, wear: 1.6 }), 40, (d, x, z, y, r) => { const s = 2 + r() * 9; d.position.set(x, y + s * .3, z); d.rotation.set((r() - .5) * .9, r() * 6, (r() - .5) * .9); d.scale.setScalar(s); return true; }));
  } else if (surfType === 'ice') {
    group.add(scatter(light(crystalRock(3, 6, 25).scale(1, 1.25, 1), crystalRock(1, 6, 10).scale(1, 1.25, 1)), rockMaterial({ color: 0x7d94aa, dust: 0xe4eef8, vein: [.10, .62, .95], crystal: true }), Math.round(260 * k), (d, x, z, y, r) => { const s = 1.2 + Math.pow(r(), 4) * 13; d.position.set(x, y - s * .15, z); d.rotation.set((r() - .5) * .4, r() * 6, (r() - .5) * .4); d.scale.setScalar(s); return true; }));
    stones(0x8fa6bc, 0xeaf2fa, 420, 8, () => true);
  } else {                                                  // cité-nuage : tours habitées suspendues à leurs ballasts
    const h = [], n = [];
    h.push(paint(tubeY([[.02, -7], [.28, -6.6], [.42, -5], [.40, -3.6], [.62, -3.1], [.74, -1.2], [.74, .4]], 0, 0, 0, 20), SK.G), paint(tubeY([[.74, .4], [1.28, .5], [1.32, .7], [1.2, .86], [.8, .92]], 0, 0, 0, 28), SK.W),
           paint(tubeY([[.62, .9], [.62, 2.6], [.5, 3], [.2, 3.25], [.03, 5]], 0, 0, 0, 16), SK.W), paint(tubeY([[.9, -1.3], [.98, -1.2], [.98, -.9], [.9, -.8], [.74, -.8]], 0, 0, 0, 24), SK.O));
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, hh = .5 + (i * 37 % 10) / 9; h.push(paint(box(.24, hh, .24, 0, .9 + hh / 2, 1.0), i % 2 ? SK.G : SK.W).rotateY(a)); for (let q = 0; q < hh / .14 - 1; q++) if ((q * 7 + i) % 3) n.push(paint(pane(.17, .045).translate(0, 1 + q * .14, 1.123), lit(seeded(i * 9 + q), .8)).rotateY(a)); }
    for (let y = -2.8; y < .3; y += .3) windowRing(n, .745, y, 34, .05, .09, Math.round(y * 91) + 400, .5); for (let y = 1.1; y < 2.6; y += .22) windowRing(n, .622, y, 28, .05, .08, Math.round(y * 71) + 900, .5);
    greebleRing(h, .74, -2.6, .3, 26, 5, .09);
    n.push(paint(ball(.05, 0, 5, 0, 6, 5), C.RD), paint(tubeY([[1.322, .64], [1.33, .68]], 0, 0, 0, 40), [.9, .5, .3]));
    const hullG = mergeGeometries(h), neonG = mergeGeometries(n), hm = hullMaterial([.05, .03, .03], 5, 0), nm = neonMaterial(), spots = [];
    const T = scatter(hullG, hm, 46, (d, x, z, y, r) => {
      if (Math.abs(x) < 170 && z > -140) return false;
      const s = 15 + r() * 40, ty = -40 + r() * 90; d.position.set(x * .8, ty, z * .8); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(s); d.updateMatrix(); spots.push(d.matrix.clone()); return true;
    });
    for (let i = 0; i < T.count; i++) T.setColorAt(i, new THREE.Color(1, 1, 1));
    const L = new THREE.InstancedMesh(neonG, nm, spots.length); spots.forEach((m, i) => L.setMatrixAt(i, m)); L.frustumCulled = false;
    group.add(T, L);
  }
}
/* ---------- Base : plateforme et bâtiments ---------- */
function buildBase(group) {
  const h = [], n = [], P = PAD_Y, soft = (c, k) => c.map(v => v * k);
  h.push(paint(tubeY([[36, P - 11], [35, P - 7], [31.6, P - 4.4], [31.2, P - 2.4], [30.4, P - 1.7], [27.4, P - 1.6]], 0, 0, 0, 48), SK.G), paint(tubeY([[27.4, P - 1.55], [27.2, P - 1.15], [.05, P - 1.1]], 0, 0, 0, 64), SK.D));
  h.push(paint(tubeY([[27, P - 1.13], [26.9, P - 1.0], [25.4, P - 1.0], [25.3, P - 1.13]], 0, 0, 0, 64), SK.O));
  for (let i = 0; i < 24; i++) h.push(paint(box(2.2, .07, .5, 0, P - .97, 26.15), SK.D).rotateY(i / 24 * TAU + .06));                 // bande de chantier
  for (const [r, w] of [[17, .35], [9, .22]]) h.push(paint(tubeY([[r + w, P - 1.1], [r + w, P - 1.06], [r - w, P - 1.06], [r - w, P - 1.1]], 0, 0, 0, 64), SK.W));
  for (let i = 0; i < 4; i++) h.push(paint(box(.5, .05, 6, 0, P - 1.07, 13), SK.W).rotateY(i * Math.PI / 2));
  for (let i = 0; i < 28; i++) n.push(paint(ball(.16, Math.sin(i / 28 * TAU) * 24.4, P - 1.02, Math.cos(i / 28 * TAU) * 24.4, 6, 5), i % 7 ? soft(C.CY, .7) : C.OR));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 33, z = Math.sin(a) * 33;
    h.push(paint(tubeY([[1.5, P - 10], [1.3, P - 4], [.8, P - 3], [.55, P + 8], [.9, P + 8.6], [.9, P + 9.6], [.5, P + 10]], x, 0, z, 14), i % 2 ? SK.W : SK.G));
    n.push(paint(box(.9, .5, 1.5, 0, P + 9.1, 0).rotateY(-a), [2.0, 1.7, 1.3]).translate(x - Math.cos(a) * .5, 0, z - Math.sin(a) * .5), paint(ball(.28, x, P + 10.4, z, 8, 6), C.RD));
    for (let k = 0; k < 3; k++) h.push(paint(bar([Math.cos(a) * 30, P - 3, Math.sin(a) * 30], [Math.cos(a + (k - 1) * .22) * 38, P - 13, Math.sin(a + (k - 1) * .22) * 38], .55), SK.D));
  }
  const r = seeded(surfSeed + 3), gas = surfType === 'gas', cool = surfType === 'ice' || surfType === 'moon' ? .3 : .8;
  const spots = [[-72, -20], [-64, 34], [68, -36], [78, 18], [-30, -74], [34, -82], [-104, -52], [108, -70]];
  const accents = { terra: SK.T, lava: SK.O, desert: SK.T, ice: SK.O, gas: SK.O, ocean: SK.O, bio: SK.T, moon: SK.R };
  surfBuildings = [];
  spots.forEach(([x, z], i) => {
    const w = 16 + r() * 16, hh = 9 + r() * (i > 5 ? 30 : 14), d = 14 + r() * 12, y = gas ? P - 14 + i % 3 * 7 : heightAt(x, z), q = { h: [], n: [] }, W = w / 2, D = d / 2, floors = Math.floor((hh - 1.5) / 3.4);
    if (!gas) surfBuildings.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + hh });
    q.h.push(paint(box(w - 1.4, hh + 9, d - 1.4, 0, hh / 2 - 4.5, 0), i % 3 ? SK.W : SK.G), paint(box(w + .5, 11, d + .5, 0, -4.4, 0), SK.D), paint(box(w + .2, .9, d + .2, 0, hh - .4, 0), SK.G), paint(box(w - .6, .8, d - .6, 0, hh * .52, 0), accents[surfType]));
    for (const s of [-1, 1]) for (const t of [-1, 1]) q.h.push(paint(box(1.5, hh + 1, 1.5, s * (W - .75), hh / 2, t * (D - .75)), SK.G));
    for (const [len, off, ry, seed] of [[w, D - .7, 0, 1], [w, D - .7, Math.PI, 2], [d, W - .7, Math.PI / 2, 3], [d, W - .7, -Math.PI / 2, 4]]) {
      const f = { h: [], n: [] }, half = len / 2 - 2;
      for (let k = 0; k < floors; k++) if (ry || k) windowRow(f.n, -half, half, 2.6 + k * 3.4, off + .03, Math.round(half * 1.15), 1.05, 1.5, i * 50 + seed * 10 + k, .5, 0, cool);
      const ribs = Math.max(2, Math.round(len / 5)); for (let k = 1; k < ribs; k++) f.h.push(paint(box(.35, hh - .6, .5, lerp(-half - 1, half + 1, k / ribs), hh / 2, off + .1), SK.D));
      greebleFace(f.h, -half, half, 1, hh - 2, 5, i * 9 + seed, mtx(0, 0, off), .8);
      putPart(q.h, q.n, f, mtx(0, 0, 0, 0, ry, 0));
    }
    // rez-de-chaussée : porte, auvent, enseigne sobre
    q.h.push(paint(box(4.6, 3.6, .9, 0, 1.8, D - .3), SK.D), paint(box(6, .3, 2.6, 0, 3.9, D + .7), accents[surfType]));
    q.n.push(paint(box(3.2, 2.7, .1, 0, 1.6, D + .2), [.30, .23, .15]), paint(box(5.4, .09, .09, 0, 3.7, D + 1.9), i % 2 ? soft(C.MG, .8) : soft(C.CY, .8)));
    // toiture technique
    greebleFace(q.h, -W + 2, W - 2, -D + 2, D - 2, 14, i + 60, mtx(0, hh, 0, -Math.PI / 2), 1.2);
    if (i % 3 === 0) putPart(q.h, q.n, dishPart(2.6), mtx(-W * .4, hh + 2.6, -D * .3, .6, r() * 6, 0)); if (i % 3 === 1) for (const s of [-1, 1]) putPart(q.h, q.n, tankPart(1.6, 3, SK.W), mtx(s * 2.4 + W * .3, hh + 3, -D * .3)); if (i % 3 === 2) putPart(q.h, q.n, habModule(8, 2.2, i, accents[surfType]), mtx(0, hh + 2, -D * .3, 0, 0, Math.PI / 2));
    putPart(q.h, q.n, mastPart(7 + r() * 9, i), mtx(W * .6, hh, D * .5));
    if (gas) {                                                        // îlots reliés à la plateforme par des passerelles
      q.h.push(paint(tubeY([[.4, -60], [2, -52], [5, -28], [W + 3, -10.5], [W + 6, -4], [W + 6, -.6], [W + 5, 0], [.1, 0]], 0, 0, 0, 28), SK.G));
      const L = Math.hypot(x, z), a = Math.atan2(-z, x), dy = P - 3 - y; putPart(h, n, trussPart(L - 32 - W, 2.4, 9), mtx(x / L * 32, P - 3, z / L * 32, 0, a, -Math.atan2(dy, L - 32 - W)));
    }
    putPart(h, n, q, mtx(x, y, z));
  });
  const hm = meshPair(group, h, n, [.02, .03, .04], .30, 0);
  hm.roughness = .74; hm.metalness = .12;                    // béton et tôle mate : rien ne doit miroiter au soleil
  surfBeam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 900, 16, 1, true).translate(0, 450, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying float vY; varying vec3 vN, vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying float vY; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(vec3(1.,.55,.12) * f * pow(max(1. - vY/900., 0.), 2.) * .34, 1.); }`
  }));
  surfBeam.position.y = PAD_Y;
  group.add(surfBeam);
  surfCrates = [];
  for (let i = 0; i < 6; i++) {
    const c = crateModel();
    c.scale.setScalar(2.4);
    c.userData.home = new V3(-17 + (i % 3) * 3.4, PAD_Y + .3, 9 + Math.floor(i / 3) * 3.4);
    c.position.copy(c.userData.home);
    castAll(c);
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
  flora.length = 0; floraView.dir.set(0, 0, 0); floraView.pos.set(1e9, 0, 0);
  if (!surfGroup) return;
  surf.remove(surfGroup);
  surfGroup.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); if (o.material && o.material !== groundMat && o.material !== waterMat && o.material !== cloudSeaMat) o.material.dispose(); });
  surfGroup = null;
}
function buildSurface(planet) {
  disposeSurface();
  surfType = planet.type;
  surfSeed = Math.round(planet.seed * 10);
  const b = BIOMES[surfType], sunDir = new V3(...b.sunDir).normalize();
  const u = skyMat.uniforms, sun = b.sun.map(v => v * b.power * .36);
  u.uTop.value.setRGB(...b.top); u.uHor.value.setRGB(...b.horizon); u.uSunCol.value.setRGB(...sun); u.uSunDir.value.copy(sunDir); u.uAmb.value.set(b.amb[0]);
  u.uStars.value = b.stars; u.uAurora.value = b.aurora || 0; u.uRing.value = b.ring || 0; u.uCloud.value = b.cloud;
  u.uMoonR.value = b.moon ? b.moon[2] : 0;
  if (b.moon) { u.uMoonD.value.set(b.moon[0], b.moon[1], -.62).normalize(); u.uMoonC.value.setRGB(...b.moon[3]); }
  const g = groundUniforms;
  g.uSunDir.value.copy(sunDir); g.uSunCol.value.setRGB(...sun);
  g.uSky.value.setRGB(...b.horizon).multiplyScalar(.35).add(tmpColor.setRGB(...b.top));
  g.uFog.value.setRGB(...b.horizon); g.uDensity.value = b.fog;
  if (b.flat) { g.uFlatA.value.setRGB(...b.flat[0]); g.uFlatB.value.setRGB(...b.flat[1]); g.uRock.value.setRGB(...b.rock); g.uHigh.value.setRGB(...b.high); g.uLow.value.setRGB(...b.low); g.uBand.value.set(...b.band); g.uKind.value = GROUND_KIND[surfType]; }
  surf.fog.color.setRGB(...b.horizon); surf.fog.density = b.fog;
  surfSun.color.setRGB(...b.sun); surfSun.intensity = b.power;
  surfHemi.color.set(b.amb[0]); surfHemi.groundColor.set(b.amb[1]); surfHemi.intensity = b.hemi;
  surf.environment = bakeSurfaceEnv();
  surf.environmentIntensity = surfType === 'moon' ? .5 : .75;
  if (Q.shadow) shadowLight(surfSun, 130, 900, Q.shadow); else surfSun.castShadow = false;
  surfSun.shadow.map?.dispose(); surfSun.shadow.map = null;

  surfGroup = new THREE.Group();
  bakeHeights();
  if (surfType === 'gas') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), cloudSeaMat);
    sea.position.y = -70;
    surfGroup.add(sea);
  } else {
    surfGroup.add(terrainMesh());
    if (surfType === 'terra' || surfType === 'ocean') {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), waterMat);
      water.position.y = 1.2;
      surfGroup.add(water);
    }
  }
  const base = new THREE.Group();
  buildBase(base); castAll(base);
  surfGroup.add(base);
  addProps(surfGroup);
  if (Q.shadow > 1024) surfGroup.traverse(o => { if (o.isInstancedMesh && o.material.isMeshStandardMaterial) o.castShadow = true; });
  surfMotes = buildMotes();
  surfGroup.add(surfMotes);
  surf.add(surfGroup);
}
function updateSurface(dt, time) {
  skyMat.uniforms.uT.value = time;
  groundUniforms.uT.value = time;
  skyDome.position.copy(camera.position);
  if (surfSun.castShadow) followShadow(surfSun, groundUniforms.uSunDir.value, foot.on ? foot.p : player.pos, 450);
  else { surfSun.target.position.set(0, 0, 0); surfSun.position.copy(groundUniforms.uSunDir.value).multiplyScalar(500); }
  if (surfBeam) surfBeam.visible = mode !== 'landed' && Math.hypot(camera.position.x, camera.position.z) > 130;
  if (surfMotes) { surfMotes.material.uniforms.uT.value = time; surfMotes.material.uniforms.uCam.value.copy(camera.position); }
}
