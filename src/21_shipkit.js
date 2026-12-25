/* ============================================================ Atelier de modélisation : pièces détaillées communes aux vaisseaux */
const qKit = new THREE.Quaternion();
/* point et normale sur une coque facettée ; a : indice de profil continu (0 = dessus, 2 = flanc droit, 4 = dessous) */
function loftPoint(sec, z, a) {
  const S = sectionAt(sec, z), P = profileAt(a), Q = profileAt(a + .04), R = profileAt(a - .04);
  return { p: new V3(P[0] * S.w, P[1] * S.h + S.y, z), n: new V3(-(Q[1] - R[1]) * S.h, (Q[0] - R[0]) * S.w, 0).normalize() };
}
/* petites pièces posées sur la coque : trappes, boîtiers, capuchons */
function hullGreebles(p, sec, seed, count, z0, z1, sides = [0, 1, 6, 7], size = 1, skip) {
  const r = seeded(seed);
  for (let i = 0; i < count; i++) {
    const z = lerp(z0, z1, r()), a = sides[Math.floor(r() * sides.length)] + .1 + r() * .8;
    if (skip && z > skip[0] && z < skip[1] && (a < 1.7 || a > 6.3)) continue;       // verrière dégagée
    const at = loftPoint(sec, z, a), w = (.022 + r() * .07) * size, h = (.012 + r() * .026) * size, d = (.03 + r() * .15) * size;
    const g = r() < .2 ? new THREE.CylinderGeometry(w * .45, w * .55, h * 1.8, 7) : new THREE.BoxGeometry(w, h, d);
    g.applyQuaternion(qKit.setFromUnitVectors(UP, at.n)).translate(at.p.x, at.p.y, at.p.z);
    (r() < .55 ? p.dark : r() < .8 ? p.armor : p.accent).push(g);
  }
}
/* lisse ou néon qui suit la coque */
function hullStrip(list, sec, a, z0, z1, radius, steps = 8, lift = .006) {
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const at = loftPoint(sec, lerp(z0, z1, i / steps), a);
    at.p.addScaledVector(at.n, lift);
    if (prev) list.push(bar([prev.x, prev.y, prev.z], [at.p.x, at.p.y, at.p.z], radius));
    prev = at.p;
  }
}
function inPoly(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
/* petites pièces posées à plat sur une aile (contour [x, z], dessus à la hauteur y) */
function plateGreebles(p, pts, y, seed, count) {
  const r = seeded(seed), xs = pts.map(q => q[0]), zs = pts.map(q => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let i = 0, n = 0; i < count * 6 && n < count; i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    const w = .02 + r() * .09, d = .03 + r() * .13;
    if (!inPoly(pts, x - w, z - d) || !inPoly(pts, x + w, z + d)) continue;
    n++;
    (r() < .6 ? p.dark : r() < .82 ? p.armor : p.accent).push(box(w, .008 + r() * .016, d, x, y, z));
  }
}
/* tuyère à volets : carter, vérins, pétales imbriqués qui se resserrent, chambre incandescente au fond */
function nozzle(p, x, y, z, r, petals = 12) {
  const n = petals + 4;
  p.armor.push(tube([[r * 1.02, z - .46], [r * 1.2, z - .40], [r * 1.24, z - .30], [r * 1.2, z - .24]], x, y, 0, 32));
  p.dark.push(tube([[r * 1.2, z - .25], [r * 1.17, z - .2], [r * 1.12, z - .1], [r * .99, z + .045], [r * .95, z + .05]], x, y, 0, 32));
  p.dark.push(tube([[r * .95, z + .05], [r * .86, z - .04], [r * .8, z - .16], [r * .9, z - .2], [r * .72, z - .24]], x, y, 0, 32));
  for (let i = 0; i < n; i++) {                                   // nervures des pétales et vérins
    const a = i / n * TAU, c = Math.cos(a), q = Math.sin(a);
    p.dark.push(bar([x + c * r * 1.17, y + q * r * 1.17, z - .19], [x + c * r * 1.0, y + q * r * 1.0, z + .045], r * .035));
    if (i % 2) p.armor.push(box(r * .13, r * .11, .13, 0, r * 1.22, z - .2).rotateZ(a).translate(x, y, 0));
  }
  p.dark.push(hoop(r * .86, r * .025, x, y, z - .05, 32));
  p.glow.push(new THREE.CircleGeometry(r * .82, 28).translate(x, y, z - .19));
}
/* canon à refroidissement : z = bouche */
function cannon(p, x, y, z, len, r) {
  p.dark.push(tube([[r * .5, z + .05], [r * .7, z], [r * 1.55, z], [r * 1.55, z + .11], [r, z + .15], [r, z + len * .5], [r * 1.5, z + len * .56], [r * 2.1, z + len * .66], [r * 2, z + len], [.001, z + len + .05]], x, y, 0, 12));
  for (let i = 0; i < 4; i++) p.armor.push(hoop(r * 1.5, r * .24, x, y, z + len * .24 + i * r * 1.6, 12));
  p.armor.push(box(r * 1.1, r * 1.4, len * .32, x, y + r * 2.1, z + len * .8));
  p.cyan.push(hoop(r * 1.62, r * .17, x, y, z + .03, 12));
}
function antenna(p, x, y, z, h, lean = .35) {
  p.dark.push(bar([x, y, z], [x, y + h, z + h * lean], .007), box(.035, .02, .09, x, y, z));
  p.magenta.push(ball(.014, x, y + h, z + h * lean, 6, 5));
}
/* bloc de petits propulseurs d'attitude */
function rcs(p, x, y, z, s) {
  p.armor.push(box(.09, .07, .13, x, y, z));
  for (const d of [-.035, .035]) p.dark.push(new THREE.CylinderGeometry(.022, .016, .03, 8).rotateZ(-s * Math.PI / 2).translate(x + s * .055, y, z + d));
}
function vents(p, x, y, z, w, count, step = .065) {
  for (let i = 0; i < count; i++) p.dark.push(box(w, .028, .028, x, y, z + i * step));
  p.armor.push(box(.022, .034, count * step, x - w / 2, y, z + (count - 1) * step / 2), box(.022, .034, count * step, x + w / 2, y, z + (count - 1) * step / 2));
}
/* verrière : montants qui suivent la coque de verre */
function canopyFrame(p, sec, z0, z1) {
  hullStrip(p.dark, sec, 0, z0, z1, .010, 12, .002);
  hullStrip(p.dark, sec, 2.0, z0, z1, .022, 12); hullStrip(p.dark, sec, 6.0, z0, z1, .022, 12);
  for (const t of [.36, .82]) {
    const z = lerp(z0, z1, t), ring = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(a => loftPoint(sec, z, a % 8).p);
    for (let i = 1; i < ring.length; i++) p.dark.push(bar(ring[i - 1].toArray(), ring[i].toArray(), .013));
  }
}
/* pilote et tableau de bord sous la verrière */
function cockpitInside(p, y, z) {
  p.dark.push(box(.22, .05, .48, 0, y - .06, z - .02), box(.17, .2, .06, 0, y + .02, z + .19), box(.24, .07, .09, 0, y - .02, z - .2));
  p.accent.push(box(.15, .13, .1, 0, y + .005, z + .1), box(.05, .05, .13, -.09, y - .01, z + .03), box(.05, .05, .13, .09, y - .01, z + .03));
  p.armor.push(ball(.062, 0, y + .115, z + .085, 14, 10));
  p.orange.push(box(.07, .032, .02, 0, y + .118, z + .03));
  for (let i = 0; i < 3; i++) p.screen.push(box(.048, .006, .032, -.062 + i * .062, y + .022, z - .18));
}
/* appendice en losange : dérive inclinée d'un angle donné autour de l'axe du vaisseau */
function finPlate(points, angle, x, y, thickness = .04) { return plate(points, thickness, 0).rotateZ(angle).translate(x, y, 0); }

/* ---------- Détails des vaisseaux ennemis (nez vers +Z, couleurs par sommet) ---------- */
function enemyDetail(h, n, o) {
  const p = emptyParts(), back = emptyParts();
  if (o.sec) hullGreebles(p, o.sec, o.seed, o.count, o.sec[0].z * .85, o.sec[o.sec.length - 1].z * .7, [0, 1, 2, 5, 6, 7], o.size);
  (o.wings || []).forEach(([pts, y, count], i) => { for (const s of [-1, 1]) plateGreebles(p, pts.map(([x, z]) => [s * x, z]), y, o.seed + i * 7 + s, count); });
  for (const [x, y, z, r] of o.nozzles || []) nozzle(back, -x, y, -z, r, 8);        // bâtis à l'envers puis retournés
  for (const [x, y, z, len, r] of o.cannons || []) cannon(back, -x, y, -z, len, r);
  for (const k of PART_KEYS) for (const g of back[k]) p[k].push(g.rotateY(Math.PI));
  for (const g of p.dark) h.push(paint(g, C.H3));
  for (const g of p.armor) h.push(paint(g, C.H2));
  for (const g of p.accent) h.push(paint(g, C.HR));
  for (const g of p.glow) n.push(paint(g, C.OR));
  for (const g of p.cyan) n.push(paint(g, C.MG));
}
