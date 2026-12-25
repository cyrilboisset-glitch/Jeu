/* ============================================================ Cuisson des sols et des ciels : tout ce qui coûte cher est calculé une fois
   par la carte graphique, puis relu comme de simples images. Matières (pente, hauteur, teinte), relief fin, ombres du relief, nuages en volume. */
Object.assign(QUALITY.low,    { gtex: 256, htex: 512,  occ: 256, sky: 768,  skySteps: 26, grass: 0,     trees: .35 });
Object.assign(QUALITY.medium, { gtex: 512, htex: 1024, occ: 384, sky: 1280, skySteps: 36, grass: 6500,  trees: .7 });
Object.assign(QUALITY.ultra,  { gtex: 1024, htex: 1536, occ: 512, sky: 2048, skySteps: 48, grass: 15000, trees: 1 });

let bakeClock = 0;
function bakeMark(name) {                                    // mesure des cuissons, pour les essais seulement
  if (!window.__bakeLog) return;
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const t = performance.now(); if (name) { window.__bakeLog.push([name, Math.round(t - bakeClock)]); console.log('CUISSON', name, Math.round(t - bakeClock)); } bakeClock = t;
}
/* ---------- Bruit cellulaire 3D (nuages, fumées, nébuleuses) ---------- */
const worleyTex = { value: null };
const layerScene = new THREE.Scene(), layerQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
layerQuad.frustumCulled = false; layerScene.add(layerQuad);
/* Travaux longs : écrits comme des suites d'étapes. En vol, on n'en fait que quelques-unes par image ; au besoin, finish() les enchaîne d'un trait. */
function finish(steps) { for (;;) { const r = steps.next(); if (r.done) return r.value; } }
function* bakeTiles(rt, nx, ny, draw) {                             // une image découpée en carreaux
  const w = Math.ceil(rt.width / nx), h = Math.ceil(rt.height / ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { rt.scissorTest = true; rt.scissor.set(i * w, j * h, Math.min(w, rt.width - i * w), Math.min(h, rt.height - j * h)); draw(); rt.scissorTest = false; rt.scissor.set(0, 0, rt.width, rt.height); yield; }
}
function bakeLayers(rt, depth, mat, each) {                        // une image par tranche
  const before = renderer.getRenderTarget(), auto = renderer.autoClear;
  layerQuad.material = mat;
  const mip = rt.texture.generateMipmaps;
  for (let i = 0; i < depth; i++) { rt.texture.generateMipmaps = mip && i === depth - 1; each?.(i); mat.uniforms.uLayer.value = i; renderer.setRenderTarget(rt, i); renderer.render(layerScene, bakeQuadCam); }
  renderer.setRenderTarget(before); renderer.autoClear = auto;
}
function bakeWorley() {
  if (worleyTex.value) return;
  const N = 64, rt = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const t = rt.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uLayer: { value: 0 } }, vertexShader: bakeVert,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform float uLayer; ${NOISE}
      vec3 h3(ivec3 c, int per, int s){ c = ((c % per) + per) % per; return vec3(texelFetch(tNoise, (c + ivec3(s, s*3, s*7)) & 63, 0).r, texelFetch(tNoise, (c.yzx + ivec3(s*5, 11, s)) & 63, 0).r, texelFetch(tNoise, (c.zxy + ivec3(23, s*9, s*2)) & 63, 0).r); }
      float wor(vec3 p, int per, int s){ p *= float(per); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float m = 9.;
        for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++) { ivec3 o = ivec3(x,y,z); vec3 d = vec3(o) + h3(i + o, per, s)*.9 + .05 - f; m = min(m, dot(d,d)); }
        return 1. - clamp(sqrt(m), 0., 1.); }
      float pv(vec3 p, int per, int s){ p *= float(per); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); float r = 0.;
        for (int k=0;k<8;k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 w = mix(1. - f, f, vec3(o)); r += h3(i + o, per, s).x*w.x*w.y*w.z; } return r; }
      void main(){
        vec3 p = vec3(vUv, (uLayer + .5)/64.);
        float per = pv(p, 4, 3)*.5 + pv(p, 8, 5)*.27 + pv(p, 16, 9)*.15 + pv(p, 32, 13)*.08;
        float a = wor(p, 4, 1), b = wor(p, 8, 2), c = wor(p, 16, 4), d = wor(p, 26, 6);
        float w1 = a*.625 + b*.25 + c*.125, w2 = b*.625 + c*.25 + d*.125;
        float pw = clamp((per*1.35 - .18 - (1. - w1)*.62)/(1. - (1. - w1)*.62), 0., 1.);
        gl_FragColor = vec4(pw, w1, w2, c*.7 + d*.3); }`
  });
  bakeLayers(rt, N, m); m.dispose();
  worleyTex.value = t;
}

/* ---------- Matières du sol : une pile d'images raccordables (pente x, pente z, hauteur, teinte) ---------- */
const GROUND_LAYERS = {      // [plat A, plat B, roche, bas, haut], voir la fonction matH du shader ; puis la taille d'un carreau en mètres
  terra:  [[0, 1, 2, 5, 4], [3.4, 4.2, 9, 3.4, 7]],  ocean: [[0, 1, 2, 3, 0], [3.4, 4.2, 8, 5, 3.4]],
  desert: [[3, 5, 8, 3, 3], [6.5, 4.2, 13, 6.5, 6.5]], ice: [[4, 9, 9, 9, 4], [7, 11, 13, 11, 7]],
  lava:   [[6, 5, 2, 6, 5], [8, 4, 9, 8, 4]], bio: [[7, 1, 2, 7, 7], [4.4, 4.2, 8, 4.4, 4.4]], moon: [[10, 5, 2, 10, 10], [9, 4, 9, 9, 9]]
};
const groundTex = { value: null }, groundLayerSize = { value: [4, 4, 9, 4, 6] };
const matMats = new Map(), matFor = kind => { if (!matMats.has(kind)) matMats.set(kind, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { KIND: kind }, vertexShader: bakeVert, fragmentShader: MAT_GLSL })); return matMats.get(kind); };
const MAT_GLSL = /* glsl */`varying vec2 vUv; ${NOISE}
    float H1(ivec2 i, int per, int s){ i = ((i % per) + per) % per; return texelFetch(tNoise, ivec3((i.x + s*7) & 63, (i.y + s*13) & 63, (s*5 + 3) & 63), 0).r; }
    vec2 H2(ivec2 i, int per, int s){ return vec2(H1(i, per, s), H1(i, per, s + 31)); }
    float pn(vec2 p, int per, int s){ vec2 fl = floor(p), f = p - fl; ivec2 i = ivec2(fl); f = f*f*f*(f*(f*6.-15.)+10.);
      return mix(mix(H1(i,per,s), H1(i+ivec2(1,0),per,s), f.x), mix(H1(i+ivec2(0,1),per,s), H1(i+ivec2(1,1),per,s), f.x), f.y); }
    float pf(vec2 uv, int per, int s, int oct){ float a = .5, t = 0.; for (int k=0;k<oct;k++) { t += a*pn(uv*float(per), per, s + k*3); per *= 2; a *= .5; } return t; }
    // cellules : distance au centre, distance au bord, hasard, et position relative au centre
    vec3 cel(vec2 uv, int per, int s, out vec2 rel){ vec2 p = uv*float(per), fl = floor(p), f = p - fl; ivec2 i = ivec2(fl); float d1 = 9., d2 = 9., id = 0.; rel = vec2(0.);
      for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { ivec2 o = ivec2(x,y); vec2 r = vec2(o) + H2(i+o, per, s)*.84 + .08 - f; float d = dot(r,r);
        if (d < d1) { d2 = d1; d1 = d; id = H1(i+o, per, s + 17); rel = -r; } else if (d < d2) d2 = d; }
      return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id); }
    float dome(vec2 uv, int per, int s, float keep, float r){ vec2 q; vec3 c = cel(uv, per, s, q); if (c.z > keep) return 0.; float k = r*(.5 + .5*c.z/keep); return max(0., 1. - c.x*c.x/(k*k))*k; }
    // galets et cailloux empilés
    float pebbles(vec2 uv, int s){ vec2 w = vec2(pf(uv, 8, s + 40, 3), pf(uv, 8, s + 44, 3))*.05; return max(max(dome(uv + w, 6, s, .5, .62)*1.5, dome(uv + w, 13, s + 1, .7, .60)*.8), max(dome(uv + w*.6, 27, s + 2, .8, .6)*.42, dome(uv, 55, s + 3, .8, .6)*.2)); }
    // brins couchés : traits courts orientés au hasard, plusieurs épaisseurs
    vec2 blades(vec2 uv, int per, int s, float len, float w){ vec2 p = uv*float(per), fl = floor(p), f = p - fl; ivec2 i = ivec2(fl); vec2 best = vec2(0.);
      for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { ivec2 o = ivec2(x,y); vec2 h = H2(i+o, per, s), r = f - vec2(o) - h; float an = H1(i+o, per, s + 5)*6.2832 + (h.x - .5), ca = cos(an), sa = sin(an);
        vec2 q = vec2(r.x*ca + r.y*sa, -r.x*sa + r.y*ca); q.y += q.x*q.x*.35*(h.y - .5); float t = clamp(q.x/len + .5, 0., 1.), ww = w*(1. - t*t*.8), d = abs(q.y);
        float in1 = step(abs(q.x), len*.5)*max(0., 1. - d/ww); float z = (.35 + .65*t)*(.45 + .55*H1(i+o, per, s + 9)); if (in1 > 0. && z > best.x) best = vec2(z*(.55 + .45*sqrt(in1)), .25 + .75*H1(i+o, per, s + 13)); }
      return best; }
    vec2 matH(vec2 uv){                                     // hauteur (en fraction de carreau, 0..1) et teinte
      vec2 q; int k = KIND;
#if KIND == 0
      {                    // prairie rase
        vec2 a = blades(uv, 11, 1, 1.5, .10), b = blades(uv, 17, 2, 1.5, .11), c = blades(uv, 27, 3, 1.5, .13); vec2 d = blades(uv, 14, 4, 1.7, .08);
        vec2 m = a; if (b.x*.9 > m.x) m = b*vec2(.9,1.); if (c.x*.75 > m.x) m = c*vec2(.75,.9); if (d.x > m.x) m = d;
        float g = pf(uv, 13, 9, 4); return vec2(m.x*.75 + g*.3, clamp(m.x*.55*(.6 + m.y*.7) + .13 + g*.10, 0., 1.)); }
#endif
#if KIND == 1
      {                    // terre et litière
        float g = pf(uv, 9, 20, 6), p = pebbles(uv, 21)*.45; vec2 a = blades(uv, 7, 24, 1.3, .035); vec3 c = cel(uv + pf(uv, 6, 27, 3)*.06, 9, 25, q); float lf = (1. - smoothstep(.30,.42,c.x))*step(.55, c.z);
        return vec2(g*.7 + p*.8 + a.x*.12 + lf*.06, clamp(.12 + g*.62 + p*.5 + a.x*.25 + lf*(c.z - .5)*.5 - smoothstep(.5,.35,g)*.15, 0., 1.)); }
#endif
#if KIND == 2 || KIND == 8
      {                    // roche fracturée : facettes basculées, fissures ; 8 : grès en strates
        vec2 w = vec2(pf(uv, 4, 30, 4), pf(uv, 4, 35, 4)) - .5; float h = 0., amp = .5, cr = 0., tone = 0.; int per = 3;
        for (int j=0;j<4;j++) { vec3 c = cel(uv + w*(.20/float(j + 1)), per, 38 + j*3, q); float an = c.z*40.; h += amp*(c.z*.55 + dot(q, vec2(cos(an), sin(an)))*.55); cr += amp*(1. - smoothstep(0., .07 + .03*float(j), c.y)); tone += amp*fract(c.z*17.); per = per*2 + 1; amp *= .5; }
        float f = pf(uv, 9, 50, 6);
        if (k == 8) { float y = uv.y + w.y*.10, st = H1(ivec2(0, int(floor(y*22.))), 22, 52), st2 = pn(vec2(0.5, y*64.), 64, 53), e = smoothstep(0.,.25, fract(y*22.)); h = h*.35 + st*.55*e + st2*.12; tone = tone*.3 + st*.5 + st2*.35; cr *= .4; }
        return vec2(h*.85 + f*.35 - cr*.28, clamp(.20 + tone*.42 + f*.42 - cr*.45, 0., 1.)); }
#endif
#if KIND == 3
      {                    // sable ridé par le vent
        float w = pf(uv, 3, 60, 4), ph = fract(uv.y*11. + (w - .5)*3.2 + pn(uv*vec2(7.,14.), 7, 66)*.35), r = ph < .72 ? ph/.72 : (1. - ph)/.28; r = r*r*(3. - 2.*r)*(.35 + .9*pf(uv, 4, 69, 3)); float g = pf(uv, 32, 70, 4), p = dome(uv, 40, 74, .10, .5);
        return vec2(r*.42 + w*.35 + g*.06 + p*.10, clamp(.30 + r*.26 + g*.40 - p*.3, 0., 1.)); }
#endif
#if KIND == 4
      {                    // neige soufflée
        float w = pf(uv, 3, 80, 5), s = 1. - abs(pf(uv*vec2(1.,1.), 5, 85, 5)*2. - 1.), g = pf(uv, 40, 90, 3); s = pow(clamp(s, 0., 1.), 3.);
        return vec2(w*.6 + s*.22 + g*.05, clamp(.55 + w*.22 + s*.12 + (g - .45)*.25, 0., 1.)); }
#endif
#if KIND == 5
      {                    // éboulis et graviers
        float p = pebbles(uv, 100), g = pf(uv, 16, 104, 5); vec3 c = cel(uv + (vec2(pf(uv, 8, 140, 3), pf(uv, 8, 144, 3)))*.05, 13, 101, q);
        return vec2(p*.95 + g*.28, clamp(.10 + g*.45 + p*.55 + (c.z - .5)*.25*step(.05, p), 0., 1.)); }
#endif
#if KIND == 6
      {                    // basalte : dalles, cordes, bulles
        vec2 w = vec2(pf(uv, 4, 110, 4), pf(uv, 4, 114, 4)) - .5; vec3 c = cel(uv + w*.16, 5, 118, q), c2 = cel(uv + w*.1, 14, 121, q); float cr = 1. - smoothstep(0., .10, c.y), cr2 = 1. - smoothstep(0.,.10,c2.y);
        float rope = sin((uv.x + w.y*.7)*6.2832*9. + (uv.y + w.x)*6.2832*3.)*.5 + .5, pore = dome(uv, 38, 124, .5, .55), f = pf(uv, 10, 126, 6);
        return vec2(c.z*.25 + f*.42 + rope*.10*c.z - cr*.55 - cr2*.12 - pore*.22, clamp(.22 + f*.5 + c.z*.18 - cr*.5 - pore*.3, 0., 1.)); }
#endif
#if KIND == 7
      {                    // tapis fongique : coussins et filaments
        vec2 w = vec2(pf(uv, 5, 130, 4), pf(uv, 5, 134, 4)) - .5; vec3 c = cel(uv + w*.12, 8, 138, q), c2 = cel(uv + w*.08, 19, 141, q); float l = sqrt(max(0., 1. - c.x*c.x*1.5))*.5 + sqrt(max(0., 1. - c2.x*c2.x*1.6))*.22, f = pf(uv, 12, 143, 5), v = pow(1. - abs(pf(uv, 6, 147, 4)*2.-1.), 9.);
        return vec2(l*.75 + f*.25 + v*.12, clamp(.10 + l*.55 + f*.35 + (c.z-.5)*.2 + v*.25, 0., 1.)); }
#endif
#if KIND == 9
      {                    // glace vive : plaques, fractures blanches, bulles
        vec2 w = vec2(pf(uv, 3, 150, 4), pf(uv, 3, 154, 4)) - .5; vec3 c = cel(uv + w*.30, 3, 158, q), c2 = cel(uv + w*.2, 8, 161, q); float cr = 1. - smoothstep(0., .035, c.y), cr2 = 1. - smoothstep(0., .03, c2.y), f = pf(uv, 6, 164, 6);
        float an = c.z*40.; return vec2(c.z*.18 + dot(q, vec2(cos(an), sin(an)))*.03 + f*.24 - cr*.16 - cr2*.05, clamp(.28 + f*.45 + cr*.55 + cr2*.28 + (c.z - .5)*.2, 0., 1.)); }
#endif
#if KIND == 10
      {                                                     // 10 : régolithe criblé
        float h = 0., t = 0., amp = 1.; int per = 4; for (int j=0;j<4;j++) { vec3 c = cel(uv, per, 170 + j*4, q); float r = .20 + .22*fract(c.z*7.), d = c.x/r; float cu = d < 1. ? (d*d - 1.)*.8 + .25 : .25*exp(-(d - 1.)*6.); if (c.z < .6) { h += cu*r*amp*.55; t += (d < 1. ? -.10 : .10*exp(-(d-1.)*3.)); } per = per*2 + 1; amp *= .5; }
        float f = pf(uv, 6, 186, 7), p = dome(uv, 30, 190, .22, .5) + dome(uv, 14, 193, .10, .5)*1.4; return vec2(.35 + h + f*.34 + p*.28, clamp(.24 + f*.55 + t + p*.4, 0., 1.)); }
#endif
    }
    void main(){ gl_FragColor = vec4(matH(vUv), 0., 1.); }`;
const matSlope = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uLayer: { value: 0 }, tM: { value: null }, uPx: { value: 1 / 512 } }, vertexShader: bakeVert,
  fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tM; uniform float uPx; float H(vec2 o){ return textureLod(tM, vUv + o*uPx, 0.).r; }
    void main(){ vec2 g = vec2(H(vec2(1.,0.)) - H(vec2(-1.,0.)), H(vec2(0.,1.)) - H(vec2(0.,-1.)))/(2.*uPx)*.045;        // pente pour un relief d'environ un vingtième de carreau
      g /= sqrt(1. + dot(g,g)*.35); vec2 c = textureLod(tM, vUv, 0.).rg; gl_FragColor = vec4(clamp(g*.25 + .5, 0., 1.), clamp(c.x, 0., 1.), c.y); }` });
let groundTexType = '';
function* bakeGroundTex(type) {
  const def = GROUND_LAYERS[type], key = type + Q.gtex;
  if (!def || groundTexType === key) return;
  groundTexType = key;
  groundTex.value?.userData.rt.dispose();
  const rt = new THREE.WebGLArrayRenderTarget(Q.gtex, Q.gtex, 5, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: Q.shadow > 1024 ? 8 : Q.shadow ? 2 : 1 });
  const t = rt.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const raw = new THREE.WebGLRenderTarget(Q.gtex, Q.gtex, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  matSlope.uniforms.uPx.value = 1 / Q.gtex; matSlope.uniforms.tM.value = raw.texture;
  for (let i = 0; i < 5; i++) {
    yield* bakeTiles(raw, 1, Q.gtex > 512 ? 3 : 1, () => bakePass(matFor(def[0][i]), raw));
    const before = renderer.getRenderTarget(); layerQuad.material = matSlope; rt.texture.generateMipmaps = i === 4; matSlope.uniforms.uLayer.value = i; renderer.setRenderTarget(rt, i); renderer.render(layerScene, bakeQuadCam); renderer.setRenderTarget(before); yield;
  }
  raw.dispose();
  t.userData.rt = rt;
  groundTex.value = t; groundLayerSize.value = def[1];
}

/* ---------- Relief : même formule que rawHeight, évaluée au point par la carte graphique ---------- */
const HEIGHT_GLSL = /* glsl */`
  uniform int uGK, uGSeed;
  float jh(int x, int y, int s){ int h = (x*374761393) ^ (y*668265263) ^ (s*1274126177); h = (h ^ int(uint(h) >> 13))*1274126177; return float(uint(h ^ int(uint(h) >> 16)))/4294967296.; }
  float vn(vec2 p, int s){ vec2 i = floor(p), f = p - i; ivec2 k = ivec2(i); f = f*f*(3.-2.*f); return mix(mix(jh(k.x,k.y,s), jh(k.x+1,k.y,s), f.x), mix(jh(k.x,k.y+1,s), jh(k.x+1,k.y+1,s), f.x), f.y); }
  float fb(vec2 p, int s, int o){ float a = .5, t = 0.; for (int i=0;i<o;i++) { t += a*vn(p, s+i); p = p*2.03 + vec2(1.7,9.2); a *= .5; } return t; }
  float rg(vec2 p, int s){ return 1. - abs(fb(p, s, 4)*2.-1.); }
  float er(vec2 p, int s, int o){ float a = .5, t = 0.; vec2 d = vec2(0.);
    for (int i=0;i<o;i++) { vec2 c = floor(p), f = p - c; ivec2 k = ivec2(c); vec2 u = f*f*(3.-2.*f), du = 6.*f*(1.-f); float A = jh(k.x,k.y,s+i), B = jh(k.x+1,k.y,s+i), C = jh(k.x,k.y+1,s+i), D = jh(k.x+1,k.y+1,s+i);
      float k1 = B - A, k2 = C - A, k3 = A - B - C + D; d += vec2(k1 + k3*u.y, k2 + k3*u.x)*du; t += a*(A + k1*u.x + k2*u.y + k3*u.x*u.y)/(1. + dot(d,d)); a *= .5; p = vec2(p.x*1.6 - p.y*1.2, p.x*1.2 + p.y*1.6) + 3.1; }
    return t; }
  float ss(float a, float b, float x){ x = clamp((x - a)/(b - a), 0., 1.); return x*x*(3.-2.*x); }
  float rawH(vec2 p, int s){
    float R = length(p);
    if (uGK == 0) return fb(p/620., s, 5)*330. - 138. + pow(rg(p/420., s+20), 3.)*120.*ss(300., 900., R) + er(p/760., s+40, 9)*560.*ss(700., 2000., R);
    if (uGK == 1) { vec2 v = p - vec2(-900., -1500.); float d = length(v), cone = 520.*exp(-d/460.) - 260.*exp(-d*d/16000.); return max(0., fb(p/430., s, 5)*260. - 105. + pow(rg(p/250., s+7), 4.)*90. - pow(rg(p/520., s+31), 6.)*110. + er(p/520., s+44, 8)*260.*ss(600., 1900., R) + cone*(.8 + .5*er(p/210., s+50, 6))); }
    if (uGK == 2) { float n = fb(p/260., s+3, 3), dune = pow(1. - abs(sin((p.x*.8 + p.y*.35)/92. + n*6.)), 1.6)*20., m = fb(p/520., s+11, 5) + (er(p/130., s+61, 5) - .3)*.05;
      return dune + fb(p/800., s, 5)*50. + ss(.53,.565,m)*90. + ss(.62,.65,m)*80. + ss(.68,.70,m)*60. + (er(p/90., s+66, 5) - .3)*26.*ss(.53,.60,m); }
    if (uGK == 3) return fb(p/500., s, 5)*200. - 70. + pow(rg(p/300., s+5), 5.)*150. - ss(.93,.99, rg(p/210., s+13))*45. + er(p/640., s+40, 9)*620.*ss(500., 1900., R);
    if (uGK == 4) return fb(p/340., s, 5)*190. - 112. + pow(rg(p/260., s+9), 4.)*46. + er(p/300., s+40, 7)*70.*ss(.50,.62, fb(p/340., s, 5));
    if (uGK == 5) return fb(p/420., s, 5)*150. - 52. + pow(rg(p/300., s+3), 3.)*40. + er(p/480., s+40, 8)*230.*ss(700., 2000., R);
    float y = fb(p/380., s, 5)*70. - 20. + er(p/600., s+40, 8)*300.*ss(900., 2300., R);
    for (int o=0;o<2;o++) { float cell = o == 1 ? 210. : 520.; vec2 c = floor(p/cell); float k = jh(int(c.x), int(c.y), s + o*7); if (k < .45) continue;
      float r = cell*(.18 + jh(int(c.y), int(c.x), s + o)*.22), d = length(p - (c + .5)*cell)/r; if (d < 1.35) y += d < 1. ? (d*d - 1.)*r*.28 + d*d*r*.08 : r*.08*(1. - (d - 1.)/.35); }
    return y; }
  float hAt(vec2 p){ return mix(${(13).toFixed(1)}, rawH(p, uGSeed), ss(90., 330., length(p))); }`;
const reliefTex = { value: null }, occTex = { value: null };
let reliefRT = null, occRT = null;
const reliefMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uGK: { value: 0 }, uGSeed: { value: 1 } }, vertexShader: bakeVert,
  fragmentShader: `varying vec2 vUv; ${HEIGHT_GLSL} void main(){ gl_FragColor = vec4(hAt((vUv - .5)*5200.), 0., 0., 1.); }` });
const reliefSlope = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tH: { value: null }, uN: { value: 1 } }, vertexShader: bakeVert,
  fragmentShader: /* glsl */`uniform highp sampler2D tH; uniform float uN; float H(ivec2 o){ return texelFetch(tH, clamp(ivec2(gl_FragCoord.xy) + o, ivec2(0), ivec2(int(uN) - 1)), 0).r; }
    void main(){ float d = 2.*5200./uN; gl_FragColor = vec4((H(ivec2(1,0)) - H(ivec2(-1,0)))/d, (H(ivec2(0,1)) - H(ivec2(0,-1)))/d, H(ivec2(0)), 1.); }` });
const occMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tH: { value: null }, uSun: { value: new V3() } }, vertexShader: bakeVert,
  fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D tH; uniform vec3 uSun; float H(vec2 p){ return textureLod(tH, p/5200. + .5, 0.).b; }
    void main(){ vec2 p = (vUv - .5)*5200.; float y = H(p) + 1.5, k = 1., t = 14.;
      for (int i=0;i<44;i++) { k = min(k, (y + uSun.y*t - H(p + uSun.xz*t))/t*11. + .5); t *= 1.115; }
      float o = 0.; for (int i=0;i<12;i++) { float a = float(i)*.5236; vec2 d = vec2(cos(a), sin(a)); float m = 0.; for (int j=0;j<6;j++) { float r = 9.*pow(2., float(j)); m = max(m, (H(p + d*r) - y)/r); } o += m/sqrt(1. + m*m); }
      gl_FragColor = vec4(smoothstep(0.,1.,k), clamp(1. - o/12.*1.2, .15, 1.), 0., 1.); }` });
function* bakeRelief(kind, seed, sun) {
  reliefRT?.dispose(); occRT?.dispose();
  reliefRT = new THREE.WebGLRenderTarget(Q.htex, Q.htex, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const full = renderer.extensions.has('EXT_color_buffer_float'), raw = new THREE.WebGLRenderTarget(Q.htex, Q.htex, { type: full ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  reliefMat.uniforms.uGK.value = kind; reliefMat.uniforms.uGSeed.value = seed;
  yield* bakeTiles(raw, 2, 4, () => bakePass(reliefMat, raw)); reliefSlope.uniforms.tH.value = raw.texture; reliefSlope.uniforms.uN.value = Q.htex;
  bakePass(reliefSlope, reliefRT); raw.dispose(); bakeMark('pentes');
  occRT = new THREE.WebGLRenderTarget(Q.occ, Q.occ, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  occMat.uniforms.tH.value = reliefRT.texture; occMat.uniforms.uSun.value.copy(sun);
  yield* bakeTiles(occRT, 2, 2, () => bakePass(occMat, occRT));
  reliefTex.value = reliefRT.texture; occTex.value = occRT.texture;
}

/* ---------- Ciel : nuages en volume, éclairés à travers leur épaisseur, figés dans un panorama ---------- */
const cloudSky = { value: null };
let cloudSkyRT = null;
const SKY_GLSL = /* glsl */`
  uniform sampler2D uSkyTex; uniform vec3 uTop, uHor; uniform float uT;
  vec4 skyCloud(vec3 d){ if (d.y <= 0.) return vec4(0.,0.,0.,1.); return textureLod(uSkyTex, vec2(atan(d.z, d.x)*.15915494 + .5 + uT*.00006, pow(clamp(asin(min(d.y,1.))*.63661977, 0., 1.), .625)), 0.); }
  vec3 skyBase(vec3 d, vec3 sunD, vec3 sunC){
    float h = max(d.y, 0.), side = max(dot(normalize(d.xz + 1e-5), normalize(sunD.xz + 1e-5)), 0.);
    vec3 c = mix(uTop, uHor, exp(-h*4.4)*.86 + exp(-h*17.)*.14);
    c += sunC*vec3(1.,.80,.56)*exp(-h*7.)*side*side*.085;                    // voile chaud du côté du soleil
    return c; }
  vec3 skyMie(vec3 d, vec3 sunD, vec3 sunC){ float s = max(dot(d, sunD), 0.); return sunC*(pow(s, 6.)*.10 + pow(s, 40.)*.26 + pow(s, 380.)*.9)*(.45 + .55*exp(-max(d.y,0.)*1.2)); }`;
const cloudSkyMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  uniforms: { uCover: { value: .5 }, uSunD: { value: new V3() }, uSunC: { value: new THREE.Color() }, uTopC: { value: new THREE.Color() }, uHorC: { value: new THREE.Color() }, uSteps: { value: 32 }, uJit: { value: 0 }, uW: { value: 1 }, uSeed: { value: 0 }, tWor: worleyTex, uDark: { value: 0 }, uGround: { value: new THREE.Color() } },
  vertexShader: bakeVert,
  fragmentShader: /* glsl */`
    varying vec2 vUv; uniform float uCover, uJit, uW, uSeed, uDark; uniform int uSteps; uniform vec3 uSunD, uSunC, uTopC, uHorC, uGround; uniform highp sampler3D tWor; ${NOISE}
    const float H0 = 1.15, H1 = 3.05;
    float remap(float v, float a, float b){ return clamp((v - a)/(b - a), 0., 1.); }
    float cover(vec2 p){ return smoothstep(uCover - .06, uCover + .20, fbmN(vec3(p*.20 + uSeed, uSeed*.7), 4)); }
    float dens(vec3 p, float cv, bool fine){
      float h = (p.y - H0)/(H1 - H0); if (h <= 0. || h >= 1. || cv <= .01) return 0.;
      vec4 w = textureLod(tWor, p/vec3(6.4,5.2,6.4) + uSeed*.13, 0.);
      float top = mix(.30, 1., cv), g = smoothstep(0., .07, h)*(1. - smoothstep(top*.45, top, h));                 // base plate, sommets bourgeonnants
      float b = remap(mix(w.r, w.g, .45), 1. - g*(.28 + .60*cv), 1.);
      if (b <= 0.) return 0.;
      if (fine) { vec4 e = textureLod(tWor, p/1.45 + 3.7, 0.); float er = mix(1. - e.b, e.b*.8, clamp(h*3., 0., 1.)); b = remap(b, er*.34*(1. - b*.6), 1.); }
      return b; }
    float hg(float c, float g){ return (1. - g*g)/pow(1. + g*g - 2.*g*c, 1.5)*.0796; }
    void main(){
      float az = (vUv.x - .5)*6.2831853, el = pow(vUv.y, 1.6)*1.5707963; vec3 d = vec3(cos(az)*cos(el), sin(el), sin(az)*cos(el));
      vec3 sum = vec3(0.); float T = 1., dy = max(d.y, .012), far = 0.;
      float t0 = H0/dy, t1 = min(H1/dy, t0 + 15.); if (t0 < 42.) {
        float n = float(uSteps), st = (t1 - t0)/n, t = t0 + st*fract(hash(vec3(gl_FragCoord.xy*.37, uJit)) + uJit*.618), mu = dot(d, uSunD);
        float ph = mix(hg(mu, .72), hg(mu, -.22), .45)*3.4 + .30, fw = .0;
        for (int i=0;i<64;i++) { if (i >= uSteps || T < .015) break;
          vec3 p = d*t; float cv = cover(p.xz), de = dens(p, cv, true);
          if (de > .002) {
            float tau = 0., l = .07; for (int j=0;j<6;j++) { vec3 q = p + uSunD*l; tau += dens(q, cv, j < 3)*l; l *= 1.75; }
            float h = (p.y - H0)/(H1 - H0), sg = de*17.;
            float be = exp(-tau*17.)*.86 + exp(-tau*4.2)*.26 + exp(-tau*1.2)*.05, pw = 1. - exp(-de*22.)*.55;                 // lumière directe, puis renvoyée de goutte en goutte
            vec3 amb = mix(uHorC*.42 + uGround*.10, uTopC*1.3 + uHorC*.55, smoothstep(0.,.9,h))*(.62 + .38*h);
            vec3 S = uSunC*be*pw*ph*1.25 + amb; float dt = exp(-sg*st); sum += T*(1. - dt)*S; fw += T*(1. - dt)*t; T *= dt; }
          t += st; }
        if (T < .999) { float ds = fw/(1. - T), ae = 1. - exp(-max(ds - 2., 0.)*.055); vec3 hz = uHorC*1.02 + uSunC*.05*pow(max(mu,0.), 4.); sum = mix(sum, hz*(1. - T), ae); float fd = smoothstep(42., 26., t0); sum *= fd; T = mix(1., T, fd); } }
      vec2 q = d.xz/(dy + .16)*2.1; float w = fbmN(vec3(q*.35, uSeed + 4.), 4);                                   // cirrus : filaments de haute altitude
      float ci = smoothstep(.50,.86, fbmN(vec3(q.x*.55 + w*2.2, q.y*2.6 + w*3., uSeed + 8.), 6) + (w - .5)*.5)*smoothstep(.03,.25,d.y)*(1. - uDark)*.55;
      float s1 = max(dot(d, uSunD), 0.); sum += T*ci*(uSunC*(.42 + .9*pow(s1, 10.)) + uHorC*.35); T *= 1. - ci*.75;
      gl_FragColor = vec4(sum, T)*uW; }`
});
function* bakeCloudSky(b, sunDir, sun, seed) {
  bakeWorley(); bakeMark('cellules');
  cloudSkyRT?.dispose();
  cloudSkyRT = new THREE.WebGLRenderTarget(Q.sky, Q.sky / 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const u = cloudSkyMat.uniforms;
  u.uCover.value = b.cloud; u.uSunD.value.copy(sunDir); u.uSunC.value.setRGB(...sun); u.uTopC.value.setRGB(...b.top); u.uHorC.value.setRGB(...b.horizon); u.uSteps.value = Q.skySteps; u.uSeed.value = seed; u.uDark.value = b.cloud > 1 ? 1 : 0; u.uGround.value.set(b.amb[1]);
  const passes = Q.skySteps > 40 ? 4 : 3, rt = cloudSkyRT; u.uW.value = 1 / passes;
  const draw = first => { const clear = renderer.getClearAlpha(), auto = renderer.autoClear, before = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = first; bakeQuad.material = cloudSkyMat; renderer.render(bakeQuadScene, bakeQuadCam); renderer.autoClear = auto; renderer.setClearColor(0x000000, clear); renderer.setRenderTarget(before); };
  for (let i = 0; i < passes; i++) yield* bakeTiles(rt, 4, 2, () => { u.uJit.value = i + .5; draw(!i); });
  cloudSky.value = cloudSkyRT.texture;
}
