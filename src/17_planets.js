/* ============================================================ Planètes : surfaces et reliefs calculés par shader, nuages avec ombres, atmosphère diffusante, anneaux */
const PLANET_TYPES = { lava: 0, terra: 1, desert: 2, ice: 3, gas: 4, moon: 5, ocean: 6, bio: 7 };
const bakeQuadScene = new THREE.Scene(), bakeQuadCam = new THREE.Camera();
const bakeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
bakeQuad.frustumCulled = false;
bakeQuadScene.add(bakeQuad);
const bakeVert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;
/* première passe : couleur (racine carrée, pour garder les sombres), lumière propre, et relief */
const surfaceBakeMat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: { uType: { value: 0 }, uSeed: { value: 0 } },
  vertexShader: bakeVert,
  fragmentShader: /* glsl */`
    layout(location = 0) out vec4 oMap; layout(location = 1) out vec4 oH;
    varying vec2 vUv; uniform int uType; uniform float uSeed; ${NOISE}
    float fbH(vec3 p, int n){ float a = .5, s = 0.; for(int i=0;i<n;i++){ s += a*(i < 4 ? noiseHQ(p) : noise(p)); p = p*2.03 + vec3(1.7,9.2,3.1); a *= .5; } return s; }
    float rdH(vec3 p, int n){ float a = .5, s = 0., w = 1.; for(int i=0;i<n;i++){ float r = 1. - abs((i < 3 ? noiseHQ(p) : noise(p))*2.-1.); r *= r*w; s += a*r; w = clamp(r*2.2, 0., 1.); p = p*2.07 + vec3(3.7,1.2,7.1); a *= .5; } return s; }
    // cratères : petits en cuvette ; grands à fond plat, piton central et parois en gradins ; rempart irrégulier, éjectas clairs
    vec2 craters(vec3 p, float f, float keep){
      vec3 q = p*f, id = floor(q); float h = 0., ray = 0.;
      for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++) {
        vec3 c = id + vec3(x,y,z); float k = hash(c + 3.3);
        if (k > keep) continue;
        vec3 o = c + .5 + (vec3(hash(c+1.), hash(c+2.), hash(c+5.)) - .5)*.8; float r = .16 + .34*pow(hash(c+9.), 2.5);
        vec3 e = (q - o)/r; float d = length(e); if (d > 4.) continue;
        if (d < 2.6) {
          float big = smoothstep(.20, .34, r), n = noise(e*1.6 + c)*.65 + noise(e*4.3 + c*1.7)*.35; d *= 1. + (n - .5)*mix(.16, .42, big);
          float wall = smoothstep(.56, 1.02, d + sin(d*38. + n*7.)*.022*big), bowl = min(d*d - 1., 0.)*.85, flat_ = -.50*(1. - wall) + (n - .5)*.05*(1. - wall) + .30*exp(-d*d*42.)*(.6 + n*.8);
          float rim = d < 1. ? exp(-(1.-d)*(1.-d)*70.) : exp(-(d-1.)*4.2)*(.75 + .5*n);
          h += (mix(bowl, flat_, big) + mix(.22, .17, big)*rim)*r*mix(1., .72, big)*smoothstep(2.6, 2.1, d);
        }
        if (k < keep*.16) ray += exp(-max(d-1.,0.)*1.1)*(.4 + .6*noise(normalize(q-o)*9. + c))*step(d, 4.)*.5;
      }
      return vec2(h, ray);
    }
    void main(){
      float lon = vUv.x*6.2831853, lat = (vUv.y-.5)*3.14159265;
      vec3 p = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon)), s = p + uSeed;
      vec3 col = vec3(0.); float sp = 0., h = .5, wet = 0.;
      vec3 w = vec3(fbmN(s*1.9, 5), fbmN(s*1.9 + 5.2, 5), fbmN(s*1.9 + 11.7, 5)) - .5;
      float al = abs(p.y);
      if (uType == 0) {                 // lave : croûte de basalte, fissures incandescentes, mers de magma
        float b = fbH(s*2.4 + w*1.6, 7), r = rdH(s*3.6 + w*1.4, 6);
        float lake = smoothstep(.375,.31, b);
        float c1 = pow(1. - abs(noiseHQ(s*7. + w*5.)*2.-1.), 14.), c2 = pow(1. - abs(noise(s*17. + w*9.)*2.-1.), 16.), c3 = pow(1. - abs(noise(s*41. + w*15.)*2.-1.), 12.);
        float zone = smoothstep(.40,.60, fbmN(s*1.7 + 20., 4));
        float veins = max(c1, max(c2*.8, c3*.45)) * (1. - zone*.92);
        col = mix(vec3(.018,.015,.016), vec3(.085,.062,.052), smoothstep(.35,.62,b));
        col = mix(col, vec3(.16,.105,.07), smoothstep(.55,.9,r)*.6);
        col = mix(col, vec3(.13,.115,.05), smoothstep(.62,.72, fbmN(s*6., 5))*.6);            // soufre
        float crust = smoothstep(.46,.60, fbmN(s*15. + w*8., 4));
        sp = clamp(veins*.85 + lake*(.10 + .62*(1. - crust))*(.55 + .7*c2 + .5*c3), 0., 1.);
        col = mix(col, vec3(.05,.012,.004), sp);
        h = b*.6 + r*.5 - lake*.12 - veins*.1; if (lake > .5) h = .32;
        wet = lake*.5;
      } else if (uType == 1 || uType == 6) {          // mondes d'eau : 1 = continents, 6 = océan et archipels
        bool oc = uType == 6;
        float c = fbH(s*(oc ? 2.6 : 1.55) + w*(oc ? 2.4 : 1.7), 8);
        float lvl = oc ? .585 : .505;
        float e = c - lvl, land = smoothstep(-.002, .004, e);
        float mt = rdH(s*5.2 + w*2.1, 7), mask = smoothstep(.02,.13,e)*smoothstep(.36,.62, fbmN(s*2.6 + 33., 4));
        float alt = clamp(e*2.2,0.,1.)*.5 + mt*mask*.95;
        float wetness = fbmN(s*2.3 + w*1.3 + 60., 6), heat = 1. - al*1.05 - alt*.45 + (fbmN(s*5.,4)-.5)*.22;
        float shelf = smoothstep(-.10, 0., e);
        vec3 sea = mix(vec3(.0035,.013,.040), vec3(.006,.045,.085), smoothstep(-.22,-.05,e));
        sea = mix(sea, oc ? vec3(.02,.23,.22) : vec3(.018,.12,.13), shelf*shelf);
        vec3 forest = mix(vec3(.018,.045,.014), vec3(.045,.075,.022), fbmN(s*21.,4)), steppe = mix(vec3(.11,.10,.042), vec3(.16,.125,.06), fbmN(s*17.,4));
        vec3 sand = mix(vec3(.33,.225,.12), vec3(.43,.31,.18), fbmN(s*13. + w*4.,5));
        float dry = smoothstep(.54,.40, wetness)*smoothstep(.36,.60,heat);
        vec3 g = mix(steppe, forest, smoothstep(.40,.55, wetness)); g = mix(g, sand, dry);
        g = mix(g, vec3(.105,.085,.07)*(.7 + .7*fbmN(s*31.,4)), smoothstep(.30,.52,alt));
        g = mix(g, vec3(.125,.115,.085), smoothstep(.34,.18,heat)*.8);                          // toundra
        float snow = max(smoothstep(.17,.07,heat), smoothstep(.62,.78, alt + (fbmN(s*19.,4)-.5)*.2));
        g = mix(g, vec3(.70,.75,.80), snow);
        float ice = smoothstep(.845,.875, al + (fbmN(s*7.,5)-.5)*.16);
        sea = mix(sea, vec3(.52,.62,.70)*(.8 + .35*fbmN(s*30.,4)), ice);
        g = mix(g, vec3(.32,.25,.15), smoothstep(.010,.002,e)*(1.-snow));                        // plages
        col = mix(sea, g, land);
        // villes : semis serré autour de foyers, le long des côtes, reliés par des routes
        float hub = smoothstep(.55,.74, fbmN(s*7.5 + 70., 4)) + smoothstep(.05,.008,e)*smoothstep(.44,.6, fbmN(s*5. + 90., 3))*.8;
        float dots = pow(noise(s*150.), 5.)*2.4 + pow(noise(s*340. + 9.), 6.)*2.6, road = pow(1. - abs(noise(s*24. + w*3.)*2.-1.), 26.)*.4 + pow(1. - abs(noise(s*55.)*2.-1.), 20.)*.25;
        sp = clamp(hub*(dots + road), 0., 1.) * land * (1.-snow) * (1.-smoothstep(.34,.5,alt)) * (oc ? 1.2 : 1.);
        h = land > .5 ? .45 + alt*.5 + fbmN(s*26.,4)*.03 : .45; wet = (1.-land)*(1.-ice);
      } else if (uType == 2) {          // désert : mesas stratifiées, canyons, mers de dunes, cratères usés
        float b = fbH(s*2.1 + w*1.5, 8), r = rdH(s*3.1 + w*2., 6);
        float canyon = pow(1. - abs(noiseHQ(s*2.7 + w*3.2)*2.-1.), 9.)*smoothstep(.40,.56,b) + pow(1. - abs(noise(s*8. + w*5.)*2.-1.), 10.)*.45*smoothstep(.45,.6,b);
        float mesa = smoothstep(.46,.50,b)*.35 + smoothstep(.55,.58,b)*.3 + smoothstep(.62,.65,b)*.25;
        float dunes = sin((fbmN(s*4.,4)*5. + p.x*30. + p.y*70. + w.x*26.))*.5 + .5, sandSea = smoothstep(.50,.40, fbmN(s*2.6 + 15., 5));
        vec2 cr = craters(s, 5., .28);
        float strata = noise(vec3(b*42., 1., uSeed));
        col = mix(vec3(.20,.082,.038), vec3(.42,.215,.10), smoothstep(.34,.66, fbmN(s*3.3 + w*2., 6)));
        col = mix(col, vec3(.50,.32,.17), sandSea*.8); col = mix(col, vec3(.27,.105,.055), mesa*.55);
        col *= .84 + .3*strata*mesa + .08*dunes*sandSea; col = mix(col, vec3(.10,.042,.026), clamp(canyon,0.,1.)*.8);
        col = mix(col, vec3(.60,.48,.36), smoothstep(.90,.96, al + (fbmN(s*8.,4)-.5)*.12)*.8); col += cr.y*vec3(.09,.06,.04);
        h = b*.35 + mesa*.42 + r*.12 - canyon*.35 + dunes*sandSea*.022 + cr.x*.5;
      } else if (uType == 3) {          // glace : banquise fracturée, veines bleues, névés
        float b = fbH(s*2.5 + w*1.2, 7), r = rdH(s*4. + w*1.1, 6);
        float c1 = pow(1. - abs(noiseHQ(s*2.9 + w*1.9)*2.-1.), 26.), c2 = pow(1. - abs(noise(s*6.3 + w*2.6)*2.-1.), 26.), c3 = pow(1. - abs(noise(s*15. + w*4.)*2.-1.), 18.);
        float crack = clamp(c1 + c2*.8 + c3*.5, 0., 1.), snow = smoothstep(.38,.60, fbmN(s*3.4 + w*2.2 + 8., 6));
        vec2 cr = craters(s, 4., .2);
        col = mix(vec3(.10,.20,.29), vec3(.42,.50,.56), snow); col = mix(col, vec3(.23,.29,.30), smoothstep(.5,.75, fbmN(s*9. + 40.,5))*.5);
        col = mix(col, vec3(.02,.115,.20), crack*.85); col = mix(col, vec3(.17,.105,.075), c1*.45);
        col *= .86 + .25*fbmN(s*24.,4); col += cr.y*.10;
        sp = clamp(c1 + c2*.6, 0., 1.);
        h = b*.35 + r*.28 + snow*.06 - crack*.22 + cr.x*.45; wet = .35*(1.-snow);
      } else if (uType == 4) {          // géante gazeuse : jets contraires, tourbillons et festons
        float y = p.y; vec3 q = p;
        for (int i=0;i<4;i++) { float f = 3.2*pow(1.8, float(i)); vec3 c = q*vec3(f,f*2.6,f) + uSeed + float(i)*7.; float sh = sin(q.y*21.)*.5;
          q += (vec3(noise(c), noise(c + 17.), noise(c + 31.)) - .5)*vec3(.34,.085,.34)*pow(.62, float(i))*(1. + sh); }
        float yy = q.y + (fbmN(vec3(q.x*2.,q.y*3.,q.z*2.) + uSeed, 5) - .5)*.035;
        float b1 = noise(vec3(yy*7.5, uSeed, 0.)), b2 = noise(vec3(yy*19., 2., uSeed)), b3 = noise(vec3(yy*52., 5., uSeed));
        float b = b1*.52 + b2*.32 + b3*.16, str = fbmN(vec3(q.x*3., q.y*46., q.z*3.) + uSeed, 6);
        col = mix(vec3(.105,.055,.06), vec3(.34,.155,.085), smoothstep(.26,.44,b)); col = mix(col, vec3(.56,.36,.22), smoothstep(.42,.58,b)); col = mix(col, vec3(.70,.585,.44), smoothstep(.60,.76,b));
        col = mix(col, vec3(.10,.17,.21), smoothstep(.60,.74, noise(vec3(yy*4.6 + 9., uSeed, 3.)))*.6);
        col *= .72 + .56*str;
        for (int i=0;i<5;i++) { float fi = float(i); float la = i == 0 ? -.30 : (hash(vec3(fi,2.,uSeed))-.5)*1.25, lo = hash(vec3(fi,7.,uSeed))*6.2832 + (i == 0 ? 0. : 2.);
          vec3 c = vec3(cos(la)*cos(lo), sin(la), cos(la)*sin(lo)); vec3 dd = p - c; dd.y *= 1.9; float R = i == 0 ? .20 : .05 + .05*hash(vec3(fi,4.,1.)); float d = length(dd)/R;
          if (d < 1.6) { float an = atan(dd.y, dot(dd, normalize(cross(c, vec3(0.,1.,0.))))) + (1.6 - d)*5.; float swirl = fbmN(vec3(cos(an)*d*2.2, sin(an)*d*2.2, fi*9.) , 5);
            vec3 sc = i == 0 ? mix(vec3(.42,.11,.055), vec3(.66,.33,.19), swirl) : mix(vec3(.62,.52,.42), vec3(.38,.24,.18), swirl);
            col = mix(col, sc*(.75 + .5*swirl), smoothstep(1.25,.8,d)); col *= 1. - .35*smoothstep(.22,0.,abs(d-1.12)); } }
        col = mix(col, col*vec3(.55,.62,.74), smoothstep(.72,1.,al)); h = .5 + (str-.5)*.12 + (b-.5)*.1;
      } else if (uType == 7) {          // jungle fongique : marais, forêts sombres, nervures phosphorescentes
        float c = fbH(s*2.1 + w*1.9, 8), r = rdH(s*4.4 + w*1.6, 6), sw = smoothstep(.50,.46,c);
        col = mix(vec3(.014,.035,.030), vec3(.045,.085,.055), fbmN(s*8.,5)); col = mix(col, vec3(.115,.052,.125), smoothstep(.52,.66, fbmN(s*4. + w*2. + 12.,6)));
        col = mix(col, vec3(.10,.085,.07), smoothstep(.55,.85,r)*.6); col = mix(col, vec3(.008,.022,.032), sw);
        float v1 = pow(1. - abs(noise(s*9. + w*6.)*2.-1.), 18.), v2 = pow(1. - abs(noise(s*23. + w*9.)*2.-1.), 14.), spot = pow(noise(s*85.), 6.)*2.2 + pow(noise(s*190.), 7.)*2.4;
        sp = clamp((v1*.8 + v2*.5 + spot)*smoothstep(.42,.62, fbmN(s*3.6 + 3.,5))*(1.-sw*.7), 0., 1.);
        h = .4 + max(c - .48, 0.)*.7 + r*.22*(1.-sw) + spot*.02; wet = sw*.9;
      } else {                          // lune : mers sombres, hautes terres criblées
        float b = fbH(s*1.8 + w*.8, 7), mare = smoothstep(.50,.40, b);
        vec2 c1 = craters(s, 2.6, .34), c2 = craters(s + 3., 6.5, .42), c3 = craters(s + 7., 16., .46);
        col = mix(vec3(.20,.19,.18), vec3(.075,.074,.078), mare)*(.78 + .45*fbmN(s*14.,5)); col += (c1.y*.6 + c2.y*.5)*vec3(.15,.145,.14)*(1.-mare*.4);
        h = b*.35 + c1.x*.75 + c2.x*.4*(1.-mare*.5) + c3.x*.2*(1.-mare*.6) + fbmN(s*22.,4)*.03;
      }
      oMap = vec4(sqrt(clamp(col, 0., 1.)), sp); oH = vec4(h, wet, 0., 1.);
    }`
});
/* seconde passe : pentes du relief, eau, altitude */
const normalBakeMat = new THREE.ShaderMaterial({
  uniforms: { tH: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } },
  vertexShader: bakeVert,
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tH; uniform vec2 uPx; uniform float uK;
    float H(vec2 o){ return texture2D(tH, vec2(vUv.x + o.x, clamp(vUv.y + o.y, 0., 1.))).r; }
    void main(){
      vec4 c = texture2D(tH, vUv); float cl = max(cos((vUv.y-.5)*3.14159265), .06);
      float sx = (H(vec2(uPx.x,0.)) - H(vec2(-uPx.x,0.))) / (2.*uPx.x*6.2831853*cl), sy = (H(vec2(0.,uPx.y)) - H(vec2(0.,-uPx.y))) / (2.*uPx.y*3.14159265);
      vec2 g = vec2(sx, sy)*uK; g /= sqrt(1. + dot(g,g)*.6);                 // pentes adoucies pour les plus fortes
      gl_FragColor = vec4(clamp(g*.5 + .5, 0., 1.), c.g, clamp(c.r, 0., 1.));
    }`
});
/* nuages : dépressions enroulées, fronts, moutonnement */
const cloudBakeMat = new THREE.ShaderMaterial({
  vertexShader: bakeVert,
  fragmentShader: /* glsl */`
    varying vec2 vUv; ${NOISE}
    void main(){
      float lon = vUv.x*6.2831853, lat = (vUv.y-.5)*3.14159265;
      vec3 p = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon));
      for (int i=0;i<7;i++) {                                                // cyclones
        float f = float(i), la = (hash(vec3(f,1.,3.)) > .5 ? 1. : -1.)*(.30 + .5*hash(vec3(f,5.,3.))), lo = hash(vec3(f,8.,1.))*6.2832;
        vec3 c = vec3(cos(la)*cos(lo), sin(la), cos(la)*sin(lo)); float R = .16 + .22*hash(vec3(f,2.,9.)), d = length(p - c)/R;
        if (d < 1.) { float a = (1.-d)*(1.-d)*4.6*sign(la), ca = cos(a), sa = sin(a); p = p*ca + cross(c, p)*sa + c*dot(c,p)*(1.-ca); }
      }
      vec3 q = p*vec3(1.,1.55,1.);                                             // l'air est brassé d'échelle en échelle : les bancs s'étirent en filaments
      for (int k=0;k<5;k++) { float f = 1.5*pow(2.05, float(k)); vec3 n = vec3(noise(q*f + 4.), noise(q*f + 19.), noise(q*f + 34.)) - .5; q += cross(n, normalize(p))*(.46/f) + n*(.16/f); }
      float big = fbmN(q*1.55 + 31., 4), streak = fbmN(q*vec3(4.2,8.5,4.2) + 7., 6), puff = fbmN(q*26., 5), itcz = exp(-p.y*p.y*70.)*.09, belt = .055*sin(abs(p.y)*9. - .6);
      float d = big*.66 + streak*.34 + itcz + belt - .487, c = clamp(d*2.9, 0., 1.); c = c*c*(3. - 2.*c)*(.55 + .72*puff);
      float veil = smoothstep(.50,.86, streak*.8 + big*.3)*.34*(.5 + puff), cum = smoothstep(.55,.72, puff)*smoothstep(-.10,.03, d)*(1. - c)*.55;         // voile d'altitude, champs de cumulus
      gl_FragColor = vec4(clamp(c + veil*(1. - c) + cum, 0., 1.), 0., 0., 1.);
    }`
});
function bakeTarget(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, ...opts });
  for (const t of rt.textures) t.wrapS = THREE.RepeatWrapping;
  return rt;
}
function bakePass(material, rt) {
  bakeQuad.material = material;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.render(bakeQuadScene, bakeQuadCam);
  renderer.setRenderTarget(before);
}
const RELIEF = { lava: .035, terra: .075, desert: .05, ice: .032, gas: .014, moon: .10, ocean: .07, bio: .05 };
function bakeSurface(def, width) {
  const a = bakeTarget(width, width / 2, { count: 2, generateMipmaps: true });
  const hTex = a.textures[1];
  hTex.type = THREE.HalfFloatType; hTex.generateMipmaps = false; hTex.minFilter = THREE.LinearFilter;
  surfaceBakeMat.uniforms.uType.value = PLANET_TYPES[def.type];
  surfaceBakeMat.uniforms.uSeed.value = def.seed;
  bakePass(surfaceBakeMat, a);
  const n = bakeTarget(width, width / 2);
  normalBakeMat.uniforms.tH.value = hTex;
  normalBakeMat.uniforms.uPx.value.set(1 / width, 2 / width);
  normalBakeMat.uniforms.uK.value = RELIEF[def.type] * 6;
  bakePass(normalBakeMat, n);
  return { map: a.textures[0], nrm: n.texture, dispose() { a.dispose(); n.dispose(); } };
}

const RING_IN = 1.4, RING_OUT = 2.3;
const RING_GLSL = /* glsl */`
  float ringDensity(float r, float w){                     // w : largeur couverte par un pixel, les sillons plus fins s'effacent
                                // bandes, sillons et grande division
    float t = (r - ${RING_IN.toFixed(2)})/${(RING_OUT - RING_IN).toFixed(2)}; if (t < 0. || t > 1.) return 0.;
    float b = noise(vec3(r*19.,1.,0.))*.45 + mix(noise(vec3(r*61.,3.,0.)), .5, smoothstep(.004,.012,w))*.3 + mix(noise(vec3(r*190.,7.,0.)), .5, smoothstep(.0012,.004,w))*.25;
    float d = smoothstep(.22,.72,b)*smoothstep(0.,.05,t)*smoothstep(1.,.93,t);
    d *= 1. - .92*smoothstep(.030,.018, abs(t-.62)); d *= mix(.45, 1., smoothstep(.12,.30,t));
    return clamp(d, 0., 1.);
  }`;
const worldVert = /* glsl */`
  varying vec3 vN, vW, vObj; varying vec2 vUv;
  void main(){ vUv = uv; vObj = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w; }`;
/* air : diffusion simple intégrée le long du regard, avec l'épaisseur traversée par la lumière du soleil (fonction de Chapman) ; couchants et ombre portée en découlent d'eux-mêmes */
const AIR_GLSL = /* glsl */`
  const float AH = .0125;
  float chap(float r, float mu){ float c = sqrt(1.5708*r/AH); if (mu >= 0.) return c/((c - 1.)*mu + 1.); float x0 = sqrt(max(1. - mu*mu, 0.))*r; return 2.*sqrt(1.5708*x0/AH)*exp(min((r - x0)/AH, 30.)) - c/((1. - c)*mu + 1.); }
  vec3 airBeta(vec3 tint){ return pow(tint, vec3(1.15))*.20 + .020; }
  vec3 airStep(vec3 p, vec3 rd, vec3 sun, vec3 bR, float phR, float phM, float dt){                 // p en rayons de planète
    float r = length(p), rho = exp(-max(r - 1., 0.)/AH), m = rho*rho; vec3 up = p/r;
    float dS = rho*chap(r, dot(up, sun)), dV = rho*chap(r, max(dot(up, -rd), -.02)); vec3 T = exp(-(bR*1.05 + .012)*(dS + dV));
    return T*(bR*rho*phR + .026*m*phM)*dt/AH; }
  float airMie(float c){ return .0796*(1. - .5776)/pow(1.5776 - 1.52*c, 1.5); }`;
function planetMaterial(def, sunDir) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uNrm: { value: null }, uCloud: { value: null }, uCloudAmt: { value: def.clouds || 0 }, uSun: { value: sunDir }, uSunCol: { value: new THREE.Color(1, .9, .78) },
                uRot: { value: 0 }, uTime: { value: 0 }, uType: { value: PLANET_TYPES[def.type] }, uAtmo: { value: new THREE.Color(def.atmo) }, uAir: { value: def.atmo === '#000000' ? 0 : 1 },
                uRingN: { value: new V3() }, uCenter: { value: def.pos }, uR: { value: def.R } },
    vertexShader: worldVert,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNrm, uCloud; uniform vec3 uSun, uSunCol, uAtmo, uRingN, uCenter; uniform float uRot, uTime, uCloudAmt, uAir, uR; uniform int uType;
      varying vec3 vN, vW, vObj; varying vec2 vUv; ${NOISE} ${RING_GLSL} ${AIR_GLSL}
      void main(){
        vec2 uv = vec2(vUv.x + uRot, vUv.y);
        vec4 t, r;
        vec3 N = normalize(vN), v = normalize(cameraPosition - vW), T = normalize(vec3(vObj.z, 0., -vObj.x) + vec3(1e-5,0.,0.)), B = normalize(vec3(0.,1.,0.) - N*N.y + vec3(0.,0.,1e-5));
        float a = uRot*6.2831853, ca = cos(a), sa = sin(a);
        vec3 q = vec3(vObj.x*ca - vObj.z*sa, vObj.y, vObj.x*sa + vObj.z*ca);
        float px = length(fwidth(q)), near = 1. - smoothstep(.0012,.0045,px);
        if (near > 0. && uType != 4) {                                      // de près, les contours de la carte se découpent en vraies côtes et en vraies vallées
          vec3 c = q*46.; uv += ((vec2(noise(c), noise(c + 31.)) - .5)*.0052 + (vec2(noise(c*2.7 + 5.), noise(c*2.7 + 47.)) - .5)*.0024 + (vec2(noise(c*7.3 + 9.), noise(c*7.3 + 71.)) - .5)*.0011)*near; }
        t = texture2D(uMap, uv); r = texture2D(uNrm, uv);
        float water = uType == 0 ? 0. : smoothstep(.5 - .5*(1. - near*.8), .5 + .5*(1. - near*.8), r.b);
        vec2 g = (r.rg*2. - 1.)*(1. - water);
        vec3 base = t.rgb*t.rgb;
        if (uType != 4) {                                                   // grain et pentes supplémentaires quand on s'approche
          for (int k=0;k<3;k++) { float f = k == 0 ? 90. : k == 1 ? 310. : 1000.; float on = 1. - smoothstep(.15,.6,px*f); if (on <= 0.) break;
            vec3 c = q*f; float n0 = noise(c); g += vec2(noise(c + T*.7) - n0, noise(c + B*.7) - n0)*on*(1.-water)*(k == 0 ? .8 : .6); base *= mix(1., .72 + .56*n0, on*(1.-water)*.7); }
        }
        vec3 n = normalize(N - (T*g.x + B*g.y)*1.05);
        float nl0 = dot(N, uSun), nl = dot(n, uSun);
        float lit = max(nl, 0.) * smoothstep(-.12*uAir - .004, .10*uAir + .03, nl0);
        // le soleil rasant traverse plus d'air : il rougit
        vec3 bR = airBeta(uAtmo)*(uType == 0 ? .45 : .72), sunT = uSunCol*mix(vec3(1.), exp(-(bR*1.05 + .012)*min(chap(1., nl0), 60.)), uAir);
        float shade = 1., cov = 0., cTop = 0.;
        if (uCloudAmt > 0.) {
          vec2 cu = vec2(vUv.x + uRot*1.5 + .31, vUv.y), sd = vec2(dot(uSun,T), dot(uSun,B))/max(nl0, .22);
          float cl = max(length(vObj.xz), .15); sd.x /= cl*6.2831853; sd.y /= 3.14159265;
          cov = texture2D(uCloud, cu).r; shade = 1. - .72*uCloudAmt*smoothstep(.12,.8, texture2D(uCloud, cu + sd*.012).r)*smoothstep(0.,.2,nl0);
          float ahead = texture2D(uCloud, cu + sd*.0045).r; cTop = clamp(1. + (cov - ahead)*2.2, .35, 1.5);
          if (px < .012) { float dn = noise(q*70.)*.50 + noise(q*165. + 5.)*.30 + noise(q*380.)*.20; cov = clamp(cov + (dn - .5)*.85*sqrt(max(cov, 0.))*(1. - smoothstep(.003,.012,px)), 0., 1.); }
          cov *= uCloudAmt;
        }
        if (dot(uRingN,uRingN) > .5) { vec3 P = vW - uCenter; float dn = dot(uSun, uRingN), k = -dot(P, uRingN)/(abs(dn) < 1e-3 ? 1e-3 : dn); if (k > 0.) { float rr = length(P + uSun*k)/uR; shade *= 1. - .82*ringDensity(rr, max(fwidth(rr), .003)); } }
        vec3 amb = mix(vec3(.0035,.004,.006), uAtmo*.05 + .004, uAir*smoothstep(-.25,.4,nl0));
        vec3 col = base*(sunT*lit*shade*2.55 + amb*2.2);
        if (water > .02) {                                                  // reflet du soleil : large nappe et éclat resserré
          vec3 hv = normalize(uSun + v); float nh = max(dot(N,hv),0.), fr = .03 + .97*pow(1. - max(dot(N,v),0.), 5.);
          col += sunT * (pow(nh, 340.)*2.0 + pow(nh, 42.)*.085) * water * shade * smoothstep(0.,.12,nl0) * (.6 + fr);
          col += uAtmo*fr*.10*water*smoothstep(-.1,.4,nl0);
        }
        float night = 1. - smoothstep(-.16,.10,nl0);
        if (uType == 0) { float pulse = .8 + .35*noise(q*14. + uTime*.35); col += mix(vec3(1.4,.13,.012), vec3(2.9,.80,.10), t.a*t.a)*t.a*t.a*pulse*1.25; }
        else if (uType == 1) { float on = 1. - smoothstep(.0015,.006,px), dt = smoothstep(.60,.80, noise(q*520.))*2.6 + smoothstep(.62,.85, noise(q*1300.))*2. + .10; col += mix(vec3(1.,.62,.27), vec3(1.,.78,.52), noise(q*60.))*t.a*t.a*night*2.4*mix(1., dt, on); }        // de près, les villes se résolvent en points
        else if (uType == 6) col += vec3(.35,1.,.95)*t.a*t.a*night*2.4;
        else if (uType == 3) col += vec3(.02,.20,.34)*t.a*.22*night;
        else if (uType == 7) col += mix(vec3(.10,1.,.78), vec3(1.,.18,1.3), smoothstep(.3,.7,noise(q*5.)))*t.a*t.a*(.25 + 1.5*night)*(.85 + .25*sin(uTime*.8 + q.x*30.));
        if (uCloudAmt > 0.) {
          vec3 cc = vec3(.86,.88,.92)*(sunT*max(nl0,0.)*smoothstep(-.1,.15,nl0)*cTop*1.7 + amb*3.);
          col = mix(col, cc, 1. - exp(-cov*cov*3.4 - cov*.55));
        }
        if (uAir > 0.) {                                                    // voile d'air : d'autant plus épais que l'on regarde de biais
          vec3 rd = -v, P = N; float mu = max(dot(N, v), 0.), c = dot(rd, uSun), phR = .0597*(1. + c*c), phM = airMie(c), L = -mu + sqrt(mu*mu + .115); vec3 sc = vec3(0.);      // remonte du sol vers l'œil
          for (int i=0;i<4;i++) { float u = (float(i) + .5)/4.; sc += airStep(P + v*L*u*u, rd, uSun, bR, phR, phM, L*2.*u/4.); }
          col = col*exp(-(bR*1.05 + .012)*chap(1., mu)) + sc*mix(uSunCol, vec3(1.), .6)*(9.5 + 3.*uAtmo);
        }
        gl_FragColor = vec4(max(col, 0.), 1.);
      }`
  });
}
function atmosphereMaterial(color, sunDir, center, R, sunCol, k) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSun: { value: sunDir }, uCenter: { value: center }, uR: { value: R }, uColor: { value: new THREE.Color(color) }, uSunCol: { value: sunCol }, uK: { value: k } },
    vertexShader: worldVert,
    fragmentShader: /* glsl */`
      uniform vec3 uSun, uCenter, uColor, uSunCol; uniform float uR, uK; varying vec3 vW; ${AIR_GLSL}
      void main(){
        vec3 rd = normalize(vW - cameraPosition), o = (cameraPosition - uCenter)/uR; float tc = -dot(o, rd); vec3 cl = o + rd*max(tc, 0.);
        float b = length(cl), h = b - 1.; if (h < -.004 || h > .075) discard; cl *= max(b, 1.0005)/b; b = max(b, 1.0005);
        float c = dot(rd, uSun), phR = .0597*(1. + c*c), phM = airMie(c), L = sqrt(max(1.075*1.075 - b*b, 0.)); vec3 bR = airBeta(uColor)*uK, sc = vec3(0.);
        for (int i=0;i<7;i++) { float u = (float(i) + .5)/3.5 - 1., t = L*u*abs(u); if (tc + t < 0.) continue; sc += airStep(cl + rd*t, rd, uSun, bR, phR, phM, L*2.*abs(u)/3.5); }
        float lit = dot(cl/b, uSun), glow = exp(-pow((h - .030)/.0075, 2.))*.010 + exp(-h/.016)*.005;                                  // lueur nocturne de la haute atmosphère
        vec3 night = mix(vec3(.25,1.,.62), uColor, .55)*glow*smoothstep(.15,-.25,lit);
        gl_FragColor = vec4((sc*mix(uSunCol, vec3(1.), .6)*(10. + 3.*uColor) + night)*smoothstep(.075,.05,h), 1.);
      }`
  });
}
const planetRingMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false,
  uniforms: { uSun: { value: new V3() }, uCenter: { value: new V3() }, uR: { value: 1 } },
  vertexShader: /* glsl */`varying float vR; varying vec3 vW; void main(){ vR = length(position.xy); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSun, uCenter; uniform float uR; varying float vR; varying vec3 vW; ${NOISE} ${RING_GLSL}
    void main(){
      float px = fwidth(vR), d = ringDensity(vR, px); vec3 P = vW - uCenter;
      float grain = mix(noise(vec3(vR*900.,2.,1.)), .5, smoothstep(.0006,.003,px)); d *= .75 + .5*grain;
      float k = dot(P, uSun), off = length(P - uSun*k); float sh = k < 0. ? smoothstep(.955, 1.03, off/uR) : 1.;         // ombre de la planète
      vec3 v = normalize(cameraPosition - vW); float back = pow(max(dot(-v, uSun), 0.), 5.);
      vec3 c = mix(vec3(.40,.33,.27), vec3(.68,.60,.52), noise(vec3(vR*11.,4.,4.))); c = mix(c, vec3(.42,.50,.56), smoothstep(1.95,2.25,vR)*.6);
      gl_FragColor = vec4(c*(sh*(1.05 + 1.6*back) + .012), d*.92);
    }`
});
const planetGeo = new THREE.SphereGeometry(1, 128, 80);
const atmoGeo = new THREE.SphereGeometry(1.23, 72, 48);
const ringGeo = new THREE.RingGeometry(RING_IN, RING_OUT, 180, 1);

/* def : { type, pos, R, seed, atmo, clouds, ring } */
function makePlanet(def) {
  const group = new THREE.Group();
  group.position.copy(def.pos);
  const sunDir = sunOf(def.pos).pos.clone().sub(def.pos).normalize();
  const mat = planetMaterial(def, sunDir);
  mat.uniforms.uSunCol.value.setHex(sunOf(def.pos).light);
  const mesh = new THREE.Mesh(planetGeo, mat);
  mesh.scale.setScalar(def.R);
  group.add(mesh);
  if (def.atmo !== '#000000') {
    const atmo = new THREE.Mesh(atmoGeo, atmosphereMaterial(def.atmo, sunDir, def.pos, def.R, mat.uniforms.uSunCol.value, def.type === 'lava' ? .5 : .85));
    atmo.scale.setScalar(def.R);
    group.add(atmo);
  }
  if (def.ring) {
    const ring = new THREE.Mesh(ringGeo, planetRingMat);
    ring.scale.setScalar(def.R);
    ring.rotation.set(-1.38, .2, 0);
    group.add(ring);
    group.updateMatrixWorld(true);
    mat.uniforms.uRingN.value.set(0, 0, 1).transformDirection(ring.matrixWorld);
    planetRingMat.uniforms.uSun.value = sunDir; planetRingMat.uniforms.uCenter.value = def.pos; planetRingMat.uniforms.uR.value = def.R;
  }
  group.traverse(o => { if (o.material?.transparent) o.renderOrder = -4; });
  scene.add(group);
  return { group, mesh, mat, def, sunDir, base: null };
}
let cloudRT = null, fineMap = null;
const showSurface = (p, s) => { p.mat.uniforms.uMap.value = s.map; p.mat.uniforms.uNrm.value = s.nrm; };
function bakePlanets(list) {
  cloudRT?.dispose(); fineMap?.surface.dispose(); fineMap = null;
  cloudRT = bakeTarget(Q.hero, Q.hero / 2, { format: THREE.RedFormat });
  bakePass(cloudBakeMat, cloudRT);
  for (const p of list) {
    p.base?.dispose();
    p.base = bakeSurface(p.def, p.def.R < 300 ? Math.min(512, Q.planet) : Q.planet);
    showSurface(p, p.base);
    p.mat.uniforms.uCloud.value = cloudRT.texture;
  }
}
/* la planète la plus proche reçoit une carte beaucoup plus fine, calculée une seule fois à l'approche */
function updateHero(list, eye) {
  let best = null, bd = 9;
  for (const p of list) { const d = p.def.pos.distanceTo(eye) / p.def.R; if (d < bd) { bd = d; best = p; } }
  if (!best || fineMap?.planet === best || Q.hero <= Q.planet) return;
  if (fineMap) { showSurface(fineMap.planet, fineMap.planet.base); fineMap.surface.dispose(); }
  fineMap = { planet: best, surface: bakeSurface(best.def, Q.hero) };
  showSurface(best, fineMap.surface);
}
