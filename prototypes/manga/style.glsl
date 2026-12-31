#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D tA, tB; uniform vec4 uP, uCrop; uniform vec2 uOut, uFocus; uniform float uS, uExpo, uDot, uLine, uGain, uSpeed, uSeed, uFar, uTexK, uNeonK; uniform int uStyle, uPic; uniform vec3 uTintA, uTintB; out vec4 O;
#define PI 3.14159265
float h1(float n){ return fract(sin(n*127.1 + 3.7)*43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return n2(p)*.5 + n2(p*2.03 + 7.)*.3 + n2(p*4.1 + 3.)*.2; }
float lu(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
vec2 T;                                                          // taille de l'image brute
float iz(vec2 u){ vec2 q = clamp(u, 0., 1.)*T - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(T) - 1;
  float a = texelFetch(tA, clamp(i, ivec2(0), m), 0).a, b = texelFetch(tA, clamp(i + ivec2(1,0), ivec2(0), m), 0).a, c = texelFetch(tA, clamp(i + ivec2(0,1), ivec2(0), m), 0).a, d = texelFetch(tA, clamp(i + ivec2(1,1), ivec2(0), m), 0).a;
  return mix(mix(1./a, 1./b, f.x), mix(1./c, 1./d, f.x), f.y); }
vec3 bil(sampler2D t, vec2 u){ vec2 q = clamp(u, 0., 1.)*T - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(T) - 1;
  return mix(mix(texelFetch(t, clamp(i, ivec2(0), m), 0).rgb, texelFetch(t, clamp(i + ivec2(1,0), ivec2(0), m), 0).rgb, f.x), mix(texelFetch(t, clamp(i + ivec2(0,1), ivec2(0), m), 0).rgb, texelFetch(t, clamp(i + ivec2(1,1), ivec2(0), m), 0).rgb, f.x), f.y); }
vec3 aces(vec3 c){ if (uPic > 0) return c; c *= uExpo*uGain/.6; const mat3 A = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  c = A*c; c = (c*(c + .0245786) - .000090537)/(c*(.983729*c + .4329510) + .238081); c = clamp(B*c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
vec2 px;                                                         // un pixel final, en coordonnées de l'image brute
vec3 kuwa(vec2 u, float r){                                      // aplats : la zone la plus calme des quatre quartiers
  vec3 best = vec3(0.); float bv = 1e9;
  for (int k=0;k<8;k++) { float a0 = float(k)*.7854; vec3 m = vec3(0.), s = vec3(0.); float n = 0.;
    for (int j=0;j<7;j++) { float fj = float(j), a = a0 + (j == 0 ? 0. : (fj < 3. ? fj - 1.5 : (fj - 4.5)*.5)*.5), d = j == 0 ? 0. : fj < 3. ? .5 : 1.; vec3 c = aces(bil(tA, u + vec2(cos(a), sin(a))*d*r*px)); m += c; s += c*c; n += 1.; }
    m /= n; s = abs(s/n - m*m); float v = s.r + s.g + s.b; if (v < bv) { bv = v; best = m; } }
  return best; }
float dots(vec2 p, float ang, float pitch, float cov){           // trame mécanique, bords nets
  float c = cos(ang), s = sin(ang); vec2 q = mat2(c, s, -s, c)*p/pitch; bool inv = cov > .5; float k = inv ? 1. - cov : cov; if (inv) q += .5;
  float d = length(fract(q) - .5)*pitch, r = sqrt(max(k, 0.)/PI)*pitch, a = k < .004 ? 0. : 1. - smoothstep(r - .5, r + .5, d); return inv ? 1. - a : a; }
float strokes(vec2 p, float ang, float pitch, float w, float seed){   // hachures à la plume : épaisseur qui respire, traits interrompus
  float c = cos(ang), s = sin(ang); vec2 q = vec2(c*p.x + s*p.y, -s*p.x + c*p.y); q.y += (n2(q*.012 + seed) - .5)*pitch*2.2; float id = floor(q.y/pitch), h = h2(vec2(id, seed));
  float brk = n2(vec2(q.x*.02 + h*40., id*3.1)); float d = abs(fract(q.y/pitch) - .5)*pitch, ww = w*(.55 + .9*n2(vec2(q.x*.035 + h*90., id)))*smoothstep(.16, .30, brk); return 1. - smoothstep(ww - .45, ww + .45, d); }
void main(){
  T = vec2(textureSize(tA, 0)); vec2 f = gl_FragCoord.xy/uS, size = uOut/uS, st = f/size; vec2 u = uCrop.xy + st*uCrop.zw; px = uCrop.zw/size; vec2 pp = vec2(f.x, size.y - f.y);
  float wob = (fb(f*.018 + uSeed) - .5); vec2 uw = u + vec2(n2(f*.05 + 3.) - .5, n2(f*.05 + 9.) - .5)*1.1*px;      // la main tremble un peu
  float zc = 1./iz(u); bool sky = zc > 9e5;
  /* contours : la dérivée seconde de 1/z est nulle sur tout plan ; elle ne réagit donc qu'aux arêtes et aux silhouettes */
  float pa = 2.*px.y/uP.y, near = 1. - smoothstep(20., 400., zc);
  float R = uLine*(.55 + .55*n2(f*.02 + 40.))*(uStyle == 5 ? 1. : 1.);
  float c = iz(uw), e = 0., sil = 0.; 
  for (int k=0;k<4;k++) { float a = float(k)*.7854; vec2 o = vec2(cos(a), sin(a))*R*px; float A = iz(uw + o), B = iz(uw - o), m = max(c, max(A, B)), cv = abs(A + B - 2.*c)/m; e = max(e, cv/(R*pa)); sil = max(sil, (m - min(c, min(A, B)))/m); }
  float detail = smoothstep(1.3, 2.4, e)*(1. - smoothstep(uFar*.35, uFar, zc)), outl = smoothstep(.10, .22, sil)*smoothstep(.8, 1.5, e);
  float mz = c, ms = 0.; for (int k=0;k<8;k++) { float a = float(k)*.7854 + .3; mz = max(mz, iz(u + vec2(cos(a), sin(a))*6.*px)); } float tr = 0., pv = step(mz*.93, iz(u + vec2(cos(5.798), sin(5.798))*6.*px)); for (int k=0;k<8;k++) { float a = float(k)*.7854 + .3, q = iz(u + vec2(cos(a), sin(a))*6.*px), b = step(mz*.93, q); ms += step(mz*.6, q); tr += abs(b - pv); pv = b; }
  float tiny = smoothstep(500., 1500., 1./mz)*(1. - smoothstep(2.5, 4.5, ms + step(mz*.6, c))); float leaf = smoothstep(2.5, 4.5, tr)*uTintA.z; outl *= (1. - tiny)*(1. - leaf); detail *= (1. - tiny)*(1. - leaf);      // la poussière lointaine n'est pas cernée
  float line = max(detail*.95, outl);
  vec3 flat3 = kuwa(uw, uTexK), soft = aces(bil(tA, u)); float ao = bil(tB, u).r*0. + texture(tB, u).a; ao = sky ? 1. : ao;
  vec3 raw = bil(tA, u)*(uPic > 0 ? 1.7 : 1.), glow = max(bil(tB, u) - raw, 0.); float mx = max(raw.r, max(raw.g, raw.b)), mn = min(raw.r, min(raw.g, raw.b)), sat = mx > 1e-4 ? (mx - mn)/mx : 0.;
  float L = lu(flat3); L *= mix(.45, 1., ao*ao); if (!sky) L = pow(L, uTintA.x);
  float gx = lu(aces(bil(tA, uw + vec2(1.1, 0.)*px))) - lu(aces(bil(tA, uw - vec2(1.1, 0.)*px))), gy = lu(aces(bil(tA, uw + vec2(0., 1.1)*px))) - lu(aces(bil(tA, uw - vec2(0., 1.1)*px)));
  float gr = length(vec2(gx, gy)), tl = smoothstep(.16, .34, gr)*(sky ? 0. : 1. - smoothstep(uFar*.12, uFar*.5, zc));          // traits de matière
  /* orientation de la surface, pour coucher les hachures dans le sens de la forme */
  vec2 g2 = vec2(iz(u + vec2(4., 0.)*px) - iz(u - vec2(4., 0.)*px), iz(u + vec2(0., 4.)*px) - iz(u - vec2(0., 4.)*px)); float fa = sky ? .35 : floor(atan(g2.y, g2.x)/(PI/5.) + .5)*(PI/5.) + PI*.5;
  float speed = 0.; if (uSpeed > 0.) { vec2 d = (st - uFocus)*vec2(size.x/size.y, 1.); float a = atan(d.y, d.x)/(2.*PI) + .5, l = length(d);
    for (int k=0;k<3;k++) { float N = k == 0 ? 90. : k == 1 ? 170. : 47., q = a*N + float(k)*.37, id = floor(q), h = h1(id + float(k)*77. + uSeed), r0 = mix(.95, .42, uSpeed)*(.7 + .7*h1(id*1.7 + 5.)); float w = (l - r0)*.75*(k == 2 ? .5 : 1.)*smoothstep(.35, .6, h)*uSpeed; float dd = abs(fract(q) - .5); speed = max(speed, step(.001, w)*(1. - smoothstep(w - .04, w + .02, dd))); } }
  float grain = h2(floor(gl_FragCoord.xy/uS*1.) + uSeed);
  vec3 col;
  if (uStyle == 0) col = aces(bil(tB, u));
  else if (uStyle == 1 || uStyle == 2) {                             // ------ encre et trames
    float hb = strokes(pp, fa + .3, 4.6, 1.5, 3.), k = L + (hb - .5)*-.16 + wob*.05; float cov; 
    if (sky) { float v = smoothstep(.03, .62, lu(soft)); cov = 1. - v; cov = cov > .93 ? 1. : cov < .06 ? 0. : cov; }
    else cov = k < .15 ? 1. : L < .27 ? .56 : L < .44 ? .30 : L < .60 ? .12 : 0.;
    float ink = cov >= 1. ? 1. : dots(pp, .7854, sky || zc > 900. ? uDot : uDot*.74, cov);
    float dark = smoothstep(.75, .95, cov); float ln = max(line, tl*uTintA.y);
    ink = mix(ink, dark > .5 ? (outl > .3 || L < .02 ? 0. : 1.) : 1., ln*(dark > .5 ? outl : 1.));                               // sur le noir, le contour passe en blanc
    float white = smoothstep(1.1, 2.2, mx)*(sky ? 1. : 1.); if (lu(soft) > .80) ink *= 1. - .0; ink = mix(ink, ln*.8, sky ? 0. : white*.6);
    float sp = speed; ink = mix(ink, dark > .5 || sky ? 0. : 1., sp);
    if (uPic > 0) ink = max(ink, 1. - smoothstep(.10, .15, lu(soft)));
    vec3 paper = uStyle == 1 ? vec3(.975, .97, .955) : vec3(.985), black = uStyle == 1 ? vec3(.055, .05, .06) : vec3(.03, .03, .055);
    paper *= .985 + .03*n2(pp*.7); col = mix(paper, black*(.9 + .3*n2(pp*.35)), ink);
    if (uStyle == 2) { vec3 n = raw/max(mx, 1e-3), pal; float hue = n.b > n.g && n.r > n.g + .12 ? 1. : n.b > n.r ? 0. : 2.; pal = hue < .5 ? vec3(0., .86, .98) : hue < 1.5 ? vec3(1., .10, .58) : vec3(1., .46, .05);
      float on = smoothstep(uPic > 0 ? .56 : .42, uPic > 0 ? .66 : .66, sat)*smoothstep(.55, 1.3, mx)*uNeonK; float core = smoothstep(2.6, 6., mn + mx*.35); col = mix(col, mix(pal, vec3(1.), core)*(1. - ink*.0), on*(1. - line*.9));
      float gm = max(glow.r, max(glow.g, glow.b)), gn = min(glow.r, min(glow.g, glow.b)); vec3 gc = glow/max(gm, 1e-4); float ga = smoothstep(.02, .5, gm)*smoothstep(.25, .6, (gm - gn)/max(gm, 1e-4))*uNeonK; float ghue = gc.b > gc.g && gc.r > gc.g + .1 ? 1. : gc.b > gc.r ? 0. : 2.; vec3 gp = ghue < .5 ? vec3(0., .86, .98) : ghue < 1.5 ? vec3(1., .10, .58) : vec3(1., .46, .05);
      col = mix(col, 1. - (1. - col)*(1. - gp*.75), ga*(1. - on)*.8); }
  } else if (uStyle == 3 || uStyle == 4) {                      // ------ dessin animé
    bool retro = uStyle == 4; vec3 b = sky ? mix(soft, flat3, .7) : flat3; b *= sky ? vec3(1.) : mix(vec3(.62, .60, .78), vec3(1.), ao); float l = lu(b), n = retro ? 4. : 6., q = l*n, fq = fract(q), sq = (floor(q) + smoothstep(retro ? .44 : .35, retro ? .56 : .65, fq))/n; if (sky && !retro) sq = mix(l, sq, .35);
    vec3 cc = b*(sq + .02)/(l + .02); float g = lu(cc); cc = max(mix(vec3(g), cc, retro ? 1.42 : 1.34), 0.);
    vec3 sh = retro ? vec3(.30, .16, .52) : vec3(.42, .46, .86); cc = mix(cc + sh*(retro ? .17 : .10)*(sky ? .35 : 1.), cc, smoothstep(.0, retro ? .42 : .34, g)); cc = cc*(retro ? vec3(1.05, .96, 1.0) : vec3(1.03, 1.02, 1.0)) + (retro ? vec3(.02, .0, .02) : vec3(.01)); cc = pow(cc, vec3(retro ? .94 : .88));
    vec3 lc = retro ? vec3(.045, .02, .07) : mix(cc*.22, vec3(.05, .05, .13), .6); float ln = max(line, tl*(retro ? .5 : .55)); if (g < .07 && outl > .2) lc = retro ? vec3(.42, .34, .62) : vec3(.35, .45, .72); cc = mix(cc, lc, ln*(retro ? 1. : .92));
    vec3 gl = aces(glow*(retro ? 2.6 : 1.7)); if (retro) gl *= vec3(1.15, .75, .95); cc = 1. - (1. - clamp(cc, 0., 1.))*(1. - gl*.8); cc = mix(cc, vec3(1.), speed*(retro ? .5 : .75));
    if (retro) { cc += (grain - .5)*.055 + (n2(f*.35) - .5)*.02; cc = mix(cc, cc*vec3(1.04, .98, .93) + vec3(.02, .008, .025), .8); cc *= 1. - .28*dot(st - .5, st - .5)*2.; }
    col = cc;
  } else if (uStyle == 5) {                                     // ------ plume et hachures
    float l = clamp(L*1.05 + wob*.08, 0., 1.); if (sky) l = lu(mix(soft, flat3, .5)); float pit = uDot*.80, ink = 0.;
    ink = max(ink, strokes(pp, fa, pit, 1.15*smoothstep(.66, .44, l), 1.)); ink = max(ink, strokes(pp, fa + 1.0, pit, 1.2*smoothstep(.46, .30, l), 2.)); ink = max(ink, strokes(pp, fa - .75, pit*.85, 1.3*smoothstep(.31, .18, l), 5.)); ink = max(ink, strokes(pp, fa + .35, pit*.7, 1.7*smoothstep(.20, .07, l), 8.)); ink = max(ink, smoothstep(.085, .05, l));
    float ln = max(line, tl*uTintA.y); ink = mix(ink, l < .10 && outl > .3 ? 0. : 1., ln); ink = mix(ink, l < .3 ? 0. : 1., speed); if (uPic > 0) ink = max(ink, 1. - smoothstep(.11, .16, lu(soft)));
    vec3 paper = vec3(.952, .915, .835)*(.965 + .06*fb(pp*.05) - .02*n2(pp*.9)), wash = mix(vec3(1.), vec3(.80, .74, .66), smoothstep(.62, .12, l)*(.75 + .4*fb(pp*.02))); col = mix(paper*wash, vec3(.10, .075, .075), ink*.95);
  } else {                                                      // ------ impression pop
    vec2 off = vec2(2.2, -1.6)*px; vec3 b = kuwa(uw + off, uTexK*1.3)*mix(.6, 1., ao); float l = lu(b); vec3 hue = b/(max(b.r, max(b.g, b.b)) + .02); hue = mix(vec3(lu(hue)), hue, 1.7); hue = clamp(hue, 0., 1.);
    vec3 paper = vec3(.985, .95, .87)*(.97 + .05*n2(pp*.6)); vec3 ck = clamp(pow(clamp(b*1.15, 0., 1.), vec3(.8)), 0., 1.); float g = lu(ck); ck = clamp(mix(vec3(g), ck, uPic > 0 ? 1.2 : 1.6), 0., 1.); vec3 cmy = 1. - ck; float k = smoothstep(.55, 1., min(cmy.r, min(cmy.g, cmy.b))); 
    if (!sky && zc < 900.) { ck = pow(ck, vec3(.72)); cmy = 1. - ck; k *= .4; } vec3 lv = floor(cmy*4. + .5)/4.; vec3 plain = paper*(1. - floor(cmy*5. + .5)/5.*vec3(.98, .9, .9)); float dc = dots(pp, .26, uDot, lv.r*.9), dm = dots(pp, 1.31, uDot, lv.g*.9), dy = dots(pp, 0., uDot, lv.b*.9); col = paper; col *= mix(vec3(1.), vec3(.0, .66, .90), dc); col *= mix(vec3(1.), vec3(.93, .10, .50), dm); col *= mix(vec3(1.), vec3(1., .86, .05), dy); if (!sky && zc < 900.) { float sh = smoothstep(.34, .30, l); col = mix(plain, plain*vec3(.50, .42, .72), sh*dots(pp, .7854, uDot*.8, .42)); } float bk = l < (sky ? .13 : .085) ? 1. : 0.; col = mix(col, vec3(.08, .06, .14), max(bk, k > .5 ? dots(pp, .7854, uDot, .3) : 0.));
    float ln = max(line, tl*uTintA.y*.6); col = mix(col, bk > .5 ? paper : vec3(.07, .05, .12), ln*(bk > .5 ? outl : 1.)); col = mix(col, bk > .5 ? vec3(1., .9, .1) : vec3(.07, .05, .12), speed);
  }
  O = vec4(clamp(col, 0., 1.), 1.); }
