function addPanelLines(mat) {       // panneaux et joints générés dans le shader
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cell = vObj*vec3(3.1,4.0,2.3) + .137;
        vec3 fw = fwidth(cell)*1.2;
        vec3 ln = smoothstep(vec3(0.), fw, abs(fract(cell+.5)-.5));
        float seam = min(ln.x, ln.z);
        float tint = fract(sin(dot(floor(cell), vec3(12.9,78.2,37.7)))*43758.5);
        diffuseColor.rgb *= (.72 + .55*tint) * mix(.3, 1., seam);`);
  };
  return mat;
}
function loft(sections) {           // coque facettée : sections {z, w, h, y}
  const prof = [[0,1], [.55,.72], [1,.05], [.72,-.55], [0,-.72], [-.72,-.55], [-1,.05], [-.55,.72]];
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

function pieShip() {
  const hull = [], armor = [], cyan = [], magenta = [], orange = [], glass = [], dark = [];
  hull.push(loft([
    { z: -2.55, w: .015, h: .015, y: -.04 }, { z: -1.9, w: .17, h: .12, y: -.02 }, { z: -1.0, w: .33, h: .22, y: .01 },
    { z: -.1, w: .5, h: .34, y: .05 }, { z: .8, w: .55, h: .33, y: .05 }, { z: 1.45, w: .36, h: .24, y: .04 }, { z: 1.7, w: .22, h: .17, y: .04 }
  ]));
  glass.push(loft([
    { z: -1.35, w: .01, h: .01, y: .15 }, { z: -.85, w: .15, h: .13, y: .23 }, { z: -.3, w: .2, h: .19, y: .31 }, { z: .25, w: .13, h: .09, y: .33 }
  ]));
  armor.push(loft([{ z: .2, w: .15, h: .1, y: .34 }, { z: .8, w: .2, h: .15, y: .34 }, { z: 1.45, w: .08, h: .06, y: .27 }]));
  for (const s of [-1, 1]) {
    // ailes principales, ailerons avant, plaques de blindage
    hull.push(plate([[s*.38, -.45], [s*2.1, .55], [s*2.2, 1.25], [s*1.55, 1.05], [s*1.1, 1.4], [s*.45, 1.2]], .07, -.09));
    armor.push(plate([[s*.55, .05], [s*1.75, .72], [s*1.7, .92], [s*.7, .95]], .05, -.015));
    armor.push(plate([[s*.2, -1.55], [s*.82, -1.0], [s*.8, -.82], [s*.27, -.9]], .035, -.04));
    // nacelles moteur
    armor.push(tube([[.001,-.75], [.14,-.66], [.27,-.3], [.3,.55], [.25,1.2], [.23,1.5]], s*.62, -.02, 0));
    dark.push(tube([[.23,1.45], [.28,1.66], [.23,1.68], [.2,1.45]], s*.62, -.02, 0));
    dark.push(tube([[.001,-.82], [.1,-.74], [.14,-.66], [.001,-.66]], s*.62, -.02, 0, 12));
    // canons de bout d'aile
    dark.push(tube([[.001,-.45], [.045,-.4], [.055,.35], [.1,.5], [.1,1.35], [.05,1.5], [.001,1.5]], s*2.12, -.1, 0, 10));
    cyan.push(tube([[.001,-.47], [.052,-.4], [.001,-.33]], s*2.12, -.1, 0, 10));
    // dérives inclinées
    const fin = plate([[0, .65], [.62, 1.25], [.66, 1.62], [0, 1.45]], .04, 0).rotateZ(s > 0 ? 1.15 : Math.PI - 1.15);
    hull.push(fin.translate(s*.72, .2, 0));
    const tip = [s*(.72 + .62*.408), .2 + .62*.913];
    magenta.push(bar([tip[0], tip[1], 1.27], [tip[0] + s*.016, tip[1] + .037, 1.62], .022));
    magenta.push(bar([s*.73, .22, .66], [tip[0], tip[1], 1.25], .014));
    // néons
    cyan.push(bar([s*.4, -.075, -.45], [s*2.09, -.085, .54], .018));
    magenta.push(bar([s*2.2, -.09, 1.25], [s*1.57, -.09, 1.06], .02));
    orange.push(bar([s*1.55, -.09, 1.06], [s*1.12, -.09, 1.39], .016));
    cyan.push(bar([s*.17, .1, -1.75], [s*.4, .29, -.15], .012));
    cyan.push(box(.025, .025, .9, s*.9, .03, .35), box(.025, .025, .9, s*.62, .285, .35));
    orange.push(box(.3, .012, .045, s*1.3, .02, .78, s*.0), box(.22, .012, .045, s*1.18, .02, .66));
    // détails mécaniques
    for (let i = 0; i < 5; i++) dark.push(box(.34, .05, .045, s*.62, .27, .55 + i*.13));
    dark.push(box(.12, .12, .34, s*.47, .16, -.05), box(.08, .06, .6, s*.3, .34, .75), box(.5, .09, .2, s*1.0, -.12, .7));
    armor.push(box(.06, .06, .5, s*1.35, -.04, .6), box(.18, .08, .24, s*.3, -.26, .2));
  }
  // moteur central, nez, antennes
  dark.push(tube([[.17,1.55], [.22,1.82], [.17,1.84], [.14,1.55]], 0, .04, 0));
  magenta.push(bar([0, -.04, -2.57], [0, .0, -2.2], .016));
  cyan.push(bar([0, .46, .55], [0, .5, 1.05], .014));
  dark.push(bar([.28, .3, .55], [.34, .72, .9], .008), box(.3, .08, .8, 0, -.27, .3), box(.16, .06, .5, 0, -.27, -.6));

  const ship = new THREE.Group();
  const add = (list, mat) => {
    const geo = mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; n.clearGroups(); return n; }));
    ship.add(new THREE.Mesh(geo, mat));
  };
  add(hull, addPanelLines(new THREE.MeshStandardMaterial({ color: 0x59637a, metalness: .82, roughness: .34 })));
  add(armor, addPanelLines(new THREE.MeshStandardMaterial({ color: 0x9aa6bd, metalness: .75, roughness: .3 })));
  add(dark, new THREE.MeshStandardMaterial({ color: 0x14161f, metalness: .9, roughness: .45 }));
  add(glass, new THREE.MeshStandardMaterial({ color: 0x04141c, metalness: 1, roughness: .06, emissive: 0x022a36, envMapIntensity: 2.5 }));
  const neon = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  add(cyan, neon(.1, 2.6, 3.2));
  add(magenta, neon(3.2, .15, 2.0));
  add(orange, neon(3.0, 1.05, .1));
  return ship;
}
