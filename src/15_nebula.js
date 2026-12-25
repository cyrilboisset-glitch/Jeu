/* ============================================================ Ciel profond : voie lactée, nuages éclairés de l'intérieur, poussières sombres. Calculé une fois, figé dans une cubemap */
const PALETTES = [
  ['#18b8e8', '#d81890', '#ff7a22'],
  ['#1b6cff', '#b414e0', '#00e8c8'],
  ['#ff6a18', '#c81860', '#2a9cff'],
  ['#10e0a0', '#2050ff', '#ff30c0']
];
const nebulaMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: {
    uSeed: { value: 3.7 }, uEnv: { value: 0 },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
    uDirA: { value: new V3() }, uDirB: { value: new V3() }, uDirC: { value: new V3() }
  },
  vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform float uSeed, uEnv; uniform vec3 uA,uB,uC,uDirA,uDirB,uDirC; varying vec3 vDir;
    ${NOISE}
    float lobe(vec3 d, vec3 c, float k){ return pow(max(dot(d,c)*.5 + .5, 0.), k); }
    float dens(vec3 p, vec3 w){ return fbm(p + w*1.9); }
    void main(){
      vec3 d = normalize(vDir);
      if (uEnv > .5) {                                    // version « studio » : grandes sources douces qui se reflètent sur les coques
        vec3 e = vec3(.012,.016,.028);
        e += uA * (pow(max(dot(d,uDirA),0.), 5.)*1.5 + .05) + uB * (pow(max(dot(d,uDirB),0.), 5.)*1.2 + .02) + uC * (pow(max(dot(d,uDirC),0.), 7.)*1.1 + .02);
        e += vec3(.6,.75,1.) * (smoothstep(.55,1.,d.y)*.55 + pow(max(1. - abs(d.y*3. - .35), 0.), 3.)*.16);        // zénith froid et ligne d'horizon
        e *= .65 + .7*fbm(d*3.);
        gl_FragColor = vec4(e, 1.); return;
      }
      vec3 p = d*1.9 + uSeed;
      vec3 w = vec3(fbmN(p, 5), fbmN(p+5.2, 5), fbmN(p+9.4, 5));
      vec3 q = p + w*1.9;
      float n = fbm(q), n2 = fbm(p*1.7 + w*2.7 + 11.);
      float a = lobe(d,uDirA,13.), b = lobe(d,uDirB,13.), c = lobe(d,uDirC,16.);
      // relief : la densité est comparée un peu plus loin vers la source, ce qui dessine des bords éclairés et des creux
      vec3 L = normalize(uDirA*a + uDirB*b + uDirC*c + 1e-4);
      float ahead = fbm(q + (L - d*dot(L,d))*.16);
      float body = smoothstep(.40,.74,n), lit = clamp(.42 + (n - ahead)*5.5, 0., 1.6);
      float body2 = smoothstep(.42,.78,n2);
      float wisps = ridge(p*1.5 + w*2.2 + 23., 6); wisps = smoothstep(.42,.95,wisps);
      float dust = smoothstep(.46,.68, fbm(p*2.6 + w*2.3 + 40.));
      float tilt = d.y*1.5 + d.x*.42 + d.z*.12;
      float mw = tilt - (fbmN(d*2.3 + uSeed, 4) - .5)*.34;
      float band = exp(-mw*mw*11.), core = exp(-mw*mw*46.);
      float bulge = pow(max(dot(d, normalize(vec3(.35,-.12,-.93))), 0.), 5.);
      vec3 col = vec3(.0007,.0010,.0022);
      vec3 glowA = uA*uA*.35 + uA*.65, glowB = uB*uB*.35 + uB*.65, glowC = uC*uC*.3 + uC*.7;
      col += glowA * body*lit * a * .40;
      col += glowB * body2*(.35 + .65*lit) * b * .36;
      col += glowC * body*body*lit * c * .42;
      col += (glowA*a + glowB*b + glowC*c) * wisps * (.05 + body*.36);
      col += mix(vec3(1.,.82,.72), vec3(.75,.9,1.), n2) * pow(body*lit, 4.) * (a+b+c) * .12;                     // coeurs chauffés à blanc
      float starsFog = band*(.35 + 1.1*fbmN(d*9. + 3., 4)) + core*.7;
      vec3 mwCol = mix(vec3(.30,.36,.52), vec3(.62,.46,.36), clamp(bulge*1.4 + core*.35, 0., 1.));
      col += mwCol * starsFog * (.035 + .16*bulge);
      float lane = smoothstep(.50,.64, fbm(d*4.6 + uSeed + 60.)) * exp(-mw*mw*85.);
      col *= (1. - .86*dust*(.4 + .6*max(band, a+b)))*(1. - .8*lane);
      col += (glowB*.7 + glowA*.3) * smoothstep(.60,.72, fbm(d*6.3 + 80.)) * core * .035;                         // pouponnières d'étoiles
      col *= 1.05;
      // étoiles lointaines : fines, plus serrées dans la voie lactée
      for (int k = 0; k < 2; k++) {
        float f = k == 0 ? 210. : 390.;
        vec3 g = d*f, id = floor(g); float h = hash(id + float(k)*31.);
        vec3 ce = fract(g) - .5 - (vec3(hash(id+1.), hash(id+2.), hash(id+3.)) - .5)*.5;
        float s = step(.988 - .02*band, h) * smoothstep(.34, 0., length(ce));
        float t = hash(id + 7.);
        col += s * (t < .3 ? vec3(1.,.72,.48) : t < .7 ? vec3(1.,.95,.9) : vec3(.66,.8,1.)) * (k == 0 ? .5 : .22) * (.2 + pow(hash(id+11.), 5.)*2.6) * (1. - .7*dust);
      }
      gl_FragColor = vec4(col, 1.);
    }`
});
const bakeScene = new THREE.Scene();
bakeScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), nebulaMat));
const pmrem = new THREE.PMREMGenerator(renderer);
/* le fond est un simple triangle plein écran : direction calculée par pixel, niveau de texture imposé */
const skyQuad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
  depthWrite: false, uniforms: { uSky: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() } },
  vertexShader: 'uniform mat4 uProjInv, uCam; varying vec3 vDir; void main(){ vec4 q = uProjInv*vec4(position.xy, 1., 1.); vDir = mat3(uCam)*(q.xyz/q.w); gl_Position = vec4(position.xy, 1., 1.); }',
  fragmentShader: 'uniform highp samplerCube uSky; varying vec3 vDir; void main(){ gl_FragColor = vec4(textureLod(uSky, normalize(vDir), 0.).rgb, 1.); }'
}));
skyQuad.frustumCulled = false; skyQuad.renderOrder = 900;
skyQuad.onBeforeRender = (r, s, cam) => { skyQuad.material.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse); skyQuad.material.uniforms.uCam.value.copy(cam.matrixWorld); skyQuad.material.uniformsNeedUpdate = true; };
scene.add(skyQuad);
let cubeRT = null, cubeCam = null, envRT = null, sector = 0;

function setSector(i) {
  const pal = PALETTES[i % PALETTES.length], u = nebulaMat.uniforms;
  u.uA.value.set(pal[0]); u.uB.value.set(pal[1]); u.uC.value.set(pal[2]);
  u.uSeed.value = 3.7 + i * 7.31;
  const flip = i % 2 ? -1 : 1;
  u.uDirA.value.set(-0.62 * flip, 0.24, -0.72).normalize();
  u.uDirB.value.set(0.86 * flip, -0.06, 0.42).normalize();
  u.uDirC.value.set(-0.25 * flip, -0.2, 0.94).normalize();
  rimLight.color.set(pal[1]);
  rimLight.position.copy(u.uDirB.value);
}
function bakeNebula() {
  if (cubeRT) cubeRT.dispose();
  cubeRT = new THREE.WebGLCubeRenderTarget(Q.nebula, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  cubeCam = new THREE.CubeCamera(0.1, 100, cubeRT);
  nebulaMat.uniforms.uEnv.value = 0;
  cubeCam.update(renderer, bakeScene);
  skyQuad.material.uniforms.uSky.value = cubeRT.texture;
  nebulaMat.uniforms.uEnv.value = 1;                      // reflets : même palette, sources élargies
  const small = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false });
  new THREE.CubeCamera(0.1, 100, small).update(renderer, bakeScene);
  nebulaMat.uniforms.uEnv.value = 0;
  const old = envRT;
  envRT = pmrem.fromCubemap(small.texture);
  scene.environment = envRT.texture;
  scene.environmentIntensity = .95;
  small.dispose();
  if (old) old.dispose();
}
