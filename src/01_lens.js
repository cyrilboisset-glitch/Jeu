/* ============================================================ Objectif : profondeur de champ (photo, cinématiques) et flou de mouvement de la caméra (Ultra) */
const lens = { dof: 0, focus: 12, blur: 0, prev: new THREE.Matrix4(), cur: new THREE.Matrix4(), inv: new THREE.Matrix4(), fresh: 0, at: 0 };
const lensMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
  uniforms: { tDiffuse: { value: null }, tDepth: aoShared.tDepth, uP: aoShared.uP, uPx: { value: new THREE.Vector2() }, uInv: { value: lens.inv }, uPrev: { value: lens.prev }, uDof: { value: new THREE.Vector4() }, uBlur: { value: 0 } },
  vertexShader: AO_VERT, fragmentShader: /* glsl */`
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform vec4 uP, uDof; uniform vec2 uPx; uniform mat4 uInv, uPrev; uniform float uBlur; ${AO_DEPTH}
    float coc(float z){ return min(abs(1. - uDof.y/max(z, .1))*uDof.x, uDof.z); }
    vec3 cl(vec3 c){ return min(max(c, 0.), 24.); }
    void main(){
      float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), z0 = dist(vUv); vec3 col = cl(texture2D(tDiffuse, vUv).rgb);
      if (uBlur > 0.) {                                             // où ce point se trouvait-il à l'image précédente ?
        float dz = textureLod(tDepth, vUv, 0.).r; vec4 w = uInv*vec4(vUv*2. - 1., min(dz, .99999)*2. - 1., 1.); w /= w.w; vec4 q = uPrev*w; vec2 v = q.w > 0. ? (vUv - (q.xy/q.w*.5 + .5))*uBlur : vec2(0.);
        float far = smoothstep(12., 34., z0), l = length(v); v *= min(1., .030/max(l, 1e-5))*far;
        if (dot(v, v) > 1e-7) { float s = 1.; for (int i=0;i<8;i++) { vec2 u = vUv - v*((float(i) + j)/8. - .5); float k = step(12., dist(u)); col += cl(texture2D(tDiffuse, u).rgb)*k; s += k; } col /= s; }
      }
      if (uDof.x > 0.) {
        float c0 = coc(z0), s = 1.; vec3 acc = col;
        for (int i=0;i<30;i++) { float r = sqrt((float(i) + .5)/30.), a = float(i)*2.39996 + j*6.283; vec2 o = vec2(cos(a), sin(a))*r*uDof.z; vec2 u = vUv + o*uPx; float z = dist(u), c = coc(z), rr = r*uDof.z;
          float k = smoothstep(rr - 1.2, rr + .4, z < z0 ? c : min(c, c0)); acc += cl(texture2D(tDiffuse, u).rgb)*k; s += k; }
        col = acc/s;
      }
      gl_FragColor = vec4(col, 1.);
    }` });
class LensPass extends Pass {
  constructor() { super(); this.needsSwap = true; this.enabled = false; this.q = new FullScreenQuad(lensMat); }
  setSize(w, h) { lensMat.uniforms.uPx.value.set(1 / w, 1 / h); this.h = h; }
  render(rd, write, read) {
    const u = lensMat.uniforms, e = camera.projectionMatrix.elements; u.tDiffuse.value = read.texture; aoShared.tDepth.value = read.depthTexture; aoShared.uP.value.set(e[0], e[5], e[10], e[14]);
    u.uDof.value.set(lens.dof * this.h / 800, lens.focus, Math.min(lens.dof, 13) * this.h / 800, 0); u.uBlur.value = lens.blur;
    rd.setRenderTarget(this.renderToScreen ? null : write); this.q.render(rd);
  }
}
/* appelé juste avant le rendu : la passe ne coûte rien quand elle ne sert pas */
function updateLens(dt) {
  const p = composer?.passes.find(p => p instanceof LensPass); if (!p) return;
  lens.cur.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); lens.inv.copy(lens.cur).invert();
  const want = mode === 'photo' ? [0, 4, 11][photoBlur] : mode === 'cine' && !lite.level ? 1.6 : 0;
  lens.dof = mode === 'photo' ? want : damp(lens.dof, want, 4, dt); if (lens.dof < .15) lens.dof = 0;
  lens.focus = Math.max(1.5, camera.position.distanceTo(mode === 'photo' ? photo.target : foot.on ? foot.p : player.pos));
  const moving = !isAnime() && settings.quality === 'ultra' && settings.camera !== 'calm' && !lite.level && (mode === 'flight' || mode === 'cine') && lens.fresh > 1;
  lens.blur = moving ? clamp(.42 / Math.max(dt * 60, .5), .1, .6) : 0; lens.fresh = mode === 'flight' || mode === 'cine' ? lens.fresh + 1 : 0;
  p.enabled = lens.dof > 0 || lens.blur > 0;
}
function lensDone() { lens.prev.copy(lens.cur); }
