/* ============================================================ ESSAI MANGA (copie de travail) : éclairage en aplats et relevé des images brutes */
const TOON = location.hash.includes('toon');
if (TOON) {
  const C = THREE.ShaderChunk, ramp = 'float ndRamp(float d){ return smoothstep(.02, .06, d)*.62 + smoothstep(.52, .57, d)*.38; }\n';
  const ph = C.lights_physical_pars_fragment, la = C.lights_lambert_pars_fragment;
  const key = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  if (!ph.includes(key) || !la.includes(key)) throw new Error('motif introuvable');
  C.lights_physical_pars_fragment = ramp + ph.replace(key, 'float dotNL = ndRamp(dot( geometryNormal, directLight.direction ));');
  C.lights_lambert_pars_fragment = ramp + la.replace(key, 'float dotNL = ndRamp(dot( geometryNormal, directLight.direction ));');
}
window.__dump = async (name, url) => {                       // couleur linéaire avant et après halo, distance, occlusion
  const mk = t => new THREE.WebGLRenderTarget(1, 1, { type: t, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tDepth: aoShared.tDepth, tAO: { value: null }, uP: aoShared.uP, uM: { value: 0 } }, vertexShader: AO_VERT,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tC, tAO; uniform highp sampler2D tDepth; uniform vec4 uP; uniform int uM; ${AO_DEPTH}
    void main(){ float d = textureLod(tDepth, vUv, 0.).r; gl_FragColor = vec4(min(max(texture2D(tC, vUv).rgb, 0.), 60.), uM == 0 ? (d >= 1. ? 1e7 : dist(vUv)) : texture2D(tAO, vUv).r); }` });
  const q = new FullScreenQuad(m), old = finalPass.render, size = {};
  const grab = async (mode, type) => {
    let rt = null;
    finalPass.render = (rd, w, read) => { m.uniforms.tC.value = read.texture; m.uniforms.tAO.value = aoB ? aoB.texture : null; m.uniforms.uM.value = mode; rt = mk(type); rt.setSize(read.width, read.height); size.w = read.width; size.h = read.height; rd.setRenderTarget(rt); q.render(rd); rd.setRenderTarget(null); };
    bloom.enabled = mode === 1; composer.render(); finalPass.render = old; bloom.enabled = true;
    const buf = type === THREE.FloatType ? new Float32Array(size.w * size.h * 4) : new Uint16Array(size.w * size.h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, size.w, size.h, buf); rt.dispose();
    await fetch(url + name + '.' + mode, { method: 'POST', body: buf });
  };
  await grab(0, THREE.FloatType); await grab(1, THREE.HalfFloatType);
  const e = camera.projectionMatrix.elements, u = finalPass.uniforms;
  await fetch(url + name + '.json', { method: 'POST', body: JSON.stringify({ ...size, p: [e[0], e[5], e[10], e[14]], expo: renderer.toneMappingExposure, sun: [u.uSunPos.value.x, u.uSunPos.value.y, u.uSunI.value], env, warp: fx.warp, bloom: bloom.strength }) });
};
