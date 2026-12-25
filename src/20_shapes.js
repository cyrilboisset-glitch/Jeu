/* ============================================================ Coques : tôles irrégulières, joints, usure des arêtes, salissures, hublots — calculés dans le shader */
/* options : dens (échelle des tôles, 0 = aucune), lights (part de hublots éclairés), rim (liseré d'ambiance), flash (couleur d'instance > 1 = impact) */
const HURT_NONE = { value: 0 }, playerHurt = { value: 0 };
function hullShader(mat, { dens = 0, lights = 0, rim = null, flash = false, wear = 1, hurt = null } = {}) {
  if (hurt) mat.defines = { ...mat.defines, ND_HURT: '' };
  const vol = { uVol: { value: VOL_NONE }, uVolMin: { value: new V3() }, uVolInv: { value: new V3(1, 1, 1) }, uVox: { value: 0 } };
  const own = { uHurt: hurt || HURT_NONE, uDens: { value: dens || 1 }, uLights: { value: lights }, uWear: { value: wear }, uRim: { value: rim ? new THREE.Color(...rim) : new THREE.Color(0, 0, 0) } };
  mat.userData.vol = vol;
  mat.defines = { ...mat.defines, ND_HULL: '' };
  if (dens) mat.defines.ND_PLATES = '';
  if (flash) mat.defines.ND_FLASH = '';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, vol, own, { uSunW: sunDirW, uSteps: shadeSteps, tNoise: noiseTex });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj, vObjN, vSunO; varying vec2 vPan; uniform vec3 uSunW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObj = position; vObjN = normal; vPan = uv;
        mat3 ndM = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          ndM = ndM * mat3(instanceMatrix);
        #endif
        vSunO = normalize(uSunW * ndM);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uDens, uLights, uWear, uHurt; uniform vec3 uRim; uniform highp sampler3D tNoise; varying vec3 vObj, vObjN; varying vec2 vPan;
        ${VOL_FRAG}
        float ndH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
        float ndN(vec3 p){ return textureLod(tNoise, p/64., 0.).r; }
        float ndF(vec3 p){ return ndN(p)*.55 + ndN(p*2.7 + 5.)*.28 + ndN(p*6.9 + 9.)*.17; }
        // découpe récursive d'une case en tôles de tailles variées : xy = distances aux bords, z = identifiant, w = profondeur de découpe
        vec4 ndPlates(vec2 q){
          vec2 id = floor(q), f = q - id, lo = vec2(0.), hi = vec2(1.); float h = ndH(id + .5), n = 0.;
          for (int i=0;i<4;i++) {
            float fi = float(i);
            if (i > 0 && fract(h*13.7 + fi*.618) < .2) break;
            float c = .3 + .4*fract(h*31.3 + fi*.37); vec2 s = hi - lo; n += 1.;
            if (s.x*1.25 > s.y) { float m = lo.x + s.x*c; if (f.x < m) hi.x = m; else { lo.x = m; h = fract(h*1.93 + .317); } }
            else { float m = lo.y + s.y*c; if (f.y < m) hi.y = m; else { lo.y = m; h = fract(h*1.71 + .713); } }
            h = fract(h*47.13 + .171);
          }
          vec2 e = min(f - lo, hi - f);
          return vec4(e, h, n);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 ndGeoN = normalize(vObjN);
        float ndRough = 0., ndMetal = 0., ndHeight = 0.; vec3 ndGlow = vec3(0.);
        float ndCurv = length(fwidth(ndGeoN)) / max(length(fwidth(vObj)), 1e-5);       // les arêtes chanfreinées tournent vite : c'est là que la peinture s'use
        float ndGrime = ndF(vec3(vObj.xy*1.7, vObj.z*.55)*uDens*3.);
        float ndStreak = ndF(vec3(vObj.x*7., vObj.y*7., vObj.z*.7)*uDens*1.6 + 20.);
        #ifdef ND_PLATES
        {
          vec3 an = abs(ndGeoN);
          vec2 q = (vPan.x > 50. ? vPan - 100. : (an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy)) * uDens;
          vec2 fw = fwidth(q); float px = max(fw.x, fw.y); if (px > .4) px = .05;       // couture des coordonnées
          float near = 1. - smoothstep(.02, .11, px);
          vec4 pl = ndPlates(q*.92 + .31);
          float d = min(pl.x, pl.y), h = pl.z;
          float seam = smoothstep(.0025, .0065 + px*.75, d), lip = smoothstep(.009, .014 + px, d)*(1. - smoothstep(.022, .03 + px, d));
          vec4 p2 = ndPlates(q*2.7 + 7.7);                                              // seconde grille, plus fine, sur une tôle sur trois
          float fine = step(.64, h)*near*(1. - smoothstep(.012, .04, px));
          float seam2 = mix(1., smoothstep(.006, .02 + px*2.4, min(p2.x, p2.y)), fine);
          float h2 = ndH(vec2(h*91., 3.));
          float vent = step(.9, h2)*smoothstep(.02,.03,d)*near*smoothstep(.25, .5, abs(fract(q.y*26.) - .5)*2.)*(1. - smoothstep(.008,.02,px));
          vec2 rv = vec2(fract((pl.x < pl.y ? q.y : q.x)*15.) - .5, (d - .02)*15.);
          float rivet = (1. - smoothstep(.10, .17 + px*9., length(rv)))*step(.45, h2)*near*(1. - smoothstep(.006, .016, px));
          float tone = .93 + .13*h; tone *= h2 < .05 ? .62 : h2 < .1 ? 1.16 : 1.;
          tone *= mix(1., .96 + .1*p2.z, fine);
          diffuseColor.rgb *= mix(1., tone, .35 + .65*near) * mix(1., .5 + .5*seam, near) * mix(1., .6 + .4*seam2, .8) * (1. - vent*.6);
          diffuseColor.rgb *= 1. - (1. - smoothstep(0., .05, d))*near*.16*ndGrime*2.;          // crasse retenue le long des joints
          ndRough += (h - .5)*.16*near - lip*.06;
          ndMetal += h2 < .05 ? .3 : 0.;
          ndHeight += (seam*.0042 + seam2*fine*.0022 - vent*.004 + rivet*.0016)*near/uDens;
          if (uLights > 0.) {                                                               // rangées de hublots
            vec2 wg = q*vec2(9.,5.2), wi = floor(wg), wf = fract(wg); vec2 blk = floor(wg/vec2(9.,2.));
            float lit = step(1. - uLights, ndH(blk + 5.))*step(.38, ndH(wi + 31.));
            float wpx = max(fwidth(wg.x), fwidth(wg.y)); if (wpx > 3.) wpx = .1;
            float w = smoothstep(.2 - wpx, .24 + wpx, wf.x)*(1. - smoothstep(.7 - wpx, .74 + wpx, wf.x))*smoothstep(.28 - wpx, .32 + wpx, wf.y)*(1. - smoothstep(.6 - wpx, .64 + wpx, wf.y));
            float wa = lit*mix(w, .13, smoothstep(.35, 1.1, wpx));
            diffuseColor.rgb *= 1. - wa*.8;
            ndGlow += (ndH(blk + 9.) < .78 ? vec3(1.5, 1., .5) : vec3(.4, 1., 1.5))*(.55 + .9*ndH(wi + 3.))*wa;
          }
        }
        #endif
        float ndEdge = smoothstep(7., 34., ndCurv/uDens)*smoothstep(.42, .6, ndGrime + .08)*uWear;
        diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb*1.7, vec3(.34,.35,.38)), ndEdge*.75);
        float ndDirt = smoothstep(.5, .74, ndGrime)*.3 + smoothstep(.55, .8, ndStreak)*.22;
        diffuseColor.rgb *= 1. - ndDirt*uWear;
        ndRough += ndDirt*.35*uWear - ndEdge*.14 + (ndStreak - .5)*.12; ndMetal += ndEdge*.55;
        #ifdef ND_HURT
        if (uHurt > .01) {                                                                       // brûlures, tôle arrachée, déchirures encore rouges
          float hn = ndF(vObj*1.15 + 40.), hf = ndN(vObj*9. + 3.), lim = mix(.86, .40, uHurt), burn = smoothstep(lim, lim + .14, hn + hf*.06);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.011,.012)*(.6 + hf), burn*.92); ndRough += burn*.35; ndMetal -= burn*.3;
          float torn = smoothstep(lim + .12, lim + .16, hn + hf*.10); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.085,.08)*(.3 + 1.2*hf), torn*.8);
          float vein = 1. - abs(ndN(vObj*3.6 + 11.)*2. - 1.); ndGlow += vec3(2.6,.62,.09)*pow(vein, 14.)*burn*(.35 + .65*hf)*uHurt*2.2;
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + ndRough, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = clamp(metalnessFactor + ndMetal, 0., 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef ND_PLATES
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          float hx = dFdx(ndHeight), hy = dFdy(ndHeight);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          if (abs(det) > 1e-9) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += ndGlow;
        #ifdef ND_FLASH
          totalEmissiveRadiance += max(vColor.rgb - vec3(1.), vec3(0.));
        #endif
        float ndAo = ndAO(vObj, ndGeoN), ndLit = ndSun(vObj, ndGeoN);
        totalEmissiveRadiance += uRim * pow(max(1. - abs(dot(normal, normalize(vViewPosition))), 0.), 3.) * ndAo * .55;`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= UNROLLED_LOOP_INDEX == 0 ? ndLit : ndAo;'))
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= ndAo; reflectedLight.indirectSpecular *= mix(ndAo, 1., .2);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= ndAo;
        #endif`);
  };
  mat.customProgramCacheKey = () => 'nd-hull-6';
  return mat;
}
const addPanelLines = (mat, dens = 1, lights = 0) => hullShader(mat, { dens, lights });

/* ---------- Formes ---------- */
/* interpolation lisse et sans dépassement d'une suite de sections {z, w, h, y} */
function sectionAt(sec, z) {
  let k = 0;
  while (k < sec.length - 2 && z > sec[k + 1].z) k++;
  const A = sec[k], B = sec[k + 1], dz = B.z - A.z, t = clamp((z - A.z) / dz, 0, 1), P = sec[k - 1], N = sec[k + 2];
  const out = { z };
  for (const c of ['w', 'h', 'y']) {
    const d = (B[c] - A[c]) / dz;
    const slope = (a, b, m) => { const e = (b[c] - a[c]) / (b.z - a.z); return e * m <= 0 ? 0 : 2 * e * m / (e + m); };       // moyenne harmonique
    const ma = P ? slope(P, A, d) : d, mb = N ? slope(B, N, d) : d;
    const t2 = t * t, t3 = t2 * t;
    out[c] = (2 * t3 - 3 * t2 + 1) * A[c] + (t3 - 2 * t2 + t) * dz * ma + (-2 * t3 + 3 * t2) * B[c] + (t3 - t2) * dz * mb;
  }
  return out;
}
/* contour d'une coque : huit points de contrôle arrondis, avec une arête marquée sur les flancs */
const LOFT_PROF = [[0,1], [.55,.72], [1,.05], [.72,-.55], [0,-.72], [-.72,-.55], [-1,.05], [-.55,.72]];
function profileAt(a) {
  a = ((a % 8) + 8) % 8;
  const i = Math.floor(a), f = a - i, P = k => LOFT_PROF[(i + k + 8) & 7], p0 = P(-1), p1 = P(0), p2 = P(1), p3 = P(2);
  const out = [0, 0];
  for (let c = 0; c < 2; c++) {
    const ma = i === 2 || i === 6 ? (p2[c] - p1[c]) : (p2[c] - p0[c]) / 2, mb = i === 1 || i === 5 ? (p2[c] - p1[c]) : (p3[c] - p1[c]) / 2;
    const f2 = f * f, f3 = f2 * f;
    out[c] = (2 * f3 - 3 * f2 + 1) * p1[c] + (f3 - 2 * f2 + f) * ma + (-2 * f3 + 3 * f2) * p2[c] + (f3 - f2) * mb;
  }
  return out;
}
const PROF_N = 24, PROFILE = Array.from({ length: PROF_N + 1 }, (_, i) => profileAt(i * 8 / PROF_N));
function loft(sections, sub) {
  const zs = [], big = sections.length < 5 ? 5 : 3;
  sub = sub || big;
  for (let k = 0; k < sections.length - 1; k++) for (let j = 0; j < sub; j++) zs.push(lerp(sections[k].z, sections[k + 1].z, j / sub));
  zs.push(sections[sections.length - 1].z);
  const S = zs.map(z => sectionAt(sections, z)), W = PROF_N + 1, m = S.length;
  const grid = S.map(s => PROFILE.map(([x, y]) => [x * s.w, y * s.h + s.y, s.z]));
  const avg = S.reduce((a, s) => a + (s.w + s.h) * .5, 0) / m, uv = (k, i) => [100 + i / PROF_N * avg * 5.4, 100 + S[k].z];
  const du = new V3(), dv = new V3();
  const normal = (k, i) => {
    const l = (i + PROF_N - 1) % PROF_N, r = (i + 1) % PROF_N, a = Math.max(0, k - 1), b = Math.min(m - 1, k + 1);
    const crease = i % PROF_N === 6 || i % PROF_N === 18;                 // flancs : arête adoucie
    du.set(grid[k][r][0] - grid[k][l][0], grid[k][r][1] - grid[k][l][1], 0);
    dv.set(grid[b][i][0] - grid[a][i][0], grid[b][i][1] - grid[a][i][1], grid[b][i][2] - grid[a][i][2]);
    if (crease) du.y *= 1.4;
    const n = new V3().crossVectors(dv, du);
    return n.lengthSq() < 1e-14 ? [0, 0, k ? 1 : -1] : n.normalize().toArray();
  };
  const nor = grid.map((row, k) => row.map((_, i) => normal(k, i)));
  const pos = [], nrm = [], uvs = [];
  const put = (k, i) => { pos.push(...grid[k][i]); nrm.push(...nor[k][i]); uvs.push(...uv(k, i)); };
  for (let k = 0; k < m - 1; k++) for (let i = 0; i < W - 1; i++) { put(k, i); put(k + 1, i + 1); put(k + 1, i); put(k, i); put(k, i + 1); put(k + 1, i + 1); }
  for (const [k, dir] of [[0, 1], [m - 1, -1]]) {                          // bouts fermés, tournés vers l'extérieur
    const c = [0, S[k].y, S[k].z];
    for (let i = 0; i < W - 1; i++) {
      const A = grid[k][i], B = grid[k][i + 1];
      pos.push(...c, ...(dir > 0 ? B : A), ...(dir > 0 ? A : B));
      for (let q = 0; q < 3; q++) { nrm.push(0, 0, -dir); uvs.push(0, 0); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}
/* Plaque découpée dans le plan XZ : points [x, z], bords arrondis comme un bord d'attaque */
function plate(points, thickness, y = 0, bevel = .02) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const bt = Math.min(thickness * .42, bevel * 1.8), bs = bevel * 1.7, depth = Math.max(.002, thickness + 2 * bevel - 2 * bt);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: bevel - bs, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2).translate(0, y - depth / 2, 0);
  return roundEdges(g);
}
/* normales adoucies sur les chanfreins seulement : les grandes faces restent planes et l'arête accroche la lumière */
function roundEdges(g) {
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = i => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  const flat = [];
  for (let i = 0; i < p.count; i++) {
    const big = Math.abs(n.getY(i)) > .98;                               // dessus et dessous
    flat[i] = big;
    if (!big) { const k = key(i), a = acc.get(k) || acc.set(k, [0, 0, 0]).get(k); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); }
  }
  for (let i = 0; i < p.count; i++) if (!flat[i]) {
    const a = acc.get(key(i)), l = Math.hypot(...a) || 1, nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if ((a[0] * nx + a[1] * ny + a[2] * nz) / l > .55) n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}
function bar(a, b, r) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
function tube(profile, x, y, z, seg = 20) {     // solide de révolution le long de Z : [rayon, z] ; arêtes vives conservées
  const pts = [], R = Math.max(...profile.map(p => p[0]));
  const pos = [], nrm = [], uvs = [];
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
    const seg0 = [r1 - r0, h1 - h0], L = Math.hypot(...seg0) || 1, nr = seg0[1] / L, nh = -seg0[0] / L;
    const join = (p, q, r) => {                                         // normale commune si l'angle est faible
      if (!p || !q || !r) return [nr, nh];
      const a = [q[0] - p[0], q[1] - p[1]], b = [r[0] - q[0], r[1] - q[1]], la = Math.hypot(...a) || 1, lb = Math.hypot(...b) || 1;
      if ((a[0] * b[0] + a[1] * b[1]) / la / lb < .72) return [nr, nh];
      const n = [a[1] / la + b[1] / lb, -a[0] / la - b[0] / lb], l = Math.hypot(...n) || 1;
      return [n[0] / l, n[1] / l];
    };
    pts.push([r0, h0, join(profile[k - 1], profile[k], profile[k + 1]), r1, h1, join(profile[k], profile[k + 1], profile[k + 2])]);
  }
  for (const [r0, h0, n0, r1, h1, n1] of pts) for (let i = 0; i < seg; i++) {
    const a = i / seg * TAU, b = (i + 1) / seg * TAU;
    const V = (r, h, t, n) => { pos.push(Math.sin(t) * r, Math.cos(t) * r, h); nrm.push(Math.sin(t) * n[0], Math.cos(t) * n[0], n[1]); uvs.push(100 + t * R, 100 + h); };
    V(r0, h0, a, n0); V(r1, h1, a, n1); V(r1, h1, b, n1);
    V(r0, h0, a, n0); V(r1, h1, b, n1); V(r0, h0, b, n0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g.translate(x, y, z);
}
/* boîte chanfreinée : 24 sommets à normales franches, les chanfreins les fondent entre elles */
const CHAMFER_IDX = [];
{
  const S = [-1, 1], vid = (x, y, z, axis) => ((x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0)) * 3 + axis;
  const quad = (a, b, c, d, out) => CHAMFER_IDX.push([a, b, c, out], [a, c, d, out]);
  for (const s of S) {
    quad(vid(s, -1, -1, 0), vid(s, 1, -1, 0), vid(s, 1, 1, 0), vid(s, -1, 1, 0), [s, 0, 0]);
    quad(vid(-1, s, -1, 1), vid(1, s, -1, 1), vid(1, s, 1, 1), vid(-1, s, 1, 1), [0, s, 0]);
    quad(vid(-1, -1, s, 2), vid(1, -1, s, 2), vid(1, 1, s, 2), vid(-1, 1, s, 2), [0, 0, s]);
    for (const t of S) {
      quad(vid(s, t, -1, 0), vid(s, t, 1, 0), vid(s, t, 1, 1), vid(s, t, -1, 1), [s, t, 0]);
      quad(vid(s, -1, t, 0), vid(s, 1, t, 0), vid(s, 1, t, 2), vid(s, -1, t, 2), [s, 0, t]);
      quad(vid(-1, s, t, 1), vid(1, s, t, 1), vid(1, s, t, 2), vid(-1, s, t, 2), [0, s, t]);
      for (const u of S) CHAMFER_IDX.push([vid(s, t, u, 0), vid(s, t, u, 1), vid(s, t, u, 2), [s, t, u]]);
    }
  }
}
function chamferBox(w, h, d, c) {
  const P = [], N = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
    P.push([x * (w / 2 - (axis === 0 ? 0 : c)), y * (h / 2 - (axis === 1 ? 0 : c)), z * (d / 2 - (axis === 2 ? 0 : c))]);
    N.push([axis === 0 ? x : 0, axis === 1 ? y : 0, axis === 2 ? z : 0]);
  }
  const pos = [], nrm = [], a = new V3(), b = new V3(), o = new V3();
  for (let [i, j, k, out] of CHAMFER_IDX) {
    a.set(P[j][0] - P[i][0], P[j][1] - P[i][1], P[j][2] - P[i][2]); b.set(P[k][0] - P[i][0], P[k][1] - P[i][1], P[k][2] - P[i][2]);
    if (a.cross(b).dot(o.set(...out)) < 0) [j, k] = [k, j];
    for (const q of [i, j, k]) { pos.push(...P[q]); nrm.push(...N[q]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
const box = (w, h, d, x, y, z, rz = 0) => {
  const m = Math.min(w, h, d);
  return (m < .045 ? new THREE.BoxGeometry(w, h, d) : chamferBox(w, h, d, m * .14)).rotateZ(rz).translate(x, y, z);
};
