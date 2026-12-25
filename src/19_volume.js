/* ============================================================ Ombres douces et occlusion : chaque modèle est « voxelisé » une fois,
   puis son matériau suit de petits cônes dans ce volume. Pas de carte d'ombres à redessiner, donc très peu coûteux. */
const VOL_NONE = (() => { const t = new THREE.Data3DTexture(new Uint8Array(8), 2, 2, 2); t.format = THREE.RedFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
function voxelize(geo, res = 56) {
  if (geo.userData.vol) return geo.userData.vol;
  const pos = geo.attributes.position, idx = geo.index, A = pos.array, n = idx ? idx.count : pos.count;
  geo.computeBoundingBox();
  const b = geo.boundingBox, size = b.getSize(new V3()), big = Math.max(size.x, size.y, size.z), vox = big / (res - 8);
  const dims = ['x', 'y', 'z'].map(k => Math.max(8, Math.ceil(size[k] / vox / 4 + 1.5) * 4));
  const min = b.getCenter(new V3()).sub(new V3(...dims).multiplyScalar(vox / 2));
  const [X, Y, Z] = dims, data = new Uint8Array(X * Y * Z), k = 1 / vox;
  for (let t = 0; t < n; t += 3) {
    const i = (idx ? idx.array[t] : t) * 3, j = (idx ? idx.array[t + 1] : t + 1) * 3, l = (idx ? idx.array[t + 2] : t + 2) * 3;
    const ax = (A[i] - min.x) * k, ay = (A[i + 1] - min.y) * k, az = (A[i + 2] - min.z) * k;
    const ux = A[j] * k - A[i] * k, uy = A[j + 1] * k - A[i + 1] * k, uz = A[j + 2] * k - A[i + 2] * k;
    const vx = A[l] * k - A[i] * k, vy = A[l + 1] * k - A[i + 1] * k, vz = A[l + 2] * k - A[i + 2] * k;
    const nu = Math.ceil(Math.hypot(ux, uy, uz) * 1.25) || 1, nv = Math.ceil(Math.hypot(vx, vy, vz) * 1.25) || 1;
    for (let p = 0; p <= nu; p++) for (let q = 0, m = Math.floor(nv * (1 - p / nu)); q <= m; q++) {
      const s = p / nu, r = q / nv;
      const x = Math.floor(ax + ux * s + vx * r), y = Math.floor(ay + uy * s + vy * r), z = Math.floor(az + uz * s + vz * r);
      data[x + X * (y + Y * z)] = 255;
    }
  }
  const tex = new THREE.Data3DTexture(data, X, Y, Z);
  tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return geo.userData.vol = { tex, min, inv: new V3(1 / (X * vox), 1 / (Y * vox), 1 / (Z * vox)), vox };
}
/* attache le volume d'une géométrie aux maillages qui la montrent, au premier affichage */
function shadeWith(geo, ...meshes) {
  for (const mesh of meshes) {
    const u = mesh.material.userData.vol;
    if (!u) continue;
    mesh.onBeforeRender = () => {
      mesh.onBeforeRender = THREE.Object3D.prototype.onBeforeRender;
      const v = voxelize(geo);
      u.uVol.value = v.tex; u.uVolMin.value.copy(v.min); u.uVolInv.value.copy(v.inv); u.uVox.value = v.vox;
    };
  }
}
const VOL_FRAG = /* glsl */`
  uniform highp sampler3D uVol; uniform vec3 uVolMin, uVolInv; uniform float uVox; uniform int uSteps; varying vec3 vSunO;
  float ndDen(vec3 p, float lod){ vec3 q = (p - uVolMin)*uVolInv; vec3 e = step(vec3(0.), q)*step(q, vec3(1.)); return e.x*e.y*e.z > .5 ? textureLod(uVol, q, lod).r : 0.; }
  float ndAO(vec3 p, vec3 n){
    if (uVox <= 0.) return 1.;
    float o = 0.;
    o += (1.-o)*smoothstep(.12, .95, ndDen(p + n*uVox*2.3, .6))*.55;
    o += (1.-o)*smoothstep(.06, .70, ndDen(p + n*uVox*4.4, 1.6))*.6;
    o += (1.-o)*smoothstep(.03, .42, ndDen(p + n*uVox*8.6, 2.6))*.55;
    return 1. - o;
  }
  float ndSun(vec3 p, vec3 n){
    if (uVox <= 0. || uSteps < 1) return 1.;
    float nl = dot(n, vSunO); if (nl <= .0) return 1.;
    float t = 2.2, lit = 1.; vec3 o = p + n*uVox*1.5;
    for (int i=0;i<12;i++) { if (i >= uSteps) break; lit *= 1. - smoothstep(.1, .75, ndDen(o + vSunO*uVox*t, clamp(log2(t*.22), 0., 3.)))*.8; t *= uSteps > 8 ? 1.32 : 1.6; }
    return smoothstep(.02, .9, lit);
  }`;
