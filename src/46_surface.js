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
/* l'ombre s'estompe au bord de sa carte au lieu d'être coupée net */
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/return mix\( 1\.0, shadow, shadowIntensity \);/, 'vec2 ndE = abs(shadowCoord.xy - .5)*2.; return mix( 1.0, shadow, shadowIntensity*(1. - smoothstep(.82, .98, max(ndE.x, ndE.y))) );');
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
function shadowReach(light, half) {                       // à pied, la carte d'ombre se resserre : une silhouette y est nette
  const c = light.shadow.camera; if (c.right === half) return;
  c.left = c.bottom = -half; c.right = c.top = half; const near = half < 60; c.near = near ? 330 : 1; c.far = near ? 570 : 900; c.updateProjectionMatrix(); light.shadow.bias = near ? -.00022 : -.0006; light.shadow.normalBias = half / light.shadow.mapSize.x * (near ? .9 : 3.2);
}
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
  lava:  { top: [.030, .012, .012], horizon: [.30, .085, .030], sun: [1.0, .60, .36], power: 6.2, sunDir: [-.6, .34, -.75], fog: .00046, stars: .12, amb: [0xc87058, 0xb04a22], hemi: 2.5, cloud: .42,
           flat: [[.052, .046, .046], [.105, .082, .074]], rock: [.082, .070, .066], high: [.19, .17, .165], low: [.034, .027, .026], band: [2, 7, 55, 120] },
  desert:{ top: [.075, .125, .26], horizon: [.72, .42, .24], sun: [1.0, .82, .60], power: 4.2, sunDir: [-.82, .36, .20], fog: .00034, stars: 0, amb: [0xf0b890, 0x7a4a2c], hemi: .8, cloud: .60, moon: [.5, .42, .24, [.85, .55, .38]],
           flat: [[.52, .275, .125], [.62, .40, .215]], rock: [.36, .150, .075], high: [.50, .29, .16], low: [.45, .23, .10], band: [-90, -80, 150, 220] },
  ice:   { top: [.006, .022, .085], horizon: [.13, .27, .42], sun: [1.0, .93, .84], power: 3.6, sunDir: [.76, .30, -.50], fog: .00032, stars: .9, aurora: 1, amb: [0x9ab8e8, 0x8a9cb8], hemi: .85, cloud: .60, moon: [-.35, .55, .10, [.7, .8, .95]],
           flat: [[.70, .78, .87], [.54, .68, .82]], rock: [.090, .235, .37], high: [.84, .89, .95], low: [.05, .20, .36], band: [-44, -34, 60, 110] },
  gas:   { top: [.085, .055, .18], horizon: [.76, .47, .33], sun: [1.0, .76, .52], power: 3.4, sunDir: [-.6, .22, -.77], fog: .00022, stars: .25, ring: 1, amb: [0xe0a0a0, 0x7a4038], hemi: .9, cloud: .56 },
  ocean: { top: [.018, .120, .28], horizon: [.36, .62, .66], sun: [1.0, .94, .82], power: 4.4, sunDir: [-.66, .46, .30], fog: .00027, stars: 0, amb: [0x9ae0e8, 0x2a5a54], hemi: .95, cloud: .50, moon: [-.4, .38, .30, [.45, .62, .75]],
           flat: [[.036, .100, .022], [.095, .155, .036]], rock: [.115, .115, .110], high: [.05, .11, .035], low: [.56, .48, .33], band: [3, 7.5, 200, 260] },
  bio:   { top: [.026, .010, .085], horizon: [.20, .095, .33], sun: [.78, .66, 1.0], power: 3.6, sunDir: [-.5, .30, -.81], fog: .00042, stars: .7, aurora: 1, amb: [0xa88cf0, 0x2c7a78], hemi: 1.7, cloud: .52, moon: [.45, .48, .20, [.55, .35, .8]],
           flat: [[.060, .036, .092], [.030, .108, .092]], rock: [.095, .072, .120], high: [.13, .085, .18], low: [.022, .064, .076], band: [-30, -12, 70, 120] },
  moon:  { top: [0, 0, .002], horizon: [.006, .006, .009], sun: [1.0, .98, .94], power: 5.4, sunDir: [.70, .34, -.62], fog: .00006, stars: 1.5, amb: [0x56627c, 0x4a4640], hemi: 1.05, cloud: 2, moon: [-.42, .40, .26, [.95, .62, .42]],
           flat: [[.155, .150, .145], [.25, .24, .225]], rock: [.115, .110, .105], high: [.27, .26, .25], low: [.11, .105, .10], band: [-40, -10, 60, 110] }
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: new V3() }, uAmb: { value: new THREE.Color() }, uSkyTex: cloudSky,
              uStars: { value: 0 }, uAurora: { value: 0 }, uRing: { value: 0 }, uT: { value: 0 }, uCloud: { value: .5 }, uMoonD: { value: new V3(0, -1, 0) }, uMoonR: { value: 0 }, uMoonC: { value: new THREE.Color() }, uSoft: { value: 0 }, uNight: { value: 0 }, uHigh: { value: 0 }, uBolt: { value: new THREE.Vector4(0, 1, 0, 0) } },
  vertexShader: /* glsl */`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSunCol, uSunDir, uAmb, uMoonD, uMoonC; uniform float uStars, uAurora, uRing, uMoonR, uSoft, uNight, uHigh; uniform vec4 uBolt; varying vec3 vD; ${NOISE} ${SKY_GLSL}
    void main(){
      vec3 d = normalize(vD);
      float h = max(d.y, 0.), s = max(dot(d, uSunDir), 0.);
      vec3 col = skyBase(d, uSunDir, uSunCol), mie = skyMie(d, uSunDir, uSunCol); vec4 ck = mix(skyCloud(d), vec4(0.,0.,0.,1.), uHigh);
      if (uStars > .01 && d.y > 0.) {                        // étoiles : deux tailles, scintillement léger
        vec3 g = d*170., c = floor(g); float hh = hash(c); vec3 o = vec3(hash(c+3.), hash(c+7.), hash(c+13.))*.6 + .2;
        col += step(.988, hh)*smoothstep(.16, 0., length(fract(g) - o))*uStars*(.4 + 1.6*fract(hh*913.))*smoothstep(.0,.3,d.y)*mix(vec3(.7,.8,1.), vec3(1.,.85,.7), fract(hh*377.));
        g = d*330.; c = floor(g); hh = hash(c + 50.); col += step(.982, hh)*smoothstep(.30, 0., length(fract(g) - .5))*uStars*.35*smoothstep(.0,.3,d.y);
        float mw = d.x*.45 + d.y*.35 - d.z*.55 + (fbmN(d*2.6, 3) - .5)*.35; col += vec3(.22,.25,.36)*exp(-mw*mw*26.)*(.25 + fbmN(d*7.,4))*uStars*.10*smoothstep(0.,.35,d.y);        // voie lactée
      }
      if (uMoonR > 0.) {                                     // la voisine : un vrai globe éclairé
        float c = dot(d, uMoonD);
        if (c > cos(uMoonR*1.25)) {
          vec3 a = normalize(cross(vec3(0.,1.,0.), uMoonD)), b = cross(uMoonD, a); vec2 q = vec2(dot(d,a), dot(d,b))/sin(uMoonR); float rr = dot(q,q), r2 = min(rr, 1.);
          vec3 n = normalize(a*q.x + b*q.y - uMoonD*sqrt(1.-r2)); float lit = smoothstep(-.10, .60, dot(n, normalize(mix(uSunDir + uMoonD*-.25, vec3(.55,.35,0.) - uMoonD*1.1, uNight))));
          vec3 w = vec3(noise(n*3.), noise(n*3. + 9.), noise(n*3. + 19.)) - .5; float t = fbmN(n*2.6 + w*1.2 + 4., 6), cr = ridge(n*6. + w + 2., 5), cr2 = pow(1. - abs(noise(n*9. + w*3.)*2.-1.), 12.);
          vec3 m = uMoonC*(.30 + 1.1*t)*(.70 + .45*cr)*(1. - .35*cr2)*lit*(1. + 1.1*uNight);
          float edge = smoothstep(1., .985, r2);
          col = mix(col, col*.55 + m*(.55 + .45*(1. - exp(-h*5.))), edge*(.30 + .70*lit)*smoothstep(.0,.12,d.y));
          col += uMoonC*exp(-max(rr - 1., 0.)*9.)*(1. - edge)*.10*lit;
        }
      }
      if (uRing > .5) {                                      // anneaux de Colosse vus d'en dessous
        float k = dot(d, normalize(vec3(.35,.9,.25))), t = (k - .22)*6.;
        float bands = noise(vec3(k*70., 3., 0.))*.5 + noise(vec3(k*260., 7., 0.))*.3 + noise(vec3(k*900., 9., 0.))*.2;
        col += vec3(1.,.80,.64)*smoothstep(0.,.12,t)*smoothstep(1.,.8,t)*smoothstep(.25,.75,bands)*.5*smoothstep(.0,.2,d.y);
      }
      if (uAurora > .5 && d.y > .02 && uSoft < .5) {         // aurores : rideaux plissés
        vec2 q = d.xz/(d.y + .25); float a = 0.;
        for (int i=0;i<7;i++) { float f = float(i)/7.; vec2 p = q*(1. + f*.42); float w = noise(vec3(p*1.5 + uT*.02, uT*.05))*2.2; float l = 1. - abs(noise(vec3(p*1.2 + w*.35, 3. + uT*.03))*2. - 1.); a += pow(l, 9.)*(1. - f)*(.6 + .8*noise(vec3(p*13., uT*.25))); }
        col += mix(vec3(.05,.95,.50), vec3(.55,.18,.95), smoothstep(.25,.75,d.y))*a*.17*smoothstep(.04,.25,d.y);
      }
      col += mie*(.35 + .65*ck.a);
      if (uSoft < .5) col += uSunCol*smoothstep(.99965,.99985, s)*pow(ck.a, 3.)*18.*(1. - uNight);
      col = col*ck.a + ck.rgb;
      if (uBolt.w > .003) col += vec3(.50,.62,1.)*uBolt.w*(.10 + 1.3*pow(max(dot(d, uBolt.xyz), 0.), 9.))*(1. - ck.a*.55);
      col = mix(col, uHor + mie*.6, smoothstep(.008, -.02, d.y));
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
  uKind: { value: 0 }, uShade: { value: 0 }, uWet: { value: 0 }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSkyTex: cloudSky, uGT: groundTex, uGS: groundLayerSize, uRelief: reliefTex, uOcc: occTex, uSite: siteMask, uWood: woodMask, tNoise: noiseTex };
const FOGSUN = /* glsl */`vec3 ndFogCol(vec3 f){ vec3 fd = normalize(vW - cameraPosition); float s = max(dot(fd, uSunDir), 0.); return f*(.94 + .12*max(-fd.y, 0.)) + uSunCol*(pow(s, 5.)*.09 + pow(s, 40.)*.16); }`;
const CLOUDSHADE = /* glsl */`float ndCloudShade(vec3 w){ if (uShade <= 0.) return 1.; vec2 q = (w.xz - uSunDir.xz/max(uSunDir.y,.2)*w.y)*.045 + uT*.10; float c = texture(tNoise, vec3(q, 7.3)/64.).r*.62 + texture(tNoise, vec3(q*2.3 + 5., 3.1)/64.).r*.38; return 1. - uShade*smoothstep(.46,.66,c); }`;
const GROUND_KIND = { terra: 0, lava: 1, desert: 2, ice: 3, ocean: 4, bio: 5, moon: 6 };
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .35 });
groundMat.defines = { ...groundMat.defines, ND_FOGSUN: '' };
groundMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, groundUniforms);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz; vWN = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSunDir, uSunCol, uTop, uHor, uFlatA, uFlatB, uRock, uHigh, uLow; uniform vec4 uBand; uniform float uT, uShade, uWet; uniform int uKind; uniform highp sampler3D tNoise; uniform highp sampler2DArray uGT; uniform float uGS[5]; uniform sampler2D uRelief, uOcc, uSite, uWood;
      varying vec3 vW, vWN; ${FOGSUN} ${CLOUDSHADE}
      float gN(vec3 p){ return texture(tNoise, p/64.).r; }
      vec4 gUn(vec4 t){ return vec4((t.xy - .5)*4., t.zw); }
      // deux échelles, la seconde tournée : la répétition des carreaux disparaît
      vec4 gTap(int l, vec2 p, vec2 dx, vec2 dy, float mixer){
        float s = 1./uGS[l]; vec4 a = vec4(0.); if (mixer < .915) { a = gUn(textureGrad(uGT, vec3(p*s, float(l)), dx*s, dy*s)); if (mixer < .01) return a; }
        mat2 R = mat2(.788,.616,-.616,.788); float s2 = s*.271; vec4 b = gUn(textureGrad(uGT, vec3(R*p*s2 + .37, float(l)), R*dx*s2, R*dy*s2)); b.xy = b.xy*R;
        vec4 o = mix(a, b, mixer); o.xy = a.xy*(1. - mixer*.75) + b.xy*(.30 + .70*mixer); return o; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 gUv = vW.xz/5200. + .5; vec4 gRl = texture2D(uRelief, gUv); vec2 gOc = texture2D(uOcc, gUv).rg;
      float gD = length(vW - cameraPosition), gB = 1. - smoothstep(18., 150., gD), gFar = smoothstep(18., 260., gD);
      vec3 gn0 = normalize(mix(normalize(vWN), normalize(vec3(-gRl.x, 1., -gRl.y)), smoothstep(110., 190., length(vW.xz))));
      vec3 gdx = dFdx(vW), gdy = dFdy(vW);
      float gL = gN(vW*vec3(.011,.02,.011))*.6 + gN(vW*.047)*.4, gS = gN(vW*.52), gM = gN(vW*.0063 + 4.), gMx = clamp(gFar*.6 + smoothstep(.45,.56, gN(vW*.083 + 11.))*.65, 0., .92); if (gMx < .035) gMx = 0.;
      vec4 tA = gTap(0, vW.xz, gdx.xz, gdy.xz, gMx), tB = gTap(1, vW.xz, gdx.xz, gdy.xz, gMx);
      float kB = smoothstep(-.10, .10, (gL + (gS - .5)*.14 - .52)*1.5 + (tB.z - tA.z)*.42);
      vec4 tF = mix(tA, tB, kB); vec3 cF = mix(uFlatA, uFlatB, kB); vec3 gG = vec3(tF.x, 0., tF.y); float gH = tF.z;
      vec3 gC = cF*(.22 + 1.55*tF.w); float gRough = .95, gSpec = 1.;
      float gSlope = gn0.y;
      float gHi = smoothstep(uBand.z, uBand.w, vW.y + (gL-.5)*90. + (gS-.5)*14. + (gH-.5)*22.)*smoothstep(.52,.74, gSlope + (gH-.5)*.12);
      float gLo = 1. - smoothstep(uBand.x, uBand.y, vW.y + (gL-.5)*5. + (gS-.5)*2. + (gH-.5)*1.6);
      if (gHi > .01) { vec4 t = gTap(4, vW.xz, gdx.xz, gdy.xz, gMx); gC = mix(gC, uHigh*(.40 + .88*t.w), gHi); gG = mix(gG, vec3(t.x,0.,t.y)*.8, gHi); gH = mix(gH, t.z, gHi); if (uKind == 0 || uKind == 3) gRough = mix(gRough, .62, gHi); }
      if (gLo > .01) { vec4 t = gTap(3, vW.xz, gdx.xz, gdy.xz, gMx); gC = mix(gC, uLow*(.30 + 1.25*t.w), gLo); gG = mix(gG, vec3(t.x,0.,t.y), gLo); gH = mix(gH, t.z, gLo); }
      float gSl = smoothstep(.80,.64, gSlope + (gS-.5)*.10 - (gH-.5)*.16);
      if (gSl > .01) {                                                              // falaises : la roche est projetée de face, pas étirée
        vec3 w = pow(abs(gn0), vec3(5.)); w.y *= .6; w /= w.x + w.y + w.z; vec4 rk = vec4(0.); vec3 rg = vec3(0.);
        if (w.x > .02) { vec4 t = gTap(2, vW.zy, gdx.zy, gdy.zy, gMx); rk += t*w.x; rg += vec3(0., t.y, t.x)*w.x; }
        if (w.z > .02) { vec4 t = gTap(2, vW.xy, gdx.xy, gdy.xy, gMx); rk += t*w.z; rg += vec3(t.x, t.y, 0.)*w.z; }
        if (w.y > .02) { vec4 t = gTap(2, vW.xz, gdx.xz, gdy.xz, gMx); rk += t*w.y; rg += vec3(t.x, 0., t.y)*w.y; }
        float gStr = gN(vec3(vW.xz*.013, vW.y*.55))*.55 + gN(vec3(vW.xz*.03, vW.y*1.9))*.45;
        vec3 cR = uRock*(.30 + 1.35*rk.w)*(.62 + .76*gStr)*(.80 + .40*gM); 
        if (uKind == 0 || uKind == 4) cR = mix(cR, uFlatA*.75, smoothstep(.52,.70, gN(vW*.21) + (gSlope - .5)*.35)*.55);               // mousse sur les replats
        gC = mix(gC, cR, gSl); gG = mix(gG, rg*1.25, gSl); gH = mix(gH, rk.z, gSl); gRough = mix(gRough, .84, gSl); }
      vec2 gSu = vW.xz/${(SITE_HALF * 2).toFixed(1)} + .5; vec4 gSt = max(abs(gSu.x - .5), abs(gSu.y - .5)) < .5 ? texture2D(uSite, gSu) : vec4(1.,0.,1.,1.);
      if (gSt.g > .01) { float wk = smoothstep(.15,.75, gSt.g + (tB.z - .5)*.5); gC = mix(gC, mix(uLow, uRock, .55)*(.30 + 1.5*tB.w), wk*.85); gG = mix(gG, vec3(tB.x,0.,tB.y)*.7, wk); gRough = mix(gRough, .95, wk); }     // terre battue autour des murs
      float gWd = texture2D(uWood, gUv).r, gWs = texture2D(uWood, gUv + uSunDir.xz*.0026).r*smoothstep(50., 170., gD);
      gC = mix(gC, (uFlatA*.45 + uRock*.22)*(.3 + 1.3*tB.w), gWd*.75); gOc.y *= gSt.b*(1. - .35*gWd); gOc.x *= 1. - .62*gWs;
      gC *= .82 + .36*gM;                                                           // grandes nuances, d'un vallon à l'autre
      float gNs = mix(1., .55, gFar); vec3 gNn = normalize(gn0 - (gG - gn0*dot(gG, gn0))*gNs*(uKind == 3 ? .55 : .62));
      float gCav = mix(1., .42 + .95*gH, .8*(1. - gFar*.5)); vec3 gGlow = vec3(0.);
      if (uKind == 0 || uKind == 4) { float wet = 1. - smoothstep(1.2, 3.1, vW.y + (gH-.5)*.7); gC *= 1. - wet*.5; gRough = mix(gRough, .22, wet); }          // sable mouillé
      if (uKind == 3) { float ic = clamp(kB*(1.-gHi)*(1.-gSl) + gSl*.8 + gLo, 0., 1.); gRough = mix(gRough*.72, .20, ic*.8); float sp = step(.86, gN(vW*13.)*.6 + gN(vW*31.)*.5)*gB; gGlow += uSunCol*sp*.09*(1.-ic); }
      if (uKind == 1) {                                                                // lave : croûte sombre fendue de lumière
        float sh = vW.y + (gN(vW*.10)-.5)*3.2 + (gH-.5)*1.6; float lk = 1. - smoothstep(2.3, 3.4, sh);
        vec3 fp = vec3(vW.x*.028 + uT*.010, uT*.035, vW.z*.028 - uT*.006); vec2 wp = vec2(gN(fp*2.), gN(fp*2. + 20.))*1.3; fp.xz += wp;
        float cr = 1. - abs(gN(fp*2.4)*2.-1.), cr2 = 1. - abs(gN(fp*6.5 + 3.)*2.-1.), pool = smoothstep(.56,.74, gN(fp*1.1 + 40.));
        float ht = clamp(pow(cr, 11.)*1.1 + pow(cr2, 9.)*.35 + pool*.75, 0., 1.);
        gC = mix(gC, vec3(.018,.012,.011)*(1. + gS), lk); gRough = mix(gRough, .55, lk);
        gGlow += (vec3(1.5,.13,.008)*ht + vec3(2.7,1.15,.22)*ht*ht*ht)*lk*1.1;
        float cz = smoothstep(.40,.62, gN(vW*.021 + 5.)), ck = (pow(1. - abs(gN(vW*.17 + 11.)*2.-1.), 24.) + .55*pow(1. - abs(gN(vW*.055 + 27.)*2.-1.), 34.))*max(smoothstep(12.5, 4., vW.y), cz*smoothstep(150., 60., vW.y))*(1.-lk)*(.10 + .75*smoothstep(75., 230., length(vW.xz)))*smoothstep(.62,.28,gH); ck *= .65 + .5*gN(vec3(vW.xz*.05, uT*.25)); gGlow += (vec3(1.9,.27,.02) + vec3(1.6,.8,.15)*ck)*ck*2.0*(1.-gSl*.6);
        gGlow += vec3(.55,.09,.012)*exp(-max(sh - 2.8, 0.)*.30)*(1.-lk)*(.4 + .6*gS)*.5;
        vec2 vp = vW.xz - vec2(-900.,-1500.); float vd = length(vp), va = atan(vp.y, vp.x); float riv = pow(1. - abs(gN(vec3(cos(va)*9., sin(va)*9., vd*.006 + 3.))*2.-1.), 22.)*smoothstep(1000., 260., vd)*smoothstep(80., 140., vd);         // coulées du volcan
        gGlow += (vec3(2.2,.30,.02) + vec3(1.6,.9,.2)*pow(gN(vec3(vp*.05, uT*.2)), 2.))*riv*1.6; gGlow += vec3(3.,.8,.12)*smoothstep(130., 40., vd)*(.4 + .8*gN(vec3(vp*.03, uT*.3)));
      }
      if (uKind == 5) { float my = pow(1. - abs(gN(vW*.21 + 3.)*2.-1.), 18.)*smoothstep(.50,.66,gL)*(.5 + gH); gGlow += mix(vec3(.01,.30,.27), vec3(.24,.045,.40), smoothstep(.4,.6,gN(vW*.02+7.)))*my*(.45 + .9*gS)*(.35 + .65*(1. - gFar)); }
      if (uWet > 0.) {                                                                  // pluie : terre sombre, flaques qui reflètent le ciel, ronds dans l'eau
        float pud = smoothstep(.50,.57, gN(vW*.062 + 60.)*.62 + gN(vW*.21 + 9.)*.22 + (1. - gH)*.16)*smoothstep(.955,.992, gSlope)*(1. - gFar*.6)*(1. - gHi);
        gC *= mix(1., .60, uWet*(1. - gHi*.6)); gRough = mix(gRough, .46, uWet*.75); gC = mix(gC, gC*.45, pud); gRough = mix(gRough, .05, pud);
        vec3 rq = vec3(vW.xz*1.6, uT*3.2); vec3 rp = vec3(gN(rq + vec3(.4,0.,0.)) - gN(rq), 0., gN(rq + vec3(0.,.4,0.)) - gN(rq))*.22*(1. - smoothstep(6., 40., gD)); gNn = normalize(mix(gNn, vec3(0.,1.,0.) + rp, pud));
      }
      diffuseColor.rgb = gC;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gNn, 0.)).xyz);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
    .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= gOc.x*ndCloudShade(vW)*mix(1., smoothstep(.0,.55,gH + .18), .45*(1.-gFar));'))
    .replace('#include <lights_fragment_maps>', /* glsl */`{                                   // lumière du ciel : deux teintes suffisent au sol, et coûtent bien moins que la carte de reflets
        vec3 gN2 = gNn, gV = normalize(cameraPosition - vW), gR = reflect(-gV, gN2); irradiance += 3.14159*.56*mix(uHor*.75, uTop*1.1 + uHor*.45, gN2.y*.5 + .5);
        if (gRough < .7) radiance += (mix(uHor, uTop + uHor*.12, sqrt(clamp(gR.y, 0., 1.))) + uSunCol*pow(max(dot(gR, uSunDir), 0.), 24.)*.25)*(1. - gRough)*.9; }`)
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gOc.y*gCav; reflectedLight.indirectSpecular *= gOc.y*gCav;');
};
groundMat.customProgramCacheKey = () => 'nd-ground-5';

const WATER_HEAD = /* glsl */`uniform vec3 uSunDir, uSunCol, uSky, uFog; uniform float uDensity, uShade; varying vec3 vW; ${NOISE} ${SKY_GLSL} ${FOGSUN} ${CLOUDSHADE}
  vec3 ndHaze(vec3 c, float dist){ return mix(c, ndFogCol(uFog), 1. - exp(-pow(dist*uDensity, 1.6))); }`;
const waterMat = new THREE.ShaderMaterial({                        // le ciel et ses nuages s'y reflètent, le fond transparaît, l'écume borde la rive
  uniforms: groundUniforms,
  vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    ${WATER_HEAD} uniform sampler2D uRelief;
    vec3 wv(vec2 p, float dist){                                    // hauteur et pentes : houle, clapot, rides
      vec3 s = vec3(0.); float a = .55, f = .055, an = .6;
      for (int i=0;i<4;i++) { vec2 d = vec2(cos(an), sin(an)); float x = dot(p, d)*f + uT*sqrt(f*9.8)*.55 + noise(vec3(p*f*.35, float(i)))*3.; float e = exp(sin(x) - 1.); s += vec3(e*a, d*e*cos(x)*a*f); a *= .62; f *= 1.93; an += 1.9; }
      float k = 1. - smoothstep(60., 520., dist); vec2 q = p*.42 + uT*.32; float n0 = noise(vec3(q, uT*.35)), nx = noise(vec3(q + vec2(.35,0.), uT*.35)), ny = noise(vec3(q + vec2(0.,.35), uT*.35)); s.yz += vec2(nx - n0, ny - n0)*.40*k;
      float k2 = 1. - smoothstep(12., 110., dist); if (k2 > 0.) { q = p*1.9 - uT*.6; n0 = noise(vec3(q, uT*.8)); nx = noise(vec3(q + vec2(.35,0.), uT*.8)); ny = noise(vec3(q + vec2(0.,.35), uT*.8)); s.yz += vec2(nx - n0, ny - n0)*.34*k2; }
      return s; }
    void main(){
      float dist = length(vW - cameraPosition); vec3 v = (cameraPosition - vW)/dist, w = wv(vW.xz, dist); float calm = 1./(1. + dist*.0011);
      vec3 n = normalize(vec3(-w.y*2.2*calm, 1., -w.z*2.2*calm));
      float depth = 60.; vec2 uv = vW.xz/5200. + .5;
      if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) depth = max(1.2 - texture2D(uRelief, uv + n.xz*.0008).b, 0.);
      vec3 r = reflect(-v, n); r.y = abs(r.y) + .01; r = normalize(r); float ndv = clamp(dot(n,v), 0., 1.), sh = ndCloudShade(vW);
      float fres = .02 + .98*pow(1. - ndv, 5.)*mix(1., .62, smoothstep(200., 1600., dist));
      vec4 ck = skyCloud(r); vec3 sky = skyBase(r, uSunDir, uSunCol)*ck.a + ck.rgb;
      vec3 deep = uSky*.07 + vec3(.0012,.011,.019), shal = vec3(.030,.20,.19)*(uSunCol*.8*sh + uSky*.4), sand = vec3(.30,.26,.17)*(uSunCol*.7*sh + uSky*.4);
      float ca = pow(1. - abs(noise(vec3(vW.xz*.55 + n.xz*2., uT*.6))*2.-1.), 7.)*.8; sand *= 1. + ca*1.6*exp(-depth*.5);          // caustiques sur les hauts-fonds
      vec3 body = mix(shal, deep, 1. - exp(-depth*.10)); body = mix(sand, body, 1. - exp(-depth*.60));
      body += uSunCol*sh*vec3(.010,.085,.070)*pow(max(dot(v, -uSunDir)*.5 + .5, 0.), 3.)*smoothstep(.30, .85, w.x);   // lumière au travers des crêtes
      vec3 col = mix(body, sky, fres);
      vec3 hv = normalize(v + uSunDir); float gl = pow(max(dot(n, hv), 0.), mix(1100., 160., min(dist*.0012, 1.)));
      col += uSunCol*gl*mix(5., 1.6, min(dist*.0012, 1.))*sh;
      float edge = depth + sin(uT*.7 + noise(vec3(vW.xz*.02, 3.))*12.)*.6, fn = noise(vec3(vW.xz*.55 + w.yz*3., uT*.25))*.5 + noise(vec3(vW.xz*1.9, uT*.4))*.3 + noise(vec3(vW.xz*5.3, uT*.5))*.2;
      float foam = smoothstep(3.6, .1, edge)*smoothstep(.44,.62,fn) + smoothstep(.55,.12, abs(edge - .55))*smoothstep(.36,.52,fn)*.8 + smoothstep(.78,1.02, w.x)*smoothstep(.52,.66,fn)*.35*(1. - smoothstep(80.,500.,dist));
      col = mix(col, (uSunCol*.62*sh + uSky*.75), clamp(foam, 0., 1.)*.85);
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
/* relief érodé : chaque détail s'efface sur les fortes pentes, ce qui creuse des vallées et affine les crêtes */
function erode(x, y, s, oct) {
  let a = .5, t = 0, dx = 0, dy = 0;
  for (let i = 0; i < oct; i++) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), du = 6 * xf * (1 - xf), dv = 6 * yf * (1 - yf);
    const A = h2(xi, yi, s + i), B = h2(xi + 1, yi, s + i), C = h2(xi, yi + 1, s + i), E = h2(xi + 1, yi + 1, s + i), k1 = B - A, k2 = C - A, k3 = A - B - C + E;
    dx += (k1 + k3 * v) * du; dy += (k2 + k3 * u) * dv;
    t += a * (A + k1 * u + k2 * v + k3 * u * v) / (1 + dx * dx + dy * dy); a *= .5;
    const nx = x * 1.6 - y * 1.2 + 3.1; y = x * 1.2 + y * 1.6 + 3.1; x = nx;
  }
  return t;
}

const PAD_Y = 16;
let surfType = 'terra', surfSeed = 1, surfGroup = null, surfPad = null, surfCrates = [], surfBeam = null, surfMotes = null, surfGrass = null;
function rawHeight(x, z) {                                  // toute retouche ici doit être reportée dans HEIGHT_GLSL
  const s = surfSeed, R = Math.hypot(x, z);
  if (surfType === 'terra') return fbm2(x / 620, z / 620, s) * 330 - 138 + Math.pow(ridge(x / 420, z / 420, s + 20), 3) * 120 * smooth(R, 300, 900) + (R > 700 ? erode(x / 760, z / 760, s + 40, 9) * 560 * smooth(R, 700, 2000) : 0);
  if (surfType === 'lava') {
    const d = Math.hypot(x + 900, z + 1500), cone = 520 * Math.exp(-d / 460) - 260 * Math.exp(-d * d / 16000);
    return Math.max(0, fbm2(x / 430, z / 430, s) * 260 - 105 + Math.pow(ridge(x / 250, z / 250, s + 7), 4) * 90 - Math.pow(ridge(x / 520, z / 520, s + 31), 6) * 110 + (R > 600 ? erode(x / 520, z / 520, s + 44, 8) * 260 * smooth(R, 600, 1900) : 0) + cone * (.8 + .5 * erode(x / 210, z / 210, s + 50, 6)));
  }
  if (surfType === 'desert') {
    const n = fbm2(x / 260, z / 260, s + 3, 3), dune = Math.pow(1 - Math.abs(Math.sin((x * .8 + z * .35) / 92 + n * 6)), 1.6) * 20;
    const m = fbm2(x / 520, z / 520, s + 11) + (erode(x / 130, z / 130, s + 61, 5) - .3) * .05;
    return dune + fbm2(x / 800, z / 800, s) * 50 + smooth(m, .53, .565) * 90 + smooth(m, .62, .65) * 80 + smooth(m, .68, .70) * 60 + (m > .53 ? (erode(x / 90, z / 90, s + 66, 5) - .3) * 26 * smooth(m, .53, .60) : 0);
  }
  if (surfType === 'ice') return fbm2(x / 500, z / 500, s) * 200 - 70 + Math.pow(ridge(x / 300, z / 300, s + 5), 5) * 150 - smooth(ridge(x / 210, z / 210, s + 13), .93, .99) * 45 + (R > 500 ? erode(x / 640, z / 640, s + 40, 9) * 620 * smooth(R, 500, 1900) : 0);
  if (surfType === 'ocean') { const f = fbm2(x / 340, z / 340, s); return f * 190 - 112 + Math.pow(ridge(x / 260, z / 260, s + 9), 4) * 46 + (f > .5 ? erode(x / 300, z / 300, s + 40, 7) * 70 * smooth(f, .50, .62) : 0); }
  if (surfType === 'bio') return fbm2(x / 420, z / 420, s) * 150 - 52 + Math.pow(ridge(x / 300, z / 300, s + 3), 3) * 40 + (R > 700 ? erode(x / 480, z / 480, s + 40, 8) * 230 * smooth(R, 700, 2000) : 0);
  if (surfType === 'moon') {
    let y = fbm2(x / 380, z / 380, s) * 70 - 20 + (R > 900 ? erode(x / 600, z / 600, s + 40, 8) * 300 * smooth(R, 900, 2300) : 0);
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
let htData = null;
function* bakeHeights() {
  htData = new Float32Array(HT_N * HT_N);
  for (let j = 0; j < HT_N; j++) for (let i = 0; i < HT_N; i++) { if (!i && j % 12 === 11) yield; htData[i + j * HT_N] = heightAt(((i + .5) / HT_N - .5) * HT_SIZE, ((j + .5) / HT_N - .5) * HT_SIZE); }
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
/* maille du terrain : serrée près de la base, large au loin ; meshGrid garde ses altitudes pour poser l'herbe exactement dessus */
const meshWarp = u => (.42 * u + .58 * u * u * u) * HT_SIZE / 2, meshGrid = { value: null }, meshGridN = { value: 1 };
function* terrainMesh() {
  const N = Q.terrain, g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, grid = new Float32Array((N + 1) * (N + 1));
  for (let i = 0; i < p.count; i++) { if (i % 2500 === 2499) yield; const x = meshWarp(p.getX(i)), z = meshWarp(p.getZ(i)), y = heightAt(x, z); p.setXYZ(i, x, y, z); grid[i] = y; }
  yield; g.computeVertexNormals(); g.deleteAttribute('uv'); yield;
  meshGrid.value?.dispose();
  meshGrid.value = new THREE.DataTexture(grid, N + 1, N + 1, THREE.RedFormat, THREE.FloatType); meshGrid.value.needsUpdate = true; meshGridN.value = N;
  const m = new THREE.Mesh(g, groundMat);
  m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1;        // après tout le reste : le sol caché n'est pas calculé
  return m;
}
/* Tri du décor : seules les instances dans le champ sont envoyées à la carte graphique, en version légère au loin.
   Refait dès que la caméra a tourné de quelques degrés ou avancé ; la marge du cône couvre l'écart, rien n'apparaît à l'écran. */
const flora = [], floraView = { dir: new V3(0, 0, 0), pos: new V3(1e9, 0, 0), half: 0, d: new V3() };
function floraSet(mesh, lo, near = lo?.userData.near || .042) {
  const e = { mesh, low: null, near, src: null };
  if (lo) { e.low = new THREE.InstancedMesh(lo, mesh.material, mesh.instanceMatrix.count); e.low.frustumCulled = false; e.low.receiveShadow = true; e.low.count = 0; if (mesh.instanceColor) e.low.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3); mesh.add(e.low); }          // même format que l'original dès la création : un seul programme graphique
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
function clearFlora(spots) {                                          // spots : [x, z, rayon] — clairières ouvertes après coup
  const hit = (x, z) => spots.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);
  for (const e of flora) {
    if (!e.src) floraTake(e);
    for (let i = 0; i < e.n; i++) if (hit(e.src[i * 16 + 12], e.src[i * 16 + 14])) { e.src.fill(0, i * 16, i * 16 + 12); e.src[i * 16 + 13] = -9999; e.ball[i * 4 + 1] = -9999; e.ball[i * 4 + 3] = 0; }
  }
  surfGroup.traverse(o => { const a = o.geometry?.attributes.aP; if (!a || !o.geometry.attributes.aQ) return; for (let i = 0; i < a.count; i++) if (hit(a.getX(i), a.getZ(i))) { a.setY(i, -9999); a.setW(i, .0001); } a.needsUpdate = true; });
  floraView.half = -1;
}
function updateFlora() {
  if (!surfGroup || !flora.length) return;
  const v = floraView, t = Math.tan(THREE.MathUtils.degToRad(eyeCam.fov) / 2), half = Math.atan(t * Math.hypot(1, eyeCam.aspect)) + .20;
  eyeCam.getWorldDirection(v.d);
  if (v.d.dot(v.dir) > .9945 && eyeCam.position.distanceToSquared(v.pos) < 144 && Math.abs(half - v.half) < .03) return;
  v.dir.copy(v.d); v.pos.copy(eyeCam.position); v.half = half;
  const c = Math.cos(Math.min(half, 3)), sn = Math.sin(Math.min(half, 3)), { x: px, y: py, z: pz } = v.pos, { x: dx, y: dy, z: dz } = v.d;
  for (const e of flora) {
    if (!e.src) floraTake(e);
    const { n, src, col, ball: b, mesh, low } = e, A = mesh.instanceMatrix.array, B = low?.instanceMatrix.array, CA = mesh.instanceColor?.array, CB = low?.instanceColor?.array;
    const max = e.reach ? e.reach.value + 15 : 1e9;
    let na = 0, nb = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4, x = b[o] - px, y = b[o + 1] - py, z = b[o + 2] - pz, R = b[o + 3], d = Math.sqrt(x * x + y * y + z * z), k = x * dx + y * dy + z * dz;
      if (d > max) continue;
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
function* addProps(group) {
  const k = Q.props, biome = weather.b;
  const std = o => new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, envMapIntensity: .6, vertexColors: true, ...o });
  const stones = function* (color, dust, count, big, keep, stretch = 1) {
    const mat = rockMaterial({ color, dust });
    for (const [seed, share] of [[3, .55], [8, .45]]) group.add(scatter(light(rockGeometry(4, seed, { craters: 3, shape: .7 }), rockGeometry(1, seed, { craters: 3, shape: .7 })), mat, Math.round(count * share * k), (d, x, z, y, r) => {
      if (!keep(y, x, z)) return false;
      const s = .7 + Math.pow(r(), 5) * big;
      d.position.set(x, y + s * .12, z); d.rotation.set(r() * .6, r() * 6, r() * .6); d.scale.set(s, s * (.7 + r() * .5) * stretch, s); return true;
    }));
    yield; group.add(scatter(rockGeometry(1, 5, { craters: 0 }), mat, Math.round(420 * k), (d, x, z, y, r) => { if (!keep(y, x, z)) return false; const s = .10 + Math.pow(r(), 3) * .55; d.position.set(x, y + s * .2, z); d.rotation.set(r() * 6, r() * 6, 0); d.scale.set(s, s * .7, s); return true; }, null, 420, 33));    // cailloux à hauteur d'homme
  };
  const tufts = (count, hgt, width, tint, keep, o = {}) => group.add(scatter(tuftGeometry(11, hgt, width), std({ side: THREE.DoubleSide, ...o }), Math.round(count * k), (d, x, z, y, r) => { if (!keep(y, x, z)) return false; d.position.set(x, y, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.6 + r() * .9); return true; }, tint, 330, 32));
  if (surfType === 'terra') {
    const wood = (x, z) => vnoise(x / 230, z / 230, 9) * .72 + vnoise(x / 62, z / 62, 3) * .28;
    yield* plantForest(group, [
      { key: 'pin', geo: pineTree(12), density: (x, z, y) => smooth(y, 5, 9) * (1 - smooth(y, 105, 150)) * (.05 + .95 * smooth(wood(x, z), .44, .54)) * .86, size: r => { const s = .55 + Math.pow(r(), 1.4) * .95; return [s * 1.12, s * (.95 + r() * .3)]; }, tint: r => { const k = .75 + r() * .5; return [.30 * k, .25 * k, .34 * k]; } },
      { key: 'chêne', geo: oakTree(31), density: (x, z, y) => smooth(y, 4.5, 8) * (1 - smooth(y, 45, 75)) * smooth(wood(x, z), .34, .46) * .16, size: r => { const s = .7 + r() * .75; return [s, s * (.9 + r() * .2)]; }, tint: r => { const k = .8 + r() * .5, a = r(); return [(.50 + a * .5) * k, .42 * k, .42 * k]; } }
    ], Math.round(30000 * Q.trees));
    yield; group.add(scatter(fernClump(4), leafMat(), Math.round(1500 * k), (d, x, z, y, r) => { if (y < 5 || y > 90 || wood(x, z) < .40 && r() > .12) return false; const s = .45 + r() * .6; d.position.set(x, meshAt(x, z), z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(s); return true; }, r => [.42 + r() * .25, .40 + r() * .1, .35], 620, 42));
    yield* stones(0x6e6a62, 0x8d897c, 360, 9, y => y > .5);
  } else if (surfType === 'lava') {
    const r0 = seeded(9), cols = [];
    for (let i = 0; i < 19; i++) { const a = i * 2.4, d = Math.sqrt(i) * .92, hh = 1.4 + r0() * 3.4 * (1 - d / 6); cols.push(new THREE.CylinderGeometry(.95, .98, hh, 6).toNonIndexed().rotateY(.5).translate(Math.cos(a) * d, hh / 2, Math.sin(a) * d)); }
    const basalt = mergeGeometries(cols); basalt.deleteAttribute('uv'); basalt.computeVertexNormals();
    yield; group.add(scatter(basalt, rockMaterial({ color: 0x35302f, dust: 0x57504e }), Math.round(170 * k), (d, x, z, y, r) => { if (y < 7) return false; const s = 1 + Math.pow(r(), 3) * 7; d.position.set(x, y - s * .8, z); d.rotation.set((r() - .5) * .35, r() * 6, (r() - .5) * .35); d.scale.set(s, s * (.8 + r()), s); return true; }));
    yield* stones(0x3a3331, 0x5e5450, 520, 13, y => y > 4.5);
  } else if (surfType === 'desert') {
    const warp = (g, a, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = 1 + (rockN3(x * f, y * f * 2.2, z * f) - .5) * a; p.setXYZ(i, x * e, y, z * e); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
    const sand = rockMaterial({ color: 0x9a5a38, dust: 0xc98a58, freq: .9 });
    const pillar = warp(new THREE.LatheGeometry([[1.25, 0], [.95, .5], [.78, 1.2], [.92, 1.5], [.70, 1.9], [.62, 2.7], [.86, 3.0], [.95, 3.4], [.72, 3.8], [.02, 4.0]].map(([a, b]) => new THREE.Vector2(a, b)), 16), .55, 1.4);
    yield; group.add(scatter(pillar, sand, Math.round(230 * k), (d, x, z, y, r) => { const s = 1.6 + Math.pow(r(), 3) * 12; d.position.set(x, y - s * .3, z); d.rotation.set((r() - .5) * .12, r() * 6, (r() - .5) * .12); d.scale.set(s, s * (.8 + r() * .8), s); return true; }));
    const arch = warp(new THREE.TorusGeometry(1, .17, 12, 40, Math.PI), .5, 3);
    yield; group.add(scatter(arch, sand, 22, (d, x, z, y, r) => { const s = 16 + r() * 34; d.position.set(x, y - 3, z); d.rotation.set(0, r() * 6, 0); d.scale.set(s, s * (.7 + r() * .5), s * 1.3); return true; }));
    yield* stones(0x9a5c3a, 0xc08a5c, 420, 7, () => true);
    yield; tufts(700, .6, .03, r => [.24 + r() * .08, .17 + r() * .05, .07], () => true);
  } else if (surfType === 'ocean') {
    const twig = (list, A, d, l, w, n, r) => { const B = [A[0] + d.x * l, A[1] + d.y * l, A[2] + d.z * l]; list.push(new THREE.CylinderGeometry(w * .62, w, l, 6).toNonIndexed().applyQuaternion(new Quat().setFromUnitVectors(new V3(0, 1, 0), d)).translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2)); if (!n) return list.push(new THREE.IcosahedronGeometry(w * 1.1, 1).translate(...B)); for (let i = 0; i < 3; i++) twig(list, B, d.clone().add(new V3(r() - .5, r() * .4, r() - .5).multiplyScalar(1.5)).normalize(), l * .72, w * .66, n - 1, r); };
    const list = []; twig(list, [0, 0, 0], new V3(0, 1, 0), 1.5, .26, 2, seeded(3));
    const coral = tintGeo(mergeGeometries(list), (x, y) => .3 + smooth(y, .6, 3.6) * 1.1);
    yield; group.add(scatter(coral, std({ roughness: .55, emissive: 0x08161a }), Math.round(560 * k), (d, x, z, y, r) => { if (y < -4 || y > 7) return false; d.position.set(x, y - .3, z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(.8 + r() * 1.9); return true; }, r => { const q = r(); return q < .4 ? [.62, .15, .20] : q < .7 ? [.70, .36, .10] : [.10, .42, .42]; }));
    yield* plantForest(group, [
      { key: 'palmier', geo: palmTree(8), density: (x, z, y) => smooth(y, 3.6, 5) * (1 - smooth(y, 16, 34)) * (.10 + .5 * smooth(vnoise(x / 70, z / 70, 4), .42, .60)), size: r => { const s = .7 + r() * .75; return [s, s * (.85 + r() * .45)]; }, tint: r => { const k = .75 + r() * .45; return [.62 * k, .50 * k, .50 * k]; } },
      { key: 'fromager', geo: oakTree(17), density: (x, z, y) => smooth(y, 10, 20) * (1 - smooth(y, 95, 130)) * smooth(vnoise(x / 120, z / 120, 6), .30, .48), size: r => { const s = .8 + r() * .9; return [s, s * (.95 + r() * .3)]; }, tint: r => { const k = .7 + r() * .45; return [.34 * k, .38 * k, .40 * k]; } }
    ], Math.round(22000 * Q.trees), { reach: 2100 });
    yield; group.add(scatter(fernClump(4), leafMat(), Math.round(1300 * k), (d, x, z, y, r) => { if (y < 5) return false; const s = .5 + r() * .8; d.position.set(x, meshAt(x, z), z); d.rotation.set(0, r() * 6, 0); d.scale.setScalar(s); return true; }, r => [.36 + r() * .2, .42 + r() * .1, .40], 620, 42));
    const stack = light(rockGeometry(9, 6, { craters: 2, shape: .4 }).scale(1, 2.5, 1), rockGeometry(3, 6, { craters: 2, shape: .4 }).scale(1, 2.5, 1));
    yield; group.add(scatter(stack, rockMaterial({ color: 0x5a5c56, dust: 0x74806a }), Math.round(90 * k), (d, x, z, y, r) => { if (y > 4 || y < -40) return false; d.position.set(x, 1, z); d.rotation.set((r() - .5) * .2, r() * 6, (r() - .5) * .2); d.scale.setScalar(4 + Math.pow(r(), 2) * 16); return true; }));
    yield* stones(0x66675f, 0x8a8c7c, 300, 6, y => y > -2);
  } else if (surfType === 'bio') {                          // champignons géants : pied strié, chapeau tacheté, lamelles lumineuses
    const V2 = a => a.map(([x, y]) => new THREE.Vector2(x, y));
    const stemG = (q, seg) => tintGeo(new THREE.LatheGeometry(V2(q), seg).toNonIndexed(), (x, y) => .6 + y * .08), stem = stemG([[.75, 0], [.5, .8], [.36, 2.4], [.32, 4.4], [.44, 5.6]], 12);
    const capG = (q, seg) => tintGeo(new THREE.LatheGeometry(V2(q), seg).toNonIndexed(), (x, y, z) => rockN3(x * 1.7, y * 1.7, z * 1.7) > .62 ? [2.6, 2.2, 2.4] : [.7, .5, .9]), capTop = capG([[3.15, 5.0], [3.2, 5.3], [2.95, 5.95], [2.3, 6.6], [1.3, 7.05], [.01, 7.2]], 24);
    const ring = tintGeo(new THREE.LatheGeometry(V2([[.45, 4.5], [.95, 4.25], [.45, 4.6]]), 14).toNonIndexed(), () => 1);
    const body = light(mergeGeometries([stem, capTop, ring]), mergeGeometries([stemG([[.7, 0], [.36, 2.4], [.44, 5.6]], 5), capG([[3.18, 5.05], [2.6, 6.35], [.01, 7.2]], 10)]));
    const gills = new THREE.LatheGeometry(V2([[.4, 5.55], [1.2, 5.45], [2.2, 5.2], [3.12, 5.0]]), 40), gillsLo = new THREE.LatheGeometry(V2([[.4, 5.55], [3.12, 5.0]]), 10);
    const places = [];
    yield; group.add(scatter(body, std({ side: THREE.DoubleSide, roughness: .6 }), Math.round(820 * k), (d, x, z, y, r) => {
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
    yield; tufts(2600, 1.0, .03, r => r() < .5 ? [.05, .32, .30] : [.24, .07, .36], y => y > -12, { emissive: 0x062a2a });
    yield* stones(0x4a4058, 0x6a5c80, 260, 6, y => y > -20);
  } else if (surfType === 'moon') {                         // blocs rocheux et débris d'anciennes épaves
    yield* stones(0x6c6964, 0x98948c, 760, 12, () => true);
    const hull = [], put = (g, c) => hull.push(paint(g, c));
    put(tubeY([[1.1, -3], [1.3, -2.4], [1.3, 1.6], [.9, 2.6]], 0, 0, 0, 18).rotateX(Math.PI / 2), SK.W); put(box(2.6, .14, 1.8, 1.9, .1, .3, .2), SK.G); put(box(.16, 1.7, 1.2, -.3, 1.7, -1.2, .15), SK.O);
    for (let i = 0; i < 7; i++) put(hoop(1.32, .06, 0, 0, 0, 20).translate(0, 0, -2 + i * .6), SK.D);
    for (let i = 0; i < 8; i++) put(bar([Math.cos(i) * .9, Math.sin(i) * .9, 2.4], [Math.cos(i) * 1.1, Math.sin(i) * 1.1, 3.4 + (i % 3) * .4], .05), SK.D);
    yield; group.add(scatter(mergeGeometries(hull), hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .55 }), { dens: 1.1, wear: 1.6 }), 40, (d, x, z, y, r) => { const s = 2 + r() * 9; d.position.set(x, y + s * .3, z); d.rotation.set((r() - .5) * .9, r() * 6, (r() - .5) * .9); d.scale.setScalar(s); return true; }));
  } else if (surfType === 'ice') {
    yield; group.add(scatter(light(crystalRock(3, 6, 25).scale(1, 1.25, 1), crystalRock(1, 6, 10).scale(1, 1.25, 1)), rockMaterial({ color: 0x7d94aa, dust: 0xe4eef8, vein: [.10, .62, .95], crystal: true }), Math.round(260 * k), (d, x, z, y, r) => { const s = 1.2 + Math.pow(r(), 4) * 13; d.position.set(x, y - s * .15, z); d.rotation.set((r() - .5) * .4, r() * 6, (r() - .5) * .4); d.scale.setScalar(s); return true; }));
    yield* stones(0x8fa6bc, 0xeaf2fa, 420, 8, () => true);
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
function* buildBase(group) {
  const h = [], n = [], P = PAD_Y;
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
  const hm = meshPair(group, h, n, [.02, .03, .04], .17, 0);
  hm.roughness = .74; hm.metalness = .12;                    // béton et tôle mate : rien ne doit miroiter au soleil
  yield* buildColony(group); yield;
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
  surfGroup.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); if (o.material && o.material !== groundMat && o.material !== waterMat && o.material !== cloudSeaMat && o.material !== leafMatV) o.material.dispose(); });
  surfGroup = null;
}
function buildSurface(planet) { finish(surfaceSteps(planet)); }
/* le paysage entier, étape par étape : voir « approche » dans 49_air.js */
function* surfaceSteps(planet) {
  disposeSurface();
  surfType = planet.type;
  surfSeed = Math.round(planet.seed * 10);
  pickMood(planet);
  const b = biomeNow(), sunDir = new V3(...b.sunDir).normalize();
  const u = skyMat.uniforms, sun = b.sun.map(v => v * b.power * .36);
  u.uTop.value.setRGB(...b.top); u.uHor.value.setRGB(...b.horizon); u.uSunCol.value.setRGB(...sun); u.uSunDir.value.copy(sunDir); u.uAmb.value.set(b.amb[0]);
  u.uStars.value = b.stars; u.uAurora.value = b.aurora || 0; u.uRing.value = b.ring || 0; u.uCloud.value = b.cloud;
  u.uNight.value = b.night || 0; u.uMoonR.value = b.moon ? b.moon[2] : 0;
  if (b.moon) { u.uMoonD.value.set(b.moon[0], b.moon[1], -.62).normalize(); u.uMoonC.value.setRGB(...b.moon[3]); }
  const g = groundUniforms;
  g.uSunDir.value.copy(sunDir); g.uSunCol.value.setRGB(...sun);
  g.uSky.value.setRGB(...b.horizon).multiplyScalar(.35).add(tmpColor.setRGB(...b.top));
  g.uFog.value.setRGB(...b.horizon); g.uDensity.value = b.fog;
  if (b.flat) { g.uFlatA.value.setRGB(...b.flat[0]); g.uFlatB.value.setRGB(...b.flat[1]); g.uRock.value.setRGB(...b.rock); g.uHigh.value.setRGB(...b.high); g.uLow.value.setRGB(...b.low); g.uBand.value.set(...b.band); g.uKind.value = GROUND_KIND[surfType]; }
  surf.fog.color.setRGB(...b.horizon); surf.fog.density = b.fog;
  surfSun.color.setRGB(...b.sun); surfSun.intensity = b.power;
  surfHemi.color.set(b.amb[0]); surfHemi.groundColor.set(b.amb[1]); surfHemi.intensity = b.hemi;
  g.uTop.value.setRGB(...b.top); g.uHor.value.setRGB(...b.horizon); g.uShade.value = b.cloud < .55 ? .62 : b.cloud < 1 ? .35 : 0;
  yield; bakeMark(''); yield* bakeCloudSky(b, sunDir, sun, (surfSeed % 97) * .37); bakeMark('ciel');
  if (GROUND_KIND[surfType] !== undefined) { yield* bakeGroundTex(surfType); bakeMark('matières'); yield* bakeRelief(GROUND_KIND[surfType], surfSeed, sunDir); bakeMark('relief'); }
  yield; surf.environment = bakeSurfaceEnv(); bakeMark('reflets'); yield;
  surf.environmentIntensity = surfType === 'moon' ? 1.1 : .75;
  if (Q.shadow) shadowLight(surfSun, 130, 900, Q.shadow); else surfSun.castShadow = false;
  surfSun.shadow.map?.dispose(); surfSun.shadow.map = null;

  surfGroup = new THREE.Group(); surfGroup.userData.planet = planet;
  yield* bakeHeights();
  if (surfType === 'gas') {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), cloudSeaMat);
    sea.position.y = -70;
    surfGroup.add(sea);
  } else {
    surfGroup.add(yield* terrainMesh());
    if (surfType === 'terra' || surfType === 'ocean') {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), waterMat);
      water.position.y = 1.2;
      surfGroup.add(water);
    }
  }
  const base = new THREE.Group();
  yield; yield* buildBase(base); castAll(base); yield;
  surfGroup.add(base); placeFarSites(planet);
  woodMask.value = noWood; yield* bakeSite(surfBuildings, colonyPaths); yield;
  yield* addProps(surfGroup); yield;
  surfGrass = surfType === 'gas' ? null : buildGrass(surfGroup);
  if (Q.shadow > 1024) surfGroup.traverse(o => { if (o.isInstancedMesh && o.material.isMeshStandardMaterial) o.castShadow = true; });
  surfMotes = buildMotes();
  surfGroup.add(surfMotes); surfMotes.visible = !(b.rain || b.snow || b.sand);
  yield; buildWeather();
  yield; yield* buildFarSites(surfGroup);
  surf.add(surfGroup);
}
function updateSurface(dt, time) {
  skyMat.uniforms.uT.value = time;
  groundUniforms.uT.value = time;
  airEye(); const eye = eyeCam.position;
  if (!surfGroup) return;                                    // paysage encore en préparation
  skyDome.position.copy(eye); updateWeather(dt, time);
  if (surfGrass) surfGrass.visible = eye.y - heightAt(eye.x, eye.z) < 48;
  if (surfSun.castShadow) shadowReach(surfSun, foot.on && !foot.rover ? 48 : 130);
  if (surfSun.castShadow) followShadow(surfSun, groundUniforms.uSunDir.value, foot.on ? foot.p : player.pos, 450);
  else { surfSun.target.position.set(0, 0, 0); surfSun.position.copy(groundUniforms.uSunDir.value).multiplyScalar(500); }
  if (surfBeam) surfBeam.visible = mode !== 'landed' && Math.hypot(eye.x, eye.z) > 130;
  if (surfMotes) { surfMotes.material.uniforms.uT.value = time; surfMotes.material.uniforms.uCam.value.copy(eye); }
}
