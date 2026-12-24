/* ============================================================ Coques : panneaux, rivets, trappes, aérations, hublots et usure calculés dans le shader */
function addPanelLines(mat, dens = 1, lights = 0) {
  const uDens = { value: dens }, uLights = { value: lights };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDens = uDens; sh.uniforms.uLights = uLights;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj, vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uDens, uLights; varying vec3 vObj, vObjN;
        float ndH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ndN(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f*(3.-2.*f);
          return mix(mix(ndH(i), ndH(i+vec2(1.,0.)), f.x), mix(ndH(i+vec2(0.,1.)), ndH(i+vec2(1.,1.)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vObjN);
        vec2 q = (an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy) * uDens;
        vec2 g = q * vec2(2.3, 2.5) + .137;
        g.x += ndH(vec2(floor(g.y), 3.)) * .73;                          // rangées décalées
        vec2 ndId = floor(g);
        if (ndH(ndId) > .56) g = g * 2. + 17.;                           // petits panneaux
        ndId = floor(g); vec2 f = fract(g);
        float h = ndH(ndId + 3.1), h2 = ndH(ndId + 7.3);
        vec2 fw = fwidth(q) * 5.5;
        float px = max(fw.x, fw.y);
        float ndNear = 1. - smoothstep(.16, .55, px);                    // les détails s'effacent au loin
        vec2 e = min(f, 1. - f);
        float d = min(e.x, e.y);
        float ndSeam = smoothstep(.012, .035 + px * .6, d);
        float ndLip = smoothstep(.035, .055 + px * .6, d) * (1. - smoothstep(.075, .1 + px * .6, d));
        vec2 rv = e.x < e.y ? vec2(e.x - .075, fract(f.y * 6.) - .5) : vec2(e.y - .075, fract(f.x * 6.) - .5);
        rv.y /= 6.;
        float ndRivet = (1. - smoothstep(.011, .02 + px * .3, length(rv))) * step(.6, h);
        float inner = smoothstep(.17, .2, d);
        float ndVent = step(.84, h2) * step(h2, .93) * inner * smoothstep(.3, .45, abs(fract(f.y * 6.) - .5) * 2.);
        float rr = length(f - .5);
        float ndHatch = step(.93, h2) * (1. - smoothstep(.012, .03 + px * .5, abs(rr - .23)));
        float tint = .89 + .2 * h;
        tint *= h2 < .06 ? 1.2 : h2 < .11 ? .72 : 1.;
        float grime = smoothstep(.52, .82, ndN(q * 2.1 + 9.) * .75 + ndN(q * 11.) * .25);
        float scratch = smoothstep(.8, .95, ndN(vec2(q.x * 34. + q.y * 9., q.y * 3.)));
        float detail = tint * mix(.38, 1., ndSeam) + ndLip * (.08 + scratch * .28) - ndVent * .55 - ndHatch * .4 + ndRivet * .25;
        diffuseColor.rgb *= mix(1., detail, ndNear) * (1. - grime * .26);
        float ndRough = (h - .5) * .22 * ndNear + grime * .2;
        vec2 wg = q * vec2(9., 5.5), wf = fract(wg);
        float lit = step(1. - uLights, ndH(floor(wg) + 31.)) * step(.55, ndH(floor(wg / vec2(5., 2.)) + 5.));
        lit *= step(.22, wf.x) * step(wf.x, .7) * step(.3, wf.y) * step(wf.y, .62);
        vec3 ndGlow = (ndH(floor(wg / vec2(5., 2.))) < .72 ? vec3(1.8, 1.1, .4) : vec3(.15, 1.2, 1.7)) * lit * (.35 + .65 * ndNear);
        float ndHeight = (ndSeam * .006 - ndVent * .005 - ndHatch * .003 + ndRivet * .002) * ndNear / uDens;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + ndRough, .07, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {                                                                 // relief des joints et des trappes
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          float hx = dFdx(ndHeight), hy = dFdy(ndHeight);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          if (abs(det) > 1e-9) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += ndGlow;`);
  };
  return mat;
}
const LOFT_PROF = [[0,1], [.55,.72], [1,.05], [.72,-.55], [0,-.72], [-.72,-.55], [-1,.05], [-.55,.72]];
function loft(sections) {           // coque facettée : sections {z, w, h, y}
  const prof = LOFT_PROF;
  const pt = (s, i) => [prof[i][0] * s.w, prof[i][1] * s.h + s.y, s.z];
  const v = [];
  const tri = (a, b, c) => v.push(...a, ...b, ...c);
  for (let k = 0; k < sections.length - 1; k++) {
    const A = sections[k], B = sections[k + 1];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      tri(pt(A, i), pt(B, j), pt(B, i)); tri(pt(A, i), pt(A, j), pt(B, j));
    }
  }
  for (const [s, dir] of [[sections[0], 1], [sections[sections.length - 1], -1]]) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, c = [0, s.y, s.z];
      if (dir > 0) tri(c, pt(s, j), pt(s, i)); else tri(c, pt(s, i), pt(s, j));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
  g.computeVertexNormals();
  return g;
}
/* Plaque découpée dans le plan XZ : points [x, z] */
function plate(points, thickness, y = 0, bevel = .02) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2).translate(0, y - thickness / 2, 0);
  return g;
}
function bar(a, b, r) {
  const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
function tube(profile, x, y, z, seg = 20) {     // solide de révolution le long de Z : [rayon, z]
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg).rotateX(Math.PI / 2).translate(x, y, z);
}
const box = (w, h, d, x, y, z, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z);
