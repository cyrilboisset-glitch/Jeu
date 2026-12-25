/* ============================================================ Ciel profond : voie lactée, nuages éclairés de l'intérieur, poussières sombres. Calculé une fois, figé dans une cubemap */
const PALETTES = [
  ['#18b8e8', '#d81890', '#ff7a22'],
  ['#1b6cff', '#b414e0', '#00e8c8'],
  ['#ff6a18', '#c81860', '#2a9cff'],
  ['#10e0a0', '#2050ff', '#ff30c0']
];
/* Trois nébuleuses en volume : une cavité creusée par un amas de jeunes étoiles, un front ionisé brillant, des piliers de poussière qui résistent.
   Le lancer de rayons est cuit dans une cubemap de demi-taille ; étoiles, voie lactée et filaments fins sont ajoutés en pleine définition. */
const nebVolMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { uSeed: { value: 3.7 }, uSteps: { value: 32 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uDirA: { value: new V3() }, uDirB: { value: new V3() }, uDirC: { value: new V3() } },
  vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uSeed; uniform int uSteps; uniform vec3 uA,uB,uC,uDirA,uDirB,uDirC; varying vec3 vDir; ${NOISE}
    float dn(vec3 p, float s, int oct){                       // densité : 0 dans la cavité, filaments et piliers autour, enveloppe déchirée
      vec3 w0 = vec3(noise(p*1.3 + s), noise(p*1.3 + s + 7.), noise(p*1.3 + s + 15.)) - .5; vec3 pp = p + w0*1.1; float r = length(p) + .001, rr = length(pp*vec3(.95,1.35,1.));
      if (rr > 1.15) return 0.;
      vec3 w = vec3(noise(p*3.1 + s), noise(p*3.1 + s + 17.), noise(p*3.1 + s + 31.)) - .5, q = p*3. + w0*2. + w*1.5 + s;
      float n = fbmN(q, oct), ri = oct > 3 ? ridge(p*4.6 + w*2.4 + s*1.7, oct - 1) : .36, op = max(dot(p/r, normalize(vec3(sin(s), cos(s*1.7), .8))), 0.);
      float pn = fbmN(p/r*3.3 + w*.7 + s*2.3, 3), pil = smoothstep(.46,.60, pn)*smoothstep(.12,.34, r + (n - .5)*.3)*(1. - smoothstep(.55,.95, r));     // piliers : bruit étiré vers l'étoile
      float shell = smoothstep(.16,.52, r + (n - .5)*.8 - op*.22), edge = 1. - smoothstep(.30, 1.05, rr + (n - .5)*.9);
      return pow(max(n*1.75 + ri*.5 - 1.02 - (1. - edge)*.55, 0.)*2.2, 1.35)*shell + pil*max(n*2.2 - .72, 0.)*1.05; }
    float neb(vec3 d, vec3 c, float R, float s, vec3 cin, vec3 cfr, vec3 cout, float bright, inout vec3 sum, float T0){
      float b = dot(d, c), h = b*b - (dot(c,c) - R*R); if (h < 0. || b < 0.) return T0;
      h = sqrt(h); float n = float(uSteps), st = 2.*h/n/R, t = (b - h)/R + st*fract(hash(d*431.7) + .37); vec3 oc = -c/R; float T = T0;
      for (int i=0;i<72;i++) { if (i >= uSteps || T < .02) break;
        vec3 p = oc + d*t; float r = length(p), de = dn(p, s, 5), I = 1./(r*r*3.4 + .10);
        float tau = (dn(p*.90, s, 3)*.10 + dn(p*.72, s, 3)*.20 + dn(p*.48, s, 2)*.22)*r*26., ion = exp(-tau);
        float gas = max(1. - r*1.12, 0.); gas *= gas*(.35 + 1.1*noise(p*4. + s*3.))*(.25 + .75*exp(-tau*.35));
        vec3 em = cin*gas*.62;                                 // gaz ionisé qui remplit la cavité
        if (de > .003) { float skin = ion*exp(-de*2.2); em += de*(cfr*skin*I*2.3 + cfr*cfr*ion*I*.9 + mix(cin, vec3(1.), .5)*skin*skin*I*I*.10 + cout*(.05 + .30*exp(-tau*.16))*(.25 + I*.12)); }
        sum += T*em*st*bright*2.6; T *= exp(-de*st*20.); t += st; }
      return T; }
    void main(){
      vec3 d = normalize(vDir), sum = vec3(0.); float T = 1.;
      vec3 A = uA*uA*.4 + uA*.6, B = uB*uB*.4 + uB*.6, C = uC*uC*.15 + uC*.85; if (uC.r > .8 && uC.b < .3) C = mix(C, vec3(1.,.42,.10), .55);
      T = neb(d, uDirA*3., 1.95, uSeed, A*.9, C*1.05 + B*.12, B*.9, 1.1, sum, T);
      T = min(T, neb(d, uDirB*3., 1.75, uSeed + 9.7, A*.35 + B*.35, B*1.1, A*.8, .95, sum, T));
      T = min(T, neb(d, uDirC*3., 1.6, uSeed + 21.3, B*.55 + C*.1, C*.95, B*.6, .9, sum, T));
      gl_FragColor = vec4(sum, T); }`
});
const nebulaMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uSeed: { value: 3.7 }, uEnv: { value: 0 }, uVol: { value: null }, uVt: { value: 1 / 512 },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
    uDirA: { value: new V3() }, uDirB: { value: new V3() }, uDirC: { value: new V3() }
  },
  vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uSeed, uEnv, uVt; uniform vec3 uA,uB,uC,uDirA,uDirB,uDirC; uniform highp samplerCube uVol; varying vec3 vDir;
    ${NOISE}
    float lobe(vec3 d, vec3 c, float k){ return pow(max(dot(d,c)*.5 + .5, 0.), k); }
    vec2 tang(vec3 d, vec3 c, float roll){ vec3 u = normalize(cross(vec3(.13,1.,.07), c)), v = cross(c, u); vec2 q = vec2(dot(d,u), dot(d,v))/max(dot(d,c), .05); return mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q; }
    vec3 bigStar(vec3 d, vec3 c, float size, vec3 tint, float roll){          // étoile proche : noyau, halo, aigrettes de diffraction
      if (dot(d,c) < .9) return vec3(0.); vec2 q = tang(d, c, roll)/size; float r = length(q);
      float sp = exp(-abs(q.x)*22.)*exp(-abs(q.y)*1.5) + exp(-abs(q.y)*22.)*exp(-abs(q.x)*1.5);
      return tint*(exp(-r*r*140.)*14. + exp(-r*9.)*.55 + sp*.55 + exp(-r*2.6)*.035) + vec3(exp(-r*r*260.)*10.); }
    vec3 galaxy(vec3 d, vec3 c, float size, float tilt, float roll, vec3 tint){ if (dot(d,c) < .9) return vec3(0.);
      vec2 q = tang(d, c, roll)/size; q.y /= tilt; float r = length(q); if (r > 1.6) return vec3(0.); float a = atan(q.y, q.x) + log(r + .03)*2.9, arm = pow(.5 + .5*cos(a*2.), 2.2), k = fbmN(vec3(q*7., size*90.), 4);
      return (vec3(1.,.82,.58)*exp(-r*r*46.)*1.5 + mix(vec3(1.,.75,.55), tint, smoothstep(.05,.6,r))*exp(-r*3.4)*(.25 + arm*1.5)*(.25 + 1.5*k)*.55)*smoothstep(1.6,.9,r); }
    void main(){
      vec3 d = normalize(vDir);
      if (uEnv > .5) {                                    // version « studio » : grandes sources douces qui se reflètent sur les coques
        vec3 e = vec3(.012,.016,.028);
        e += uA * (pow(max(dot(d,uDirA),0.), 5.)*1.5 + .05) + uB * (pow(max(dot(d,uDirB),0.), 5.)*1.2 + .02) + uC * (pow(max(dot(d,uDirC),0.), 7.)*1.1 + .02);
        e += vec3(.6,.75,1.) * (smoothstep(.55,1.,d.y)*.55 + pow(max(1. - abs(d.y*3. - .35), 0.), 3.)*.16);        // zénith froid et ligne d'horizon
        e *= .65 + .7*fbm(d*3.);
        gl_FragColor = vec4(e, 1.); return;
      }
      // détail fin : la lecture du volume est déviée par un bruit serré, ce qui effiloche les fronts
      vec3 fw = vec3(fbmN(d*26. + 3., 3), fbmN(d*26. + 13., 3), fbmN(d*26. + 23., 3)) - .44; vec3 e1 = normalize(cross(d, vec3(.3,1.,.2)))*uVt*.8, e2 = cross(d, e1), dw = d + fw*.018;
      vec4 v = (textureLod(uVol, dw + e1 + e2, 0.) + textureLod(uVol, dw + e1 - e2, 0.) + textureLod(uVol, dw - e1 + e2, 0.) + textureLod(uVol, dw - e1 - e2, 0.))*.25;
      float fil = ridge(d*17. + fw*3. + uSeed, 5); v.rgb *= .78 + .60*fil;
      vec3 p = d*1.9 + uSeed, w = vec3(fbmN(p, 4), fbmN(p+5.2, 4), fbmN(p+9.4, 4));
      float dust = smoothstep(.46,.68, fbm(p*2.6 + w*2.3 + 40.)), tilt = d.y*1.5 + d.x*.42 + d.z*.12;
      float mw = tilt - (fbmN(d*2.3 + uSeed, 4) - .5)*.34;
      float band = exp(-mw*mw*11.), core = exp(-mw*mw*46.), bulge = pow(max(dot(d, normalize(vec3(.35,-.12,-.93))), 0.), 5.);
      vec3 col = vec3(.0007,.0010,.0022);
      col += (uA*lobe(d,uDirA,9.) + uB*lobe(d,uDirB,9.) + uC*lobe(d,uDirC,11.))*(.006 + .030*smoothstep(.40,.72, fbm(p*1.4 + w*1.6)))*(1. - .6*dust);                 // gaz ténu entre les nébuleuses
      float cloud = fbmN(d*9. + 3., 5), starsFog = band*(.30 + 1.2*cloud) + core*.7;
      vec3 mwCol = mix(vec3(.30,.36,.52), vec3(.66,.47,.34), clamp(bulge*1.4 + core*.35, 0., 1.));
      float lane = smoothstep(.47,.64, fbm(d*4.6 + uSeed + 60.) + (ridge(d*7. + w, 4) - .4)*.10) * exp(-mw*mw*70.);
      col += mwCol*starsFog*(.040 + .20*bulge)*(.7 + .6*cloud)*(1. - .55*dust*band)*(1. - .88*lane);
      col += (uB*.7 + uA*.3)*smoothstep(.60,.72, fbm(d*6.3 + 80.))*core*.05;                                       // pouponnières d'étoiles
      vec3 st = vec3(0.);                                                                                          // étoiles lointaines : fines, plus serrées dans la voie lactée
      for (int k = 0; k < 3; k++) {
        float f = k == 0 ? 150. : k == 1 ? 260. : 430.; vec3 g = d*f, id = floor(g); float h = hash(id + float(k)*31.);
        vec3 ce = fract(g) - .5 - (vec3(hash(id+1.), hash(id+2.), hash(id+3.)) - .5)*.5; float s = step(.990 - .024*band*(.4 + cloud), h)*smoothstep(k == 0 ? .22 : .32, 0., length(ce)), t = hash(id + 7.);
        st += s*(t < .25 ? vec3(1.,.66,.40) : t < .6 ? vec3(1.,.95,.9) : vec3(.62,.78,1.))*(k == 0 ? .9 : k == 1 ? .5 : .24)*(.2 + pow(hash(id+11.), 6.)*4.);
      }
      col += st*(1. - .75*max(dust*band, lane));
      col += galaxy(d, normalize(vec3(.52,.55,-.66)), .062, .52, .7, vec3(.45,.65,1.)) + galaxy(d, normalize(vec3(-.35,.62,.70)), .036, .30, 2.1, vec3(.6,.7,1.)) + galaxy(d, normalize(vec3(.74,-.52,-.42)), .020, .8, 1.2, vec3(.9,.7,.8));
      col = col*v.a + v.rgb;
      vec3 sA = mix(vec3(.75,.88,1.), uA, .25), sB = mix(vec3(.85,.88,1.), uB, .25), sC = mix(vec3(1.,.9,.75), uC, .25);          // les amas qui éclairent les nébuleuses
      col += bigStar(d, uDirA, .030, sA, .3);
      for (int i = 0; i < 9; i++) { float a = float(i)*2.4 + uSeed, r = .012 + .012*sqrt(float(i))*2.2; vec3 o = vec3(cos(a), sin(a), cos(a*1.7))*r; float z = .0045 + .009*hash(vec3(float(i), uSeed, 2.)); col += bigStar(d, normalize(uDirA + o), z, sA, .3)*.8 + bigStar(d, normalize(uDirB + o.yzx*1.3), z*1.1, sB, .3)*.8 + bigStar(d, normalize(uDirC + o.zxy*1.2), z, sC, .3)*.7; }
      col += bigStar(d, uDirB, .020, sB, .3) + bigStar(d, uDirC, .018, sC, .3);
      gl_FragColor = vec4(min(col, vec3(24.)), 1.);
    }`
});
const bakeScene = new THREE.Scene();
const bakeBall = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), nebulaMat); bakeScene.add(bakeBall);
const pmrem = new THREE.PMREMGenerator(renderer);
/* le fond est un simple triangle plein écran : direction calculée par pixel, niveau de texture imposé */
const skyQuad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
  depthWrite: false, uniforms: { uSky: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() } },
  vertexShader: 'uniform mat4 uProjInv, uCam; varying vec3 vDir; void main(){ vec4 q = uProjInv*vec4(position.xy, 1., 1.); vDir = mat3(uCam)*(q.xyz/q.w); gl_Position = vec4(position.xy, 1., 1.); }',
  fragmentShader: 'uniform highp samplerCube uSky; varying vec3 vDir; void main(){ gl_FragColor = vec4(textureLod(uSky, normalize(vDir), 0.).rgb, 1.); }'
}));
skyQuad.frustumCulled = false; skyQuad.renderOrder = 900;
skyQuad.onBeforeRender = (r, s, cam) => { skyQuad.material.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse); skyQuad.material.uniforms.uCam.value.copy(cam.matrixWorld); skyQuad.material.uniformsNeedUpdate = true; };
scene.add(skyQuad);
let cubeRT = null, cubeCam = null, envRT = null, sector = 0;

function setSector(i) {
  const pal = PALETTES[i % PALETTES.length], u = nebulaMat.uniforms;
  u.uA.value.set(pal[0]); u.uB.value.set(pal[1]); u.uC.value.set(pal[2]);
  u.uSeed.value = 3.7 + i * 7.31;
  const flip = i % 2 ? -1 : 1;
  u.uDirA.value.set(-0.62 * flip, 0.24, -0.72).normalize();
  u.uDirB.value.set(0.86 * flip, -0.06, 0.42).normalize();
  u.uDirC.value.set(-0.25 * flip, -0.2, 0.94).normalize();
  rimLight.color.set(pal[1]);
  rimLight.position.copy(u.uDirB.value);
}
function bakeNebula() {
  if (cubeRT) cubeRT.dispose();
  cubeRT = new THREE.WebGLCubeRenderTarget(Q.nebula, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  cubeCam = new THREE.CubeCamera(0.1, 100, cubeRT);
  const vol = new THREE.WebGLCubeRenderTarget(Q.nebula >> 1, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false }), nu = nebulaMat.uniforms, clear = renderer.getClearAlpha();
  for (const k of ['uSeed', 'uA', 'uB', 'uC', 'uDirA', 'uDirB', 'uDirC']) nebVolMat.uniforms[k] = nu[k];
  nebVolMat.uniforms.uSteps.value = Q.nebula > 1200 ? 54 : Q.nebula > 700 ? 40 : 26;
  bakeBall.material = nebVolMat; new THREE.CubeCamera(.1, 100, vol).update(renderer, bakeScene); bakeBall.material = nebulaMat;
  nu.uVol.value = vol.texture; nu.uVt.value = 2 / (Q.nebula >> 1);
  nu.uEnv.value = 0;
  cubeCam.update(renderer, bakeScene);
  nu.uVol.value = null; vol.dispose();
  skyQuad.material.uniforms.uSky.value = cubeRT.texture;
  nebulaMat.uniforms.uEnv.value = 1;                      // reflets : même palette, sources élargies
  const small = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  new THREE.CubeCamera(0.1, 100, small).update(renderer, bakeScene);
  nebulaMat.uniforms.uEnv.value = 0;
  const old = envRT;
  envRT = pmrem.fromCubemap(small.texture);
  scene.environment = envRT.texture;
  scene.environmentIntensity = .95;
  small.dispose();
  if (old) old.dispose();
}
