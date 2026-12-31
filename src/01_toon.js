/* ============================================================ Style Anime : lumière en aplats, contours à l'encre, couleurs franches. Se change à tout moment, sans rien recompiler */
settings.look = store.get('nd13.look') === 'anime' ? 'anime' : 'real';
const isAnime = () => settings.look === 'anime';
/* interrupteur partagé par toutes les matières éclairées : un objet simple n'est pas cloné par Three.js, une seule écriture suffit donc pour tout le jeu */
const toonSwitch = { x: isAnime() ? 1 : 0, y: 0 };
for (const k of ['lambert', 'phong', 'standard', 'physical']) THREE.ShaderLib[k].uniforms.uToon = { value: toonSwitch };
for (const k of ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment', 'lights_phong_pars_fragment']) {
  const src = THREE.ShaderChunk[k], line = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  if (src.includes(line)) THREE.ShaderChunk[k] = 'uniform vec2 uToon;\nfloat ndRamp(float d){ return smoothstep(.02, .06, d)*.62 + smoothstep(.52, .57, d)*.38; }\n' + src.replace(line, line + '\n\tif (uToon.x > .5) dotNL = ndRamp(dotNL);');
}

const toonFx = { speed: 0, hit: 0 };                                 // lignes de vitesse, coup reçu
const toonUniforms = () => ({ ...THREE.UniformsUtils.clone(finalShader.uniforms), tBloom: { value: null }, tDepth: aoShared.tDepth, uP: aoShared.uP, uExpo: { value: 1 }, uSpeed: { value: 0 }, uSeed: { value: 0 },
  uFocus: { value: new THREE.Vector2(.5, .5) }, uLeaf: { value: .3 }, uFar: { value: 900 }, uLine: { value: 2 }, uDof: { value: new THREE.Vector3() }, uAir: { value: 0 }, uThrift: { value: 0 } });
let toonSpare = null, toonInk = null;
let toonFrag = /* glsl */`
  precision highp float; varying vec2 vUv;
  uniform sampler2D tDiffuse, tBloom, tAO; uniform highp sampler2D tDepth; uniform vec4 uP; uniform vec2 uPx, uSunPos, uFocus; uniform vec3 uFlashColor, uSunCol, uDof;
  uniform float uTime, uFlash, uWarp, uSlow, uDamage, uHeat, uFade, uSunI, uAspect, uAO, uExpo, uSpeed, uSeed, uLeaf, uFar, uLine, uAir; uniform int uGrade, uCB, uThrift;
  float h1(float n){ return fract(sin(n*127.1 + 3.7)*43758.5453); }
  float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  float nr(float a, float n, float y){ vec2 p = vec2((a*.15915494 + .5)*n, y), i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float x1 = mod(i.x + 1., n); return mix(mix(h2(i), h2(vec2(x1, i.y)), f.x), mix(h2(i+vec2(0,1)), h2(vec2(x1, i.y + 1.)), f.x), f.y); }
  float lu(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
  float wv(vec2 p){ return .5 + .5*sin(p.x + 1.9*sin(p.y*.83 + .7) + p.y*.31); }                                            // ondulation lente, bien moins chère qu'un bruit
  vec3 tap(vec2 p){ vec3 c = max(textureLod(tDiffuse, p, 0.).rgb, 0.); return c/(1. + max(c.r, max(c.g, c.b))); }                  // domaine compressé
  vec3 back(vec3 c){ return c/max(1. - max(c.r, max(c.g, c.b)), .004); }
  float iz(vec2 u){ return (textureLod(tDepth, u, 0.).r*2. - 1. + uP.z)/uP.w; }                                             // 1/distance : linéaire en profondeur
  vec3 aces(vec3 c){ c *= uExpo/.6; const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
    c = A*c; c = (c*(c + .0245786) - .000090537)/(c*(.983729*c + .4329510) + .238081); c = clamp(B*c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
  float rays(vec2 st, float amount, float seed, float inner){                                                              // lignes de vitesse, effilées vers le centre
    vec2 d = (st - uFocus)*vec2(uAspect, 1.); float a = atan(d.y, d.x + 1e-5)*.15915494 + .5, l = length(d), s = 0.; if (l < inner*.6) return 0.;
    for (int k=0;k<3;k++) { float N = k == 0 ? 90. : k == 1 ? 170. : 47., q = a*N + float(k)*.37, id = floor(q), h = h1(id + float(k)*77. + seed), r0 = mix(.95, inner, amount)*(.7 + .7*h1(id*1.7 + 5. + seed));
      float w = (l - r0)*.75*(k == 2 ? .5 : 1.)*smoothstep(.35, .6, h)*amount, dd = abs(fract(q) - .5); s = max(s, step(.001, w)*(1. - smoothstep(w - .04, w + .02, dd))); }
    return s; }
  void main(){
    vec2 d0 = vUv - .5, uv = vUv; float r2 = dot(d0, d0), hh = 1./uPx.y, sc = clamp(hh/900., .62, 2.4);
    if (uHeat > .01) uv += (vec2(n2(vUv*18. + uTime*9.), n2(vUv*18. - uTime*7.)) - .5)*.010*uHeat;
    float c = iz(uv), zc = 1./c; bool sky = textureLod(tDepth, uv, 0.).r >= 1.;
    /* encre : la dérivée seconde de 1/z est nulle sur tout plan, elle ne réagit donc qu'aux arêtes et aux silhouettes */
    float pa = 2.*uPx.y/uP.y, R = max(.75, uLine*sc*(.60 + .5*wv(gl_FragCoord.xy*.045/sc))), e = 0., sil = 0.;
    vec2 rp = R*uPx; float ip = 1./(R*pa);                              // boucles déroulées à la main : bien plus rapide sur les puces modestes
    #define INK(D) { vec2 o = D*rp; float A = iz(uv + o), B = iz(uv - o), m = max(c, max(A, B)); e = max(e, abs(A + B - 2.*c)/m*ip); sil = max(sil, (m - min(c, min(A, B)))/m); }
    #if LVL > 0
    INK(vec2(1., 0.)) INK(vec2(0., 1.)) if (!sky) { INK(vec2(.7071, .7071)) INK(vec2(-.7071, .7071)) }
    #else
    INK(vec2(.9553, .2955)) INK(vec2(-.2955, .9553))
    #endif
    float detail = smoothstep(1.3, 2.4, e)*(1. - smoothstep(uFar*.35, uFar, zc)), outl = smoothstep(.10, .22, sil)*smoothstep(.8, 1.5, e);
    if (outl + detail > .01) {                                          // les poussières lointaines ne sont pas cernées, les feuillages à peine
    #if LVL > 0
      vec2 k0 = 6.*sc*uPx, a0 = vec2(.9553, .2955)*k0, a1 = vec2(.4666, .8845)*k0, a2 = vec2(-.2955, .9553)*k0, a3 = vec2(-.8845, .4666)*k0; vec4 q1 = vec4(iz(uv + a0), iz(uv + a1), iz(uv + a2), iz(uv + a3)), q2 = vec4(iz(uv - a0), iz(uv - a1), iz(uv - a2), iz(uv - a3)), mq = max(q1, q2); float mz = max(c, max(max(mq.x, mq.y), max(mq.z, mq.w)));
      vec4 b1 = step(vec4(mz*.93), q1), b2 = step(vec4(mz*.93), q2), o4 = vec4(1.); float ms = dot(step(vec4(mz*.6), q1) + step(vec4(mz*.6), q2), o4), tr = dot(abs(b1 - vec4(b2.w, b1.xyz)) + abs(b2 - vec4(b1.w, b2.xyz)), o4);
      float keep = (1. - smoothstep(60., 220., 1./mz)*(1. - smoothstep(2.5, 4.5, ms + step(mz*.6, c))))*(1. - smoothstep(2.5, 4.5, tr)*uLeaf);
    #else
      vec4 q = vec4(iz(uv + vec2(4.8, 1.5)*uPx), iz(uv + vec2(-1.5, 4.8)*uPx), iz(uv + vec2(-4.8, -1.5)*uPx), iz(uv + vec2(1.5, -4.8)*uPx)); float mz = max(max(c, max(q.x, q.y)), max(q.z, q.w)), ms = dot(step(vec4(mz*.6), q), vec4(1.)) + step(mz*.6, c);
      float keep = 1. - smoothstep(60., 220., 1./mz)*(1. - smoothstep(1.5, 2.5, ms));
    #endif
      detail *= keep; outl *= keep; }
    float line = max(detail*.95, outl);
    /* aplats : chaque point prend la couleur du secteur voisin le plus calme */
    vec3 m0 = tap(uv), best = m0; float gr = 0., pr = 4.2*sc, br = wv(gl_FragCoord.xy*.021/sc + 9.)*2.4;            // br : le sens du pinceau change lentement d'un endroit à l'autre
    #if LVL > 0
    if (uThrift == 0) { vec2 e0 = vec2(cos(br), sin(br)), e1 = vec2(-e0.y, e0.x), d1 = (e0 + e1)*.7071, d2 = (e1 - e0)*.7071, P = pr*uPx, p = P*.45; e0 *= uPx*pr; e1 *= uPx*pr; float bv = 1e9; vec3 m2 = m0*m0;
      #define SEC(A, B, C, D) { vec3 s = (m0 + A + B + C + D)*.2, w = (m2 + A*A + B*B + C*C + D*D)*.2 - s*s; float v = w.r + w.g + w.b; if (v < bv) { bv = v; best = s; } }
      vec3 i1 = tap(uv + d1*p), i3 = tap(uv + d2*p), i5 = tap(uv - d1*p), i7 = tap(uv - d2*p), dv = max(max(abs(i1 - m0), abs(i3 - m0)), max(abs(i5 - m0), abs(i7 - m0))); gr = length(vec2(lu(i1) - lu(i5), lu(i3) - lu(i7)));
      if (max(dv.r, max(dv.g, dv.b)) < .012) best = (m0 + i1 + i3 + i5 + i7)*.2; else {                                       // aplat déjà uni : rien à chercher
        d1 *= P; d2 *= P; vec3 t0 = tap(uv + e0), t1 = tap(uv + d1), t2 = tap(uv + e1), t3 = tap(uv + d2), t4 = tap(uv - e0), t5 = tap(uv - d1), t6 = tap(uv - e1), t7 = tap(uv - d2);
        #if LVL > 1
        vec3 i0 = tap(uv + e0*.42), i2 = tap(uv + e1*.42), i4 = tap(uv - e0*.42), i6 = tap(uv - e1*.42);
        SEC(i0, i1, t0, t1) SEC(i1, i2, t1, t2) SEC(i2, i3, t2, t3) SEC(i3, i4, t3, t4) SEC(i4, i5, t4, t5) SEC(i5, i6, t5, t6) SEC(i6, i7, t6, t7) SEC(i7, i0, t7, t0)
        #else
        SEC(i1, t0, t1, t2) SEC(i3, t2, t3, t4) SEC(i5, t4, t5, t6) SEC(i7, t6, t7, t0)
        #endif
      } } else
    #endif
    { vec3 a = tap(uv + vec2(1.3, .5)*uPx), b = tap(uv - vec2(1.3, .5)*uPx), g = tap(uv + vec2(-.5, 1.3)*uPx), h = tap(uv - vec2(-.5, 1.3)*uPx); float l = lu(m0), la = lu(a), lb = lu(b), lg = lu(g), lh = lu(h);     // version légère : on garde, de chaque paire, le côté le plus proche
      best = (m0*2. + (abs(la - l) < abs(lb - l) ? a : b) + (abs(lg - l) < abs(lh - l) ? g : h))*.25; gr = length(vec2(la - lb, lg - lh)); }
    float near = smoothstep(1.3, 2.2, zc); best = mix(m0, best, near);                                                   // écrans du cockpit : le texte reste lisible
    vec3 raw = back(m0), soft = aces(raw), flat3 = aces(back(best)), glow = max(texture2D(tBloom, uv).rgb, 0.); float mx = max(raw.r, max(raw.g, raw.b));
    float ao = 1.; if (uAO > 0. && !sky) { ao = texture2D(tAO, uv).r; ao = mix(ao, 1., smoothstep(.9, 2.6, lu(raw))); }
    float tl = smoothstep(.13, .30, gr)*(sky ? 0. : 1. - smoothstep(uFar*.12, uFar*.5, zc));                               // traits de matière
    vec3 b = sky ? mix(soft, flat3, .7) : flat3*mix(vec3(.62, .60, .78), vec3(1.), ao*ao); float l = lu(b), q0 = l*6., sq = (floor(q0) + smoothstep(.35, .65, fract(q0)))/6.; if (sky) sq = mix(l, sq, .35);
    vec3 cc = b*(sq + .02)/(l + .02); float g = lu(cc), veg = uAir*smoothstep(.0, .06, b.g - max(b.r, b.b)*1.02);      // la verdure est peinte, pas dessinée au trait cc = max(mix(vec3(g), cc, 1.34 + .14*uAir), 0.);
    cc = mix(cc + vec3(.42, .46, .86)*.10*(sky ? .14 : 1. - .7*smoothstep(300., 1500., zc)), cc, smoothstep(0., .34, g)); cc = pow(cc*vec3(1.03, 1.02, 1.) + .01, vec3(.88 - .17*uAir - .10*veg));
    if (uAir > 0.) { float y = lu(cc); cc = mix(cc, vec3(.50, 1.05, .34)*(y*1.12 + .03), .42*veg); cc = clamp(mix(vec3(y), cc, 1. + .38*uAir), 0., 1.); cc = mix(cc, cc*cc*(3. - 2.*cc), .40*uAir); }      // plein air : couleurs franches
    vec3 lc = mix(cc*.22, vec3(.05, .05, .13), .6); float ln = max(line*(1. - .78*veg), tl*.55*near*(1. - .85*uAir))*(1. - smoothstep(1.6, 4., mx)*.8); lc = mix(lc, cc*.46, veg); if (g < .07 && outl > .2) lc = vec3(.31, .40, .66);
    if (uDof.x > 0.) ln *= 1. - smoothstep(1., 5., min(abs(1. - uDof.y*c)*uDof.x, uDof.z));
    cc = clamp(mix(cc, lc, ln*.92), 0., 1.);
    vec3 gl = aces(glow*1.7); cc = 1. - (1. - cc)*(1. - gl*.8);
    if (uSunI > .002) {                                                // le soleil : disque franc et étoile à branches
      vec2 sp = clamp(uSunPos, .004, .996); float vis = 0.; for (int i=0;i<5;i++) { float a = float(i)*1.2566; vis += smoothstep(1.1, 3.2, lu(max(texture2D(tDiffuse, sp + (i == 0 ? vec2(0.) : vec2(cos(a), sin(a)*uAspect)*.006)).rgb, 0.))); } vis *= .2*uSunI;
      if (vis > .002) { vec2 q = (vUv - uSunPos)*vec2(uAspect, 1.); float L = length(q), an = atan(q.y, q.x + 1e-5); vec3 sc3 = uSunCol/max(uSunCol.r, max(uSunCol.g, uSunCol.b));
        float star = max(pow(abs(cos(an*2.)), 60.)*exp(-L*5.5), pow(abs(cos(an*4. + .6)), 90.)*exp(-L*11.)*.7), halo = smoothstep(.34, .33, L)*.05 + smoothstep(.19, .185, L)*.07 + exp(-L*L*60.)*.55;
        vec2 ax = (.5 - uSunPos)*vec2(uAspect, 1.), c0 = d0*vec2(uAspect, 1.); vec3 gh = vec3(0.);
        for (int i=0;i<4;i++) { float f = float(i), rad = .020 + .042*fract(f*1.7 + .3); vec2 p = abs(c0 - ax*(.35 + f*.42)); float hx = max(p.x*.866 + p.y*.5, p.y)/rad; gh += smoothstep(1., .96, hx)*(.45 + .55*smoothstep(.80, .84, hx))*(i == 0 ? vec3(.2,.9,1.) : i == 1 ? vec3(1.,.35,.7) : i == 2 ? vec3(1.,.7,.2) : vec3(.3,.6,1.)); }
        vec3 s = (mix(sc3, vec3(1.), .5)*star*.9 + mix(sc3, vec3(1.), .25)*halo + gh*.13)*vis; cc = 1. - (1. - cc)*(1. - clamp(s, 0., 1.)); } }
    if (uHeat > .01) {                                                 // entrée dans l'atmosphère : flammes en trois tons
      float a = atan(d0.y, d0.x + 1e-5), rr = length(d0), fl = nr(a, 44., rr*7. - uTime*9.)*.6 + nr(a, 131., rr*15. - uTime*17.)*.4, m = rr*1.15 + (fl - .5)*.62;
      vec3 fire = m > .74 ? vec3(1., .93, .62) : m > .60 ? vec3(1., .62, .16) : vec3(.95, .24, .12); cc = mix(cc, fire, smoothstep(.47, .49, m)*min(1., uHeat*1.3)*.86); cc += vec3(.16, .04, .01)*uHeat; }
    if (uSpeed > .01) cc = mix(cc, vec3(1.), rays(vUv, uSpeed, uSeed, .42)*.75);
    if (uWarp > .02) cc = mix(cc, vec3(.90, .97, 1.), rays(vUv, min(uWarp, 1.), uSeed + 9., .16)*.9);
    if (uDamage > .02) { cc = mix(cc, vec3(1., .16, .30), rays(vUv, min(uDamage*.9, 1.), uSeed + 4., .50)*.85); cc = mix(cc, vec3(.85, .05, .20), uDamage*smoothstep(.12, .5, r2)*.45); }
    cc = mix(cc, vec3(lu(cc))*vec3(.74, .86, 1.22), uSlow*.42); cc = mix(cc, 1. - (1. - cc)*(1. - uFlashColor*.35), min(1., uFlash)); cc = mix(cc, vec3(1.), smoothstep(.5, 1.6, uFlash)*.8);
    cc *= 1. - smoothstep(.22, .8, r2)*.22; cc = clamp(cc, 0., 1.);
    if (uGrade > 0) { float y = lu(cc); if (uGrade == 1) cc *= vec3(1.08, 1., .86); else if (uGrade == 2) cc *= vec3(.86, 1., 1.10); else if (uGrade == 3) cc = vec3(y)*1.04; else if (uGrade == 4) cc = mix(y*vec3(1.08, .95, .78), cc, .3); else cc = clamp(mix(vec3(y), cc, 1.35), 0., 1.); }
    cc *= pow(max(1. - uFade, 0.), .5)*step(uFade, .999);
    if (uCB > 0) { vec3 s; if (uCB == 1) s = vec3(dot(cc, vec3(.567,.433,0.)), dot(cc, vec3(.558,.442,0.)), dot(cc, vec3(0.,.242,.758)));
      else if (uCB == 2) s = vec3(dot(cc, vec3(.625,.375,0.)), dot(cc, vec3(.7,.3,0.)), dot(cc, vec3(0.,.3,.7))); else s = vec3(dot(cc, vec3(.95,.05,0.)), dot(cc, vec3(0.,.433,.567)), dot(cc, vec3(0.,.475,.525)));
      vec3 e3 = cc - s; cc = clamp(cc + (uCB == 3 ? vec3(e3.r + .7*e3.b, e3.g + .7*e3.b, 0.) : vec3(0., .7*e3.r + e3.g, .7*e3.r + e3.b)), 0., 1.); }
    gl_FragColor = vec4(clamp(cc + (h2(gl_FragCoord.xy + fract(uTime)*91.) - .5)*.010, 0., 1.), 1.);
  }`;
/* lissage des traits : seulement là où deux tons se touchent */
const toonAA = { vertexShader: AO_VERT, fragmentShader: /* glsl */`
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPx; float lu(vec3 c){ return dot(c, vec3(.299, .587, .114)); } vec3 T(vec2 p){ return texture2D(tDiffuse, p).rgb; }
  void main(){ vec3 m = T(vUv); float l = lu(m), a = lu(T(vUv - uPx*.75)), b = lu(T(vUv + uPx*vec2(.75, -.75))), c = lu(T(vUv + uPx*vec2(-.75, .75))), d = lu(T(vUv + uPx*.75)), mn = min(l, min(min(a, b), min(c, d))), mx = max(l, max(max(a, b), max(c, d)));
    if (mx - mn > max(.035, mx*.10)) { vec2 dir = vec2((c + d) - (a + b), (a + c) - (b + d)); dir = clamp(dir/(min(abs(dir.x), abs(dir.y)) + max((a + b + c + d)*.03, .0078)), -8., 8.)*uPx;
      vec3 A = .5*(T(vUv - dir*.1667) + T(vUv + dir*.1667)), B = A*.5 + .25*(T(vUv - dir*.5) + T(vUv + dir*.5)); float lb = lu(B); m = lb < mn || lb > mx ? A : B; }
    gl_FragColor = vec4(m, 1.); }` };
function toonPass() {
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, defines: { LVL: settings.quality === 'ultra' ? 2 : settings.quality === 'medium' ? 1 : 0 }, uniforms: toonUniforms(), vertexShader: AO_VERT, fragmentShader: toonFrag });
  bloom.blendMaterial.colorWrite = false;                             // le halo est ajouté après l'encrage, pas avant
  const p = new ShaderPass(m), draw = p.render.bind(p);
  toonSpare?.dispose(); toonSpare = toonInk = null;
  p.render = (r, write, read, ...a) => {
    m.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture; toonInk = null;
    if (!p.renderToScreen && write.depthTexture && write.depthTexture === aoShared.tDepth.value) {      // flou de profondeur actif : la cible porte la profondeur qu'on lit, on dessine à côté
      toonSpare ||= new THREE.WebGLRenderTarget(write.width, write.height, { type: write.texture.type, depthBuffer: false }); toonSpare.setSize(write.width, write.height); toonInk = write = toonSpare;
    }
    draw(r, write, read, ...a);
  };
  return p;
}
function toonSmooth() { const p = new ShaderPass(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDiffuse: { value: null }, uPx: finalShader.uniforms.uPx }, vertexShader: toonAA.vertexShader, fragmentShader: toonAA.fragmentShader })), draw = p.render.bind(p); p.render = (r, write, read, ...a) => draw(r, write, toonInk || read, ...a); return p; }
/* à chaque image, juste avant le rendu */
const toonV = new V3();
function updateToon(u, dt) {
  const fly = mode === 'flight' && player.alive && env !== 'foot', rush = fly ? Math.max(player.boosting ? .72 : 0, player.cruise === 'on' ? .5 : 0, smooth(player.speed / Math.max(60, ST.speed || 120), 1.15, 2) * .45) : 0;
  toonFx.speed = damp(toonFx.speed, rush, rush > toonFx.speed ? 6 : 4, dt);
  u.uSpeed.value = toonFx.speed < .02 ? 0 : toonFx.speed; u.uSeed.value = Math.floor(performance.now() / 83) % 97;             // les lignes changent douze fois par seconde, comme un dessin animé
  u.uFocus.value.set(.5, .5);
  if (fly && player.speed > 20) { toonV.copy(player.vel).normalize().multiplyScalar(5e3).add(camera.position).project(camera); if (toonV.z < 1) u.uFocus.value.set(clamp(toonV.x * .5 + .5, .3, .7), clamp(toonV.y * .5 + .5, .3, .7)); }
  const ground = env === 'surface' || mode === 'foot';
  u.uExpo.value = renderer.toneMappingExposure; u.uLeaf.value = ground ? .88 : .3; u.uAir.value = damp(u.uAir.value, env === 'surface' && !weather.b?.night ? (air.on ? 1 - airDense() : 1) : mode === 'foot' ? .12 : 0, 3, dt); u.uFar.value = ground ? 700 : 900; u.uThrift.value = lite.level > 1 ? 1 : 0;
  const h = innerHeight * renderer.getPixelRatio(); u.uDof.value.set(lens.dof * h / 800, lens.focus, Math.min(lens.dof, 13) * h / 800);
}
function setLook(name) {
  if (name === settings.look) return;
  settings.look = name; store.set('nd13.look', name); toonSwitch.x = isAnime() ? 1 : 0;
  buildComposer(); resize(); tuneBloom(); applyLite(); dressLook();
}
