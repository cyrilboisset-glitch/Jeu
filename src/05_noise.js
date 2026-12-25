/* ============================================================ Bruit : un cube de hasard 64³ lu par la carte graphique (bien moins coûteux qu'un calcul) */
const noiseTex = { value: null };
{
  const N = 64, r = seeded(20260), data = new Uint8Array(N * N * N);
  for (let i = 0; i < data.length; i++) data[i] = r() * 256;
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  noiseTex.value = t;
}
THREE.ShaderMaterial.prototype.onBeforeCompile = function (sh) {                     // tout shader qui parle de tNoise reçoit le cube
  if (sh.fragmentShader.includes('tNoise') || sh.vertexShader.includes('tNoise')) sh.uniforms.tNoise = noiseTex;
};
const NOISE = /* glsl */`
uniform highp sampler3D tNoise;
float hash(vec3 p){ p = fract(p*0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = x - i; f = f*f*(3.-2.*f); return textureLod(tNoise, (i + f + .5)/64., 0.).r; }
float noiseHQ(vec3 x){                                   // interpolation pleine précision : pour les reliefs
  vec3 fl = floor(x), f = x - fl; ivec3 i = ivec3(mod(fl, 64.)), j = (i + 1) & 63; f = f*f*f*(f*(f*6.-15.)+10.);
  float a = texelFetch(tNoise, i, 0).r, b = texelFetch(tNoise, ivec3(j.x,i.y,i.z), 0).r, c = texelFetch(tNoise, ivec3(i.x,j.y,i.z), 0).r, d = texelFetch(tNoise, ivec3(j.x,j.y,i.z), 0).r;
  float e = texelFetch(tNoise, ivec3(i.x,i.y,j.z), 0).r, g = texelFetch(tNoise, ivec3(j.x,i.y,j.z), 0).r, h = texelFetch(tNoise, ivec3(i.x,j.y,j.z), 0).r, k = texelFetch(tNoise, j, 0).r;
  return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for(int i=0;i<6;i++){ s += a*noise(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= .5; } return s; }
float fbmN(vec3 p, int n){ float a = .5, s = 0.; for(int i=0;i<n;i++){ s += a*noise(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= .5; } return s; }
float ridge(vec3 p, int n){ float a = .5, s = 0., w = 1.; for(int i=0;i<n;i++){ float r = 1. - abs(noise(p)*2.-1.); r *= r*w; s += a*r; w = clamp(r*2., 0., 1.); p = p*2.07 + vec3(3.7,1.2,7.1); a *= .5; } return s; }
`;
